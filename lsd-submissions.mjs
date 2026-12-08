import {escape as e, field} from './views.mjs';

const contribute='/lsd/contribute', review='/lsd/review';
const access=`EXISTS(SELECT 1 FROM literary_access WHERE id=1 AND
  (audience='members' OR (audience='reviewers' AND EXISTS(SELECT 1 FROM literary_reviewers WHERE member=?))))`;
const reviewer='EXISTS(SELECT 1 FROM literary_reviewers WHERE member=?)';
const MAX_FORM_BYTES=280000; // percent encoding of up to 30k UTF-16 code units, plus fields
async function readForm(req) {
  if(Number(req.headers.get('Content-Length'))>MAX_FORM_BYTES)return null;
  const reader=req.body?.getReader();
  if(!reader)return null;
  const decoder=new TextDecoder();
  let size=0, raw='';
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>MAX_FORM_BYTES){await reader.cancel();return null;}
    raw+=decoder.decode(value,{stream:true});
  }
  return new URLSearchParams(raw+decoder.decode());
}
const validId=id=>typeof id==='string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);
function screen(kicker,title,summary,content) {
  return `<div class="lsd lsd-reading lsd-editor">
    <nav class="lsd-breadcrumb" aria-label="Breadcrumb"><a href="/lsd">← Literary Symposium Desk</a></nav>
    <section class="lsd-article"><header class="lsd-article-head"><p class="lsd-kicker">${e(kicker)}</p>
      <h1>${e(title)}</h1><p class="lsd-deck">${e(summary)}</p></header>
      <div class="lsd-prose">${content}</div>
    </section></div>`;
}
function contributePage(entries,submitted) {
  const status={pending:'In review',accepted:'Accepted',archived:'Closed'};
  return screen('The submissions desk','Contribute your writing','A campus memory, a reunion reflection, or a story you’ve never told the batch.',`
    ${submitted?'<p role="status"><strong>Piece sent to the editors.</strong> Nothing has been published.</p>':''}
    <p class="lsd-writing-rule"><strong>One rule: no AI.</strong> Write it yourself, in your own voice.</p>
    <form class="lsd-form" method="post" action="${contribute}">
      <label>Title<input type="text" name="title" maxlength="140" required></label>
      <label>Short introduction (optional)<input type="text" name="deck" maxlength="240"></label>
      <label>Your piece<textarea name="body" rows="14" maxlength="30000" placeholder="Separate paragraphs with a blank line." required></textarea></label>
      <label class="lsd-consent"><input type="checkbox" name="consent" value="1" required> I wrote this piece myself, without AI. If accepted, it can appear in LSD under my name.</label>
      <button type="submit">Send to editors</button>
    </form>
    ${entries.length?`<h2>Your submissions</h2><ul class="lsd-submissions">${entries.map(s=>`<li><strong>${e(s.title)}</strong> <small>${e(status[s.state])}</small></li>`).join('')}</ul>`:''}`);
}
function reviewPage(entries,selected,reviewed) {
  const controls=selected?`<a href="${review}">← Back to queue</a><h2>${e(selected.title)}</h2>
    <p><strong>By ${e(selected.name)}</strong></p>${selected.deck?`<p>${e(selected.deck)}</p>`:''}
    ${JSON.parse(selected.body).map(p=>`<p>${e(p)}</p>`).join('')}
    <form class="lsd-form" method="post" action="${review}">${field('entry',selected.id)}
      <button name="action" value="approve" type="submit">Approve for private preview</button>
      <button name="action" value="archive" type="submit">Close without publishing</button>
    </form>`:
    (entries.length?`<ul class="lsd-submissions">${entries.map(s=>`<li><a href="${review}?entry=${encodeURIComponent(s.id)}">${e(s.title)}</a> <small>by ${e(s.name)}</small></li>`).join('')}</ul>`:'<p>No pieces are waiting.</p>');
  return screen('For editors','Editorial queue','New pieces stay private until you approve them. Approval adds a piece to the private preview only.',`${reviewed?'<p role="status">Review saved.</p>':''}${controls}`);
}
export async function literaryActions({path,post,req,me,db,one,all,sql,show,redirect,missing,invalid,editor,accessible}) {
  if(path!==contribute && path!==review)return undefined;
  const reviewPath=path===review;
  if(!me||(reviewPath?!editor:!accessible))return missing();
  const url=new URL(req.url);
  if(!post){
    if(!reviewPath){
      const entries=await all('SELECT title,state FROM literary_submissions WHERE author=? ORDER BY submitted DESC,id DESC LIMIT 24',me);
      return show('Contribute your writing',contributePage(entries,url.searchParams.get('submitted')==='1'));
    }
    const id=url.searchParams.get('entry');
    if(id!==null){
      if(!validId(id))return missing();
      const selected=await one(`SELECT sub.id,sub.title,sub.deck,sub.body,r.name FROM literary_submissions sub
        JOIN roster r ON r.id=sub.author WHERE sub.id=? AND sub.state='pending' AND ${reviewer}`,id,me);
      return selected?show('Editorial queue',reviewPage([],selected,false)):missing();
    }
    const entries=await all(`SELECT sub.id,sub.title,r.name FROM literary_submissions sub JOIN roster r ON r.id=sub.author
      WHERE sub.state='pending' AND ${reviewer} ORDER BY sub.submitted,sub.id LIMIT 40`,me);
    return show('Editorial queue',reviewPage(entries,null,url.searchParams.get('reviewed')==='1'));
  }

  if (!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers.get('Content-Type')||''))return invalid('Use the writing form on this site.');
  const form=await readForm(req);
  if(!form)return invalid('This submission is too large.');
  const get=(name)=>typeof form.get(name)==='string'?form.get(name):'';
  if(!reviewPath){
    const title=get('title').trim(), deck=get('deck').trim();
    const draft=get('body').replace(/\r\n?/g,'\n').trim();
    if(!title||title.length>140||deck.length>240||!draft||draft.length>30000)return invalid('Enter a title and a piece within the stated limits.');
    if(get('consent')!=='1')return invalid('Please confirm you wrote the piece yourself, without AI, and agree to share it.');
    const paragraphs=draft.split(/\n[^\S\n]*\n+/).map(s=>s.trim()).filter(Boolean);
    if(!paragraphs.length||paragraphs.length>200)return invalid('Use no more than 200 paragraphs.');
    const saved=await one(`INSERT INTO literary_submissions(id,author,title,deck,body,submitted)
      SELECT ?,?,?,?,?,? WHERE ${access} AND (SELECT COUNT(*) FROM literary_submissions WHERE author=? AND state='pending')<8
      RETURNING id`,crypto.randomUUID(),me,title,deck,JSON.stringify(paragraphs),Date.now(),me,me);
    return saved?redirect(contribute+'?submitted=1'):invalid('This piece wasn’t saved. The desk accepts up to eight pending pieces per writer.');
  }

  const id=get('entry'), action=get('action'), now=Date.now();
  if(!validId(id)||!['approve','archive'].includes(action))return invalid('Choose a pending piece and a review action.');
  if(action==='archive'){
    const closed=await one(`UPDATE literary_submissions SET state='archived',reviewer=?,reviewed=?
      WHERE id=? AND state='pending' AND ${reviewer} RETURNING id`,me,now,id,me);
    return closed?redirect(review+'?reviewed=1'):missing();
  }
  const slug='writing-'+id;
  const approved=await db.batch([
    sql(`INSERT INTO literary_articles(slug, author, title, deck, category, body, position, published)
      SELECT ?, author, title, deck, 'Contributed writing', body, (SELECT COALESCE(MAX(position),0)+1 FROM literary_articles), 0
      FROM literary_submissions WHERE id=? AND state='pending' AND ${reviewer}`,slug,id,me),
    sql(`INSERT INTO literary_review_articles(slug)
      SELECT a.slug FROM literary_articles a JOIN literary_submissions sub ON sub.id=?
      WHERE a.slug=? AND a.published=0 AND sub.state='pending' AND ${reviewer}`,id,slug,me),
    sql(`UPDATE literary_submissions SET state='accepted',reviewer=?,reviewed=?,article_slug=?
      WHERE id=? AND state='pending' AND ${reviewer}
        AND EXISTS(SELECT 1 FROM literary_review_articles WHERE slug=?)`,me,now,slug,id,me,slug)
  ]);
  return (approved[2]?.meta?.changes ?? approved[2]?.changes ?? 0)>0?redirect(review+'?reviewed=1'):missing();
}
