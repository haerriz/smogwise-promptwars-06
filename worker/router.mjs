const security={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://air-quality-api.open-meteo.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"};
let budget={at:0,count:0};
export async function handle(request, env={}, call=fetch) {
  const path=new URL(request.url).pathname;
  if(path==='/api/prioritize'){
    const json=(body,status=200)=>Response.json(body,{status,headers:{...security,'Cache-Control':'no-store'}});
    if(request.method!=='POST')return json({error:'POST required'},405);
    if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON required'},415);
    const reader=request.body?.getReader();
    if(!reader)return json({error:'Invalid household inputs'},400);
    let raw='', size=0;
    const decode=new TextDecoder();
    try {
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        size+=value.byteLength;if(size>2048){await reader.cancel();return json({error:'Payload too large'},413);}
        raw+=decode.decode(value,{stream:true});
      }
      raw+=decode.decode();
    } catch {return json({error:'Invalid request body'},400);}
    let plan,input;
    try{
      input=JSON.parse(raw);
      if(!input || typeof input.sensitive!=='boolean' || typeof input.filter!=='boolean' || !['car','other'].includes(input.commute))throw Error();
      plan=buildPlan(input);
    }catch{return json({error:'Invalid household inputs'},400);}
    const ids=plan.actions.map(o=>o.id), fallback=()=>json({mode:'rules',ids});
    const key=env.GEMINI_API_KEY, model=env.GEMINI_MODEL||'gemini-2.5-flash';
    if(!key|| !/^[a-zA-Z0-9.-]+$/.test(model))return fallback();
    if(Date.now()-budget.at>60000)budget={at:Date.now(),count:0};
    if(budget.count>=15)return fallback();
    budget.count++;
    try{
      const data={band:plan.band.label,cautious:plan.cautious,carTripsAvoidable:plan.impact>0,allowedActions:plan.actions.map(({id,title})=>({id,title}))};
      const response=await call('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{
        method:'POST',signal:AbortSignal.timeout(8000),headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({
          systemInstruction:{parts:[{text:'Rank all approved household air actions. Return a JSON object with ids, using all allowed IDs exactly once. Prioritize exposure reduction before convenience whenever cautious is true. Do not write advice, explanations, or modify identifiers.'}]},
          contents:[{parts:[{text:JSON.stringify(data)}]}],
          generationConfig:{responseMimeType:'application/json',temperature:0.1,maxOutputTokens:512,thinkingConfig:{thinkingBudget:0}}
        })
      });
      if(!response.ok)return fallback();
      const reply=await response.json(), raw=reply.candidates?.[0]?.content?.parts?.map(x=>x.text||'').join('');
      const ranked=checkedOrder(JSON.parse(raw).ids,ids);
      return ranked?json({mode:'gemini',ids:ranked}):fallback();
    }catch{return fallback();}
  }
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:security});
  const asset=assets[path];
  if(!Object.hasOwn(assets,path))return new Response('Not found',{status:404,headers:security});
  return new Response(request.method==='HEAD'?null:asset.body,{headers:{...security,'Content-Type':asset.mime}});
}
export default {fetch: (request,env)=>handle(request,env)};
