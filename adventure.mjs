import answerData from './answers.txt';
const answers=JSON.parse(answerData);
export async function adventure({p,m,b,u,me,query,env,quota,json}){
 const uid=me.id, en=b.locale==='en'||u.searchParams.get('lang')==='en';
 const fail=(id,english,status=400)=>json({error:en?english:id},status);
 const rows=async(sql,...v)=>(await query(sql,...v).all()).results;
 const award=(event,xp)=>query('INSERT OR IGNORE INTO awards VALUES(?,?,?)',uid,event,xp);
 const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 const event='day:'+today;
 async function snapshot(){
  const gains=await rows('SELECT event,xp FROM awards WHERE uid=?',uid);
  const profile=await query('SELECT handle FROM profiles WHERE uid=?',uid).first();
  const count=await query('SELECT COUNT(*) AS n FROM friends WHERE (a=? OR b=?) AND accepted=1',uid,uid).first();
  return {xp:gains.reduce((n,r)=>n+r.xp,0),done:gains.filter(r=>r.event.startsWith('l:')).map(r=>r.event),claimed:gains.some(r=>r.event===event),handle:profile?.handle||'',friends:count.n}
 }
 if(p==='/api/game'&&m==='GET')return json(await snapshot());
 if(p==='/api/daily'&&m==='POST'){const r=await award(event,10).run();return json({gain:r.meta.changes*10,...await snapshot()})}
 if((p==='/api/quest'||p==='/api/study')&&m==='POST'){
  const {track,step,choice}=b;const options=answers[track]?.[step];
  if(!Number.isInteger(track)||!Number.isInteger(step)||!options||(p==='/api/quest'&&!options.includes(choice)))return fail('Pilihan tidak valid.','Invalid choice.');
  const before=await snapshot(),k='l:'+track+':'+step;
  if(step&&!before.done.includes('l:'+track+':'+(step-1))&&!before.done.includes(k))return fail('Selesaikan langkah sebelumnya.','Finish the preceding step.',409);
  if(p==='/api/study'){const result=await award('study:'+k,5).run();return json({gain:result.meta.changes*5,...await snapshot()})}
  if(choice!==options[0])return json({correct:false,gain:0});
  if(before.done.includes(k)){
   const replay=await award('practice:'+today+':'+k,5).run();
   return json({correct:true,gain:replay.meta.changes*5,...await snapshot()})
  }
  const unit=Math.floor(step/4),prefix='l:'+track+':',keys=[0,1,2,3].map(n=>prefix+(4*unit+n));
  const result=await env.DB.batch([award(k,20),query('INSERT OR IGNORE INTO awards SELECT ?,?,40 WHERE (SELECT COUNT(*) FROM awards WHERE uid=? AND event IN (?,?,?,?))=4',uid,'chapter:'+track+':'+unit,uid,...keys),query('INSERT OR REPLACE INTO items VALUES(?,?,?)',uid,k,'true')]);
  return json({correct:true,gain:result[0].meta.changes*20+result[1].meta.changes*40,...await snapshot()})
 }
 if(p==='/api/handle'&&m==='POST'){
  const handle=String(b.handle||'').toLowerCase().trim();if(!/^[a-z0-9_]{3,24}$/.test(handle))return fail('Gunakan 3–24 huruf, angka, atau garis bawah.','Use 3–24 letters, digits or underscores.');
  const r=await query('INSERT OR IGNORE INTO profiles VALUES(?,?)',uid,handle).run();
  if(!r.meta.changes)return fail('Username sudah dipakai atau akun sudah memiliki username.','Username taken or already set.',409);return json(await snapshot())
 }
 if(p==='/api/ranking'&&m==='GET')return json(await rows('SELECT p.handle,COALESCE(SUM(x.xp),0) xp FROM profiles p LEFT JOIN awards x ON x.uid=p.uid GROUP BY p.uid ORDER BY xp DESC,p.handle LIMIT 60'));
 const profile=await query('SELECT handle FROM profiles WHERE uid=?',uid).first();
 if(!profile)return fail('Pilih username di Komunitas dahulu.','Choose a username in Community first.',403);
 if(m==='POST'&&!await quota('community:'+uid,160))return fail('Coba lagi nanti.','Try again later.',429);
 const handle=String(b.handle||u.searchParams.get('handle')||'').trim().toLowerCase();
 const other=handle?await query('SELECT uid,handle FROM profiles WHERE handle=?',handle).first():null;
 const pair=other?[uid,other.uid].sort():[];
 const relation=other?await query('SELECT * FROM friends WHERE a=? AND b=?',...pair).first():null;
 if(p==='/api/member'&&m==='GET'){
  if(!other)return fail('Username tidak ditemukan.','Username not found.',404);
  const count=await query('SELECT COUNT(*) n FROM friends WHERE accepted=1 AND (a=? OR b=?)',other.uid,other.uid).first();
  return json({handle:other.handle,friends:count.n,status:other.uid===uid?'self':!relation?'new':relation.accepted?'friends':relation.requester===uid?'sent':'incoming'})
 }
 if(p==='/api/friends'){
  if(m==='GET')return json(await rows('SELECT p.handle,f.accepted,(f.requester=?) AS outgoing,(SELECT COUNT(*) FROM friends g WHERE g.accepted=1 AND (g.a=p.uid OR g.b=p.uid)) AS friends FROM friends f JOIN profiles p ON p.uid=CASE WHEN f.a=? THEN f.b ELSE f.a END WHERE f.a=? OR f.b=? ORDER BY p.handle',uid,uid,uid,uid));
  if(!other||other.uid===uid)return fail('Akun tidak valid.','Invalid account.');
  if(b.act==='request')await query('INSERT OR IGNORE INTO friends(a,b,requester) VALUES(?,?,?)',...pair,uid).run();
  else if(b.act==='accept')await query('UPDATE friends SET accepted=1 WHERE a=? AND b=? AND requester<>?',...pair,uid).run();
  else if(b.act==='remove')await query('DELETE FROM friends WHERE a=? AND b=?',...pair).run();
  return json({ok:true})
 }
 const body=String(b.body||'').trim();if(m==='POST'&&(!body||body.length>1200))return fail('Isi 1–1200 karakter.','Enter 1–1200 characters.');
 if(p==='/api/dm'){
  if(!relation?.accepted)return fail('Khusus teman yang sudah terhubung.','Accepted friends only.',403);
  if(m==='POST')await query('INSERT INTO letters(author,recipient,body) VALUES(?,?,?)',uid,other.uid,body).run();
  return json((await rows('SELECT p.handle,l.body FROM letters l JOIN profiles p ON p.uid=l.author WHERE (l.author=? AND l.recipient=?) OR (l.author=? AND l.recipient=?) ORDER BY l.id DESC LIMIT 60',uid,other.uid,other.uid,uid)).reverse())
 }
 if(p==='/api/questions'){
  if(m==='POST')await query('INSERT INTO questions(author,body) VALUES(?,?)',uid,body).run();
  return json(await rows('SELECT q.id,p.handle,q.body,(SELECT COUNT(*) FROM replies WHERE question=q.id) AS replies FROM questions q JOIN profiles p ON p.uid=q.author ORDER BY q.id DESC LIMIT 50'))
 }
 if(p==='/api/replies'){
  const id=Number(u.searchParams.get('id'));const q=await query('SELECT q.body,p.handle FROM questions q JOIN profiles p ON p.uid=q.author WHERE q.id=?',id).first();if(!q)return fail('Pertanyaan tidak ditemukan.','Question not found.',404);
  if(m==='POST')await query('INSERT INTO replies(question,author,body) VALUES(?,?,?)',id,uid,body).run();
  return json({q,replies:await rows('SELECT p.handle,r.body FROM replies r JOIN profiles p ON p.uid=r.author WHERE question=? ORDER BY r.id DESC LIMIT 80',id)})
 }
 return json({},404)
}
