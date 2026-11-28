import {readFile,mkdir,writeFile,copyFile} from 'node:fs/promises';
const base=new URL('../',import.meta.url);
const s=(p)=>readFile(new URL(p,base),'utf8');
const types={'index.html':'text/html','style.css':'text/css','app.mjs':'text/javascript','plan.mjs':'text/javascript'};
let assets={};
for (const [file,mime] of Object.entries(types)) assets['/'+file]={mime:mime+'; charset=utf-8',body:await s('public/'+file)};
assets['/']=assets['/index.html'];
const source='const assets='+JSON.stringify(assets)+';\n'+(await s('public/plan.mjs')).replace(/^export /gm,'')+'\n'+await s('worker/router.mjs');
await mkdir(new URL('dist/server/',base),{recursive:true});
await writeFile(new URL('dist/server/index.js',base),source);
try{await s('.openai/hosting.json');await mkdir(new URL('dist/.openai/',base),{recursive:true});await copyFile(new URL('.openai/hosting.json',base),new URL('dist/.openai/hosting.json',base));}catch(e){if(e.code!=='ENOENT')throw e;}
