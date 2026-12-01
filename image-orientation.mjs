// Keep only the TIFF orientation tag, never GPS, camera or other EXIF data.
export function readOrientation(tiff) {
  if(tiff.length<8)return 1;
  const v=new DataView(tiff.buffer,tiff.byteOffset,tiff.byteLength);
  const little=tiff[0]===73&&tiff[1]===73;
  if(!little&&!(tiff[0]===77&&tiff[1]===77))return 1;
  if(v.getUint16(2,little)!==42)return 1;
  const start=v.getUint32(4,little);
  if(start<8||start+2>tiff.length)return 1;
  const n=v.getUint16(start,little);
  if(start+2+n*12>tiff.length)return 1;
  for(let i=0;i<n;i++){
    const p=start+2+i*12;
    if(v.getUint16(p,little)===274&&v.getUint16(p+2,little)===3&&v.getUint32(p+4,little)===1){
      const o=v.getUint16(p+8,little);
      return o>=1&&o<=8?o:1;
    }
  }
  return 1;
}
export function orientationTiff(o){
  return Uint8Array.of(73,73,42,0,8,0,0,0,1,0,18,1,3,0,1,0,0,0,o,0,0,0,0,0,0,0);
}
export function jpegOrientation(o){
  const t=orientationTiff(o);
  return Uint8Array.of(255,225,0,t.length+8,69,120,105,102,0,0,...t);
}
export function pngOrientation(o){
  const t=orientationTiff(o),chunk=new Uint8Array(t.length+12),v=new DataView(chunk.buffer);
  v.setUint32(0,t.length);chunk.set([101,88,73,102],4);chunk.set(t,8);
  let crc=0xffffffff;
  for(const byte of chunk.subarray(4,8+t.length)){
    crc^=byte;
    for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  v.setUint32(8+t.length,(crc^0xffffffff)>>>0);return chunk;
}


export function cleanPhoto(bytes) {
  if (bytes[0]===255 && bytes[1]===216) {
    const parts=[bytes.subarray(0,2)];
    let offset=2, orientation=1;
    while (offset+4<=bytes.length && bytes[offset]===255) {
      const marker=bytes[offset+1];
      if (marker===218 && bytes.at(-2)===255 && bytes.at(-1)===217) {
        if(orientation!==1) parts.splice(1,0,jpegOrientation(orientation));
        parts.push(bytes.subarray(offset));
        return {bytes:joinBytes(parts),type:'image/jpeg'};
      }
      const length=bytes[offset+2]*256+bytes[offset+3];
      if (length<2||offset+2+length>bytes.length) return null;
      if(marker===225&&length>=8&&[69,120,105,102,0,0].every((b,i)=>bytes[offset+4+i]===b)) {
        const found=readOrientation(bytes.subarray(offset+10,offset+2+length));
        if(orientation===1)orientation=found;
      }
      if (!(marker>=225&&marker<=239)&&marker!==254) parts.push(bytes.subarray(offset,offset+2+length));
      offset+=2+length;
    }
  }
  if ([137,80,78,71,13,10,26,10].every((byte,index)=>bytes[index]===byte)) {
    const parts=[bytes.subarray(0,8)], view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    let orientation=1;
    for (let offset=8;offset+12<=bytes.length;) {
      const size=view.getUint32(offset), end=offset+size+12;
      if (end>bytes.length) return null;
      const type=String.fromCharCode(...bytes.subarray(offset+4,offset+8));
      if(type==='eXIf'&&orientation===1)orientation=readOrientation(bytes.subarray(offset+8,end-4));
      if (['IHDR','PLTE','IDAT','IEND','tRNS'].includes(type)) parts.push(bytes.subarray(offset,end));
      if (type==='IEND') {if(orientation!==1)parts.splice(2,0,pngOrientation(orientation));return {bytes:joinBytes(parts),type:'image/png'};}
      offset=end;
    }
  }
  return null;
}
function joinBytes(parts) {
  const joined = new Uint8Array(parts.reduce((size,part)=>size+part.length,0));
  let offset=0;
  for (const part of parts) {joined.set(part,offset);offset+=part.length;}
  return joined;
}

