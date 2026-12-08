import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';
import {literaryPhotos,literaryTopics} from '../lsd-related.mjs';

const setup=()=>{
  const {sqlite}=fixture();
  const all=(sql,...params)=>sqlite.prepare(sql).all(...params);
  const put=(id, title, {caption='',tag=false,hidden=0,topic=null,muted=false,removed=false,digest=id}={})=>{
    sqlite.prepare('INSERT INTO posts(id,author,topic,body,created,hidden) VALUES(?,1,?,?,0,?)').run(id,topic,title,hidden);
    sqlite.prepare('INSERT INTO uploads VALUES(?,1,?,\'image/jpeg\',?,?,?,0)').run(id,id,digest,caption,id);
    if(tag)sqlite.prepare("INSERT INTO photo_tags(post,media,kind,target,origin) VALUES(?,?,'person','2','manual')").run(id,'post/'+id);
    if(muted)sqlite.prepare('INSERT INTO muted_subjects(post) VALUES(?)').run(id);
    if(removed)sqlite.prepare('INSERT INTO removed_album_photos VALUES(?,0)').run(id);
  };
  return {sqlite,all,put};
};

test('related photos prioritize a real author tag and a named concept over generic archive or headline text',async()=>{
  const {sqlite,all,put}=setup();
  sqlite.exec("INSERT INTO topics(id,title,kind) VALUES('place','Placement Committee','Event')");
  put('topic-caption','On campus',{caption:'PlaceCom working late'});
  put('author-only','A recent portrait',{tag:true});
  put('both','Archive photo',{tag:true});
  sqlite.exec("INSERT INTO photo_tags(post,media,kind,target,origin) VALUES('both','post/both','topic','place','manual')");
  put('curated','Campus Life');
  put('article-noise','Teams taking ownership');
  const photos=await literaryPhotos(all,{author:2,title:'Doing the Thing Right',body:'I remember our time in Placecom ’06.',photos:'["curated"]'});
  assert.deepEqual(photos.map(p=>p.id),['both','topic-caption','curated']);
  assert.equal(photos[0].post,'both');
  assert.match(photos[1].caption,/PlaceCom/);
});

test('hidden posts, hidden topics, removed uploads and albums’ unlisted extras stay out',async()=>{
  const {sqlite,all,put}=setup();
  sqlite.exec("INSERT INTO topics(id,title,kind,hidden) VALUES('h','Hidden T-Nite','Event',1),('t','T-Nite','Event',0)");
  put('hidden','TNite 2004',{hidden:1,tag:true});
  put('topic-hidden','T-Nite 2005',{tag:true,topic:'h'});
  put('removed','T-Nite 2006',{removed:true,tag:true});
  put('muted','TNite as Tucchas',{muted:true,tag:true});
  put('cover','The recovered album',{tag:true,topic:'t'});
  sqlite.exec("INSERT INTO uploads VALUES('left-out',1,'left-out','image/jpeg','extra','T-Nite','cover',0)");
  sqlite.exec(`INSERT INTO memory_albums VALUES('cover','TNite as Tucchas','cover','["cover"]')`);
  const photos=await literaryPhotos(all,{author:2,title:'Our T-Nite Memories',body:[],photos:['hidden','topic-hidden','removed','left-out']});
  assert.deepEqual(photos.map(p=>p.id),['cover','muted']);
});

test('curated photos work with no subject matches and hide exact duplicate media',async()=>{
  const {all,put}=setup();
  put('b','Campus Life',{digest:'same'});
  put('a','Campus Life',{digest:'same'});
  put('unrelated','Completely unrelated');
  const article={author:1,title:'A Memory',body:'We sat together.',photos:'["b","a","invalid"]'};
  assert.deepEqual((await literaryPhotos(all,article)).map(p=>p.id),['b']);
  assert.deepEqual(await literaryPhotos(all,article,{limit:0}),[]);
});

test('album diversity keeps a strong lead, then includes other relevant memories before repeating more from one album',async()=>{
  const {sqlite,all,put}=setup();
  put('album','Placecom 2006',{tag:true});
  for(let i=1;i<=5;i++)sqlite.prepare("INSERT INTO uploads VALUES(?,1,?,'image/jpeg',?,'','album',0)").run('album'+i,'album'+i,'album'+i);
  sqlite.exec(`INSERT INTO memory_albums VALUES('album','Placecom 2006','album','["album","album1","album2","album3","album4","album5"]')`);
  put('different','One day with Placecom');
  const photos=await literaryPhotos(all,{author:2,title:'Placecom',body:[],photos:[]},{limit:4});
  assert.equal(photos[0].id,'album');
  assert.equal(photos[2].id,'different');
  assert.equal(photos.length,4);
});

test('known terms handle punctuation and do not match inside generic words',()=>{
  assert.deepEqual(literaryTopics({title:'Bees Saal Baad or Bees Saal Bad?',body:'What we took from messages and the friendship.'}),[]);
  const terms=new Map(literaryTopics({title:'T‑Nite memories',body:'A little about the placement days and Dorm 2.'}));
  assert.equal(terms.get('tnite'),10);
  assert.equal(terms.get('placecom'),6);
  assert.equal(terms.get('d2'),5);
});

test('a relevant self-submitted and individually tagged photo beats relevant photos submitted by others',async()=>{
  const {all,sqlite,put}=setup();
  put('other-tagged','Placement committee',{tag:true,caption:'Placement day'});
  put('own-tagged','Placecom',{tag:true});
  put('own-curated','Dorm 10 group photo',{tag:true});
  put('own-irrelevant','A recent portrait',{tag:true});
  put('own-untagged','Placecom',{caption:'Placement day'});
  sqlite.exec("UPDATE posts SET author=2 WHERE id LIKE 'own-%'");
  // Shown submitting author is the post author, not the internal uploader account.
  sqlite.exec("UPDATE uploads SET owner=2 WHERE id='other-tagged'");
  const article={author:2,title:'Placecom',body:['What we remember from placements.'],photos:['own-curated']};
  const result=await literaryPhotos(all,article);
  assert.deepEqual(result.map(p=>p.id),['own-tagged','own-curated','other-tagged','own-untagged']);
});

test('excluding a Memories post is scoped to one article and overrides curated picks',async()=>{
  const {all,put}=setup();
  put('main','Placecom 2006',{tag:true});
  put('other','Placement Day');
  const story={author:2,title:'Placecom',body:[],photos:['main']};
  const result=await literaryPhotos(all,{...story,excludedPosts:'["main"]'});
  assert.deepEqual(result.map(p=>p.id),['other']);
  assert.deepEqual((await literaryPhotos(all,story)).map(p=>p.id),['main','other']);
});
