// Shared setup for the galaxy tests: a small roster and a helper that posts a photo with people tagged on it.
import { fixture } from './fixture.mjs';

export function galaxyWorld() {
  const fx = fixture(); const {sqlite, objects, env} = fx;
  sqlite.exec(`INSERT INTO roster VALUES(3,'Third Person','D3','TP'),(4,'Fourth Person','D4','FP'),(5,'Fifth Person','D5','FiP')`);
  env.GALAXY = 'on';
  let n = 0;
  fx.shot = (...members) => {
    const post = 'gp' + (++n), id = 'gu' + n;
    sqlite.prepare('INSERT INTO posts(id,author,body,created) VALUES(?,?,?,?)').run(post, 1, 'x', n);
    objects.set('social/' + id, new Uint8Array([1]));
    sqlite.prepare('INSERT INTO uploads VALUES(?,?,?,?,?,?,?,?)').run(id, 1, 'social/' + id, 'image/jpeg', 'h' + id, '', post, n);
    for (const m of members) sqlite.prepare("INSERT INTO photo_tags(post,media,kind,target) VALUES(?,?,'person',?)").run(post, 'post/' + id, String(m));
    return {post, media: 'post/' + id};
  };
  return fx;
}
