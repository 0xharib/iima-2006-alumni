import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';
import {literaryActions} from '../lsd-submissions.mjs';

function desk(){
  const {sqlite,env:{DB:db}}=fixture();
  sqlite.exec("PRAGMA foreign_keys=ON; INSERT INTO literary_reviewers VALUES(1); UPDATE literary_access SET audience='members'");
  const sql=(q,...args)=>db.prepare(q).bind(...args);
  const one=(q,...args)=>sql(q,...args).first();
  const all=async(q,...args)=>(await sql(q,...args).all()).results;
  const send=(pathname,{me=2,editor=false,accessible=true,params}={})=>{
    const req=new Request('https://test.example'+pathname,params?{method:'POST',body:new URLSearchParams(params)}:{});
    return literaryActions({path:new URL(req.url).pathname,post:!!params,req,me,db,one,all,sql,editor,accessible,
      show:(_title,body)=>new Response(body),redirect:location=>new Response(null,{status:303,headers:{Location:location}}),
      missing:()=>new Response('Not found',{status:404}),invalid:message=>new Response(message,{status:400})});
  };
  return {sqlite,send};
}

test('queue protects pending writing; only a named reviewer can approve, and only into preview',async()=>{
  const {sqlite,send}=desk();
  assert.equal(await send('/lsd/bees-saal'),undefined);
  assert.equal((await send('/lsd/contribute',{accessible:false})).status,404);
  assert.equal((await send('/lsd/contribute',{accessible:false,params:{title:'No',body:'No',consent:'1'}})).status,404);
  assert.equal((await send('/lsd/contribute',{params:{title:'A memory',body:'Words'}})).status,400);
  assert.equal((await send('/lsd/contribute',{params:{title:'A memory',body:'x'.repeat(30001),consent:'1'}})).status,400);
  const post=await send('/lsd/contribute',{params:{title:'Campus <2006>',deck:'A few lines',body:'First\r\n \r\nSecond <p>newline\nkept</p>',consent:'1',author:1,slug:'overwrite'}});
  assert.equal(post.status,303);
  assert.equal(post.headers.get('location'),'/lsd/contribute?submitted=1');
  const row=sqlite.prepare('SELECT * FROM literary_submissions').get();
  assert.equal(row.author,2);
  assert.equal(row.state,'pending');
  assert.deepEqual(JSON.parse(row.body),['First','Second <p>newline\nkept</p>']);
  assert.equal(sqlite.prepare('SELECT count(*) n FROM literary_articles').get().n,0);

  assert.equal((await send('/lsd/review')).status,404);
  assert.equal((await send('/lsd/review?entry='+row.id)).status,404);
  assert.equal((await send('/lsd/review',{params:{entry:row.id,action:'approve'}})).status,404);
  const authorView=await (await send('/lsd/contribute?submitted=1')).text();
  assert.match(authorView,/Campus &lt;2006&gt;.*In review/);
  assert.doesNotMatch(authorView,/First|Second/);
  const detail=await (await send('/lsd/review?entry='+row.id,{me:1,editor:true})).text();
  assert.match(detail,/Campus &lt;2006&gt;/);
  assert.match(detail,/Second &lt;p&gt;newline\nkept&lt;\/p&gt;/);

  const approved=await send('/lsd/review',{me:1,editor:true,params:{entry:row.id,action:'approve'}});
  assert.equal(approved.status,303);
  const article=sqlite.prepare('SELECT * FROM literary_articles').get();
  assert.equal(article.author,2);
  assert.equal(article.published,0);
  assert.equal(sqlite.prepare('SELECT slug FROM literary_review_articles').get().slug,article.slug);
  assert.equal(sqlite.prepare('SELECT audience FROM literary_access').get().audience,'members');
  assert.equal(sqlite.prepare('SELECT state FROM literary_submissions').get().state,'accepted');
  assert.equal((await send('/lsd/review',{me:1,editor:true,params:{entry:row.id,action:'approve'}})).status,404);
  assert.equal(sqlite.prepare('SELECT count(*) n FROM literary_articles').get().n,1);
});

test('archive leaves no readable article',async()=>{
  const {sqlite,send}=desk();
  await send('/lsd/contribute',{params:{title:'A memory',body:'Words',consent:'1'}});
  const id=sqlite.prepare('SELECT id FROM literary_submissions').get().id;
  assert.equal((await send('/lsd/review',{me:1,editor:true,params:{entry:id,action:'archive'}})).status,303);
  assert.equal(sqlite.prepare('SELECT state FROM literary_submissions').get().state,'archived');
  assert.equal(sqlite.prepare('SELECT count(*) n FROM literary_articles').get().n,0);
});

