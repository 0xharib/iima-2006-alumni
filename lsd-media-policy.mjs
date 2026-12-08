// These similarly named contact-sheet albums stay in Memories but aren't used in LSD.
const contactSheets=["9f4bdfad-33ce-4d3c-9aac-06ac8b5a14ec","ff55d8b4-ff5c-4066-a1f8-643ad606b2ac"];
export function literaryArchivePostAllowed(post='p',album='ma'){
  if(![post,album].every(s=>/^[a-z][a-z0-9_]*$/i.test(s)))throw new TypeError('Invalid SQL alias');
  return `${post}.hidden=0 AND
    (${post}.topic IS NULL OR EXISTS(SELECT 1 FROM topics literary_topic WHERE literary_topic.id=${post}.topic AND literary_topic.hidden=0))
    AND ${post}.id NOT IN (${contactSheets.map(id=>"'"+id+"'").join(',')})
    AND lower(trim(coalesce(${album}.title,'')))<>'placecom profile pics'`;
}
