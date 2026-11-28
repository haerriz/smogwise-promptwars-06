import test from 'node:test';
import assert from 'node:assert/strict';
import {classify,buildPlan,checkedOrder} from '../public/plan.mjs';
import {newServer} from '../server.mjs';
const input={aqi:185,scale:'india',sensitive:true,filter:true,commute:'car',km:5,days:2};
test('CPCB boundaries are not silently treated as U.S. AQI',()=>{
  assert.equal(classify(185,'india').label,'Moderate');
  assert.equal(classify(185,'us').label,'Unhealthy');
  assert.equal(classify(201,'india').label,'Poor');
  assert.equal(classify(500,'india').label,'Severe');
  assert.throws(()=>classify(501,'india'));assert.throws(()=>classify(-1,'us'));assert.throws(()=>classify(80,'other'));
});
test('household choices, activity and distance are reflected',()=>{
  const result=buildPlan(input);assert.equal(result.impact,20);
  assert.deepEqual(result.actions.map(x=>x.id),['shorten','filter','combine','official']);
  const other=buildPlan({...input,sensitive:false,filter:false,commute:'other'});
  assert.equal(other.impact,0);assert.deepEqual(other.actions.map(x=>x.id),['recheck','sources','idle','official']);
  assert.throws(()=>buildPlan({...input,days:8}));
});
test('a model cannot invent actions, omit or repeat cards',()=>{
  assert.deepEqual(checkedOrder(['y','x'],['x','y']),['y','x']);assert.equal(checkedOrder(['x','x'],['x','y']),null);
  assert.equal(checkedOrder(['x','unsafe'],['x','y']),null);
});
async function withServer(t,options){
  const s=newServer(options);await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>s.close(resolve)));return 'http://127.0.0.1:'+s.address().port;
}
const request=x=>({method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(x)});
test('starts, serves the homepage and works without credentials',async t=>{
  const url=await withServer(t,{key:''});
  const landing=await fetch(url);assert.equal(landing.status,200);assert.match(await landing.text(),/SmogWise/);
  assert.match((await fetch(url+'/app.mjs')).headers.get('content-type'),/javascript/);
  const plan=await fetch(url+'/api/prioritize',request(input));assert.equal(plan.status,200);
  assert.equal((await plan.json()).mode,'rules');
  assert.equal((await fetch(url+'/api/prioritize',request({...input,aqi:null}))).status,400);
  assert.equal((await fetch(url+'/api/prioritize',request({large:'x'.repeat(3000)}))).status,413);
});
test('ranked Gemini response is validated and carries no raw household distance',async t=>{
  const url=await withServer(t,{key:'test-placeholder',call:async(_url,opts)=>{
    const request=JSON.parse(opts.body), payload=JSON.parse(request.contents[0].parts[0].text);
    assert.ok(!Object.hasOwn(payload,'km')&&!Object.hasOwn(payload,'days'));
    return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({ids:['filter','shorten','official','combine']})}]}}]});
  }});
  const out=await (await fetch(url+'/api/prioritize',request(input))).json();
  assert.deepEqual(out,{mode:'gemini',ids:['filter','shorten','official','combine']});
});
test('unknown model output fails closed to approved rules',async t=>{
  const url=await withServer(t,{key:'test-placeholder',call:async()=>Response.json({candidates:[{content:{parts:[{text:'{"ids":["made-up"]}'}]}}]})});
  assert.equal((await (await fetch(url+'/api/prioritize',request(input))).json()).mode,'rules');
});
