import {escape as e,field} from './views.mjs';
import {allowedCover,coverPicker,findLiteraryCover} from './lsd-submissions.mjs';
import {checkMemoryLinks} from './lsd-memory-links.mjs';
import {storyMemoryPicker} from './lsd-memory-picker.mjs';

const maxFormBytes=288000; // worst-case percent encoding of a piece within the character limit
async function readEditForm(req) {
  if(Number(req.headers.get('Content-Length'))>maxFormBytes)return null;
  const reader=req.body?.getReader();
  if(!reader)return null;
  const decoder=new TextDecoder();
  let size=0,value='';
  for(;;){
    const chunk=await reader.read();
    if(chunk.done)break;
    size+=chunk.value.byteLength;
    if(size>maxFormBytes){await reader.cancel();return null;}
    value+=decoder.decode(chunk.value,{stream:true});
  }
  return new URLSearchParams(value+decoder.decode());
}

const metadataACL=`FROM literary_articles a JOIN literary_access access ON access.id=1
  JOIN members viewer ON viewer.id=? AND viewer.suspended=0
  WHERE a.slug=? AND (
    (access.audience='reviewers'
      AND EXISTS(SELECT 1 FROM literary_review_articles r WHERE r.slug=a.slug)
      AND (a.author=viewer.id OR EXISTS(SELECT 1 FROM literary_reviewers r WHERE r.member=viewer.id)))
    OR (access.audience='members' AND a.published=1
      AND (a.author=viewer.id OR EXISTS(SELECT 1 FROM literary_reviewers r WHERE r.member=viewer.id)))
  )`;

const stale=()=>new Response('This story changed since you opened the editor. Keep a copy of your changes and reload the edit page.',{status:409,headers:{'Cache-Control':'private, no-store'}});
const coverPattern=/^[a-z0-9_-]{1,128}$/i;
function screen(article,canDelete){
  const path='/lsd/'+encodeURIComponent(article.slug), title=e(article.title);
  const paragraphs=Array.isArray(article.body)?article.body:JSON.parse(article.body||'[]');
  const selected=article.linkedMemories??(article.linkIds??[]).map(post=>({post,title:'A batch memory',cover:null}));
  return `<div class="lsd lsd-reading lsd-editor">
    <nav class="lsd-breadcrumb" aria-label="Breadcrumb"><a href="${path}">← Back to the story</a></nav>
    <section class="lsd-article"><header class="lsd-article-head"><p class="lsd-kicker">LSD · Story editor</p>
      <h1>Edit story</h1><p class="lsd-deck">${title}</p><p class="lsd-editor-author">By <a href="/people/${encodeURIComponent(article.author)}" rel="author">${e(article.name)}</a></p></header>
      <div class="lsd-prose">
        <p>Change the writing, cover, or linked Memories. The story keeps its current audience and author.</p>
        <form class="lsd-form" method="post" action="${path}/edit">
          ${field('revision',article.revision??'')}${field('original_cover',article.cover?.id??'')}
          <label>Title<input type="text" name="title" maxlength="140" value="${title}" required></label>
          <label>Short introduction (optional)<input type="text" name="deck" maxlength="240" value="${e(article.deck)}"></label>
          <label>Your piece<textarea name="body" rows="14" maxlength="30000" required>${e(paragraphs.join('\n\n'))}</textarea></label>
          ${coverPicker(article.cover,{story:article.slug})}${storyMemoryPicker(selected,article.slug)}
          <button type="submit">Save changes</button> <a href="${path}">Cancel</a>
        </form>
        ${canDelete?`<details class="lsd-delete"><summary>Delete story</summary>
          <p>Remove this story from LSD? The original Memories, photos and albums will stay where they are.</p>
          <form method="post" action="${path}/edit">
            ${field('revision',article.revision??'')}${field('action','delete-story')}
            <button type="submit">Confirm delete story</button>
          </form>
        </details>`:''}
      </div>
    </section></div>`;
}

