const words=(id,en)=>document.documentElement.lang==='en'?en:id;
const uiLang=()=>document.documentElement.lang;
const pathView=()=>words('Jalur','Paths');
const trackIndex=()=>canonicalPaths.indexOf(state.path)<0?0:canonicalPaths.indexOf(state.path);
const eventKey=i=>'l:'+trackIndex()+':'+i;
const level=xp=>1+Math.floor(xp/100);
const gamePost=(endpoint,data={})=>api(endpoint,{...data,locale:uiLang()});
let game={xp:0,done:[],friends:0,handle:'',claimed:false};
async function loadGame(){
 if(user){game=await api('game');return}
 const done=Object.keys(state).filter(k=>/^l:[0-6]:(?:[0-9]|1[01])$/.test(k)&&state[k]);
 const bonuses=Object.keys(state).filter(k=>k.startsWith('bonus:')&&state[k]).length;
 const daily=Object.keys(state).filter(k=>k.startsWith('daily:')&&state[k]).length;
 game={xp:Object.keys(state).filter(k=>k.startsWith('study:')&&state[k]).length*5+done.length*20+bonuses*40+daily*10+Object.keys(state).filter(k=>k.startsWith('practice:')&&state[k]).length*5,done,friends:0,handle:'',claimed:!!state['daily:'+day()]};
}
const chapters=()=>[words('Pelabuhan awal','First harbor'),words('Hutan percakapan','Forest trail'),words('Puncak mercusuar','Lighthouse summit')];
const isDone=i=>game.done.includes(eventKey(i));
const unlocked=i=>i===0||isDone(i)||isDone(i-1);
function stats(){return '<div class="ribbon"><span class="chip">✦ Level '+level(game.xp)+'</span><span class="chip">'+game.xp+' XP</span>'+btn(words('Peringkat','Leaderboard'),'ranking()')+'</div>'}
function studioHome(){
 const date=new Date().toLocaleDateString(words('id-ID','en-US'),{weekday:'long',day:'numeric',month:'long'});
 main.innerHTML='<div class="lead"><span class="eyebrow">OurMate Expeditions</span><small>'+esc(date)+'</small></div><section class="hero questHero"><article><span class="eyebrow">'+esc(path())+'</span><h1>'+words('Petualangan<br><i>bahasamu.</i>','Your language<br><i>adventure.</i>')+'</h1>'+btn(words('Lanjutkan misi →','Continue quest →'),'nextLesson()','accent')+'</article><img src="/island.webp" alt="'+words('Rubah penjelajah membaca peta menuju mercusuar','A fox explorer follows a map to a lighthouse')+'"></section>'+stats()+'<div class="gameProgress"><strong>'+words('Menuju level','Towards level')+' '+(level(game.xp)+1)+'</strong><div class="progress"><i style="width:'+game.xp%100+'%"></i></div><div class="row"><small>'+game.xp%100+' / 100 XP</small>'+dailyButton()+'</div></div><div class="section"><h2>'+words('Ruang latihan','Practice studio')+'</h2></div><div class="grid">'+card(esc(mateName()),words('Telepon tutor AI dan dapatkan evaluasi.','Call your AI tutor and get feedback.'),'☏','mateCall()')+card('Conversation Assist',words('Ucapkan, terjemahkan, dengarkan.','Speak, translate, and listen.'),'⇄','assist()')+card(words('Komunitas','Community'),words('Teman, pesan pribadi, dan forum tanya jawab.','Friends, private chats, and questions.'),'✧',"navTo('Community')")+'</div><div class="row practiceLinks">'+btn(words('Peta misi','Quest map'),"navTo(pathView())")+btn('Speaking studio','voice()')+btn('Conversation club','club()')+'</div>'
}
function dailyButton(){return '<button class="outline" onclick="dailyReward(this)" '+(game.claimed?'disabled':'')+'>'+ (game.claimed?words('✓ Hadiah harian diambil','✓ Daily reward claimed'):words('Ambil hadiah harian','Claim daily reward')+' · +10 XP')+'</button>'}
async function dailyReward(b){b.disabled=true;try{let gain;if(user){const r=await gamePost('daily');game=r;gain=r.gain}else{gain=state['daily:'+day()]?0:10;await save('daily:'+day(),true);await loadGame()}draw();toast('✦ +'+gain+' XP')}finally{b.disabled=false}}
function journey(){
 const list=tracks[path()];main.innerHTML='<h1 class="modeTitle">'+words('Peta petualangan','Adventure map')+'</h1><label class="pathPick">'+words('Jalur tujuan','Learning path')+'<select onchange="changePath(this.value)">'+Object.keys(tracks).map(t=>'<option '+(t===path()?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>'+stats()+chapters().map((title,c)=>{
 const base=c*4,count=[0,1,2,3].filter(n=>isDone(base+n)).length;
 return '<section class="islandMap"><div class="pathIntro"><div><span class="eyebrow">Level '+(c+1)+' · '+words('Bonus bab','Chapter bonus')+' +40 XP</span><h3>'+title+'</h3></div><span class="chapterCount">'+count+'/4</span></div><div class="trailMarker" aria-hidden="true">🧭</div><div class="steps">'+list.slice(base,base+4).map((r,n)=>{const i=base+n,d=isDone(i),open=unlocked(i);return '<button class="step '+(!d&&open?'current':'')+'" '+(!open?'disabled':'')+' onclick="lesson('+i+')"><span>'+(d?'✓':open?'▶':'◇')+'</span><strong>'+esc(r[0])+'</strong><small>'+(d?words('Ulangi','Replay'):open?'+20 XP':words('Terkunci','Locked'))+'</small></button>'}).join('')+'</div></section>'}).join('')
}
function nextLesson(){let i=tracks[path()].findIndex((_,n)=>!isDone(n));if(i<0){navTo(pathView());return}lesson(i)}
function lesson(i){if(!unlocked(i))return;const r=tracks[path()][i];modal(r[0],'<div class="stack"><img class="stagePic" src="/island.webp" alt=""><span class="eyebrow">'+chapters()[Math.floor(i/4)]+' · '+(i+1)+'/12</span><p class="phrase">'+esc(r[1])+'</p>'+btn(words('▷ Dengarkan','▷ Listen'),'speak(tracks[path()]['+i+'][1])')+'<p>'+esc(r[2])+'</p>'+btn(words('Selesai belajar · mulai tantangan →','Finish lesson · start challenge →'),'finishStudy('+i+',this)','primary')+'</div>')}
async function finishStudy(i,button){
 button.disabled=true;
 try{
  let gain=0;
  if(user){const result=await gamePost('study',{track:trackIndex(),step:i});game=result;gain=result.gain}
  else{const k='study:'+eventKey(i);if(!state[k]){await save(k,true);await loadGame();gain=5}}
  challenge(i);if(gain)toast(words('Materi selesai','Lesson studied')+' · +5 XP');draw()
 }finally{button.disabled=false}
}
function challenge(i){
 if(!unlocked(i))return;const r=tracks[path()][i],options=r[4].split('|').map((s,n)=>({s,n}));for(let n=options.length-1;n>0;n--){let j=Math.floor(Math.random()*(n+1));[options[j],options[n]]=[options[n],options[j]]}
 modal(r[0],'<div class="quizBody stack"><div class="eyebrow">'+words('Tantangan','Challenge')+' · '+(i+1)+'/12 · 20 XP</div><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="12" aria-valuenow="'+i+'"><i style="width:'+((i/12)*100)+'%"></i></div><h3>'+esc(r[3])+'</h3>'+options.map(o=>btn(esc(o.s),'questAnswer('+i+','+o.n+')','answer')).join('')+'<div id="verdict" aria-live="polite"></div></div>');dlg.classList.add('quizFullscreen')
}
async function questAnswer(i,n){
 const r=tracks[path()][i],out=$('#verdict'),buttons=[...detail.querySelectorAll('.answer')];buttons.forEach(b=>b.disabled=true);
 try{
 let gain=0,correct=n===0;
 if(user){const result=await gamePost('quest',{track:trackIndex(),step:i,choice:r[4].split('|')[n]});correct=result.correct;if(correct){gain=result.gain;game=result;state[eventKey(i)]=true}}
 else if(correct){const before=game.xp;if(isDone(i))await save('practice:'+day()+':'+eventKey(i),true);await save(eventKey(i),true);let start=Math.floor(i/4)*4;if([0,1,2,3].every(k=>state[eventKey(start+k)]))await save('bonus:'+trackIndex()+':'+start,true);await loadGame();gain=game.xp-before}
 if(!correct){out.innerHTML='<p class="feedback">'+words('Belum tepat. ','Try again. ')+esc(r[5])+'</p>';buttons.forEach(b=>b.disabled=false);return}
 out.innerHTML='<div class="reward"><div class="rewardStars" aria-hidden="true">✦ ✧ ★ ✧ ✦</div><strong><span class="sparkle">✦</span> '+words('Misi selesai!','Quest complete!')+' +'+gain+' XP</strong><p>'+esc(r[5])+'</p></div>'+btn(words('Lihat peta →','View map →'),"dlg.close();navTo(pathView())");await activity();draw()
 }catch(e){buttons.forEach(b=>b.disabled=false);toast(e.message)}
}
function communityHome(){
 main.innerHTML='<h1 class="modeTitle">'+words('Komunitas','Community')+'</h1>'+(!user?'<div class="panel">'+btn(words('Masuk untuk terhubung','Sign in to connect'),"auth()", 'primary')+'</div>':!game.handle?'<form class="panel" id="handleForm"><label>Username<input id="newHandle" pattern="[A-Za-z0-9_]{3,24}" maxlength="24" placeholder="english_explorer" required></label><small>'+words('3–24 huruf, angka, atau garis bawah. Username tampil di komunitas dan leaderboard.','3–24 letters, digits or underscores. Your username appears in the community and leaderboard.')+'</small><p><button class="primary">'+words('Buat profil','Create profile')+'</button></p></form>':'<div class="ribbon"><strong>@'+esc(game.handle)+'</strong><span class="chip">'+friendCount(game.friends)+'</span>'+btn(words('Cari username','Find a username'),'findFriend()')+'</div><div class="grid communityGrid">'+card(words('Teman & pesan','Friends & messages'),words('Undangan dan obrolan pribadi.','Invitations and private conversations.'),'✉','friends()')+card(words('Forum pertanyaan','Question board'),words('Tanya dan jawab bersama.','Ask questions and share answers.'),'?','board()')+card(words('Peringkat','Leaderboard'),words('Level dan XP penjelajah.','Explorer levels and XP.'),'✦','ranking()')+'</div>');
 if($('#handleForm'))$('#handleForm').onsubmit=async e=>{e.preventDefault();game=await gamePost('handle',{handle:$('#newHandle').value});draw()}
}
const friendCount=n=>n+' '+words('teman',n===1?'friend':'friends');
function wire(name,fn){document.getElementById(name).onsubmit=async e=>{e.preventDefault();let b=e.target.querySelector('button');b.disabled=true;try{await fn()}catch(x){toast(x.message)}finally{b.disabled=false}}}
function inputForm(id,label,multi=false){return '<form id="'+id+'" class="stack"><label>'+label+(multi?'<textarea required maxlength="1200"></textarea>':'<input required maxlength="24">')+'</label><button class="primary">'+(multi?words('Kirim','Send'):words('Cari','Search'))+'</button></form>'}
function findFriend(){modal(words('Cari teman','Find friends'),inputForm('searchFriend','Username')+'<div id="found"></div>');wire('searchFriend',async()=>{let r=await api('member?handle='+encodeURIComponent($('#searchFriend input').value.trim())+'&lang='+uiLang());$('#found').innerHTML=person(r.handle,r.friends,r.status)})}
function person(handle,count,status){
 const labels={new:words('Tambah','Add'),sent:words('Menunggu','Pending'),incoming:words('Terima','Accept'),friends:words('Pesan','Message'),self:words('Kamu','You')};
 const row=document.createElement('div');row.className='person';let name=document.createElement('strong');name.textContent='@'+handle+' · '+friendCount(count);row.append(name);
 const b=document.createElement('button');b.className='outline';b.textContent=labels[status];b.disabled=['sent','self'].includes(status);
 if(/^[a-z0-9_]{3,24}$/.test(handle))b.setAttribute('onclick',status==='friends'?"direct('"+handle+"')":"linkFriend('"+handle+"','"+(status==='incoming'?'accept':'request')+"')");row.append(b);return row.outerHTML
}
async function linkFriend(handle,act){await gamePost('friends',{handle,act});await loadGame();draw();await friends()}
async function friends(){const rows=await api('friends');modal(words('Teman & undangan','Friends & invitations'),btn(words('Cari teman','Find friends'),'findFriend()')+(rows.length?rows.map(r=>person(r.handle,r.friends,r.accepted?'friends':r.outgoing?'sent':'incoming')).join(''):'<p>'+words('Cari username untuk mengundang teman pertama.','Search a username to invite your first friend.')+'</p>'))}
async function direct(handle){
 const endpoint='dm?handle='+encodeURIComponent(handle)+'&lang='+uiLang();modal('@'+handle,'<div class="turns" id="dmHistory"></div>'+inputForm('dmForm',words('Pesan pribadi','Private message'),true));
 const area=$('#dmHistory');const paint=rows=>{area.innerHTML=rows.map(r=>'<p><strong>@'+esc(r.handle)+'</strong><br>'+esc(r.body)+'</p>').join('');area.scrollTop=area.scrollHeight};
 const refresh=async()=>paint(await api(endpoint));let timer=setInterval(()=>refresh().catch(()=>{}),5000);clean=()=>clearInterval(timer);
 wire('dmForm',async()=>{const f=$('#dmForm textarea');paint(await gamePost(endpoint,{handle,body:f.value}));f.value=''});await refresh()
}
async function ranking(){if(!need(ranking))return;let list=await api('ranking');modal(words('Papan peringkat','Leaderboard'),'<p class="muted">'+words('Setiap 100 XP menaikkan satu level. Buat username di Komunitas untuk ikut.','Every 100 XP earns a level. Set a community username to join.')+'</p>'+list.map((r,i)=>'<div class="rankRow"><b>'+(i===0?'★':i+1)+'</b><strong>@'+esc(r.handle)+'</strong><small>Lv. '+level(r.xp)+' · '+r.xp+' XP</small></div>').join(''))}
async function board(){const rows=await api('questions');modal(words('Forum pertanyaan','Question board'),inputForm('askForm',words('Tulis pertanyaanmu','Ask a question'),true)+'<div>'+rows.map(q=>'<article class="entry"><strong>@'+esc(q.handle)+'</strong><p>'+esc(q.body)+'</p>'+btn(words('Jawaban','Replies')+' · '+q.replies,'thread('+Number(q.id)+')')+'</article>').join('')+'</div>');wire('askForm',async()=>{await gamePost('questions',{body:$('#askForm textarea').value});await board()})}
async function thread(id){const url='replies?id='+id,r=await api(url);modal(words('Diskusi','Discussion'),'<strong>@'+esc(r.q.handle)+'</strong><p class="entry">'+esc(r.q.body)+'</p>'+inputForm('replyForm',words('Jawabanmu','Your reply'),true)+r.replies.map(x=>'<p class="entry"><strong>@'+esc(x.handle)+'</strong><br>'+esc(x.body)+'</p>').join(''));wire('replyForm',async()=>{await gamePost(url,{body:$('#replyForm textarea').value});await thread(id)})}
const mateChoices=['Finn','Luna','Leo','Milo','Nova'];
function mateName(){return mateChoices.includes(state.mateName)?state.mateName:'Finn'}
function matePicture(name){return '<div class="matePortrait mate'+mateChoices.indexOf(name)+'" role="img" aria-label="'+esc(name)+'"></div>'}
function mateCall(){
 if(!need(mateCall))return;
 const chosen=$('#topic')?.value||topic;
 modal(mateName(),'<div class="stack"><p class="muted">'+words('Pilih teman belajarmu','Choose your learning companion')+'</p><div class="matePicker">'+mateChoices.map((m,i)=>'<label class="mateChoice"><input type="radio" name="mate" value="'+m+'" '+(m===mateName()?'checked':'')+'>'+matePicture(m)+'<span>'+m+'</span></label>').join('')+'</div><label>'+words('Topik','Topic')+'<select id="mateTopic">'+topics.map(t=>'<option '+(t===chosen?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label><p class="muted">'+words('Suara dikirim untuk ditranskrip. Tutor menjawab dengan suara dan menilai bahasa dari transkrip saat sesi selesai.','Your audio is sent for transcription. Your tutor speaks back and reviews your English from the transcript at the end.')+'</p>'+btn(words('☎ Mulai telepon AI','☎ Start AI call'),'beginMate(this)','primary')+(state.lastMateReview?'<details><summary>'+words('Evaluasi terakhir','Last review')+'</summary><p class="review">'+esc(state.lastMateReview)+'</p></details>':'')+'</div>')
}
async function beginMate(start){
 start.disabled=true;
 const name=document.querySelector('input[name=mate]:checked')?.value||'Finn',topicName=$('#mateTopic').value;
 try{await save('mateName',name)}catch(e){start.disabled=false;throw e}
 let ended=false,busy=false,stream=null,rec=null,limit=null,voiceUrl=null,turns=[];
 modal(name,'<div class="stack">'+matePicture(name)+'<div id="callMeter"><span class="waves">'+('<i></i>'.repeat(7))+'</span> <strong>'+esc(topicName)+'</strong></div><p id="aiStatus" role="status"></p><audio id="mateAudio" controls aria-label="'+words('Putar suara tutor','Play tutor audio')+'"></audio><div class="turns" id="dialogue"></div><div class="row"><button id="micMate" class="primary">'+words('● Bicara','● Speak')+'</button><button id="finishMate" class="outline">'+words('Akhiri & lihat nilai','End & see score')+'</button></div><form id="typedMate"><label>'+words('Atau ketik jawaban','Or type a reply')+'<input maxlength="1000" required></label><button class="outline">'+words('Kirim','Send')+'</button></form></div>');
 const mic=$('#micMate'),finish=$('#finishMate'),status=$('#aiStatus'),history=$('#dialogue'),typed=$('#typedMate'),meter=$('#callMeter');
 const setBusy=value=>{busy=value;mic.disabled=value;typed.querySelector('button').disabled=value;finish.disabled=value||!turns.some(t=>t.role==='user')};
 const stopStream=()=>{clearTimeout(limit);stream?.getTracks().forEach(t=>t.stop());stream=null;meter.classList.remove('listening')};
 clean=()=>{ended=true;if(rec?.state==='recording')rec.stop();stopStream();window.speechSynthesis?.cancel();$('#mateAudio')?.pause();if(voiceUrl)URL.revokeObjectURL(voiceUrl)};
 function add(role,content){turns.push({role,content});const p=document.createElement('p');const who=document.createElement('strong');who.textContent=role==='user'?words('Kamu','You'):name;p.append(who,document.createElement('br'),document.createTextNode(content));history.append(p);history.scrollTop=history.scrollHeight}
 async function sayMate(text){try{const response=await fetch('/api/mate-voice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,name})});if(!response.ok)throw Error('voice unavailable');const blob=await response.blob();if(ended)return;if(voiceUrl)URL.revokeObjectURL(voiceUrl);voiceUrl=URL.createObjectURL(blob);const audio=$('#mateAudio');audio.src=voiceUrl;try{await audio.play()}catch{status.textContent=words('Tekan tombol putar untuk mendengar suara.','Press play to hear the voice.')}}catch{if(!ended){speak(text);status.textContent=words('Menggunakan suara browser.','Using browser voice.')}}}
 const hello='Hi! What would you like to ask or practice today?';add('assistant',hello);sayMate(hello);setBusy(false);
 async function send(text){
  if(!text.trim()||ended)return;window.speechSynthesis?.cancel();add('user',text);setBusy(true);status.textContent=words('Tutor sedang menjawab…','Your tutor is answering…');
  try{const r=await gamePost('mate',{mode:'talk',topic:topicName,name,turns});if(ended)return;add('assistant',r.text);await sayMate(r.text);if(!status.textContent.includes('putar')&&!status.textContent.includes('play')&&!status.textContent.includes('browser'))status.textContent=words('Giliranmu.','Your turn.')}catch(e){status.textContent=e.message}finally{setBusy(false)}
 }
 typed.onsubmit=e=>{e.preventDefault();if(busy||rec?.state==='recording')return;const input=typed.querySelector('input'),text=input.value;input.value='';send(text)};
 mic.onclick=async()=>{
  if(rec?.state==='recording'){rec.stop();return}if(busy)return;
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){status.textContent=words('Gunakan dikte keyboard atau ketik jawaban.','Use keyboard dictation or type a reply.');return}
  window.speechSynthesis?.cancel();$('#mateAudio').pause();mic.disabled=true;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:true});if(ended){stopStream();return}rec=new MediaRecorder(stream);let chunks=[];
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   rec.onstop=async()=>{stopStream();if(ended)return;mic.textContent=words('● Bicara','● Speak');setBusy(true);status.textContent=words('Mentranskrip…','Transcribing…');
    try{const audio=new Blob(chunks,{type:rec.mimeType});if(audio.size>1800000)throw Error(words('Rekam kalimat yang lebih singkat.','Record a shorter sentence.'));const response=await fetch('/api/hear',{method:'POST',body:audio});if(!response.ok)throw Error(words('Transkripsi gagal. Coba lagi atau ketik.','Transcription failed. Retry or type.'));const r=await response.json();if(!r.text?.trim())throw Error(words('Suara belum jelas. Coba lagi.','No clear speech detected. Try again.'));await send(r.text)}catch(e){status.textContent=e.message}finally{setBusy(false)}
   };
   rec.start();meter.classList.add('listening');mic.textContent=words('■ Selesai bicara','■ Finish speaking');mic.disabled=false;typed.querySelector('button').disabled=true;finish.disabled=true;status.textContent=words('Mendengarkan · maksimal 25 detik','Listening · up to 25 seconds');limit=setTimeout(()=>{if(rec?.state==='recording')rec.stop()},25000)
  }catch(e){stopStream();setBusy(false);status.textContent=words('Mikrofon tidak tersedia. Izinkan akses atau ketik jawaban.','Microphone unavailable. Allow access or type your reply.')}
 };
 finish.onclick=async()=>{if(busy||!turns.some(t=>t.role==='user'))return;setBusy(true);window.speechSynthesis?.cancel();status.textContent=words('Menyiapkan evaluasi…','Preparing your review…');
  try{const r=await gamePost('mate',{mode:'review',topic:topicName,name,turns});if(ended)return;await save('lastMateReview',r.text.slice(0,1700));await activity();ended=true;stopStream();modal(words('Evaluasi percakapan','Conversation review'),'<p class="muted">'+words('Perkiraan kemampuan berdasarkan ucapan yang ditranskrip.','Practice estimate based on the transcribed conversation.')+'</p><p class="entry review">'+esc(r.text)+'</p>'+btn(words('Latihan lagi','Practice again'),'mateCall()'));draw()}catch(e){status.textContent=e.message;setBusy(false)}
 }
}
