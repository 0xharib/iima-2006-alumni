// Only stream a video after the caller has checked its parent Memory's visibility.
export async function serveMemoryVideo(req,bucket,row){
  const headers=new Headers({'Content-Type':'video/mp4','Accept-Ranges':'bytes','Cache-Control':'private, no-store',
    'X-Content-Type-Options':'nosniff','Vary':'Cookie'});
  const total=row.byte_length;
  const requested=req.method==='GET'?req.headers.get('Range'):null;
  let offset=0,length=total;
  if(requested!==null){
    const range=/^bytes=(\d*)-(\d*)$/i.exec(requested);
    const invalid=()=>{headers.set('Content-Range',`bytes */${total}`);return new Response(null,{status:416,headers});};
    if(!range||(!range[1]&&!range[2]))return invalid();
    if(range[1]){
      offset=Number(range[1]);
      const end=range[2]?Math.min(Number(range[2]),total-1):total-1;
      if(!Number.isSafeInteger(offset)||offset>=total||end<offset)return invalid();
      length=end-offset+1;
    }else{
      length=Math.min(Number(range[2]),total);
      if(length===0)return invalid();
      offset=total-length;
    }
    headers.set('Content-Range',`bytes ${offset}-${offset+length-1}/${total}`);
  }
  const head=req.method==='HEAD';
  const obj=head?await bucket.head(row.object_key):await bucket.get(row.object_key,requested?{range:{offset,length}}:undefined);
  if(!obj)return new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}});
  headers.set('Content-Length',String(length));
  return new Response(head?null:obj.body,{status:requested?206:200,headers});
}
