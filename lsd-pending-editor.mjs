import {escape as e,field} from './views.mjs';
import {allowedCover,coverPicker,findLiteraryCover} from './lsd-submissions.mjs';
import {checkMemoryLinks,parseLiteraryIds,readMemoryLinks,memoryLinkJoin,memoryLinkVisible} from './lsd-memory-links.mjs';
import {storyMemoryPicker} from './lsd-memory-picker.mjs';

const queue='/lsd/review';
const validEntry=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const editorAcl=`EXISTS(SELECT 1 FROM literary_access access JOIN members viewer ON viewer.id=? AND viewer.suspended=0
  WHERE access.id=1 AND (EXISTS(SELECT 1 FROM literary_reviewers er WHERE er.member=viewer.id)
    OR (access.audience='members' AND viewer.role='admin')))`;
const validLinks=`SELECT COALESCE(json_group_array(id),'[]') FROM (
  SELECT j.value AS id ${memoryLinkJoin} WHERE ${memoryLinkVisible} ORDER BY CAST(j.key AS INTEGER)
)`;
const claim=`EXISTS(SELECT 1 FROM literary_pending_revisions v WHERE v.submission=? AND v.revision=?)`;
const noStore={'Cache-Control':'private, no-store'};
function stale(){return new Response('This piece changed since you opened it. Keep a copy of your changes and reload the editor.',{status:409,headers:noStore});}
const changes=result=>result?.meta?.changes??result?.changes??0;

function screen(article,cover,links,saved,offlineAdded){
  return `<div class="lsd lsd-reading lsd-editor">
    <nav class="lsd-breadcrumb" aria-label="Breadcrumb"><a href="${queue}">← Back to Editors Area</a></nav>
    <section class="lsd-article"><header class="lsd-article-head"><p class="lsd-kicker">LSD · Editors Area</p>
      <h1>Edit pending piece</h1><p class="lsd-deck">By ${e(article.author_name)}</p></header>
      <div class="lsd-prose">
        ${offlineAdded?'<p role="status"><strong>Offline submission added.</strong> Nothing has been published.</p>':
            saved?'<p role="status"><strong>Changes saved.</strong> The piece is still in the queue.</p>':''}
        ${article.entered_by_name?`<p class="lsd-field-hint">Entered offline by ${e(article.entered_by_name)}.</p>`:''}
        <p>Edit the writing, cover, or linked Memories. Publishing makes the piece visible to the current LSD audience, with its original byline.</p>
        <form class="lsd-form" method="post" action="${queue}">
          ${field('entry',article.id)}${field('revision',article.revision)}
          <label>Title<input type="text" name="title" maxlength="140" value="${e(article.title)}" required></label>
          <label>Short introduction (optional)<input type="text" name="deck" maxlength="240" value="${e(article.deck)}"></label>
          <label>Piece<textarea name="body" rows="14" maxlength="30000" required>${e(JSON.parse(article.body).join('\n\n'))}</textarea></label>
          ${coverPicker(cover)}${storyMemoryPicker(links,'')}
          <div><button name="action" value="save" type="submit">Save changes</button>
            <button name="action" value="publish" type="submit">Publish</button></div>
          <a href="${queue}">Cancel</a>
        </form>
        <details class="lsd-delete"><summary>Delete submission</summary>
          <p>Remove this submission from the Editors Area without publishing it?</p>
          <form method="post" action="${queue}">
            ${field('entry',article.id)}${field('revision',article.revision)}${field('action','delete-submission')}
            <button type="submit">Confirm delete submission</button>
          </form>
        </details>
      </div>
    </section>
  </div>`;
}

