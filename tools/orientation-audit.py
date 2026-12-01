"""Read-only R2 orientation audit. All results and thumbnails stay in a private local directory."""
import argparse
import base64
import hashlib
import html
import io
import json
import os
from pathlib import Path
import sqlite3
import sys

from PIL import Image, ImageOps
import numpy as np

VERSION = "scrfd-landmarks-v1"
ANGLES = (0, 90, 180, 270)
EXIF_TRANSFORMS = {
    2: Image.Transpose.FLIP_LEFT_RIGHT, 3: Image.Transpose.ROTATE_180,
    4: Image.Transpose.FLIP_TOP_BOTTOM, 5: Image.Transpose.TRANSPOSE,
    6: Image.Transpose.ROTATE_270, 7: Image.Transpose.TRANSVERSE,
    8: Image.Transpose.ROTATE_90,
}


def apply_orientation(image, orientation):
    return image.transpose(EXIF_TRANSFORMS[orientation]) if orientation in EXIF_TRANSFORMS else image.copy()


def composed_orientation(existing, clockwise):
    # Compare transforms on a non-square asymmetric image to cover all eight EXIF states.
    probe = Image.fromarray(np.arange(6, dtype=np.uint8).reshape(2, 3))
    target = apply_orientation(probe, existing).rotate(-clockwise, expand=True)
    for o in range(1, 9):
        candidate = apply_orientation(probe, o)
        if candidate.size == target.size and candidate.tobytes() == target.tobytes():
            return o
    raise ValueError("invalid orientation")


def score_faces(boxes, landmarks):
    votes = []
    for box, points in zip(boxes, landmarks):
        if box[4] < .65 or min(box[2]-box[0], box[3]-box[1]) < 18:
            continue
        eyes = (points[0] + points[1]) / 2
        mouth = (points[3] + points[4]) / 2
        delta = mouth - eyes
        eye_width = np.linalg.norm(points[0]-points[1])
        if eye_width < 3 or delta[1] < .35*eye_width or abs(delta[0]) > .65*delta[1]:
            continue
        votes.append(float(box[4]))
    return sum(votes), len(votes)


def classify(image, detector):
    scores = []
    for angle in ANGLES:
        rotated = image.rotate(-angle, expand=True)
        arr = np.ascontiguousarray(np.asarray(rotated.convert("RGB"))[:, :, ::-1])
        boxes, landmarks = detector.detect(arr, input_size=(768, 768))
        scores.append(score_faces(boxes, landmarks))
    ranked = sorted(range(4), key=lambda i: scores[i][0], reverse=True)
    best, second = ranked[:2]
    win, n = scores[best]
    runner = scores[second][0]
    confident = n > 0 and win >= .75 and win >= 1.8*runner and win-runner >= .45
    # A possible rotation is always reviewed, even with strong evidence.
    status = ("upright" if best == 0 else "candidate") if confident else "review"
    return {"angle": ANGLES[best] if confident else None, "status": status, "scores": scores}


def load_inventory(path):
    data = json.loads(Path(path).read_text())
    # Wrangler D1 --json returns a list of query results.
    if isinstance(data, list) and data and "results" in data[0]:
        if any(item.get("success") is False for item in data):
            raise ValueError("inventory query failed")
        data = [row for item in data for row in item["results"]]
    refs = {}
    for row in data:
        refs.setdefault(row["object_key"], []).append(row)
    return refs


def image_preview(image):
    image = image.copy()
    image.thumbnail((260, 260))
    out = io.BytesIO()
    image.convert("RGB").save(out, format="JPEG", quality=75)
    return base64.b64encode(out.getvalue()).decode()


