import test from 'node:test';
import assert from 'node:assert/strict';
import '../scripts/build-worker.mjs';
const {handle}=await import('../dist/server/index.js');
const request=(path,body)=>new Request('https://example.test'+path,body===undefined?undefined:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
const input={aqi:185,scale:'india',sensitive:true,filter:true,commute:'car',km:5,days:2};
test('deployed worker serves app and explicit rules-only fallback',async()=>{
  assert.match(await (await handle(request('/'))).text(),/Breathe easier/);
  assert.match(await (await handle(request('/app.mjs'))).text(),/buildPlan/);
  assert.equal((await handle(request('/server.mjs'))).status,404);
  assert.deepEqual(await (await handle(request('/api/prioritize',input))).json(),{mode:'rules',ids:['shorten','filter','combine','official']});
});
test('deployed worker validates Gemini result and rejects an oversized body',async()=>{
  const mock=async()=>Response.json({candidates:[{content:{parts:[{text:JSON.stringify({ids:['filter','shorten','combine','official']})}]}}]});
  assert.equal((await (await handle(request('/api/prioritize',input),{GEMINI_API_KEY:'test'},mock)).json()).mode,'gemini');
  assert.equal((await handle(request('/api/prioritize',{junk:'x'.repeat(2100)}))).status,413);
});
