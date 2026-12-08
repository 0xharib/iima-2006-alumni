import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';
import {literaryStoryEditor} from '../lsd-story-edit.mjs';

const slug='test-story',url='https://test.example/lsd/'+slug+'/edit';
function setup(){
  const {sqlite,env:{DB:db}}=fixture();
  sqlite.exec(`
    INSERT INTO roster VALUES(3,'Named editor','',''),(4,'Other member','','');
    INSERT INTO members(id,role,invited) VALUES(3,'member',1),(4,'member',1);
    INSERT INTO literary_reviewers VALUES(3);
    INSERT INTO literary_articles VALUES('test-story',2,'Original','First deck','Memoir','["A paragraph."]','["curated"]',1,0);
    INSERT INTO literary_review_articles VALUES('test-story');
    INSERT INTO posts(id,author,body,created,hidden) VALUES('open-memory',2,'Memory',1,0),('hidden-memory',2,'Private memory',1,1);
    INSERT INTO uploads(id,owner,object_key,type,digest,caption,post,created)
      VALUES('photo',2,'photo','image/jpeg','p','A cover','open-memory',1);
  `);
  const sql=(query,...args)=>db.prepare(query).bind(...args);
  const one=(query,...args)=>sql(query,...args).first();
  const all=async(query,...args)=>(await sql(query,...args).all()).results;
  const read=()=>sqlite.prepare(`SELECT a.*, m.links,m.cover AS coverId,m.revision
    FROM literary_articles a LEFT JOIN literary_story_metadata m USING(slug) WHERE a.slug=?`).get(slug);
  const edit=({me=2,article=read(),canEdit=true,changes,cover=null,linkedMemories}={})=>{
    const req=changes?new Request(url,{method:'POST',body:new URLSearchParams(changes)}):new Request(url);
    return literaryStoryEditor({req,post:!!changes,me,canEdit,db,one,all,sql,
      article:{...article,cover,linkedMemories,linkIds:JSON.parse(article.links??'[]')},
      show:(_title,body)=>new Response(body),redirect:location=>new Response(null,{status:303,headers:{location}}),
      missing:()=>new Response('Not found',{status:404}),invalid:message=>new Response(message,{status:400})});
  };
  const fields=(changes={})=>({revision:'',title:'New title',deck:'New deck',body:'First line.\n\nSecond line.',...changes});
  return {sqlite,read,edit,fields};
}

test('author edit persists writing, memory links and cover without republishing or changing attribution',async()=>{
  const {edit,read,fields}=setup();
  const form=await (await edit()).text();
  assert.match(form,/name="title"[^>]*value="Original"/);
  assert.match(form,/name="original_cover"[^>]*value=""/);
  assert.match(form,/name="memory_links"/);
  assert.match(form,/data-cover-story="test-story"/);
  const linked=await (await edit({linkedMemories:[{post:'open-memory',title:'A day in the dorm',cover:'photo'}]})).text();
  assert.match(linked,/data-lsd-memory-picker/);
  assert.match(linked,/data-memory-selected/);
  assert.match(linked,/memory-picker-js\?story=test-story/);
  assert.match(linked,/A day in the dorm/);
  assert.match(linked,/Remove/);
  const saved=await edit({changes:fields({cover:'photo',original_cover:'',memory_links:'https://iima-class-of-2006.in/posts/open-memory',author:'4',published:'1'})});
  assert.equal(saved.status,303);
  assert.equal(saved.headers.get('location'),'/lsd/test-story?edited=1');
  const row=read();
  assert.equal(row.author,2);
  assert.equal(row.published,0);
  assert.equal(row.title,'New title');
  assert.deepEqual(JSON.parse(row.body),['First line.','Second line.']);
  assert.deepEqual(JSON.parse(row.photos),['curated']);
  assert.deepEqual(JSON.parse(row.links),['open-memory']);
  assert.equal(row.coverId,'photo');
  assert.match(row.revision,/^[0-9a-f-]{36}$/);
  assert.equal((await edit({changes:fields({revision:row.revision,memory_links:''})})).status,303);
  assert.deepEqual(JSON.parse(read().links),[]);
  assert.equal(read().coverId,'photo');
});

test('preview write ACL permits the named reviewer, not a general admin or unrelated member',async()=>{
  const {edit,read,fields,sqlite}=setup();
  assert.equal((await edit({me:4,canEdit:false})).status,404);
  assert.equal((await edit({me:1,changes:fields()})).status,404);
  assert.equal((await edit({me:4,changes:fields()})).status,404);
  assert.equal(read().revision,null);
  assert.equal((await edit({me:3,changes:fields()})).status,303);
  sqlite.exec("UPDATE members SET suspended=1 WHERE id=2");
  assert.equal((await edit({me:2,changes:fields({revision:read().revision})})).status,404);
  sqlite.exec("DELETE FROM literary_review_articles WHERE slug='test-story'");
  assert.equal((await edit({me:3,changes:fields({revision:read().revision})})).status,404);
});

test('members mode permits only the author and named editors to edit, and only editors to delete',async()=>{
  const {edit,read,fields,sqlite}=setup();
  sqlite.exec("UPDATE literary_access SET audience='members'");
  assert.equal((await edit({me:1,changes:fields()})).status,404);
  sqlite.exec("UPDATE literary_articles SET published=1");
  assert.equal((await edit({me:1})).status,404);
  assert.equal((await edit({me:1,changes:fields({action:'delete-story'})})).status,404);
  assert.equal((await edit({me:1,changes:fields()})).status,404);
  assert.equal((await edit({me:4,changes:fields()})).status,404);
  assert.doesNotMatch(await (await edit({me:2})).text(),/Confirm delete story/);
  assert.equal((await edit({me:2,changes:fields({action:'delete-story'})})).status,404);
  assert.equal((await edit({me:2,changes:fields()})).status,303);
  assert.equal(read().published,1);
  assert.match(await (await edit({me:3})).text(),/Confirm delete story/);
  assert.equal((await edit({me:3,changes:fields({action:'delete-story',revision:read().revision})})).status,303);
  assert.equal(read().published,0);
});

test('stale claim is denied atomically even using a pre-race access snapshot',async()=>{
  const {edit,read,fields}=setup();
  const before=read();
  assert.equal((await edit({article:before,changes:fields({title:'First editor wins'})})).status,303);
  const conflict=await edit({article:before,changes:fields({title:'Stale editor',memory_links:'/posts/open-memory'})});
  assert.equal(conflict.status,409);
  assert.equal(read().title,'First editor wins');
  assert.equal(read().links,'[]');
});

test('invalid private memories and covers are rejected, and unchanged automatic covers remain inherited',async()=>{
  const {edit,read,fields}=setup();
  assert.equal((await edit({changes:fields({memory_links:'/posts/hidden-memory'})})).status,400);
  assert.equal((await edit({changes:fields({cover:'missing',original_cover:''})})).status,400);
  assert.equal(read().revision,null);
  const auto={id:'photo',title:'A cover'};
  assert.equal((await edit({cover:auto,changes:fields({cover:'photo',original_cover:'photo'})})).status,303);
  assert.equal(read().coverId,null);
  assert.equal((await edit({cover:auto,changes:fields({revision:read().revision,cover:'',original_cover:'photo'})})).status,303);
  assert.equal(read().coverId,'');
});
