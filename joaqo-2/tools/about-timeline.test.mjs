import {test} from 'node:test';
import assert from 'node:assert/strict';
import {aboutLandmarks,characterEnvelope} from '../about-timeline.js';
test('character journey remains opaque through all biography passages and reverses exactly at contact',()=>{
  const marks=aboutLandmarks(13800);
  assert.equal(marks.contactArrival,17250);assert.ok(marks.pathEnd>marks.contactArrival);
  for(const p of [13800,15000,16200,16780])assert.equal(characterEnvelope(p,marks),1);
  assert.equal(characterEnvelope(marks.aboutEntry,marks),0);
  assert.equal(characterEnvelope(marks.contactArrival,marks),0);
  const forward=[];for(let p=11800;p<=17300;p+=50)forward.push(characterEnvelope(p,marks));
  const reverse=[];for(let p=17300;p>=11800;p-=50)reverse.push(characterEnvelope(p,marks));
  assert.deepEqual(forward,reverse.reverse());
  assert.ok(characterEnvelope(12500,marks)>0&&characterEnvelope(12500,marks)<1);
  assert.ok(characterEnvelope(17000,marks)>0&&characterEnvelope(17000,marks)<1);
});
