import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLoopPath,cyclePosition,nextForwardOccurrence} from '../loop-path.js';
import {galleryDestination,galleryIndexOpacity} from '../gallery-navigation.js';
import {galleryProjects} from '../config.js';
import {createIndexSelection} from '../index-selection.js';
const path=createLoopPath({span:12000,contactAt:17700}),L=path.length;

test('unbounded coordinates map deterministically through positive, negative and millionth cycles',()=>{
  for(const cycle of [-1000000,-100,-1,0,1,100,1000000])for(const local of [0,.125,500,13800,17700,L-.125]){
    assert.equal(cyclePosition(cycle*L+local,L),local);
    for(const slot of [0,3,9,12,21,23])assert.equal(path.planeDepth(slot,cycle*L+local),path.planeDepth(slot,local));
  }
  assert.equal(path.phase(-1),L-1);assert.equal(path.phase(L),0);
});

test('every project chooses its next forward occurrence, including ABOUT and manual reverse cycles',()=>{
  const tiles=galleryProjects.flatMap((p,i)=>p.previews.map((v,j)=>({id:i*3+j,project:p.id})));
  for(const progress of [-21001,0,4500,13800,17700,20999,21000,98000000])for(const project of galleryProjects){
    const local=galleryDestination(tiles,project.id),target=nextForwardOccurrence(progress,local,L);
    assert.ok(target>progress);assert.ok(target-progress<=L);assert.equal(path.phase(target),local);
    assert.equal(target,nextForwardOccurrence(progress,local+L*20,L));
    const first=tiles.find(t=>t.project===project.id);
    assert.ok(path.planeDepth(first.id,target)>=500&&path.planeDepth(first.id,target)<=700);
    const selection=createIndexSelection({travel(){}});selection.select(project.id,target,first.id);
    selection.update({mode:'explore',progress:target,flight:false,galleryStop:target,velocity:0});
    assert.equal(selection.snapshot().reveal,1);assert.equal(selection.snapshot().plane,first.id);
  }
  assert.equal(nextForwardOccurrence(0,0,L),L);
  assert.equal(nextForwardOccurrence(4500,1500,L),L+1500);
  assert.equal(nextForwardOccurrence(1500,4500,L),4500);
});

test('all visible planes move continuously through the seam; relocation only occurs behind/far-clipped',()=>{
  const epsilon=.001;
  for(let slot=0;slot<24;slot++){
    // This is the visible CONTACT -> GALLERY seam, not a scene reset.
    const before=path.planeDepth(slot,L-epsilon),after=path.planeDepth(slot,L+epsilon);
    assert.ok(Math.abs((before-after)-2*epsilon)<1e-8);
    // Each plane has its own invisible recycling point, away from the seam.
    const recycle=slot*500+500+path.recycleBehind;
    const old=path.planeDepth(slot,recycle-epsilon),next=path.planeDepth(slot,recycle+epsilon);
    assert.ok(old<-3900);assert.ok(next>10000);
    assert.ok(path.planeDepth(slot,0)===path.planeDepth(slot,L));
  }
});

test('background and INDEX visibility return continuously without a reset or boundary flash',()=>{
  assert.equal(path.backgroundProgress(0),0);assert.equal(path.backgroundProgress(L),0);
  assert.equal(path.backgroundProgress(12000),22050);assert.equal(path.backgroundProgress(17700),27750);
  assert.ok(Math.abs(path.backgroundProgress(L-.001)-path.backgroundProgress(L+.001))<.01);
  for(const phase of [0,1000,11500,13800,17700,19000,19500,20500,L-.001]){
    const value=galleryIndexOpacity(phase,13800,L);
    for(const cycle of [-100,-1,1,100])assert.ok(Math.abs(galleryIndexOpacity(path.phase(phase+cycle*L),13800,L)-value)<1e-8);
  }
  assert.equal(galleryIndexOpacity(13800,13800,L),0);assert.equal(galleryIndexOpacity(17700,13800,L),0);
  assert.equal(galleryIndexOpacity(L-.001,13800,L),1);assert.equal(galleryIndexOpacity(0,13800,L),1);
  assert.ok(galleryIndexOpacity(19750,13800,L)>0&&galleryIndexOpacity(19750,13800,L)<1);
});

test('normal player approach keeps the clicked plane occurrence across every lap and the seam',()=>{
  for(const cycle of [-100,-1,0,1,7,1000000])for(const slot of [0,3,9,12,21,23]){
    const before=cycle*L+Math.max(0,slot*500-200),detail=path.detailApproach(slot,before);
    assert.equal(detail.origin,cycle*L);assert.equal(detail.progress,cycle*L+slot*500);
    assert.equal(path.planeDepth(slot,detail.progress),500);
    assert.ok(Math.abs(detail.progress-before)<=200);
  }
  const detail=path.detailApproach(0,L-1000);
  assert.equal(detail.origin,L);assert.equal(detail.progress,L);
  // Viewer-local positions use a fixed occurrence origin, not a new phase floor.
  const at=p=>((500-(p-detail.origin))%12000+12000)%12000;
  assert.ok(Math.abs(at(L-.01)-at(L+.01)-.02)<1e-8);
});
