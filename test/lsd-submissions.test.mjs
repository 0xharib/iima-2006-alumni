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