export async function literaryPendingEditor({entry,action=null,fields=null,me,db,one,all,sql,show,redirect,missing,invalid}){
  if(!me||typeof entry!=='string'||!validEntry.test(entry))return missing();
  const draft=()=>one(`SELECT sub.id,sub.title,sub.deck,sub.body,author.name AS author_name,
    entered.name AS entered_by_name,cover.photo AS cover_id,links.links AS memory_links,coalesce(rev.revision,'') AS revision
    FROM literary_submissions sub JOIN roster author ON author.id=sub.author
    LEFT JOIN literary_offline_intake oi ON oi.submission=sub.id LEFT JOIN roster entered ON entered.id=oi.entered_by
    LEFT JOIN literary_submission_covers cover ON cover.submission=sub.id
    LEFT JOIN literary_submission_links links ON links.submission=sub.id
    LEFT JOIN literary_pending_revisions rev ON rev.submission=sub.id
    WHERE sub.id=? AND sub.state='pending' AND ${editorAcl}`,entry,me);
  const pending=await draft();
  if(!pending)return missing();
  const savedLinks=parseLiteraryIds(pending.memory_links);
  if(action===null){
    const [cover,links]=await Promise.all([findLiteraryCover(one,pending.cover_id),readMemoryLinks(all,savedLinks)]);
    return show('Edit pending piece',screen(pending,cover,links,fields?.get('saved')==='1',!!pending.entered_by_name&&fields?.get('offline-added')==='1'));
  }
  if(!['save','publish','approve','delete-submission'].includes(action)||!fields)return invalid('Choose Save changes or Publish.');
  const legacy=action==='approve'&&[...fields.keys()].every(key=>key==='entry'||key==='action');
  const revision=legacy?pending.revision:fields.get('revision');
  if(revision===null||revision.length>100||revision!==pending.revision)return stale();

  if(action==='delete-submission'){
    const removed=await one(`UPDATE literary_submissions SET state='archived',reviewer=?,reviewed=?
       WHERE id=? AND state='pending' AND ${editorAcl}
       AND coalesce((SELECT v.revision FROM literary_pending_revisions v WHERE v.submission=?),'')=?
       RETURNING id`,me,Date.now(),entry,me,entry,revision);
    return removed?redirect(queue+'?deleted=submission'):stale();
  }

  const title=legacy?pending.title:(fields.get('title')||'').trim();
  const deck=legacy?pending.deck:(fields.get('deck')||'').trim();
  const prose=legacy?JSON.parse(pending.body):(fields.get('body')||'').replace(/\r\n?/g,'\n').trim()
    .split(/\n[^\S\n]*\n+/).map(s=>s.trim()).filter(Boolean);
  if(!title||title.length>140||deck.length>240||!prose.length||prose.join('\n\n').length>30000)
    return invalid('Enter a title and a piece within the stated limits.');
  if(prose.length>200)return invalid('Use no more than 200 paragraphs.');
  const rawCover=legacy?pending.cover_id:(fields.get('cover')??pending.cover_id);
  const cover=rawCover?await findLiteraryCover(one,rawCover):null;
  if(rawCover&&!cover&&rawCover!==pending.cover_id)return invalid('Choose an available cover from Memories or leave it blank.');
  const links=legacy||!fields.has('memory_links')?{ids:savedLinks}:await checkMemoryLinks(all,fields.get('memory_links'));
  if(links.error)return invalid(links.error);

  const next=crypto.randomUUID();
  const guarded=[entry,next];
  const jobs=[
    sql(`INSERT INTO literary_pending_revisions(submission,revision)
      SELECT sub.id,? FROM literary_submissions sub WHERE sub.id=? AND sub.state='pending' AND ${editorAcl}
        AND coalesce((SELECT v.revision FROM literary_pending_revisions v WHERE v.submission=sub.id),'')=?
      ON CONFLICT(submission) DO UPDATE SET revision=excluded.revision`,next,entry,me,revision),
    sql(`UPDATE literary_submissions SET title=?,deck=?,body=? WHERE id=? AND state='pending' AND ${claim}`,
      title,deck,JSON.stringify(prose),entry,...guarded),
    sql(`DELETE FROM literary_submission_covers WHERE submission=? AND ${claim}`,entry,...guarded),
    ...(cover?[sql(`INSERT INTO literary_submission_covers(submission,photo) SELECT ?,?
      WHERE ${claim} AND EXISTS(${allowedCover})`,entry,cover.id,...guarded,cover.id)]:[]),
    sql(`INSERT INTO literary_submission_links(submission,links) SELECT ?,(${validLinks}) WHERE ${claim}
      ON CONFLICT(submission) DO UPDATE SET links=excluded.links`,entry,JSON.stringify(links.ids),...guarded)
  ];
  const slug='writing-'+entry;
  if(action!=='save'){
    jobs.push(
      sql(`INSERT INTO literary_articles(slug,author,title,deck,category,body,photos,position,published)
        SELECT ?,sub.author,sub.title,sub.deck,'Contributed writing',sub.body,
          '[]',
          (SELECT COALESCE(MAX(position),0)+1 FROM literary_articles),
          EXISTS(SELECT 1 FROM literary_access WHERE id=1 AND audience='members')
        FROM literary_submissions sub
        WHERE sub.id=? AND sub.state='pending' AND ${claim}`,slug,entry,...guarded),
      sql(`INSERT INTO literary_review_articles(slug) SELECT slug FROM literary_articles WHERE slug=? AND ${claim}`,slug,...guarded),
      sql(`INSERT INTO literary_story_metadata(slug,links,cover)
        SELECT story.slug,coalesce(sl.links,'[]'),c.photo
        FROM literary_articles story LEFT JOIN literary_submission_links sl ON sl.submission=?
        LEFT JOIN literary_submission_covers c ON c.submission=?
        WHERE story.slug=? AND ${claim}`,entry,entry,slug,...guarded),
      sql(`UPDATE literary_submissions SET state='accepted',reviewer=?,reviewed=?,article_slug=?
        WHERE id=? AND state='pending' AND ${claim}`,me,Date.now(),slug,entry,...guarded)
    );
  }
  const result=await db.batch(jobs);
  if(!changes(result[0]))return await draft()?stale():missing();
  return action==='save'?redirect(queue+'?entry='+encodeURIComponent(entry)+'&saved=1'):redirect(queue+'?published=1');
}