def report(db, refs, output):
    rows = db.execute("SELECT key,etag,result FROM scans ORDER BY key").fetchall()
    counts = {}
    cards = []
    for key, etag, raw in rows:
        if key not in refs:
            continue
        result = json.loads(raw)
        status = result["status"]
        counts[status] = counts.get(status, 0) + 1
        if status == "upright":
            continue
        label = html.escape(key)
        media = html.escape(", ".join(r["media"] for r in refs[key]))
        images = "".join('<img alt="'+name+'" src="data:image/jpeg;base64,'+result[name]+'">' for name in ("before","after") if result.get(name))
        detail = html.escape(json.dumps({k:v for k,v in result.items() if k not in ("before","after")}))
        cards.append(f"<section><h3>{label}</h3><p>{media}</p>{images}<pre>{detail}</pre></section>")
    summary = html.escape(json.dumps(counts))
    output.write_text('<!doctype html><meta charset=utf-8><title>Private orientation audit</title><style>body{font:16px system-ui;margin:24px;background:#faf8f5}section{border-top:1px solid #aaa;padding:12px}img{max-width:45%;max-height:260px;margin-right:12px}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>Orientation audit — review only</h1><p>'+summary+'</p>'+''.join(cards))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inventory", required=True)
    parser.add_argument("--bucket", required=True)
    parser.add_argument("--endpoint", required=True)
    parser.add_argument("--model", required=True, help="Path to existing det_10g.onnx")
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    os.umask(0o077)
    import boto3
    from insightface import model_zoo
    model_path = Path(args.model)
    with model_path.open("rb") as model_file:
        model_hash = hashlib.file_digest(model_file, "sha256").hexdigest()
    version = VERSION + ":" + model_hash
    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    refs = load_inventory(args.inventory)
    db = sqlite3.connect(output / "manifest.sqlite")
    db.execute("CREATE TABLE IF NOT EXISTS scans (key TEXT PRIMARY KEY, etag TEXT, version TEXT, result TEXT)")
    r2 = boto3.client("s3", endpoint_url=args.endpoint, region_name="auto")
    # Only List and Get: no writes, no per-object HEAD, no Worker requests.
    objects = {}
    for page in r2.get_paginator("list_objects_v2").paginate(Bucket=args.bucket):
        for obj in page.get("Contents", []):
            objects[obj["Key"]] = obj
    detector = model_zoo.get_model(str(model_path), providers=["CPUExecutionProvider"])
    detector.prepare(ctx_id=-1, det_thresh=.5, input_size=(768,768))
    active = set()
    failures = []
    for key, references in sorted(refs.items(), key=lambda item: not any(r.get("prior_faces")==0 for r in item[1])):
        original = objects.get(key)
        if not original:
            db.execute("DELETE FROM scans WHERE key=?", (key,))
            failures.append({"key":key,"reason":"original missing"})
            continue
        active.add(key)
        etag = original["ETag"]
        if db.execute("SELECT 1 FROM scans WHERE key=? AND etag=? AND version=?", (key,etag,version)).fetchone():
            continue
        chosen = key
        for width in (768,480,1200):
            variant = f"variants/webp-v1/{width}/{key}"
            obj = objects.get(variant)
            if obj and obj["Size"] and obj["LastModified"] >= original["LastModified"]:
                chosen = variant
                break
        try:
            response = r2.get_object(Bucket=args.bucket, Key=chosen, IfMatch=objects[chosen]["ETag"])
            with response["Body"] as body:
                with Image.open(io.BytesIO(body.read())) as source:
                    existing = source.getexif().get(274,1)
                    image = ImageOps.exif_transpose(source).convert("RGB")
                    image.thumbnail((768,768))
                    fmt = source.format
            result = classify(image, detector)
            if result["status"] != "upright":
                result["before"] = image_preview(image)
                if result["angle"] is not None:
                    result["after"] = image_preview(image.rotate(-result["angle"], expand=True))
                    # A thumbnail may already have normalized EXIF: never infer original tag from it.
                    if chosen != key:
                        response = r2.get_object(Bucket=args.bucket, Key=key, IfMatch=etag)
                        with response["Body"] as body:
                            with Image.open(io.BytesIO(body.read())) as source:
                                existing = source.getexif().get(274,1)
                                fmt = source.format
                                original_image = ImageOps.exif_transpose(source).convert("RGB")
                                original_image.thumbnail((768,768))
                        result = classify(original_image, detector)
                        result["before"] = image_preview(original_image)
                        if result["angle"] is not None:
                            result["after"] = image_preview(original_image.rotate(-result["angle"], expand=True))
                    result["proposed_exif"] = composed_orientation(existing,result["angle"]) if result["status"]=="candidate" and fmt=="JPEG" else None
                    result["existing_exif"] = existing
            result["source"] = chosen
            db.execute("INSERT OR REPLACE INTO scans VALUES(?,?,?,?)",(key,etag,version,json.dumps(result)))
            db.commit()
        except Exception as exc:
            failures.append({"key":key,"reason":type(exc).__name__})
            print(f"Retry needed for {key}: {type(exc).__name__}", file=sys.stderr)
            db.execute("DELETE FROM scans WHERE key=?", (key,))
            db.commit()
    report(db, {k:refs[k] for k in active}, output / "review.html")
    db.commit()
    db.close()
    (output / "failures.json").write_text(json.dumps(failures, indent=2))
    print(f"Inventory: {len(refs)} unique keys; failures: {len(failures)}")
    if failures:
        sys.exit(1)


if __name__ == "__main__":
    main()
