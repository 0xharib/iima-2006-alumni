import test from 'node:test';
import assert from 'node:assert/strict';
import {readOrientation,orientationTiff,jpegOrientation,pngOrientation} from '../image-orientation.mjs';
test('all eight EXIF orientations survive minimal privacy-safe reconstruction',()=>{
 for(let o=1;o<=8;o++){
  const t=orientationTiff(o);
  assert.equal(t.length,26);
  assert.equal(readOrientation(t),o);
  const j=jpegOrientation(o);
  assert.equal(j.length,36);
  assert.equal(readOrientation(j.subarray(10)),o);
  const p=pngOrientation(o);
  assert.equal(readOrientation(p.subarray(8,-4)),o);
 }
});
test('big endian and malformed EXIF',()=>{
 assert.equal(readOrientation(Uint8Array.of(77,77,0,42,0,0,0,8,0,1,1,18,0,3,0,0,0,1,0,6,0,0,0,0,0,0)),6);
 for(let n=0;n<22;n++)assert.equal(readOrientation(orientationTiff(6).slice(0,n)),1);
 assert.equal(readOrientation(orientationTiff(99)),1);
});
import {cleanPhoto} from '../image-orientation.mjs';
test('JPEG sanitizer keeps orientation but removes unrelated EXIF and comment bytes',()=>{
 const scan=Uint8Array.of(255,218,0,2,11,22,255,217);
 for(let o=1;o<=8;o++){
  const jpg=Uint8Array.of(255,216,...jpegOrientation(o),255,254,0,5,1,2,3,...scan);
  const clean=cleanPhoto(jpg);
  assert.equal(clean.type,'image/jpeg');
  assert.deepEqual(clean.bytes,Uint8Array.of(255,216,...(o===1?[]:jpegOrientation(o)),...scan));
 }
});
