import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {buildPlan,checkedOrder} from './public/plan.mjs';
const assets=new Map([['/','index.html'],['/index.html','index.html'],['/style.css','style.css'],['/app.mjs','app.mjs'],['/plan.mjs','plan.mjs']]);
const mimes={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',mjs:'text/javascript; charset=utf-8'};
const headers={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://air-quality-api.open-meteo.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"};
const budget={since:Date.now(),count:0};
export function newServer({key=process.env.GEMINI_API_KEY, model=process.env.GEMINI_MODEL||'gemini-2.5-flash', call=fetch}={}){
  return createServer(async(req,res)=>{
    Object.entries(headers).forEach(([k,v])=>res.setHeader(k,v));
    const path=new URL(req.url,'http://localhost').pathname;
    if(path==='/api/prioritize'){
      res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');
      const send=(status,o)=>{res.statusCode=status;res.end(JSON.stringify(o));};
      if(req.method!=='POST')return send(405,{error:'POST required'});
      if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'JSON required'});
      let size=0, bad=false, chunks=[];
      for await(const chunk of req){size+=chunk.length;if(size>2048){bad=true;continue;}chunks.push(chunk);}
      if(bad)return send(413,{error:'Payload too large'});
      let plan, input;
      try{
        input=JSON.parse(Buffer.concat(chunks).toString());
        if(!input || typeof input.sensitive!=='boolean' || typeof input.filter!=='boolean' || !['car','other'].includes(input.commute))throw Error();
        plan=buildPlan(input);
      }catch{return send(400,{error:'Invalid household inputs'});}
      const ids=plan.actions.map(x=>x.id), fallback=()=>send(200,{mode:'rules',ids});
      if(!key|| !/^[a-zA-Z0-9.-]+$/.test(model))return fallback();
      if(Date.now()-budget.since>60000){budget.since=Date.now();budget.count=0;}
      if(budget.count>=15)return fallback();
      budget.count++;
      try{
        const data={band:plan.band.label,cautious:plan.cautious,carTripsAvoidable:plan.impact>0,allowedActions:plan.actions.map(({id,title})=>({id,title}))};
        const response=await call('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{
          method:'POST',signal:AbortSignal.timeout(8000),headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({
            systemInstruction:{parts:[{text:'Rank all approved household air actions. Return a JSON object with ids, an array using each allowed ID exactly once. Prioritize exposure reduction before convenience whenever cautious is true. Do not write advice, explain, add actions, or modify identifiers.'}]},
            contents:[{parts:[{text:JSON.stringify(data)}]}],
            generationConfig:{responseMimeType:'application/json',temperature:0.1,maxOutputTokens:512,thinkingConfig:{thinkingBudget:0}}
          })
        });
        if(!response.ok)return fallback();
        const reply=await response.json(), raw=reply.candidates?.[0]?.content?.parts?.map(x=>x.text||'').join('');
        const ranked=checkedOrder(JSON.parse(raw).ids,ids);
        if(!ranked)return fallback();
        return send(200,{mode:'gemini',ids:ranked});
      }catch{return fallback();}
    }
    if(req.method!=='GET'&&req.method!=='HEAD'){res.statusCode=405;return res.end();}
    const file=assets.get(path);if(!file){res.statusCode=404;return res.end('Not found');}
    try{
      const body=await readFile(new URL('public/'+file,import.meta.url));
      res.setHeader('Content-Type', mimes[file.split('.').at(-1)]);
      res.end(req.method==='HEAD'?undefined:body);
    }catch{res.statusCode=500;res.end('Could not load the app');}
  });
}
if(process.argv[1] && new URL(import.meta.url).pathname===process.argv[1]){
  const arg=(flag)=>process.argv.includes(flag)?process.argv[process.argv.indexOf(flag)+1]:undefined;
  const port=Number(arg('--port')||process.env.PORT||3000);
  newServer().listen(port,arg('--host')||'0.0.0.0',()=>console.log('SmogWise on port '+port));
}
