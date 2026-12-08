import test from 'node:test';
import assert from 'node:assert/strict';
import {page,siteCSS} from '../views.mjs';

const item={id:'familiar-memory',author:1,author_name:'Batchmate',body:'Shared a photo.',likes:0};
const photo={media:'post/one',caption:'Old classroom'};
test('a single memory uses the large uncropped detail presentation, with an accessible original',()=>{
  const html=page.post(item,[],[],[photo],2);
  assert.match(html,/class="memory-single-photo"/);
  assert.match(html,/href="\/media\/post\/one" aria-label="Enlarge memory photo"/);
  assert.match(html,/srcset="\/media\/post\/one\?w=480 480w, \/media\/post\/one\?w=768 768w, \/media\/post\/one\?w=1200 1200w"/);
  assert.match(html,/alt="Old classroom"/);
  assert.match(html,/target="_blank" rel="noopener">Open full-size original/);
  assert.match(html,/class="memory-dialog album-viewer memory-single-viewer" aria-label="Memory photo"/);
  assert.match(html,/data-close/);
  assert.match(siteCSS,/\.memory-single-photo>\[data-album-photo\]>img\{[^}]*aspect-ratio:auto;object-fit:contain/);
});
test('album details use the larger grid and responsive photos but lazy-load below the first row',()=>{
  const album=page.post(item,[],[],[photo,{media:'post/two'},{media:'post/three'},{media:'post/four'}],2);
  assert.match(album,/class="album-panels post-album-grid"/);
  assert.match(album,/href="\/media\/post\/one"><img src="\/media\/post\/one\?w=768"/);
  assert.match(album,/src="\/media\/post\/four\?w=768"[^>]*loading="lazy"/);
  assert.match(album,/class="memory-dialog album-viewer" aria-label="Album photo"/);
  assert.match(siteCSS,/\.post-album-grid\{[^}]*repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(siteCSS,/@media\(max-width:640px\)\{\.post-album-grid\{grid-template-columns:1fr/);
  assert.doesNotMatch(album,/class="memory-single-photo"/);
  const noPhoto=page.post(item,[],[],[],2);
  assert.doesNotMatch(noPhoto,/class="memory-single-photo"|class="memory-dialog album-viewer/);
});
