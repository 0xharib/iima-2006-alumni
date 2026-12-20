const encoder = new TextEncoder();
const zipLimit = 0xffffffff;
const extensions = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
  'image/gif': 'gif', 'image/avif': 'avif',
};

export function photoType(row, object) {
  return row.type || object.httpMetadata?.contentType ||
    ({jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp', gif:'image/gif', avif:'image/avif'})[
      row.object_key.split('.').pop().toLowerCase()
    ];
}

const crcTable = Uint32Array.from({length: 256}, (_, byte) => {
  for (let bit = 0; bit < 8; bit++) byte = (byte >>> 1) ^ (byte & 1 ? 0xedb88320 : 0);
  return byte;
});

function record(signature, size) {
  const view = new DataView(new ArrayBuffer(size));
  view.setUint32(0, signature, true);
  return view;
}

// Stored ZIP entries stream directly from R2. Data descriptors carry the
// CRC computed as each original is read. Only the central directory stays in memory.
async function* zipParts(bucket, entries) {
  const directory = [];
  for (const {row, name, size, etag, offset, index} of entries) {
    const object = await bucket.get(row.object_key, {onlyIf: {etagMatches: etag}});
    if (!object?.body || object.size !== size) throw new Error('Photo changed during export: ' + (index + 1));

    let crc = -1, written = 0;
    const reader = object.body.getReader();
    try {
      const header = record(0x04034b50, 30);
      header.setUint16(4, 20, true);
      header.setUint16(6, 8, true); // CRC and sizes follow the file data.
      header.setUint16(12, 33, true); // 1980-01-01
      header.setUint16(26, name.length, true);
      yield new Uint8Array(header.buffer);
      yield name;

      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        for (const byte of value) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
        written += value.length;
        yield value;
      }
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
    if (written !== size) throw new Error('Incomplete photo in export: ' + (index + 1));

    const descriptor = record(0x08074b50, 16);
    descriptor.setUint32(4, ~crc, true);
    descriptor.setUint32(8, size, true);
    descriptor.setUint32(12, size, true);
    yield new Uint8Array(descriptor.buffer);

    const central = record(0x02014b50, 46);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, 8, true);
    central.setUint16(14, 33, true);
    central.setUint32(16, ~crc, true);
    central.setUint32(20, size, true);
    central.setUint32(24, size, true);
    central.setUint16(28, name.length, true);
    central.setUint32(42, offset, true);
    directory.push(new Uint8Array(central.buffer), name);
  }

  yield* directory;
  const end = record(0x06054b50, 22);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, directory.reduce((total, part) => total + part.length, 0), true);
  const last = entries.at(-1);
  end.setUint32(16, last ? last.offset + 46 + last.name.length + last.size : 0, true);
  yield new Uint8Array(end.buffer);
}

async function locateOriginal(bucket, row) {
  for (const key of row.keys ?? [row.object_key]) {
    const source = {...row, object_key:key};
    const object = await bucket.head(key);
    const type = object?.size && photoType(source, object);
    if (type && Object.hasOwn(extensions,type)) return {source, object, extension:extensions[type]};
  }
  return null;
}

export async function downloadWall(bucket, key, slots, {portraits=false}={}) {
  const selected = slots.flatMap((row, index) => row?.object_key || row?.keys?.length ? [{row, index}] : []);
  const digits = Math.max(3, String(slots.length).length);
  const entries = [];
  let offset = 0, directorySize = 0;

  // Check the originals before starting the response, with bounded R2 concurrency.
  for (let start = 0; start < selected.length; start += 6) {
    const group = selected.slice(start, start + 6);
    const objects = await Promise.all(group.map(({row}) => locateOriginal(bucket,row)));
    for (const [i, {index}] of group.entries()) {
      const located = objects[i];
      if (!located) {
        if (portraits) continue; // A classmate without a usable portrait has no photo to export.
        return new Response('Original for photo '+(index + 1)+' is unavailable. Reload the wall or replace that photo before downloading.', {status: 409});
      }
      const {source,object,extension} = located;
      const name = encoder.encode(String(index + 1).padStart(digits, '0') + '.' + extension);
      entries.push({row:source, index, name, size:object.size, etag:object.etag, offset});
      offset += 46 + name.length + object.size;
      directorySize += 46 + name.length;
    }
  }
  const length = offset + directorySize + 22;
  if (length >= zipLimit) return new Response('This wall exceeds the 4 GB ZIP limit.', {status: 413});

  const parts = zipParts(bucket, entries);
  return new Response(new ReadableStream({
    async pull(controller) {
      const result = await parts.next();
      if (result.done) controller.close();
      else controller.enqueue(result.value);
    },
    async cancel() { await parts.return(); },
  }), {headers: {
    'Content-Type': 'application/zip',
    'Content-Disposition': 'attachment; filename="memory-wall-' + key + '.zip"',
    'Cache-Control': 'private, no-store',
  }});
}
