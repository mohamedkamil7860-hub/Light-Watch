'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require('../site/logic.js');

const input={
 asset:'sl-101',
 zone:'North',
 fault:'Not working',
 details:'Light stays off after dusk',
 priority:'Medium'
};

const now='2030-05-20T10:00:00.000Z';

// Original V1 test 1
test('creates normalized open report without mutating source',()=>{
 const old=[];
 const next=L.report(old,input,'1',now);

 assert.equal(old.length,0);
 assert.equal(next[0].asset,'SL-101');
 assert.equal(next[0].status,'open');
 assert.equal(next[0].createdAt,now);
 assert.equal(next[0].priority,'Medium');
 assert.equal(next[0].targetDeadline,'2030-05-21T10:00:00.000Z');
});

// Original V1 test 2
test('rejects duplicate open asset regardless of case',()=>{
 const r=L.report([],input,'1',now);

 assert.throws(
  ()=>L.report(r,{...input,asset:'SL-101'},'2',now),
  /already exists/
 );
});

// Original V1 test 3
test('allows another asset in the same zone',()=>{
 const r=L.report([],input,'1',now);

 assert.equal(
  L.report(r,{...input,asset:'SL-102'},'2',now).length,
  2
 );
});

// Original V1 test 4
test('resolves a report and permits a later report for the asset',()=>{
 const r=L.resolve(L.report([],input,'1',now),'1',now);

 assert.equal(r[0].resolvedAt,now);

 const next=L.report(r,input,'2',now);

 assert.deepEqual(L.totals(next),{
  total:2,
  open:1,
  resolved:1
 });
});

// Original V1 test 5
test('rejects invalid form inputs',()=>{
 const bad=[
  {asset:'101'},
  {zone:'Unknown'},
  {fault:'Unknown'},
  {details:' '},
  {details:'x'.repeat(121)}
 ];

 for(const values of bad){
  assert.throws(
   ()=>L.report([],{...input,...values},'1',now)
  );
 }
});

// Original V1 test 6
test('rejects duplicate report IDs and invalid report timestamps',()=>{
 const r=L.report([],input,'1',now);

 assert.throws(
  ()=>L.report(r,{...input,asset:'SL-102'},'1',now),
  /ID/
 );

 assert.throws(
  ()=>L.report([],{...input},'2','invalid'),
  /timestamp/
 );
});

// Original V1 test 7
test('filters reports and rejects unknown or resolved report resolution',()=>{
 const r=L.resolve(L.report([],input,'1',now),'1',now);

 assert.equal(L.filter(r,'resolved').length,1);
 assert.equal(L.filter(r,'open').length,0);

 assert.throws(()=>L.resolve(r,'1',now));
 assert.throws(()=>L.resolve(r,'missing',now));
});

// V2 test 8
test('calculates High priority deadline as four hours',()=>{
 assert.equal(
  L.calculateTargetDeadline(now,'High'),
  '2030-05-20T14:00:00.000Z'
 );
});

// V2 test 9
test('calculates Medium priority deadline as 24 hours',()=>{
 assert.equal(
  L.calculateTargetDeadline(now,'Medium'),
  '2030-05-21T10:00:00.000Z'
 );
});

// V2 test 10
test('calculates Low priority deadline as 72 hours',()=>{
 assert.equal(
  L.calculateTargetDeadline(now,'Low'),
  '2030-05-23T10:00:00.000Z'
 );
});

// V2 test 11
test('rejects missing priority',()=>{
 assert.throws(
  ()=>L.report([],{...input,priority:''},'1',now),
  /priority/i
 );
});

// V2 test 12
test('rejects unknown priority',()=>{
 assert.throws(
  ()=>L.report([],{...input,priority:'Urgent'},'1',now),
  /priority/i
 );
});

// V2 test 13
test('preserves display compatibility with V1 records',()=>{
 const legacyRecord={
  id:'1',
  asset:'SL-101',
  status:'open',
  createdAt:now
 };

 assert.equal(L.priorityLabel(legacyRecord),'Not assigned');
 assert.equal(L.deadlineLabel(legacyRecord),'Not assigned');
});
