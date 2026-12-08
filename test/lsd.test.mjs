import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,body} from './fixture.mjs';

test('LSD home entry, hub, manuscripts, authors and archive honor existing visibility',async()=>{
  const {sqlite,call,session}=fixture();
  const user=await session(1,'c0ffee');
  const author=await session(2,'beaded');
  sqlite.exec("INSERT INTO roster VALUES(3,'Another Admin','',''); INSERT INTO members(id,role,invited) VALUES(3,'admin',1); INSERT INTO literary_reviewers VALUES(1);");
  const otherAdmin=await session(3,'faded');
  assert.doesNotMatch(await body(await call('/',user)),/Read the journal/);
  assert.equal((await call('/lsd',user)).status,404);
  const add=sqlite.prepare('INSERT INTO literary_articles VALUES(?,?,?,?,?,?,?,?,?)');
  add.run('first',2,'Old Buildings & New Stories','Time on campus','Reunion essay',JSON.stringify(['Here is the opening.','Line one.\nLine two.','<script>not markup</script>']),JSON.stringify(['excluded-cover','old-campus','hidden-photo','deleted-photo','bad-topic-photo']),1,0);
  add.run('second',1,'Team stories','A memory','Campus life',JSON.stringify(['Text two.']),JSON.stringify([]),2,0);
  add.run('draft',2,'Unlisted issue','','Unpublished',JSON.stringify(['Private.']),JSON.stringify([]),3,0);
  sqlite.exec(`
    INSERT INTO literary_review_articles VALUES('first'),('second');
    INSERT INTO posts(id,author,body,created,hidden) VALUES('p1',2,'Archive',0,0),('p2',2,'Hidden',0,1),('p3',2,'Deleted',0,0),('p4',2,'Topic',0,0),('p5',2,'Placement headshots',0,0);
    INSERT INTO topics(id,title,kind,hidden) VALUES('hidden-topic','Hidden topic','Event',1);
    UPDATE posts SET topic='hidden-topic' WHERE id='p4';
    INSERT INTO uploads VALUES('old-campus',2,'old','image/jpeg','01','A campus photograph','p1',0),
      ('hidden-photo',2,'hide','image/jpeg','02','','p2',0),('deleted-photo',2,'removed','image/jpeg','03','','p3',0),
      ('bad-topic-photo',2,'topic','image/jpeg','04','','p4',0),('excluded-cover',2,'headshots','image/jpeg','05','','p5',0);
    INSERT INTO removed_album_photos VALUES('deleted-photo',0);
    INSERT INTO memory_albums VALUES('p1','Campus Life','old-campus','["old-campus"]'),('p5','Placecom Profile Pics','excluded-cover','["excluded-cover"]');
  `);
  const guest=await call('/lsd/first');
  assert.equal(guest.status,303);
  assert.match(guest.headers.get('location'),/^\/signin\?next=/);
  assert.doesNotMatch(await body(await call('/')),/Read the journal|Here is the opening/);
  const home=await body(await call('/',user));
  assert.match(home,/href="\/lsd" class="lsd-action">Read the journal/);
  assert.match(home,/The reunion issue[\s\S]*Literary Symposium Desk[\s\S]*Stories from campus, told twenty years later\./);
  assert.match(home,/lsd-ink-scroll[\s\S]*lsd-ink-quill/);
  const hub=await body(await call('/lsd',user));
  assert.match(hub,/Literary Symposium Desk/);
  assert.match(hub,/Old Buildings &amp; New Stories/);
  assert.match(hub,/\/media\/post\/old-campus/);
  assert.doesNotMatch(hub,/\/media\/post\/excluded-cover/);
  assert.match(hub,/href="\/people\/2"/);
  assert.doesNotMatch(hub,/Unlisted issue|Here is the opening/);
  assert.match(hub,/href="\/lsd\/contribute"/);
  assert.match(hub,/class="lsd-submit-link lsd-editors-button" href="\/lsd\/review">Editors Area/);
  assert.match(hub,/Only one rule: no AI/);
  assert.match(hub,/Read by 0 Alums/);
  assert.match(await body(await call('/lsd/first/edit',user)),/By <a href="\/people\/2" rel="author">Test Classmate<\/a>/);
  const tally=()=>sqlite.prepare("SELECT count(*) AS n FROM literary_reads WHERE slug='first'").get().n;
  assert.equal((await call('/lsd/first',user,null,{'Sec-Purpose':'prefetch'})).status,200);
  assert.equal(tally(),0);
  const story=await call('/lsd/first',user);
  assert.equal(tally(),1);
  assert.equal(story.status,200);
  assert.match(story.headers.get('cache-control'),/private, no-store/);
  const article=await body(story);
  assert.match(article,/rel="author" href="\/people\/2"/);
  assert.match(article,/1 Reader\b/);
  assert.match(await body(await call('/lsd/first',user)),/1 Reader\b/);
  assert.equal(tally(),1);
  assert.match(await body(await call('/lsd',user)),/Read by 1 Alum<\//);
  assert.match(article,/Here is the opening[\s\S]*Line one\.\nLine two\./);
  assert.match(article,/&lt;script&gt;not markup&lt;\/script&gt;/);
  assert.match(article,/Related memories[\s\S]*\/media\/post\/old-campus[\s\S]*Campus Life/);
  assert.doesNotMatch(article,/\/media\/post\/(hidden-photo|deleted-photo|bad-topic-photo|excluded-cover)/);
  assert.match(article,/href="\/lsd\/second"/);
  assert.match(await body(await call('/posts/p5',user)),/Placecom Profile Pics/);
  assert.match(await body(await call('/people/2',user)),/lsd-profile[\s\S]*href="\/lsd\/first"/);
  assert.equal((await call('/lsd/draft',user)).status,404);
  assert.equal((await call('/lsd/absent',user)).status,404);
  assert.equal((await call('/lsd/first',user,{x:'y'})).status,404);
  for(const blocked of [author,otherAdmin]){
    assert.doesNotMatch(await body(await call('/',blocked)),/Read the journal/);
    assert.equal((await call('/lsd',blocked)).status,404);
    assert.equal((await call('/lsd/second',blocked)).status,404);
    assert.equal((await call('/lsd/second/edit',blocked)).status,404);
    assert.equal((await call('/lsd/contribute',blocked)).status,404);
    assert.equal((await call('/lsd/review',blocked)).status,404);
    assert.equal((await call('/lsd/cover-search?q=Placecom',blocked)).status,404);
    if(blocked===otherAdmin)assert.doesNotMatch(await body(await call('/people/2',blocked)),/href="\/lsd\/first"/);
  }
  assert.equal((await call('/lsd/first',otherAdmin)).status,404);
  assert.equal((await call('/lsd/first/edit',otherAdmin)).status,404);
  const own=await body(await call('/lsd/first',author,null,{'Sec-Purpose':'prefetch'}));
  assert.match(own,/href="\/lsd\/first\/edit">Edit Story/);
  assert.equal((await call('/lsd/cover-picker-js?story=first',author)).status,200);
  assert.equal((await call('/lsd/cover-picker-js?story=second',author)).status,404);
  const scopedCovers=await call('/lsd/cover-search?story=first&q=Campus',author);
  assert.equal(scopedCovers.status,200);
  assert.ok((await scopedCovers.json()).photos.some(p=>p.id==='old-campus'));
  assert.equal((await call('/lsd/memory-search?story=first&q=Campus',otherAdmin)).status,404);
  assert.doesNotMatch(own,/href="\/lsd\/second"|All pieces/);
  assert.match(await body(await call('/people/2',author)),/href="\/lsd\/first"/);
  assert.equal(tally(),1);
  sqlite.exec("INSERT INTO literary_reviewers VALUES(2)");
  assert.match(await body(await call('/lsd/first',author)),/2 Readers/);
  assert.equal(tally(),2);
  sqlite.exec("UPDATE literary_access SET audience='members' WHERE id=1");
  assert.equal((await call('/lsd/first',otherAdmin)).status,404);
  sqlite.exec("UPDATE literary_articles SET published=1 WHERE slug='first'");
  assert.match(await body(await call('/lsd/first',otherAdmin)),/Here is the opening/);
  assert.equal((await call('/lsd/draft',otherAdmin)).status,404);

});

test('submission through the site stays private until editor approval and then enters review only',async()=>{
  const {sqlite,call,session}=fixture();
  sqlite.exec("INSERT INTO literary_reviewers VALUES(1),(2)");
  const [editor,writer]=await Promise.all([session(1,'caa1'),session(2,'caa2')]);
  const formPage=await body(await call('/lsd/contribute',writer));
  assert.match(formPage,/Contribute your writing/);
  assert.doesNotMatch(formPage,/Only one rule: no AI/);
  assert.doesNotMatch(formPage,/name="consent"|type="checkbox"/);
  const saved=await call('/lsd/contribute',writer,{
    title:'The old courtyard',deck:'An afternoon on campus',body:'We walked slowly across campus.',author:'1'
  });
  assert.equal(saved.status,303);
  const row=sqlite.prepare('SELECT id,author,state FROM literary_submissions').get();
  assert.equal(row.author,2);
  assert.equal(row.state,'pending');
  assert.equal((await call('/lsd/writing-'+row.id,writer)).status,404);
  const review=await body(await call('/lsd/review?entry='+row.id,editor));
  assert.match(review,/The old courtyard/);
  assert.match(review,/value="save"[^>]*>Save changes/);
  assert.match(review,/value="publish"[^>]*>Publish/);
  assert.match(review,/data-lsd-cover/);
  assert.match(review,/data-lsd-memory-picker/);
  assert.doesNotMatch(review,/private preview/i);
  const edited={entry:row.id,action:'save',revision:'',title:'The courtyard',body:'We walked back across campus.',deck:'An afternoon'};
  assert.equal((await call('/lsd/review',editor,edited)).status,303);
  assert.equal((await call('/lsd/writing-'+row.id,writer)).status,404);
  const rev=sqlite.prepare('SELECT revision FROM literary_pending_revisions WHERE submission=?').get(row.id).revision;
  assert.equal((await call('/lsd/review',editor,{...edited,action:'publish',revision:rev,body:'We walked back to the old courtyard.'})).status,303);
  const story=await body(await call('/lsd/writing-'+row.id,writer));
  assert.match(story,/We walked back to the old courtyard/);
  assert.match(story,/href="\/people\/2"/);
  const article=sqlite.prepare('SELECT published FROM literary_articles').get();
  assert.equal(article.published,0);
});


test('an original author edits an approved story without broadening issue access',async()=>{
  const {sqlite,call,session}=fixture();
  const author=await session(2,'987eed');
  const admin=await session(1,'456eab');
  sqlite.exec(`
    INSERT INTO posts(id,author,body,created,hidden) VALUES('editorial-linked',2,'Christmas on campus',0,0);
    INSERT INTO literary_articles VALUES('solo',2,'An old title','','Essay','["Original"]','[]',1,0);
    INSERT INTO literary_review_articles VALUES('solo');
  `);
  assert.equal((await call('/lsd',author)).status,404);
  assert.equal((await call('/lsd/solo/edit',admin)).status,404);
  await body(await call('/lsd/solo/edit',author));
  const saved=await call('/lsd/solo/edit',author,{revision:'',title:'A new title',body:'The revised memory.',
    memory_links:'/posts/editorial-linked',cover:'',original_cover:''});
  assert.equal(saved.status,303);
  const story=await body(await call('/lsd/solo',author));
  assert.match(story,/A new title/);
  assert.match(story,/data-post="editorial-linked"[\s\S]*memory-quote">Christmas on campus/);
  const updatedForm=await body(await call('/lsd/solo/edit',author));
  assert.match(updatedForm,/By <a href="\/people\/2" rel="author">Test Classmate<\/a>/);
  assert.match(updatedForm,/Christmas on campus/);
  assert.match(updatedForm,/Remove/);
  const scopedMemories=await call('/lsd/memory-search?story=solo&q=Christmas',author);
  assert.equal(scopedMemories.status,200);
  assert.match(await scopedMemories.text(),/editorial-linked/);
  assert.equal((await call('/lsd/memory-search?story=solo&q=Christmas',admin)).status,404);
  assert.equal(sqlite.prepare("SELECT published FROM literary_articles WHERE slug='solo'").get().published,0);
  assert.equal((await call('/lsd/solo/edit',author,{revision:'',title:'Overwrite',body:'No'})).status,409);
});

test('linked story memories reuse the feed cards for albums, photos with text, and text posts',async()=>{
  const {sqlite,call,session}=fixture();
  const user=await session(1,'baab');
  sqlite.exec(`
    INSERT INTO literary_reviewers VALUES(1);
    INSERT INTO literary_articles VALUES('card-layout',2,'A story','','Essay','["Body"]','["img1"]',1,0);
    INSERT INTO literary_review_articles VALUES('card-layout');
    INSERT INTO posts(id,author,body,created,hidden) VALUES
      ('album',2,'From the archive',0,0),('single',2,'Photo and a caption',0,0),
      ('writing',2,'A memory in words',0,0),('hidden',2,'Do not show this',0,1),
      ('contact',2,'Another contact sheet',0,0);
    INSERT INTO uploads VALUES
      ('img1',2,'o1','image/jpeg','01','','album',0),('img2',2,'o2','image/jpeg','02','','album',0),
      ('img3',2,'o3','image/jpeg','03','','album',0),('img4',2,'o4','image/jpeg','04','','album',0),
      ('single-photo',2,'o5','image/jpeg','05','','single',0);
    INSERT INTO memory_albums VALUES('album','Placecom','img1','["img1","img2","img3","img4"]'),
      ('contact','Placecom Profile Pics','contact-cover','[]');
    INSERT INTO literary_story_metadata(slug,cover,links,revision)
      VALUES('card-layout',NULL,'["writing","album","single","hidden","contact"]','r1');
  `);
  const story=await body(await call('/lsd/card-layout',user));
  assert.match(story,/Linked memories[\s\S]*memory-collage[\s\S]*data-post="writing"[\s\S]*data-post="album"[\s\S]*data-post="single"/);
  assert.match(story,/href="\/posts\/album" aria-label="Open Placecom, 4 photos"/);
  assert.match(story,/album-more"><strong>\+1/);
  assert.match(story,/memory-caption">Photo and a caption/);
  assert.match(story,/memory-quote">A memory in words/);
  assert.match(story,/data-dialog-content/);
  assert.doesNotMatch(story,/Related memories|Do not show this|Another contact sheet/);
});

test('Rejoy search matches the same author and tags as Memories; link one album photo without the rest',async()=>{
  const {sqlite,call,session}=fixture();
  const editor=await session(1,'d0d0');
  sqlite.exec(`
    INSERT INTO roster VALUES(3,'B. R. Rejoy Kurup','D3','Odie');
    INSERT INTO literary_reviewers VALUES(1);
    INSERT INTO literary_articles VALUES('ode',3,'Ode','','Poetry','["My poem"]','[]',1,0);
    INSERT INTO literary_review_articles VALUES('ode');
    INSERT INTO posts(id,author,body,created,hidden) VALUES
      ('by-rejoy',3,'Dorm reunion',3,0),('rejoy-tag',2,'Class party',2,0),('photo-only',2,'Another album',1,0),('hidden-attic',3,'Hidden',4,1);
    INSERT INTO memory_about VALUES('rejoy-tag','person','3');
    INSERT INTO uploads VALUES
      ('cover',3,'o1','image/jpeg','01','','by-rejoy',0),
      ('chosen',3,'o2','image/jpeg','02','The chosen photo','by-rejoy',0),
      ('tag-image',2,'o3','image/jpeg','03','','rejoy-tag',0),
      ('unlisted',3,'o4','image/jpeg','04','','by-rejoy',0),
      ('photo-tagged',2,'o5','image/jpeg','05','','photo-only',0),
      ('photo-untagged',2,'o6','image/jpeg','06','','photo-only',0);
    INSERT INTO photo_tags(post,media,kind,target) VALUES('photo-only','post/photo-tagged','person','3');
    INSERT INTO memory_albums VALUES('by-rejoy','Dorm reunion','cover','["cover","chosen"]'),
      ('photo-only','Another album','photo-untagged','["photo-untagged","photo-tagged"]');
  `);
  const feed=await body(await call('/memories?q=rejoy',editor));
  assert.match(feed,/data-post="by-rejoy"/);
  assert.match(feed,/data-post="rejoy-tag"/);
  const picks=await (await call('/lsd/cover-search?q=rejoy&story=ode',editor)).json();
  assert.deepEqual(new Set(picks.photos.map(x=>x.id)),new Set(['cover','chosen','tag-image','photo-tagged']));
  const memories=await (await call('/lsd/memory-search?q=rejoy&story=ode',editor)).json();
  assert.deepEqual(memories.memories.map(x=>x.post),['by-rejoy','rejoy-tag','photo-only']);
  const photos=await (await call('/lsd/memory-search?album=by-rejoy&story=ode',editor)).json();
  assert.deepEqual(photos.photos.map(x=>x.ref),['by-rejoy~cover','by-rejoy~chosen']);
  const onePhoto={title:'Ode',body:'My poem',revision:'',cover:'',original_cover:'',
    memory_links:'/posts/by-rejoy#photo-post-chosen'};
  for(const link of ['/posts/by-rejoy#photo-post-tag-image','/posts/by-rejoy#photo-post-unlisted']){
    assert.equal((await call('/lsd/ode/edit',editor,{...onePhoto,memory_links:link})).status,400);
  }
  assert.equal((await call('/lsd/ode/edit',editor,onePhoto)).status,303);
  const edit=await body(await call('/lsd/ode/edit',editor));
  assert.match(edit,/data-memory-id="by-rejoy~chosen"[\s\S]*The chosen photo/);
  const story=await body(await call('/lsd/ode',editor));
  assert.match(story,/Linked memories[\s\S]*\/media\/post\/chosen/);
  assert.match(story,/href="\/posts\/by-rejoy#photo-post-chosen"/);
  assert.doesNotMatch(story,/\/media\/post\/cover|Related memories|album-collage/);
  sqlite.exec("INSERT INTO removed_album_photos VALUES('chosen',15)");
  assert.doesNotMatch(await body(await call('/lsd/ode',editor)),/Linked memories|\/media\/post\/chosen/);
});

test('an LSD editor can queue an offline piece for a classmate, with the original byline',async()=>{
  const {sqlite,call,session}=fixture();
  sqlite.exec(`
    INSERT INTO roster VALUES(3,'Offline Writer','D3','Poet'),(4,'Suspended Writer','D4',''),(5,'Unregistered Writer','D5','');
    INSERT INTO members(id,role,invited,suspended) VALUES(3,'member',1,0),(4,'member',1,1);
    INSERT INTO literary_reviewers VALUES(2);
    INSERT INTO posts(id,author,body,created) VALUES('offline-memory',3,'An archive image',1);
    INSERT INTO uploads VALUES('offline-cover',3,'offline','image/jpeg','01','Cover','offline-memory',0);
  `);
  const [siteAdmin,editor,author]=await Promise.all([session(1,'aaa1'),session(2,'aaa2'),session(3,'aaa3')]);
  const url='/lsd/review?add=offline';
  assert.match(await body(await call('/lsd/review',editor)),/Add offline submission/);
  const form=await body(await call(url,editor));
  assert.match(form,/name="author" required/);
  assert.match(form,/Offline Writer \(Poet\)/);
  assert.match(form,/Unregistered Writer/);
  assert.doesNotMatch(form,/Suspended Writer/);
  assert.doesNotMatch(form,/name="consent"|type="checkbox"/);
  assert.equal((await call(url,siteAdmin)).status,404);
  assert.equal((await call(url,author)).status,404);
  assert.equal((await call('/lsd/review?offline-author-js=1',author)).status,404);
  const data={action:'create-offline',author:'3',title:'An offline essay',body:'First line.\nSecond line.\n\nSecond paragraph.',
    cover:'offline-cover',memory_links:'/posts/offline-memory'};
  for(const viewer of [siteAdmin,author]){
    assert.equal((await call('/lsd/review',viewer,data)).status,404);
  }
  assert.equal((await call('/lsd/review',editor,{...data,author:'4'})).status,400);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM literary_submissions').get().n,0);
  const response=await call('/lsd/review',editor,data);
  assert.equal(response.status,303);
  const row=sqlite.prepare('SELECT id,author,state,body FROM literary_submissions').get();
  assert.equal(row.author,3);
  assert.equal(row.state,'pending');
  assert.deepEqual(JSON.parse(row.body),['First line.\nSecond line.','Second paragraph.']);
  assert.equal(sqlite.prepare('SELECT entered_by FROM literary_offline_intake').get().entered_by,2);
  const draft=await body(await call(response.headers.get('Location'),editor));
  assert.match(draft,/By Offline Writer/);
  assert.match(draft,/Offline submission added\.[\s\S]*Entered offline by Test Classmate/);
  assert.match(draft,/name="cover" value="offline-cover"/);
  assert.match(draft,/data-memory-id="offline-memory"/);
  const story='/lsd/writing-'+row.id;
  assert.equal((await call(story,editor)).status,404);
  const queue=await body(await call('/lsd/review',editor));
  assert.match(queue,/Articles pending review or publish[\s\S]*An offline essay[\s\S]*by Offline Writer[\s\S]*Not published/);
  const published=await call('/lsd/review',editor,{action:'approve',entry:row.id});
  assert.equal(published.status,303);
  const content=await body(await call(story,editor));
  assert.match(content,/rel="author" href="\/people\/3"[\s\S]*Offline Writer/);
  assert.doesNotMatch(content,/Entered offline by/);
  assert.equal((await call(story,siteAdmin)).status,404);
  assert.equal(sqlite.prepare('SELECT published FROM literary_articles').get().published,0);
  assert.equal((await call('/lsd/review',editor,{...data,author:'5',title:'Author not signed up'})).status,303);
  assert.equal(sqlite.prepare("SELECT author FROM literary_submissions WHERE title='Author not signed up'").get().author,5);
  assert.match(form,/value="publish-offline">Publish/);
  assert.match(form,/value="create-offline">Save draft/);
  const direct={...data,action:'publish-offline',author:'5',title:'Direct from an offline author'};
  assert.equal((await call('/lsd/review',author,direct)).status,404);
  const directResult=await call('/lsd/review',editor,direct);
  assert.equal(directResult.status,303);
  const directUrl=directResult.headers.get('Location');
  assert.match(directUrl,/^\/lsd\/writing-/);
  const directStory=await body(await call(directUrl,editor));
  assert.match(directStory,/Unregistered Writer/);
  assert.match(directStory,/Linked memories/);
  assert.doesNotMatch(directStory,/Related memories/);
  assert.equal((await call(directUrl,author)).status,404);
  const directRow=sqlite.prepare('SELECT author,state,article_slug FROM literary_submissions WHERE title=?').get(direct.title);
  assert.deepEqual([directRow.author,directRow.state],[5,'accepted']);
  assert.equal(sqlite.prepare('SELECT cover FROM literary_story_metadata WHERE slug=?').get(directRow.article_slug).cover,'offline-cover');
  assert.doesNotMatch(await body(await call('/lsd/review',editor)),/Direct from an offline author/);

});

test('only LSD editors can delete pending submissions and published stories; archive Memories stay intact',async()=>{
  const {sqlite,call,session}=fixture();
  sqlite.exec(`
    INSERT INTO roster VALUES(3,'The Author','D3','');
    INSERT INTO members(id,role,invited) VALUES(3,'member',1);
    INSERT INTO literary_reviewers VALUES(2);
    UPDATE literary_access SET audience='members';
    INSERT INTO posts(id,author,body,created) VALUES('keep-memory',3,'Keep this Memory.',1);
    INSERT INTO literary_submissions(id,author,title,body,submitted) VALUES
      ('00000000-0000-0000-0000-000000000010',3,'Test draft','["Pending text"]',10),
      ('00000000-0000-0000-0000-000000000020',3,'Published piece','["Published text"]',20);
  `);
  const [editor,author]=await Promise.all([session(2,'bba2'),session(3,'bba3')]);
  const [pending,published]=['00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000020'];
  const draft=await body(await call('/lsd/review?entry='+pending,editor));
  assert.match(draft,/Confirm delete submission/);
  const remove={action:'delete-submission',entry:pending,revision:''};
  assert.equal((await call('/lsd/review',author,remove)).status,404);
  assert.equal((await call('/lsd/review',editor,{...remove,revision:'stale'})).status,409);
  assert.equal((await call('/lsd/review',editor,remove)).status,303);
  assert.doesNotMatch(await body(await call('/lsd/review',editor)),/Test draft/);
  assert.equal((await call('/lsd/review?entry='+pending,editor)).status,404);

  assert.equal((await call('/lsd/review',editor,{action:'approve',entry:published})).status,303);
  const slug='writing-'+published, edit='/lsd/'+slug+'/edit';
  sqlite.prepare("UPDATE literary_story_metadata SET links='[\"keep-memory\"]',revision='edited' WHERE slug=?").run(slug);
  assert.match(await body(await call(edit,editor)),/Confirm delete story/);
  assert.doesNotMatch(await body(await call(edit,author)),/Confirm delete story/);
  assert.equal((await call(edit,author,{action:'delete-story',revision:'edited'})).status,404);
  assert.equal((await call(edit,editor,{action:'delete-story',revision:''})).status,409);
  assert.equal((await call(edit,editor,{action:'delete-story',revision:'edited'})).status,303);
  assert.equal((await call('/lsd/'+slug,author)).status,404);
  sqlite.exec("UPDATE literary_access SET audience='reviewers'");
  assert.equal((await call('/lsd/'+slug,author)).status,404);
  assert.equal((await call('/lsd/'+slug,editor)).status,404);
  assert.match(await body(await call('/posts/keep-memory',author)),/Keep this Memory/);
  assert.equal(sqlite.prepare('SELECT state FROM literary_submissions WHERE id=?').get(published).state,'archived');
  assert.equal(sqlite.prepare('SELECT links FROM literary_story_metadata WHERE slug=?').get(slug).links,'["keep-memory"]');
});

test('batch launch shows the LSD issue to members but only designated editors can enter the Editors Area',async()=>{
  const {sqlite,call,session}=fixture();
  sqlite.exec(`
    INSERT INTO literary_reviewers VALUES(2);
    INSERT INTO roster VALUES(3,'Batch Member','D3','');
    INSERT INTO members(id,role,invited) VALUES(3,'member',1);
    INSERT INTO literary_articles VALUES('batch-essay',3,'Batch essay','','Essay','["Story copy"]','[]',1,1);
    INSERT INTO literary_review_articles VALUES('batch-essay');
    UPDATE literary_access SET audience='members';
  `);
  const [siteAdmin,editor,author]=await Promise.all([1,2,3].map(id=>session(id,'cdd'+id)));
  for(const viewer of [siteAdmin,editor,author]){
    assert.match(await body(await call('/',viewer)),/Read the journal/);
    assert.match(await body(await call('/lsd',viewer)),/Batch essay/);
    assert.match(await body(await call('/lsd/batch-essay',viewer)),/Story copy/);
  }
  for(const viewer of [siteAdmin,author]){
    assert.doesNotMatch(await body(await call('/lsd',viewer)),/Editors Area/);
    assert.equal((await call('/lsd/review',viewer)).status,404);
    assert.equal((await call('/lsd/review?add=offline',viewer)).status,404);
  }
  assert.match(await body(await call('/lsd',editor)),/Editors Area/);
  assert.equal((await call('/lsd/review',editor)).status,200);
  assert.equal((await call('/lsd/batch-essay/edit',siteAdmin)).status,404);
  assert.equal((await call('/lsd/batch-essay/edit',author)).status,200);
  assert.equal((await call('/lsd/batch-essay/edit',editor)).status,200);
  assert.equal((await call('/lsd')).status,303);
});
