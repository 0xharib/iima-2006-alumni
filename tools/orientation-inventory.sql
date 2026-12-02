-- Export using a read-only D1 credential. One row per visible media reference.
WITH profile_refs AS (
 SELECT 'portrait/'||member AS media,value AS object_key,'profile' AS category
 FROM profile_fields WHERE field='portraitObject'
 UNION ALL SELECT 'profile-photo/'||member||'/'||CASE field WHEN 'thenPhotoObject' THEN 'then' ELSE 'now' END,value,field
 FROM profile_fields WHERE field IN ('thenPhotoObject','nowPhotoObject')
 UNION ALL SELECT 'seed/'||roster_id,portrait_key,'seed' FROM profile_seeds WHERE review_status='approved'
 UNION ALL SELECT 'yearbook/'||y.member||'/'||j.key,ph.object_key,ph.slot
 FROM yearbook_public y,json_each(y.images) j JOIN photos ph ON ph.submission=json_extract(j.value,'$.submission') AND ph.object_key=json_extract(j.value,'$.key')
) , memory_refs(media,object_key,category) AS (
 SELECT 'post/'||a.id,a.object_key,'memory' FROM active_uploads a JOIN posts p ON p.id=a.post
 WHERE p.hidden=0 AND (p.topic IS NULL OR EXISTS(SELECT 1 FROM topics t WHERE t.id=p.topic AND t.hidden=0))
 UNION ALL SELECT 'legacy/'||p.id||'/'||ROW_NUMBER() OVER(PARTITION BY p.id ORDER BY ph.object_key),ph.object_key,'legacy-memory'
 FROM posts p JOIN photos ph ON ph.submission=p.origin
 WHERE p.hidden=0 AND (p.topic IS NULL OR EXISTS(SELECT 1 FROM topics t WHERE t.id=p.topic AND t.hidden=0))
), refs AS (SELECT * FROM profile_refs UNION ALL SELECT * FROM memory_refs)
SELECT r.*,s.faces AS prior_faces FROM refs r LEFT JOIN face_scans s ON s.media=r.media
WHERE r.object_key IS NOT NULL AND trim(r.object_key) NOT IN ('','null');
