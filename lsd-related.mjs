import {literaryArchivePostAllowed} from './lsd-media-policy.mjs';

// Match against the published Memories archive, never raw recognition results or private profile fields.
const archiveTopics = [
  ['t nite','tnite','t night','talent nite','talent night'],
  ['placecom','place com','placement committee','placement cell','placement day','placement days','placements'],
  ['ashram express'],
  ['dbab','d bab'],
  ['cafe tanstafl','café tanstafl','tanstafl'],
  ['lkp','louis kahn plaza'],
  ['old campus','heritage campus','red bricks','red brick'],
  ['harvard steps'],
  ['chaos'],
  ['confluence'],
  ['strat safari'],
  ['convocation','convo 2006','graduation'],
  ['shodh yatra'],
  ['2016 reunion','ten year reunion','10 year reunion'],
  ['rambhai','ram bhai'],
  ['yearbook','year book'],
  ['mess','dining hall'],
];
const titleNoise = new Set(`after again along always between building buildings coming doing everything feeling finding first from getting having here looking making memories memory never nothing people right something stories story takes talking their there these thing things those through together where which while writing would years reunion campus remember remembering iima literary baad bees saal bad whom twenty school house places place life little time about before behind being every still`.split(' '));
const normalize = text => String(text??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const hasPhrase = (str,term) => (' '+str+' ').includes(' '+term+' ');
function jsonArray(value) {
  if(Array.isArray(value))return value;
  try {const x=JSON.parse(value??'[]');return Array.isArray(x)?x:[];} catch {return [];}
}
export function literaryTopics(article) {
  const title=normalize(String(article.title??'').slice(0,1000));
  const raw = Array.isArray(article.body) ? article.body.join(' ') : String(article.body??'');
  const body=normalize(String(article.deck??'').slice(0,1000)+' '+raw.slice(0,36_000));
  const clues=new Map();
  for(const terms of archiveTopics){
    const label=terms.some(t=>hasPhrase(title,t)), mention=terms.some(t=>hasPhrase(body,t));
    if(!label&&!mention)continue;
    const strength=label?10:6;
    for(const term of terms)clues.set(term,strength);
  }
  // Distinctive editorial titles such as "Paratha Time" or "Professor Rao" can find an exact
  // archive phrase. Common words and short words from a title do not become photo matches.
  const words=title.split(' ').filter(Boolean);
  if(words.length>=2&&words.length<=6&&words.some(w=>w.length>=5&&!titleNoise.has(w)))clues.set(title,9);
  for(let i=0;i<words.length-1;i++){
    const [a,b]=words.slice(i,i+2);
    if([a,b].every(w=>w.length>=4&&!titleNoise.has(w)&&/^\p{L}+$/u.test(w))&&!clues.has(a+' '+b))clues.set(a+' '+b,5);
    if(clues.size>=30)break;
  }
  for(const phrase of (title+' '+body).matchAll(/\b(?:dorm\s+(?:no\s+)?|d\s*)([0-9]{1,2})\b/g)){
    for(const term of ['dorm '+phrase[1],'d'+phrase[1]])if(!clues.has(term))clues.set(term,phrase.index<title.length?8:5);
    if(clues.size>=30)break;
  }
  return [...clues].sort((a,b)=>b[1]-a[1]).slice(0,30);
}

// Space-pad and normalize common punctuation so "T-Nite" / "T Nite" match the same concept,
// but "mess" never matches inside "message". Fields are stored plain text in Memories.
const words = column => `' '||lower(${['-','–','—','_','/',',','.','!','?',':',';','(',')','"',"'",'’','&',char(10),char(13)].reduce((sql,c)=>`replace(${sql},${c===char(10)?'char(10)':c===char(13)?'char(13)':`'${c.replaceAll("'","''")}'`},' ')`,`coalesce(${column},'')`)})||' '`;
function char(code){return String.fromCharCode(code);}
const weightIn = column => `instr(${words(column)},' '||clue.term||' ')>0`;
const query = `WITH clues AS (
  SELECT json_extract(value,'$[0]') AS term, json_extract(value,'$[1]') AS weight FROM json_each(?)
), editorial AS (
  SELECT value AS id, CAST(key AS INTEGER) AS ordinal FROM json_each(?)
), exclusions AS (
  SELECT value AS post FROM json_each(?)
), post_metadata AS MATERIALIZED (
  SELECT p.id,p.author,coalesce(a.title,nullif(substr(trim(p.body),1,85),''),'Campus memories') AS title,
    CASE WHEN a.cover IS NULL THEN '' ELSE a.cover END AS cover, a.photo_order,
    (SELECT max(clue.weight+4) FROM clues clue WHERE ${weightIn('a.title')} OR ${weightIn('pt.title')}) AS strong,
    (SELECT max(clue.weight) FROM clues clue WHERE ${weightIn('substr(p.body,1,2000)')}) AS weak,
    (SELECT max(clue.weight+3) FROM memory_about ma JOIN topics t ON t.id=ma.target
      JOIN clues clue ON ${weightIn('t.title')}
      WHERE ma.post=p.id AND ma.kind='topic' AND t.hidden=0 AND t.redirect IS NULL) AS album_topic
  FROM posts p LEFT JOIN memory_albums a ON a.post=p.id LEFT JOIN topics pt ON pt.id=p.topic
  WHERE ${literaryArchivePostAllowed('p','a')}
    AND NOT EXISTS(SELECT 1 FROM exclusions ex WHERE ex.post=p.id)
), scored AS MATERIALIZED (
  SELECT u.id,u.caption,u.post,m.title,u.digest,
    u.id=m.cover AS is_cover,
    ed.ordinal, CAST(m.author AS TEXT)=? AS author_upload,
    CASE WHEN EXISTS(SELECT 1 FROM active_photo_tags pt WHERE pt.post=u.post
      AND pt.media='post/'||u.id AND pt.kind='person' AND pt.target=?
      AND NOT EXISTS(SELECT 1 FROM muted_subjects ms WHERE ms.post=u.post))
    THEN 1 ELSE 0 END AS has_author,
    max(coalesce(m.strong,0),coalesce(m.weak,0),coalesce(m.album_topic,0),
      coalesce((SELECT max(clue.weight+5) FROM clues clue WHERE ${weightIn('u.caption')}),0),
      coalesce((SELECT max(clue.weight+6) FROM active_photo_tags pt JOIN topics t ON t.id=pt.target
        JOIN clues clue ON ${weightIn('t.title')} WHERE pt.post=u.post AND pt.media='post/'||u.id
        AND pt.kind='topic' AND t.hidden=0 AND t.redirect IS NULL),0)) AS topic_score
  FROM active_uploads u JOIN post_metadata m ON m.id=u.post LEFT JOIN editorial ed ON ed.id=u.id
  WHERE u.type IN ('image/jpeg','image/png','image/webp') AND
    (m.photo_order IS NULL OR EXISTS(SELECT 1 FROM json_each(m.photo_order) ph WHERE ph.value=u.id))
), ranked AS (
  SELECT *,
    -- Explicit editorial selection is also evidence that a self-submitted, self-tagged photo fits.
    CASE WHEN author_upload AND has_author AND (topic_score>0 OR ordinal IS NOT NULL) THEN 4
      WHEN topic_score>0 AND has_author THEN 3 WHEN topic_score>0 THEN 2
      WHEN ordinal IS NOT NULL THEN 1 ELSE 0 END AS relevance
  FROM scored WHERE topic_score>0 OR has_author OR ordinal IS NOT NULL
), diversified AS (
  SELECT *, row_number() OVER (PARTITION BY post ORDER BY relevance DESC,topic_score DESC,
      ordinal IS NULL, ordinal, is_cover DESC,id) AS album_position
  FROM ranked
)
SELECT id,caption,post,title,digest,relevance,topic_score,ordinal,is_cover FROM diversified
  WHERE album_position<=8
  ORDER BY relevance DESC,topic_score DESC,ordinal IS NULL,ordinal,is_cover DESC,id LIMIT 80`;

export async function literaryPhotos(all, article, {limit=6}={}) {
  const cap=Math.min(12,Math.max(0,Math.trunc(Number(limit)||0)));
  if(!cap)return [];
  const clues=literaryTopics(article);
  const editorial=[...new Set(jsonArray(article.photos).filter(p=>typeof p==='string'&&p.length>0&&p.length<=128))].slice(0,35);
  const excludedPosts=[...new Set(jsonArray(article.excludedPosts).filter(p=>typeof p==='string'&&p.length>0&&p.length<=128))].slice(0,100);
  const author=Number(article.author);
  if(!clues.length&&!editorial.length&&!Number.isSafeInteger(author))return [];
  const authorID=Number.isSafeInteger(author)&&author>0?String(author):'';
  const rows=await all(query,JSON.stringify(clues),JSON.stringify(editorial),JSON.stringify(excludedPosts),authorID,authorID);
  const hasContext=rows.some(r=>r.relevance>=1);
  const candidates=rows.filter(r=>!hasContext||r.relevance>=1);
  const chosen=[], seen=new Set(), albumCounts=new Map();
  // Keep the lead result, then allow more than two from an album only where other relevant albums
  // would not fill the shelf. Dedupe identical uploaded images as well as repeated IDs.
  for(const maxPerAlbum of [2,cap]){
    for(const r of candidates){
      if(chosen.length>=cap)break;
      const key=[r.id,r.digest].filter(Boolean);
      const n=albumCounts.get(r.post)??0;
      if(n>=maxPerAlbum||key.some(k=>seen.has(k)))continue;
      for(const k of key)seen.add(k);
      albumCounts.set(r.post,n+1);
      const {id,caption,post,title}=r;
      chosen.push({id,caption,post,title});
    }
  }
  return chosen;
}
