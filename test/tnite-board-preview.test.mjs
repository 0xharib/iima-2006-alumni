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

test('the preview shows a compact avatar stack and a complete linked list without exposing private fields',()=>{
  const alumni=[{id:1,name:'One <b>alum</b>',portrait:'portrait/1',note:'Private role'},
    {id:2,name:'Second'},{id:3,name:'Third'},{id:4,name:'one@site.test',portrait:'portrait/4'},
    {id:5,name:'+91 12345 67890'},{household:'Private Family'}];
  for(const board of ['attendance','spouses','kids','outside']){
    assert.doesNotMatch(render(board,{alumni}),/One|Second|Third|Private Family|site\.test|12345|tn-board-people-strip/);
  }
  for(const board of ['volunteers','alumni']){
    const html=render(board,{alumni});
    assert.match(html,/<summary>[\s\S]*meet-faces[\s\S]*src="\/media\/portrait\/1\?w=96"[\s\S]*View 2 alumni[\s\S]*<\/summary>/);
    assert.match(html,/Alumni taking part[\s\S]*href="\/people\/1"[\s\S]*One &lt;b&gt;alum&lt;\/b&gt;/);
    assert.match(html,/href="\/people\/2"[\s\S]*class="initials"/);
    assert.doesNotMatch(html,/<b>alum<\/b>|Third|Private role|Private Family|site\.test|12345/);
  }
  assert.doesNotMatch(render('alumni'),/tn-board-people-strip|Alumni taking part/);
  const long=Array.from({length:8},(_,i)=>({id:i+1,name:'Alum '+(i+1)}));
  const html=render('alumni',{counts:{alumni:8},alumni:long});
  assert.match(html,/>\+3<\/span>/);
  assert.equal(html.match(/href="\/people\//g).length,8);
  assert.match(html,/Alum 8/);
  assert.doesNotMatch(render('alumni',{counts:{alumni:0},alumni:long}),/tn-board-people-strip/);
});