export async function literaryStoryEditor({req,post,article,canEdit,me,db,one,all,sql,show,redirect,missing,invalid}){
  if(!article||!canEdit||!me)return missing();
  const path='/lsd/'+encodeURIComponent(article.slug);
  const acl=await one(`SELECT EXISTS(SELECT 1 FROM literary_reviewers er WHERE er.member=viewer.id) AS editor ${metadataACL}`,me,article.slug);
  if(!acl)return missing();
  const canDelete=!!acl.editor;
  if(!post)return req.method==='GET'?show('Edit story',screen(article,canDelete)):missing();
  if(req.method!=='POST')return missing();
  if(!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers.get('Content-Type')||''))return invalid('Use the story editor on this site.');
  const values=await readEditForm(req);
  if(!values)return invalid('This edit is too large.');
  const revision=values.get('revision');
  if(revision===null||revision.length>100||revision!==(article.revision??''))return stale();
  if(values.get('action')==='delete-story'){
    if(!canDelete)return missing();
    const claim=crypto.randomUUID();
    // Retire the LSD story atomically. Keep its content and archive links recoverable,
    // but remove both audience entry points and close any accepted submission.
    const got=`EXISTS(SELECT 1 FROM literary_story_metadata WHERE slug=? AND revision=?)`;
    const result=await db.batch([
      sql(`INSERT INTO literary_story_metadata(slug,revision)
        SELECT a.slug,? ${metadataACL}
          AND EXISTS(SELECT 1 FROM literary_reviewers er WHERE er.member=viewer.id)
          AND coalesce((SELECT sm.revision FROM literary_story_metadata sm WHERE sm.slug=a.slug),'')=?
        ON CONFLICT(slug) DO UPDATE SET revision=excluded.revision`,claim,me,article.slug,revision),
      sql(`UPDATE literary_articles SET published=0 WHERE slug=? AND ${got}`,article.slug,article.slug,claim),
      sql(`DELETE FROM literary_review_articles WHERE slug=? AND ${got}`,article.slug,article.slug,claim),
      sql(`UPDATE literary_submissions SET state='archived',reviewer=?,reviewed=?
        WHERE article_slug=? AND state='accepted' AND ${got}`,me,Date.now(),article.slug,article.slug,claim)
    ]);
    if(!(result[0]?.meta?.changes??result[0]?.changes))return stale();
    return redirect('/lsd/review?deleted=story');
  }
  const title=(values.get('title')??'').trim(), deck=(values.get('deck')??'').trim();
  const draft=(values.get('body')??'').replace(/\r\n?/g,'\n').trim();
  if(!title||title.length>140||deck.length>240||!draft||draft.length>30000)return invalid('Enter a title and a piece within the stated limits.');
  const paragraphs=draft.split(/\n[^\S\n]*\n+/).map(p=>p.trim()).filter(Boolean);
  if(!paragraphs.length||paragraphs.length>200)return invalid('Use no more than 200 paragraphs.');
  const links=values.has('memory_links')?await checkMemoryLinks(all,values.get('memory_links')):{ids:article.linkIds??[]};
  if(links.error)return invalid(links.error);

  const requested=values.get('cover'), original=values.get('original_cover');
  const shouldChange=requested!==null&&requested!==original;
  if(shouldChange&&requested&&(!coverPattern.test(requested)||!await findLiteraryCover(one,requested))){
    return invalid('Choose an available cover from Memories or leave it blank.');
  }
  const cover=shouldChange?requested:article.coverId??null;
  const newRevision=crypto.randomUUID();
  // Claim the revision first. A suppressed claim cannot mutate the manuscript, and a failed
  // manuscript update rolls back the claim and its metadata in the same D1 transaction.
  const recheckCover=shouldChange&&cover?`AND EXISTS(${allowedCover})`:'';
  const result=await db.batch([
    sql(`INSERT INTO literary_story_metadata(slug,links,revision,cover)
      SELECT a.slug,?,?,? ${metadataACL}
        AND coalesce((SELECT sm.revision FROM literary_story_metadata sm WHERE sm.slug=a.slug),'')=?
        ${recheckCover}
      ON CONFLICT(slug) DO UPDATE SET links=excluded.links,revision=excluded.revision,cover=excluded.cover`,
      JSON.stringify(links.ids),newRevision,cover,me,article.slug,revision,...(recheckCover?[cover]:[])),
    sql(`UPDATE literary_articles SET title=?,deck=?,body=? WHERE slug=?
      AND EXISTS(SELECT 1 FROM literary_story_metadata sm WHERE sm.slug=literary_articles.slug AND sm.revision=?)`,
      title,deck,JSON.stringify(paragraphs),article.slug,newRevision)
  ]);
  if(!(result[1]?.meta?.changes??result[1]?.changes)){
    const stillAllowed=await one(`SELECT 1 AS allowed ${metadataACL}`,me,article.slug);
    return stillAllowed?stale():missing();
  }
  return redirect(path+'?edited=1');
}
