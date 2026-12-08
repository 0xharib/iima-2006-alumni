import test from 'node:test';
import assert from 'node:assert/strict';
import {boardPreview} from '../tnite-board-preview.mjs';

const summary='<span class="tn-row">Section B · 7</span>';
const counts={alumni:2,spouses:1,kids:3,outside:1};
const render=(board,override={})=>boardPreview({board,section:'B',counts,summary,...override});

test('section previews are native, initially collapsed, and use the correct board counts',()=>{
  const attendance=render('attendance'), volunteers=render('volunteers');
  assert.match(attendance,/<details class="tn-board-preview" data-tn-board-preview="attendance" data-section="B">/);
  assert.match(attendance,/<summary><span class="tn-row">Section B · 7<\/span>/);
  assert.doesNotMatch(attendance,/<details[^>]*\sopen/);
  assert.match(attendance,/Section B · 6 people RSVP’d yes/);
  assert.doesNotMatch(attendance,/Outside supporters/);
  assert.match(volunteers,/Section B · 7 people taking part/);
  assert.match(volunteers,/<dt>Outside supporters<\/dt><dd>1<\/dd>/);
  for(const [board,counter] of [['alumni','2 alumni'],['spouses','1 spouse'],['kids','3 kids'],['outside','1 supporter']]){
    const html=render(board);
    assert.match(html,new RegExp(counter));
    assert.doesNotMatch(html,/<dl>/);
  }
  assert.match(render('outside',{counts:{outside:0}}),/No one from this section is backing from outside yet/);
  assert.equal(render('outside',{section:'X'}),summary);
  assert.equal(render('constructor'),summary);
});

test('only pre-authorized adult self-signup names render, escaped and bounded',()=>{
  const alumniNames=['One <b>alum</b>','Second','Third','one@site.test','+91 12345 67890',{household:'Private Family'}];
  for (const board of ['attendance','spouses','kids','outside']) {
    assert.doesNotMatch(render(board,{alumniNames}),/One|Second|Third|Private Family|site\.test|12345/);
  }
  for (const board of ['volunteers','alumni']) {
    const html=render(board,{alumniNames});
    assert.match(html,/Alumni who signed themselves up/);
    assert.match(html,/One &lt;b&gt;alum&lt;\/b&gt;/);
    assert.match(html,/Second/);
    assert.doesNotMatch(html,/<b>alum<\/b>|Third|Private Family|site\.test|12345/);
  }
  assert.doesNotMatch(render('alumni'),/Alumni who signed themselves up/);
  const html=render('alumni',{counts:{alumni:8},alumniNames:['Zed','Yan','Xena','Wes','Vik','Usha','Tina','Sana','Sana']});
  assert.match(html,/\+ 2 more self-signups/);
  assert.doesNotMatch(html,/Yan|Zed/);
  assert.doesNotMatch(render('alumni',{counts:{alumni:0},alumniNames:['Should not appear']}),/Should not appear/);
});