function archive(sqlite){
  sqlite.exec(`
    INSERT INTO topics(id,title,kind,hidden) VALUES('secret-topic','Secret topic','event',1);
    INSERT INTO posts(id,author,topic,body,created,hidden) VALUES
      ('cover-open',2,NULL,'Placecom dinner',10,0),('cover-hidden',2,NULL,'Placecom hidden',11,1),
      ('cover-topic',2,'secret-topic','Placecom secret',12,0),('cover-excluded',2,NULL,'Placecom contact sheet',13,0);
    INSERT INTO uploads VALUES
      ('cover-ok',2,'ok','image/jpeg','ok','Plate at dinner','cover-open',10),
      ('cover-later',2,'later','image/jpeg','later','After dinner','cover-open',10),
      ('cover-orphan',2,'orphan','image/jpeg','orphan','Orphan','cover-open',10),
      ('cover-removed',2,'removed','image/jpeg','removed','Removed','cover-open',10),
      ('cover-movie',2,'mp4','video/mp4','video','Movie','cover-open',10),
      ('cover-notpub',2,'hidden','image/jpeg','hidden','Hidden','cover-hidden',10),
      ('cover-secret',2,'topic','image/jpeg','topic','Hidden topic','cover-topic',10),
      ('cover-contacts',2,'contacts','image/jpeg','contacts','Contact sheet','cover-excluded',10);
    INSERT INTO memory_albums VALUES
      ('cover-open','Placecom','cover-ok','["cover-ok","cover-later","cover-removed","cover-movie"]'),
      ('cover-excluded','Placecom Profile Pics','cover-contacts','["cover-contacts"]');
    INSERT INTO removed_album_photos VALUES('cover-removed',10);
  `);
}

test('cover picker takes only visible, in-album Memories photos and preserves restriction',async()=>{
  const {sqlite,send}=desk();
  archive(sqlite);
  const screen=await (await send('/lsd/contribute')).text();
  assert.match(screen,/Cover image/);
  assert.match(screen,/without AI/);
  assert.match(screen,/src="\/lsd\/cover-picker-js"/);
  for(const path of ['/lsd/cover-search','/lsd/cover-picker-js']){
    assert.equal((await send(path,{me:0})).status,404);
    assert.equal((await send(path,{me:2,accessible:false})).status,404);
    assert.equal((await send(path,{params:{}})).status,404);
  }
  const script=await send('/lsd/cover-picker-js');
  assert.equal(script.headers.get('content-type'),'text/javascript; charset=utf-8');
  const js=await script.text();
  assert.doesNotThrow(()=>new Function('document','fetch',js));
  const response=await send('/lsd/cover-search?q=placecom');
  assert.equal(response.headers.get('cache-control'),'private, no-store');
  assert.deepEqual((await response.json()).photos.map(p=>p.id),['cover-ok','cover-later']);
  assert.deepEqual((await (await send('/lsd/cover-search?q=plate+dinner')).json()).photos.map(p=>p.id),['cover-ok']);
  assert.deepEqual((await (await send('/lsd/cover-search?q=%27+or+1%3D1')).json()).photos,[]);
  for(const bad of ['cover-orphan','cover-removed','cover-movie','cover-notpub','cover-secret','cover-contacts','../../etc']){
    const rejected=await send('/lsd/contribute',{params:{title:'Should not write',body:'Words',consent:'1',cover:bad}});
    assert.equal(rejected.status,400,bad);
  }
  assert.equal(sqlite.prepare('SELECT count(*) n FROM literary_submissions').get().n,0);
});

test('review stores valid chosen cover first and safely falls back when removed',async()=>{
  const {sqlite,send}=desk();
  archive(sqlite);
  for(const [id,remove] of [['cover-ok',false],['cover-later',true]]){
    const posted=await send('/lsd/contribute',{params:{title:id,body:'Words',consent:'1',cover:id}});
    assert.equal(posted.status,303);
    const draft=sqlite.prepare('SELECT sub.id, c.photo FROM literary_submissions sub JOIN literary_submission_covers c ON c.submission=sub.id WHERE sub.title=?').get(id);
    assert.equal(draft.photo,id);
    const review=()=>send('/lsd/review?entry='+draft.id,{me:1,editor:true}).then(r=>r.text());
    assert.match(await review(),new RegExp('/media/post/'+id));
    if(remove){
      sqlite.prepare('INSERT INTO removed_album_photos VALUES(?,?)').run(id,11);
      assert.doesNotMatch(await review(),new RegExp('/media/post/'+id));
    }
    const result=await send('/lsd/review',{me:1,editor:true,params:{entry:draft.id,action:'approve'}});
    assert.equal(result.status,303);
    const story=sqlite.prepare('SELECT photos,published FROM literary_articles WHERE title=?').get(id);
    assert.deepEqual(JSON.parse(story.photos),remove?[]:[id]);
    assert.equal(story.published,0);
  }
});
