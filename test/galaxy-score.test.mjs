// "Who did I hang with?": pair scores, softmax shares and the batch-wide temperature.
import test from 'node:test';
import assert from 'node:assert/strict';
import { galaxyMode, scorePairs, sharesFor, calibrateTemperature, affinityPairs, RINGS } from '../galaxy.mjs';

test('galaxyMode defaults to off', () => {
  assert.equal(galaxyMode({}), 'off'); assert.equal(galaxyMode({GALAXY:'on'}), 'on');
  assert.equal(galaxyMode({GALAXY:'admin'}), 'admin'); assert.equal(galaxyMode({GALAXY:'yes'}), 'off');
  assert.equal(galaxyMode(undefined), 'off');
});

test('pair photo adds 1, five-person photo adds 0.25', () => {
  const m = [{media:'a',member:1},{media:'a',member:2},
    ...[1,2,3,4,5].map(member=>({media:'b',member}))];
  const {pairs, photos} = scorePairs(m, [1,2,3,4,5]);
  const p12 = pairs.find(([i,j])=>i===0&&j===1);
  assert.deepEqual(p12.slice(2), [2, 1.25]);
  assert.equal(photos.get(1), 2);
  assert.equal(photos.get(3), 1);
});

test('a photo with one tagged batchmate adds no pairs but counts as their photo', () => {
  const {pairs, photos} = scorePairs([{media:'a',member:1}], [1,2]);
  assert.deepEqual(pairs, []);
  assert.equal(photos.get(1), 1);
});

test('duplicate tags on one photo count once and do not inflate n', () => {
  const m = [{media:'a',member:1},{media:'a',member:1},{media:'a',member:2}];
  assert.deepEqual(scorePairs(m,[1,2]).pairs, [[0,1,1,1]]);
});

test('people outside the list are ignored and do not change n', () => {
  const m = [{media:'a',member:1},{media:'a',member:2},{media:'a',member:99}];
  assert.deepEqual(scorePairs(m,[1,2]).pairs, [[0,1,1,1]]);
});

test('pairs are ordered i<j by people index', () => {
  const m = [{media:'a',member:9},{media:'a',member:3}];
  assert.deepEqual(scorePairs(m,[3,9]).pairs, [[0,1,1,1]]);
});

test('shares sum to 1, keep raw order, and are one-directional', () => {
  const pairs = [[0,1,5,3],[0,2,1,1],[1,2,9,6]];
  const a = sharesFor(pairs,0,1), b = sharesFor(pairs,1,1);
  assert.ok(Math.abs(a.reduce((s,x)=>s+x.share,0)-1) < 1e-9);
  assert.deepEqual(a.map(x=>x.j), [1,2]);
  assert.deepEqual(a.map(x=>x.photos), [5,1]);
  assert.notEqual(a[0].share, b.find(x=>x.j===0).share);
  assert.deepEqual(sharesFor(pairs,3,1), []);
});

test('shares stay finite for large raw scores and small T', () => {
  const s = sharesFor([[0,1,400,400],[0,2,1,1]],0,0.05);
  assert.ok(s.every(x=>Number.isFinite(x.share)));
  assert.ok(Math.abs(s[0].share-1) < 1e-9);
});

test('affinity divides by the geometric mean of totals', () => {
  assert.deepEqual(affinityPairs([[0,1,1,2],[0,2,1,2]],3).map(p=>+p[3].toFixed(4)), [0.7071,0.7071]);
});

test('temperature puts the median top-5 share near 50% and stays in range', () => {
  const pairs = [];
  for (let i=0;i<30;i++) for (let k=1;k<=10;k++) { const j=(i+k)%30; pairs.push(i<j?[i,j,1,6/k]:[j,i,1,6/k]); }
  const T = calibrateTemperature(pairs,30);
  assert.ok(T>=0.05 && T<=50);
  const tops = [...Array(30).keys()].map(i=>sharesFor(pairs,i,T).slice(0,5).reduce((s,x)=>s+x.share,0)).sort((x,y)=>x-y);
  assert.ok(Math.abs(tops[15]-0.5) < 0.02, 'median top-5 share '+tops[15]);
});

test('temperature is finite with tiny data', () => {
  assert.ok(Number.isFinite(calibrateTemperature([],0)));
  assert.ok(Number.isFinite(calibrateTemperature([[0,1,1,1]],2)));
});

test('rings are 5, 15 and 40', () => {
  assert.deepEqual(RINGS.map(r=>[r.name,r.upTo]), [['Inner circle',5],['Your gang',15],['Familiar faces',40]]);
});
