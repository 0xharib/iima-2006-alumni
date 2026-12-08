import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';
import {storyMemoryPicker,literaryMemorySearch,literaryMemoryPickerScript} from '../lsd-memory-picker.mjs';

test('Memories search returns visible text posts and album covers only',async()=>{
  const {sqlite,env:{DB:db}}=fixture();
  sqlite.exec(`
    INSERT INTO topics(id,title,kind,hidden) VALUES('secret','Hidden event','event',1);
    INSERT INTO posts(id,author,topic,body,created,hidden) VALUES
      ('words',2,NULL,'Text-only Placecom memory',10,0),('album',2,NULL,'An evening',11,0),
      ('hidden',2,NULL,'Placecom hidden',12,1),('secretpost',2,'secret','Placecom secret',13,0),
      ('excluded',2,NULL,'Placecom contacts',14,0);
    INSERT INTO uploads VALUES
      ('thumbnail',2,'1','image/jpeg','1','At the reunion','album',8),
      ('removed',2,'2','image/jpeg','2','Removed caption','album',9),
      ('unlisted',2,'3','image/jpeg','3','Unlisted caption','album',10),
      ('contactthumb',2,'4','image/jpeg','4','','excluded',11);
    INSERT INTO memory_albums VALUES
      ('album','Placecom Dinner','removed','["thumbnail","removed"]'),
      ('excluded','Placecom Profile Pics','contactthumb','["contactthumb"]');
    INSERT INTO removed_album_photos VALUES('removed',12);
  `);
  const all=async(q,...args)=>(await db.prepare(q).bind(...args).all()).results;
  const find=async(q,additional={})=>literaryMemorySearch({
    req:new Request('https://test.example/lsd/memory-search?story=test&'+new URLSearchParams(q),additional.method?{method:additional.method}:{}),
    accessible:additional.accessible??true, all:additional.all??all
  });
  const inaccessible=await find({q:'placecom'},{accessible:false,all(){throw new Error('No query before access');}});
  assert.equal(inaccessible.status,404);
  assert.equal((await find({q:'placecom'},{method:'POST'})).status,404);
  const valid=await find({q:'placecom'});
  assert.equal(valid.headers.get('Cache-Control'),'private, no-store');
  assert.deepEqual(await valid.json(),{hasMore:false,memories:[
    {post:'album',title:'Placecom Dinner',kind:'Album',cover:'thumbnail'},
    {post:'words',title:'Text-only Placecom memory',kind:'Memory',cover:null}
  ]});
  const matched=await (await find({q:'at reunion'})).json();
  assert.deepEqual(matched.memories.map(x=>x.post),['album']);
  for(const q of ['Unlisted caption','Removed caption','" OR 1=1']){
    assert.deepEqual((await (await find({q})).json()).memories,[]);
  }
  const add=sqlite.prepare('INSERT INTO posts(id,author,body,created) VALUES(?,2,?,?)');
  for(let i=0;i<14;i++)add.run('night-'+i,'T-Nite '+i,i);
  const first=await (await find({q:'T-Nite'})).json();
  const second=await (await find({q:'T-Nite',page:'1'})).json();
  assert.equal(first.memories.length,12);assert.equal(first.hasMore,true);
  assert.equal(second.memories.length,2);assert.equal(second.hasMore,false);
  assert.equal(new Set([...first.memories,...second.memories].map(x=>x.post)).size,14);
});

test('server-rendered picker retains pasteable textarea and escapes title and story',()=>{
  const html=storyMemoryPicker([{post:'one',title:'Memory <test>',cover:'photo'},{post:'zero',title:'Text only'}],'slug-and-test');
  assert.match(html,/textarea name="memory_links"[^>]*>https:\/\/iima-class-of-2006\.in\/posts\/one\nhttps:\/\/iima-class-of-2006\.in\/posts\/zero<\/textarea>/);
  assert.match(html,/data-memory-controls hidden/);
  assert.match(html,/data-memory-id="one"/);
  assert.match(html,/Memory &lt;test&gt;/);
  assert.match(html,/src="\/lsd\/memory-picker-js\?story=slug-and-test"/);
  assert.doesNotMatch(storyMemoryPicker([{post:'../private'}],'a"b'),/data-memory-id=/);
  assert.match(storyMemoryPicker([],'a"b'),/story=a%22b/);
});

test('browser script searches in place, syncs Add/Remove and prevents repeats',async()=>{
  class Element {
    constructor(text=''){this.textContent=text;this.children=[];this.dataset={};this.events={};this.attributes={};}
    append(...children){for(const child of children){child.parent=this;this.children.push(child);}}
    replaceChildren(...children){this.children=[];this.append(...children);}
    addEventListener(name,fn){this.events[name]=fn;}
    setAttribute(name,value){this.attributes[name]=value;}
    remove(){this.parent.children=this.parent.children.filter(x=>x!==this);}
    querySelectorAll(){return this.children;}
    querySelector(){return this.children.at(-1);}
    focus(){this.focused=true;}
  }
  const sel={
    'textarea[name="memory_links"]':new Element(), '[data-memory-fallback]':new Element(),
    '[data-memory-selected]':new Element(), '[data-memory-empty]':new Element(),
    '[data-memory-controls]':new Element(), '[data-memory-query]':new Element(),
    '[data-memory-results]':new Element(), '[data-memory-status]':new Element(),
    '[data-memory-more]':new Element(), '[data-memory-search]':new Element()
  };
  const field=sel['textarea[name="memory_links"]'], selected=sel['[data-memory-selected]'];
  const existing=new Element();existing.dataset.memoryId='existing';existing.append(new Element('Remove'));selected.append(existing);
  field.value='https://iima-class-of-2006.in/posts/existing';
  const query=sel['[data-memory-query]'];query.value='Find this';
  const search=sel['[data-memory-search]'], results=sel['[data-memory-results]'];
  const response=literaryMemoryPickerScript();
  assert.equal(response.headers.get('Cache-Control'),'private, no-store');
  assert.equal(response.headers.get('Content-Type'),'text/javascript; charset=utf-8');
  const calls=[];
  const fetch=async url=>{
    calls.push(url);
    return {ok:true,json:async()=>({hasMore:false,memories:[{post:'fresh',title:'New memory',cover:null,kind:'Memory'}]})};
  };
  const doc={createElement:()=>new Element(),querySelectorAll:()=>[{dataset:{memoryStory:'draft-story'},querySelector:k=>sel[k]}]};
  new Function('document','fetch',await response.text())(doc,fetch);
  assert.equal(sel['[data-memory-controls]'].hidden,false);
  assert.equal(sel['[data-memory-fallback]'].hidden,true);
  await search.events.click();
  assert.equal(calls[0],'/lsd/memory-search?story=draft-story&q=Find+this&page=0');
  assert.equal(field.value,'https://iima-class-of-2006.in/posts/existing');
  const button=results.children[0].children[2];
  button.events.click();
  button.events.click();
  assert.equal(button.attributes['aria-disabled'],'true');
  assert.equal(field.value,'/posts/existing\n/posts/fresh');
  assert.equal(selected.children.length,2);
  existing.children[0].events.click();
  assert.equal(field.value,'/posts/fresh');
  selected.children[0].children[2].events.click();
  assert.equal(field.value,'');
  assert.equal(button.attributes['aria-disabled'],'false');
});
