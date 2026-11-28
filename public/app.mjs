import {cities,buildPlan,checkedOrder} from './plan.mjs';
const elt=id=>document.getElementById(id);
const form=elt('inputs'), city=elt('city'), aqi=elt('aqi'), scale=elt('scale'), source=elt('source'), status=elt('output-status'), travel=elt('travel');
let origin='', epoch=0, running=0;
for (const key of Object.keys(cities)) city.add(new Option(key,key));
city.value='Bengaluru';
function reset(){running++;elt('plan-title').textContent='Small changes, clearer choices.';status.textContent='Build a plan for the inputs you have selected.';elt('cards').replaceChildren();elt('impact').hidden=true;}
function manual(){epoch++;origin='Manual reading';source.textContent='Manual reading. Check that the selected scale matches your source.';reset();}
aqi.addEventListener('input',manual);scale.addEventListener('change',()=>{if(origin==='Open-Meteo / CAMS model'||origin==='Fictional demo')aqi.value='';manual();});
city.addEventListener('change',()=>{epoch++;if(origin){aqi.value='';origin='';source.textContent='Enter or load a reading for the new city.';}reset();});
travel.addEventListener('change',()=>{elt('distance').hidden=travel.value!=='car';});
form.addEventListener('input',e=>{if(e.target!==aqi)reset();});
elt('demo').onclick=()=>{epoch++;aqi.value='185';scale.value='india';origin='Fictional demo';source.textContent='Sample only: 185 India AQI. Not a current reading for '+city.value+'.';reset();};
elt('live').onclick=async()=>{
  const request=++epoch, original=city.value;
  const [latitude,longitude]=cities[original];
  const qs=new URLSearchParams({latitude,longitude,current:'us_aqi',timezone:'Asia/Kolkata'});
  elt('live').disabled=true;source.textContent='Loading Open-Meteo / CAMS model estimate…';
  try{
    const res=await fetch('https://air-quality-api.open-meteo.com/v1/air-quality?'+qs,{signal:AbortSignal.timeout(7500)});
    if(!res.ok)throw Error();
    const {current}=await res.json();
    if(!Number.isFinite(current?.us_aqi)||typeof current?.time!=='string')throw Error();
    if(request!==epoch)return;
    aqi.value=String(Math.round(current.us_aqi));scale.value='us';origin='Open-Meteo / CAMS model';
    source.textContent=origin+' for '+original+' · '+current.time.replace('T',' ')+' IST · U.S. AQI (not CPCB).';reset();
  }catch{if(request===epoch){source.textContent='Model unavailable. A previous reading, if present, was not refreshed. Check a local station or try the sample.';}}
  finally{elt('live').disabled=false;}
};
function render(plan, ids){
  const box=elt('cards');box.replaceChildren();
  for (const id of ids){
    const o=plan.actions.find(a=>a.id===id), el=document.createElement('article');el.className='card';
    for(const [tag,value,cl] of [['p',o.group,'eyebrow'],['h3',o.title,''],['p',o.body,'']]){
      const item=document.createElement(tag);item.textContent=value;item.className=cl;el.append(item);
    }
    box.append(el);
  }
}
form.addEventListener('submit',async e=>{
  e.preventDefault();const seq=++running;
  const input={aqi:Number(aqi.value),scale:scale.value,sensitive:elt('sensitive').checked,filter:elt('filter').checked,commute:travel.value,km:Number(elt('km').value),days:Number(elt('days').value)};
  try{
    const plan=buildPlan(input), allowed=plan.actions.map(a=>a.id), impact=elt('impact'), name=input.scale==='india'?'India CPCB':'U.S. AQI';
    elt('plan-title').textContent=input.aqi+' · '+plan.band.label;
    status.textContent=name+' · '+(origin||'Manual reading')+' · Ready. Checking AI prioritization…';
    render(plan,allowed);impact.replaceChildren();impact.hidden=false;
    const strong=document.createElement('strong');strong.textContent=plan.impact+' solo-car km potentially avoided / week';
    const detail=document.createElement('p');detail.textContent='Estimate = round-trip distance × trips actually replaced. It does not measure air quality or emissions.';
    impact.append(strong,detail);
    let ai=false;
    try{
      const res=await fetch('/api/prioritize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(10000)});
      if(res.ok){const data=await res.json(), order=checkedOrder(data.ids,allowed);if(data.mode==='gemini'&&order){if(seq!==running)return;render(plan,order);ai=true;}}
    }catch{}
    if(seq===running)status.textContent=name+' · '+(origin||'Manual reading')+' · '+(ai?'Gemini-prioritized approved actions':'Rules-based plan (Gemini unavailable)');
  }catch(err){if(seq===running)status.textContent=err.message;}
});
