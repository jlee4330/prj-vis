import {createScenario} from '../server/scenario.js';

export default {
 async fetch(request){
  const reply=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
  if(request.method!=='POST')return reply(405,{error:'POST required.'});
  if(request.headers.get('origin')!==new URL(request.url).origin)return reply(403,{error:'Use the policy editor to generate a scenario.'});
  if(!request.headers.get('content-type')?.includes('application/json'))return reply(415,{error:'JSON required.'});
  const body=await request.text();
  if(Buffer.byteLength(body)>8192)return reply(413,{error:'The settings are too large.'});
  let rules;
  try{rules=JSON.parse(body)?.rules}catch{return reply(400,{error:'Invalid JSON.'})}
  if(!rules||typeof rules!=='object'||Array.isArray(rules))return reply(400,{error:'Policy settings are required.'});
  try{return reply(200,await createScenario(rules,process.env.OPENAI_API_KEY))}
  catch(error){return reply(502,{error:error.message.startsWith('OpenAI')?error.message:'Scenario generation failed. Try again.'})}
 }
};
