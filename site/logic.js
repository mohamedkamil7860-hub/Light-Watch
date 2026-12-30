(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports) module.exports=api;
 else root.LightWatch=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';

 const zones=['North','Central','South'];
 const faults=['Not working','Flickering','Damaged fixture'];
 const priorities=['High','Medium','Low'];

 const priorityHours={
  High:4,
  Medium:24,
  Low:72
 };

 function calculateTargetDeadline(createdAt,priority){
  if(!Object.prototype.hasOwnProperty.call(priorityHours,priority)){
   throw new Error('Choose a valid maintenance priority: High, Medium or Low.');
  }

  const timestamp=Date.parse(createdAt);

  if(!createdAt||Number.isNaN(timestamp)){
   throw new Error('Invalid report timestamp.');
  }

  return new Date(
   timestamp+priorityHours[priority]*60*60*1000
  ).toISOString();
 }

 function report(records,input,id,now=new Date().toISOString()){
  input=input||{};

  const asset=typeof input.asset==='string'
   ?input.asset.trim().toUpperCase():'';

  const details=typeof input.details==='string'
   ?input.details.trim():'';

  if(!/^SL-\d{3,6}$/.test(asset))
   throw new Error('Enter SL- followed by 3 to 6 digits.');

  if(!zones.includes(input.zone))
   throw new Error('Choose a valid zone.');

  if(!faults.includes(input.fault))
   throw new Error('Choose a valid fault type.');

  if(!details||details.length>120)
   throw new Error('Enter an observation (1–120 characters).');

  if(!id||records.some(r=>r.id===id))
   throw new Error('Duplicate or missing report ID.');

  if(records.some(r=>r.asset===asset&&r.status==='open'))
   throw new Error('An open report already exists for this asset.');

  const targetDeadline=calculateTargetDeadline(now,input.priority);

  return [...records,{
   id,
   asset,
   zone:input.zone,
   fault:input.fault,
   details,
   priority:input.priority,
   createdAt:now,
   targetDeadline,
   status:'open'
  }];
 }

 function resolve(records,id,now=new Date().toISOString()){
  if(!records.some(r=>r.id===id&&r.status==='open'))
   throw new Error('Open report not found.');

  if(Number.isNaN(Date.parse(now)))
   throw new Error('Invalid resolution timestamp.');

  return records.map(r=>r.id===id
   ?{...r,status:'resolved',resolvedAt:now}
   :r
  );
 }

 function totals(records){
  return {
   total:records.length,
   open:records.filter(r=>r.status==='open').length,
   resolved:records.filter(r=>r.status==='resolved').length
  };
 }

 function filter(records,status){
  return records.filter(r=>status==='all'||r.status===status);
 }

 function priorityLabel(record){
  return record&&record.priority?record.priority:'Not assigned';
 }

 function deadlineLabel(record){
  return record&&record.targetDeadline
   ?record.targetDeadline
   :'Not assigned';
 }

 return {
  zones,
  faults,
  priorities,
  priorityHours,
  calculateTargetDeadline,
  report,
  resolve,
  totals,
  filter,
  priorityLabel,
  deadlineLabel
 };
});
