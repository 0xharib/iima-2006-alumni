// Shared matching for the Memories feed and both LSD pickers. The caller owns
// audience/eligibility filtering. Aliases: p (post), r (author), subject, t (topic).
export const memorySearchPredicate = (cover=false) => `(instr(lower(p.body||' '||r.name||' '||r.nickname||' '||coalesce(subject.name,'')||' '||coalesce(subject.nickname,'')||' '||coalesce(t.title,'')||' '||coalesce((SELECT title FROM memory_albums WHERE post=p.id),'')),lower(?))>0
      OR EXISTS(SELECT 1 FROM comments c WHERE c.post=p.id AND c.hidden=0 AND instr(lower(c.body),lower(?))>0)
      OR EXISTS(SELECT 1 FROM tags tg JOIN roster tr ON tr.id=tg.member WHERE tg.post=p.id AND tg.status='accepted' AND instr(lower(tr.name||' '||tr.nickname),lower(?))>0)
      OR EXISTS(SELECT 1 FROM memory_about ma LEFT JOIN roster ar ON ma.kind='person' AND ma.target=CAST(ar.id AS TEXT)
        AND NOT EXISTS(SELECT 1 FROM muted_subjects ms WHERE ms.post=p.id)
        LEFT JOIN topics at ON ma.kind='topic' AND ma.target=at.id AND at.hidden=0 AND at.redirect IS NULL
        WHERE ma.post=p.id AND instr(lower(coalesce(ar.name,'')||' '||coalesce(ar.nickname,'')||' '||coalesce(at.title,'')),lower(?))>0)
      OR EXISTS(SELECT 1 FROM active_uploads a WHERE a.post=p.id ${cover?'AND a.id=u.id':''}
        AND NOT EXISTS(SELECT 1 FROM memory_albums ma WHERE ma.post=p.id AND NOT EXISTS(SELECT 1 FROM json_each(ma.photo_order) ph WHERE ph.value=a.id))
        AND instr(lower(a.caption),lower(?))>0)
      OR EXISTS(SELECT 1 FROM photos ph WHERE ph.submission=p.origin AND instr(lower(ph.caption),lower(?))>0)
      OR EXISTS(SELECT 1 FROM active_photo_tags pt
        LEFT JOIN roster pr ON pt.kind='person' AND pt.target=CAST(pr.id AS TEXT)
          AND NOT EXISTS(SELECT 1 FROM muted_subjects ms WHERE ms.post=p.id)
        LEFT JOIN topics tp ON pt.kind='topic' AND pt.target=tp.id AND tp.hidden=0 AND tp.redirect IS NULL
        WHERE pt.post=p.id ${cover?"AND pt.media='post/'||u.id":''}
        AND NOT EXISTS(SELECT 1 FROM memory_albums ma WHERE ma.post=p.id AND pt.media LIKE 'post/%'
          AND NOT EXISTS(SELECT 1 FROM json_each(ma.photo_order) ph WHERE pt.media='post/'||ph.value))
        AND instr(lower(coalesce(pr.name,'')||' '||coalesce(pr.nickname,'')||' '||coalesce(tp.title,'')),lower(?))>0)
      OR (lower(?) IN ('photo','photos') AND (EXISTS(SELECT 1 FROM active_uploads up WHERE up.post=p.id)
        OR EXISTS(SELECT 1 FROM photos ph WHERE ph.submission=p.origin))))`;
export const memorySearchArgs = query=>Array(8).fill(query);

// Pickers retain their multi-word fallback, using the same fields for every word.
export function memoryPickerFilter(q,cover=false){
  const tokens=q.split(/\s+/).filter(Boolean).slice(0,4);
  const clause=memorySearchPredicate(cover);
  return !tokens.length?{sql:'',args:[]}:{
    sql:`AND (${clause}${tokens.length>1?' OR ('+tokens.map(()=>clause).join(' AND ')+')':''})`,
    args:[...memorySearchArgs(q),...(tokens.length>1?tokens.flatMap(memorySearchArgs):[])]
  };
}
