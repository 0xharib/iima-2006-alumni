import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,body} from './fixture.mjs';

test('Giving Back share metadata is fixed and never exposes pledge details or donor identities',async()=>{
  const {sqlite,call,session}=fixture();
  sqlite.exec(`INSERT INTO roster VALUES(44,'Pilot Person','D1','');
    INSERT INTO members(id,role,invited) VALUES(44,'member',1);
    INSERT INTO fundraising_pledges VALUES(44,'iima',876543,'anonymous','research',1,'example',NULL,NULL)`);
  for(const agent of ['WhatsApp/2.26.9.1','facebookexternalhit/1.1']){
    const routed=await call('/fundraising?result=saved&cause=iima',null,null,{'User-Agent':agent});
    assert.equal(routed.status,303);
    const target=routed.headers.get('Location');
    assert.match(target,/^\/signin\?next=/);
    const html=await body(await call(target,null,null,{'User-Agent':agent}));
    assert.match(html,/<meta property="og:title" content="Giving Back Together \| IIMA Class of 2006">/);
    assert.match(html,/og:description" content="Two causes, one batch: support the IIMA Endowment Fund or Sharanya Earth Foundation’s proposed animal prosthetics lab\."/);
    assert.match(html,/og:url" content="https:\/\/iima-class-of-2006\.in\/fundraising"/);
    assert.match(html,/og:image" content="https:\/\/iima-class-of-2006\.in\/campus\/logo\.png"/);
    assert.doesNotMatch(html,/8,76,543|876543|Pledge follow-up|Pilot Person|\/fundraising\/photos\//);
  }
  for(const path of ['/fundraising/admin','/fundraising/pledge','/fundraising/photos/jimmy-joy-v1.webp','/fundraising-other']){
    const routed=await call(path);
    assert.doesNotMatch(await body(await call(routed.headers.get('Location'))),/og:title" content="Giving Back Together/);
  }
  const member=await session(2,'bbe2'),pilot=await session(44,'bbe44');
  assert.doesNotMatch(await body(await call('/fundraising',member)),/Pilot Person|Download Excel|Your pledge for IIM Ahmedabad/);
  assert.match(await body(await call('/fundraising/admin',pilot)),/Download Excel/);
  assert.match(await body(await call('/fundraising',pilot)),/Your pledge for IIM Ahmedabad: ₹8,76,543/);
});
