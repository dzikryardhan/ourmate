import {adventure} from './adventure.mjs';
import art from './island.txt';
import mates from './mates.txt';
import gameScript from './game.txt';
import gameStyle from './style.txt';
import page from './index.html';
import englishPage from './index-en.html';
import icon from './icon.txt';
const json=(x,status=200,headers={})=>Response.json(x,{status,headers:{'Cache-Control':'no-store',...headers}});
const enc=new TextEncoder(), hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const hash=async t=>hex(await crypto.subtle.digest('SHA-256',enc.encode(t)));
async function derive(p,s){const key=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(s),iterations:100000},key,256))}
export default {async fetch(req,env){try{
const u=new URL(req.url),p=u.pathname,m=req.method;
if(p==='/game.js'||p==='/game.css')return new Response(p.endsWith('.js')?gameScript:gameStyle,{headers:{'Content-Type':p.endsWith('.js')?'application/javascript;charset=utf-8':'text/css;charset=utf-8','Cache-Control':'no-cache'}});
if(p==='/island.webp')return new Response(Uint8Array.from(atob(art),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/webp','Cache-Control':'public,max-age=86400'}});
if(p==='/mates.webp')return new Response(Uint8Array.from(atob(mates),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/webp','Cache-Control':'public,max-age=86400'}});
if(p==='/icon.webp')return new Response(Uint8Array.from(atob(icon.trim()),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/webp'}});
if(p==='/'&&m==='GET')return new Response((u.searchParams.has('lang')?u.searchParams.get('lang')==='en':/(?:^|; )ourmate_lang=en(?:;|$)/.test(req.headers.get('Cookie')||''))?englishPage:page,{headers:{'Cache-Control':'private, no-store','Vary':'Cookie','Content-Type':'text/html;charset=utf-8','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Permissions-Policy':'microphone=(self), camera=()'}});
if(!p.startsWith('/api/'))return json({},404);
if(!['GET','POST'].includes(m)||m==='POST'&&req.headers.get('Origin')!==u.origin)return json({error:'Permintaan tidak valid.'},403);
const query=(sql,...v)=>env.DB.prepare(sql).bind(...v);
let b={};if(m==='POST'&&p!=='/api/hear'){const raw=await req.text();if(raw.length>30000)return json({error:'Teks terlalu panjang.'},413);try{b=JSON.parse(raw)}catch{return json({},400)}}
async function quota(id,max){let key=id+':'+Math.floor(Date.now()/3600000);let r=await query('INSERT INTO usage(bucket,n) VALUES(?,1) ON CONFLICT(bucket) DO UPDATE SET n=n+1 RETURNING n',key).first();return r.n<=max}
const token=(req.headers.get('Cookie')||'').match(/(?:^|; )om=([a-f0-9-]+)/)?.[1]||'';
const digest=await hash(token),me=token&&await query('SELECT users.id,users.name FROM sessions JOIN users ON users.id=sessions.uid WHERE token=? AND expires>?',digest,Date.now()).first();
if(p==='/api/me')return json(me||null);
if(m==='POST'&&['/api/register','/api/login'].includes(p)){
if(!await quota('auth:'+await hash(req.headers.get('CF-Connecting-IP')||'local'),35))return json({error:'Coba lagi satu jam lagi.'},429);
const email=String(b.email||'').toLowerCase().trim(),pw=String(b.password||'');if(!/^\S+@\S+\.\S+$/.test(email)||email.length>200||pw.length>256||pw.length<8)return json({error:'Periksa email dan kata sandi (minimal 8 karakter).'},400);
if(p.endsWith('register')){let s=crypto.randomUUID(),name=String(b.name||'').trim().slice(0,50);if(!name)return json({error:'Isi namamu.'},400);let r=await query('INSERT OR IGNORE INTO users VALUES(?,?,?,?,?)',crypto.randomUUID(),name,email,await derive(pw,s),s).run();if(!r.meta.changes)return json({error:'Email sudah terdaftar.'},409)}
const user=await query('SELECT * FROM users WHERE email=?',email).first();if(!user||await derive(pw,user.salt)!==user.secret)return json({error:'Email atau kata sandi salah.'},401);
let t=crypto.randomUUID()+crypto.randomUUID();await query('INSERT INTO sessions VALUES(?,?,?)',await hash(t),user.id,Date.now()+2592000000).run();return json({name:user.name,id:user.id},200,{'Set-Cookie':'om='+t+'; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000'})}
if(!me)return json({error:'Masuk dulu untuk menggunakan fitur ini.'},401);
if(p==='/api/hear'&&m==='POST'){
 if(!await quota('voice:'+me.id,90))return json({error:'Voice limit reached.'},429);
 const reader=req.body?.getReader();if(!reader)return json({},400);
 let size=0,chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1800000){await reader.cancel();return json({error:'Recording too long.'},413)}chunks.push(value)}
 if(!size)return json({},400);const bytes=new Uint8Array(size);let offset=0;for(const part of chunks){bytes.set(part,offset);offset+=part.length}
 const result=await env.AI.run('@cf/openai/whisper',{audio:Array.from(bytes)});return json({text:result.text||''})
}
if(p==='/api/mate-voice'&&m==='POST'){
 const text=String(b.text||'').trim().slice(0,1000);if(!text)return json({error:'Text required.'},400);
 if(!await quota('mate-voice:'+me.id,100))return json({error:'Voice limit reached.'},429);
 const voices={Finn:'angus',Luna:'luna',Leo:'orion',Milo:'arcas',Nova:'asteria'};
 const audio=await env.AI.run('@cf/deepgram/aura-1',{text,speaker:voices[b.name]||'asteria',encoding:'mp3'},{returnRawResponse:true});
 return new Response(audio.body,{headers:{'Content-Type':'audio/mpeg','Cache-Control':'no-store'}})
}
if(p==='/api/mate'&&m==='POST'){
 if(!await quota('mate:'+me.id,100))return json({error:'Voice practice limit reached.'},429);
 const turns=(Array.isArray(b.turns)?b.turns:[]).slice(-24).filter(x=>x&&['user','assistant'].includes(x.role)).map(x=>({role:x.role,content:String(x.content||'').slice(0,1000)}));
 if(!turns.some(x=>x.role==='user'))return json({error:'Speak first.'},400);
 const name=String(b.name||'Your Mate').slice(0,32),review=b.mode==='review',lang=b.locale==='en'?'English':'Indonesian';
 const instruction=review?'Evaluate only the learner messages as English practice. Write in '+lang+'. Use this format: Score: N/100, then one strength, then up to three actual learner quotations with corrections and a short explanation. Give a sample English improvement and next practice. Assess meaning, grammar and vocabulary equally. An understandable response with one tense error can still be strong. Only label demonstrable errors as mistakes; keep stylistic alternatives separate. Never penalize a grammatical question for asking about English itself. If no error is apparent say so. If there is little evidence say the estimate is provisional. Never score accent or pronunciation from text.': 'You are a friendly English conversation tutor named '+name+'. Respond directly to the latest question or remark, briefly model a natural English expression and invite a reply. Use easy conversational English, maximum three sentences. Topic: '+String(b.topic||'Everyday life').slice(0,80);
 const messages=review?[{role:'system',content:instruction},{role:'user',content:JSON.stringify(turns.filter(x=>x.role==='user').map(x=>x.content))}]:[{role:'system',content:instruction},...turns];
 const result=await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast',{messages,max_tokens:review?480:140});const text=result.response||result.choices?.[0]?.message?.content;if(typeof text!=='string'||!text.trim())return json({error:'Please retry.'},503);
 return json({text})
}
if(['/api/game','/api/study','/api/daily','/api/quest','/api/handle','/api/ranking','/api/member','/api/friends','/api/dm','/api/questions','/api/replies'].includes(p))return await adventure({p,m,b,u,me,query,env,quota,json});
if(p==='/api/logout'&&m==='POST'){await query('DELETE FROM sessions WHERE token=?',digest).run();return json({},200,{'Set-Cookie':'om=; Path=/; Secure; HttpOnly; Max-Age=0'})}
if(p==='/api/state'){if(m==='GET')return json(Object.fromEntries((await query('SELECT k,v FROM items WHERE uid=?',me.id).all()).results.map(r=>[r.k,JSON.parse(r.v)])));
if(!/^[\w:.-]{1,90}$/.test(b.key)||JSON.stringify(b.value??null).length>2000)return json({},400);
await query('INSERT OR REPLACE INTO items VALUES(?,?,?)',me.id,b.key,JSON.stringify(b.value??null)).run();return json({ok:true})}
if(p==='/api/chat'){const topic=String(u.searchParams.get('topic')||'general').slice(0,60);if(m==='GET')return json((await query('SELECT name,body FROM messages WHERE topic=? ORDER BY id DESC LIMIT 40',topic).all()).results.reverse());
const body=String(b.text||'').trim().slice(0,800);if(!body||!await quota('chat:'+me.id,120))return json({error:'Pesan kosong atau batas pesan tercapai.'},400);await query('INSERT INTO messages(topic,uid,name,body,created) VALUES(?,?,?,?,?)',topic,me.id,me.name,body,Date.now()).run();return json({ok:true})}
if(p==='/api/assist'&&m==='POST'){const prompts={translate:'Translate into natural English. Output only the translation.',correct:'Review this English message. Explain grammar errors and corrections briefly in '+(b.locale==='en'?'English':'Indonesian')+'. Respect slang. If correct say so.',talk:'Act as a friendly English conversation partner. Respond briefly in English and ask one relevant follow-up. User supplies topic and recent dialogue.'};
if(!Object.hasOwn(prompts,b.mode)||!String(b.text||'').trim()||!await quota('ai:'+me.id,80))return json({error:'Input kosong atau batas latihan tercapai.'},400);
if(b.mode==='translate'){
const langs={'id-ID':'indonesian','ms-MY':'malay','ar-SA':'arabic','ja-JP':'japanese','fr-FR':'french'};
const translation=await env.AI.run('@cf/meta/m2m100-1.2b',{text:String(b.text).slice(0,2000),source_lang:langs[b.lang]||'indonesian',target_lang:'english'});
if(!translation.translated_text)throw Error('Translation unavailable');return json({text:translation.translated_text})}
const out=await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast',{messages:[{role:'system',content:prompts[b.mode]},{role:'user',content:String(b.text).slice(0,3000)}],max_tokens:240});return json({text:out.response || out.choices?.[0]?.message?.content})}
if(p==='/api/call'&&m==='POST'){
if(!await quota('calls:'+me.id,240))return json({error:'Batas panggilan tercapai.'},429);
if(b.act==='create'&&typeof b.sdp==='string'){let id=crypto.randomUUID();await query('INSERT INTO calls VALUES(?,?,NULL,?,?,NULL,?)',id,me.id,String(b.topic).slice(0,80),b.sdp,Date.now()+900000).run();return json({id})}
const c=await query('SELECT * FROM calls WHERE id=? AND expires>?',String(b.id),Date.now()).first();if(!c)return json({error:'Undangan berakhir.'},404);
if(b.act==='offer'&&c.owner!==me.id&&!c.guest)return json({sdp:c.offer,topic:c.topic});
if(b.act==='join'&&c.owner!==me.id&&typeof b.sdp==='string'){let r=await query('UPDATE calls SET guest=?,answer=? WHERE id=? AND guest IS NULL',me.id,b.sdp,c.id).run();return json({ok:!!r.meta.changes},r.meta.changes?200:409)}
if(b.act==='poll'&&c.owner===me.id)return json({sdp:c.answer});
if(b.act==='end'&&[c.owner,c.guest].includes(me.id)){await query('DELETE FROM calls WHERE id=?',c.id).run();return json({ok:true})}}
return json({},404)
}catch(e){console.error('OurMate request failed',e?.name,e?.code);return json({error:'Layanan belum dapat merespons. Coba lagi.'},503)}}};
