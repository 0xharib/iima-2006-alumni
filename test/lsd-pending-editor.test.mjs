import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';
import {literaryPendingEditor} from '../lsd-pending-editor.mjs';

const id='11111111-1111-4111-8111-111111111111';
const slug='writing-'+id;
function setup(mode='reviewers') {
  const {sqlite,env:{DB:db}}=fixture();
  sqlite.prepare('UPDATE literary_access SET audience=?').run(mode);
  sqlite.exec(`
    INSERT INTO roster(id,name,nickname,dorm) VALUES(3,'Named reviewer','','');
    INSERT INTO members(id,role,invited) VALUES(3,'member',1);
    INSERT INTO literary_reviewers VALUES(3);
    INSERT INTO posts(id,author,body,created,hidden) VALUES
      ('archive',2,'Visible album',20,0),('memory-1',2,'Referenced Memory',21,0),('memory-2',2,'Another Memory',22,0),
      ('memory-hidden',2,'Unavailable Memory',23,1);
    INSERT INTO uploads VALUES('cover',2,'ok','image/jpeg','ok','Cover photo','archive',20);
    INSERT INTO memory_albums VALUES('archive','Campus album','cover','["cover"]');
  `);
  sqlite.prepare("INSERT INTO literary_submissions(id,author,title,deck,body,submitted) VALUES(?,2,'Original <piece>','A deck','[\"Draft copy.\"]',20)").run(id);
  sqlite.prepare("INSERT INTO literary_submission_covers VALUES(?, 'cover')").run(id);
  sqlite.prepare("INSERT INTO literary_submission_links VALUES(?, '[\"memory-1\",\"memory-hidden\"]')").run(id);
  const sql=(q,...args)=>db.prepare(q).bind(...args);
  const one=(q,...args)=>sql(q,...args).first();
  const all=async(q,...args)=>(await sql(q,...args).all()).results;
  const revision=()=>sqlite.prepare("SELECT revision FROM literary_pending_revisions WHERE submission=?").get(id)?.revision??'';
  const run=({me=3,action=null,fields,overrideDb}={})=>literaryPendingEditor({entry:id,action,me,
    fields:fields?new URLSearchParams(fields):null,db:overrideDb??db,one,all,sql,
    show:(_title,html)=>new Response(html),redirect:location=>new Response(null,{status:303,headers:{Location:location}}),
    missing:()=>new Response('Not found',{status:404}),invalid:msg=>new Response(msg,{status:400})});
  return {sqlite,db,run,revision};
}
const draft=(revision,extra={})=>({revision,title:'Edited title',deck:'Edited deck',body:'Final copy.\r\n\r\nSecond paragraph.\nHard wrap preserved.',memory_links:'/posts/memory-1',cover:'cover',...extra});

test('named reviewer can edit before publishing, without changing the byline or broader audience',async()=>{
  const {sqlite,run,revision}=setup();
  assert.equal((await run({me:1})).status,404); // site admin needs designation in reviewers mode
  assert.equal((await run({me:2})).status,404); // submitter is not an editor
  assert.equal((await run({me:2,action:'save',fields:draft('')})).status,404);
  const opened=await (await run()).text();
  assert.match(opened,/Original &lt;piece&gt;/);
  assert.match(opened,/Save changes/);
  assert.match(opened,/name="action" value="publish"/);
  assert.match(opened,/name="cover" value="cover"/);
  assert.match(opened,/data-memory-id="memory-1"/);
  assert.doesNotMatch(opened,/memory-hidden|private preview/i);
  const rejected=await run({action:'save',fields:draft('',{memory_links:'/posts/memory-hidden'})});
  assert.equal(rejected.status,400);
  assert.equal(revision(),'');
  const saved=await run({action:'save',fields:draft('',{author:'3',memory_links:'/posts/memory-2'})});
  assert.equal(saved.status,303);
  assert.match(saved.headers.get('location'),/&saved=1$/);
  const after=sqlite.prepare('SELECT author,state,title FROM literary_submissions WHERE id=?').get(id);
  assert.deepEqual(Array.from(Object.values(after)),[2,'pending','Edited title']);
  assert.equal(sqlite.prepare('SELECT count(*) n FROM literary_articles').get().n,0);
  assert.equal((await run({action:'publish',fields:draft('')})).status,409);
  const published=await run({action:'publish',fields:draft(revision(),{title:'Including last edit',memory_links:'/posts/memory-2\n/posts/memory-1',author:'1'})});
  assert.equal(published.status,303);
  const article=sqlite.prepare('SELECT * FROM literary_articles WHERE slug=?').get(slug);
  assert.equal(article.author,2);
  assert.equal(article.title,'Including last edit');
  assert.deepEqual(JSON.parse(article.body),['Final copy.','Second paragraph.\nHard wrap preserved.']);
  assert.deepEqual(JSON.parse(article.photos),[]);
  assert.equal(article.published,0);
  assert.equal(sqlite.prepare('SELECT slug FROM literary_review_articles').get().slug,slug);
  const meta=sqlite.prepare('SELECT links,cover FROM literary_story_metadata WHERE slug=?').get(slug);
  assert.equal(meta.cover,'cover');
  assert.deepEqual(JSON.parse(meta.links),['memory-2','memory-1']);
  assert.equal(sqlite.prepare('SELECT audience FROM literary_access').get().audience,'reviewers');
  assert.equal((await run({action:'publish',fields:draft(revision())})).status,404);
});

test('legacy approve keeps the original draft and restricts members-mode publishing to named editors',async()=>{
  const {sqlite,run}=setup('members');
  assert.equal((await run({me:1})).status,404);
  assert.equal((await run({me:1,action:'approve',fields:{entry:id,action:'approve'}})).status,404);
  sqlite.exec("INSERT INTO removed_album_photos VALUES('cover',30)");
  const result=await run({me:3,action:'approve',fields:{entry:id,action:'approve'}});
  assert.equal(result.status,303);
  const article=sqlite.prepare('SELECT * FROM literary_articles').get();
  assert.equal(article.author,2);
  assert.equal(article.title,'Original <piece>');
  assert.equal(article.published,1);
  assert.deepEqual(JSON.parse(article.photos),[]);
  assert.deepEqual(JSON.parse(sqlite.prepare('SELECT links FROM literary_story_metadata').get().links),['memory-1']);
});

test('atomic claim blocks stale edits that race after validation',async()=>{
  const {sqlite,db,run}=setup();
  const overrideDb={batch:(jobs)=>{
    sqlite.prepare('INSERT INTO literary_pending_revisions VALUES(?,?)').run(id,'first-edit');
    sqlite.prepare("UPDATE literary_submissions SET title='First editor wins' WHERE id=?").run(id);
    return db.batch(jobs);
  }};
  assert.equal((await run({action:'publish',fields:draft(''),overrideDb})).status,409);
  assert.equal(sqlite.prepare('SELECT title FROM literary_submissions').get().title,'First editor wins');
  assert.equal(sqlite.prepare('SELECT cover.photo FROM literary_submission_covers cover').get().photo,'cover');
  assert.equal(sqlite.prepare('SELECT count(*) n FROM literary_articles').get().n,0);
});
