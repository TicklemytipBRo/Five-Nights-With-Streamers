'use strict';
const $=id=>document.getElementById(id), screen=$('screen'), scene=$('scene'), person=$('person'), doors=[...$('doors').children], canvas=$('motion'), pen=canvas.getContext('2d');
const rooms=['Show stage','Arcade floor','Ballroom','Ball pit','Playplace','Creepy hallway','Storage room','Dinner hall'], photos=['stage','arcade','west','east','arcade','west','east','arcade'], shiftLength=150;
let night=1,cleared=0;
try{cleared=Math.min(5,Math.max(0,Number(localStorage.speedShiftWins)||0));night=Math.min(5,cleared+1)}catch{}
let mode='menu',paused=false,audioOn=true,ac,hum,game,view=-1,cam=0,last=0,real=0,drag=false,blackout=0;
let custom=false, customLevels=[5,5,5,5,5], targetPan=0, pan=0, closeDialog=null;
try {const values=JSON.parse(localStorage.streamerLevels);if(Array.isArray(values)&&values.length===cast.length&&values.every(v=>Number.isInteger(v)&&v>=0&&v<=20))customLevels=values}catch{}
const sprites=cast.map(p=>{const el=document.createElement('img');el.src=p.image+'.webp';el.alt=p.name;$('actors').append(el);return el});
let chain={angle:.05,v:0}, currentArt='';

const titleMusic = new Audio('title-music.mp3');
titleMusic.loop = true;
titleMusic.preload = 'auto';
titleMusic.volume = .40;
let awaitingMusicGesture = false;
function titleVisible(){return mode==='menu' && $('modal').hidden}
function syncTitleMusic(){
 if(!titleVisible() || !audioOn || document.hidden){
   titleMusic.pause();
   if(!titleVisible()){titleMusic.currentTime=0;awaitingMusicGesture=false;$('sound').textContent=audioOn?'◖))   AUDIO ON':'◖×   AUDIO OFF'}
   return;
 }
 titleMusic.play().then(()=>{
   awaitingMusicGesture=false;
   if(audioOn)$('sound').textContent='◖))   AUDIO ON';
 }).catch(error=>{
   if(error.name==='NotAllowedError' && titleVisible() && audioOn){
     awaitingMusicGesture=true;$('sound').textContent='▷   PLAY INTRO AUDIO';
   }
 });
}
document.addEventListener('click',e=>{
 if(!e.target.closest('button') && titleVisible())syncTitleMusic();
});
let fading=false;
function fadeTo(action,fast=false){
 if(fading)return;
 if(document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches){action();return}
 fading=true;
 const veil=$('screenFade'), time=fast?65:105;
 veil.animate([{opacity:0},{opacity:1}],{duration:time,fill:'forwards'}).finished.then(()=>{
   action();
   const reveal=veil.animate([{opacity:1},{opacity:0}],{duration:time+45,fill:'forwards'});
   return reveal.finished;
 }).finally(()=>{veil.getAnimations().forEach(a=>a.cancel());fading=false});
}
const poster=new Image();poster.src='title.webp';
const faultCanvas=$('titleFault'), faultPen=faultCanvas.getContext('2d');
// Regions follow the three faces in the original 1672:941 title artwork.
const faceRegions=[
 [[.333,.36],[.392,.275],[.473,.282],[.501,.475],[.406,.695],[.338,.655]],
 [[.466,.27],[.513,.152],[.633,.113],[.686,.191],[.666,.618],[.571,.754],[.505,.657]],
 [[.661,.12],[.730,.035],[.844,.014],[.940,.103],[.927,.421],[.856,.775],[.776,.738],[.693,.504]]
];
let nextFault=1.1, faultUntil=0, faultIndex=0, faultSeed=0, faultDrawn=false;
function titleGlitch(){
 const active=titleVisible() && !document.hidden && poster.naturalWidth && !reduceMotion.matches;
 if(active && real>=nextFault){
   faultIndex=(faultIndex+1+Math.floor(Math.random()*2))%3;faultSeed=Math.random();
   faultUntil=real+.13+Math.random()*.14;nextFault=real+1.8+Math.random()*3.9;
 }
 if(!active || real>=faultUntil){
   if(faultDrawn){faultPen.clearRect(0,0,faultCanvas.width,faultCanvas.height);faultDrawn=false}
   return;
 }
 const w=faultCanvas.clientWidth,h=faultCanvas.clientHeight;
 if(!w || !h)return;
 if(faultCanvas.width!==w || faultCanvas.height!==h){faultCanvas.width=w;faultCanvas.height=h}
 const scale=Math.min(w/poster.naturalWidth,h/poster.naturalHeight);
 const pw=poster.naturalWidth*scale,ph=poster.naturalHeight*scale,x=(w-pw)/2,y=(h-ph)/2;
 const phase=Math.floor((faultUntil-real)*31);
 const offset=(phase%2?1:-1)*pw*(.005+faultSeed*.008);
 faultPen.clearRect(0,0,w,h);faultPen.save();faultPen.beginPath();
 faceRegions[faultIndex].forEach(([px,py],i)=>i?faultPen.lineTo(x+pw*px,y+ph*py):faultPen.moveTo(x+pw*px,y+ph*py));
 faultPen.closePath();faultPen.clip();
 faultPen.filter='contrast(1.42) saturate(.45)';
 faultPen.drawImage(poster,x+offset,y+Math.sin(phase)*ph*.007,pw,ph);
 faultPen.filter='none';
 for(let n=0;n<3;n++){
   const row=.28+((n*.137+phase*.061+faultSeed*.2)%.38);
   const sy=row*poster.naturalHeight,sh=poster.naturalHeight*.018;
   faultPen.drawImage(poster,0,sy,poster.naturalWidth,sh,x-offset*2,y+ph*row,pw,sh*scale);
 }
 faultPen.restore();faultDrawn=true;
}
const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
function audioStart(){try{if(!ac){ac=new AudioContext();hum=ac.createOscillator();const gain=ac.createGain();hum.type='sine';hum.frequency.value=45;gain.gain.value=.025;hum.connect(gain).connect(ac.destination);hum.start()}if(audioOn)ac.resume().catch(()=>{})}catch{}}
function tone(f,d=.14,level=.07,type='sine',end=f){if(!audioOn||!ac)return;const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,ac.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(15,end),ac.currentTime+d);g.gain.setValueAtTime(.001,ac.currentTime);g.gain.exponentialRampToValueAtTime(level,ac.currentTime+.015);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+d+.02)}
const breachAudio = new Audio('breach.mp3');
breachAudio.preload = 'auto';
breachAudio.volume = .65;
let screamBuffer, screamLoad, screamSource;
const scareFrames = cast.map(actor=>{
 const frame = new Image(); frame.src='scare-'+actor.image+'.webp'; return frame;
});
function prepareScream(){
 if(!ac || screamLoad)return;
 screamLoad=fetch(breachAudio.src).then(r=>r.arrayBuffer()).then(bytes=>ac.decodeAudioData(bytes))
   .then(buffer=>{screamBuffer=buffer}).catch(()=>{});
}
function playScream(){
 if(!audioOn || document.hidden)return;
 if(!screamBuffer || !ac || ac.state!=='running'){
   breachAudio.currentTime=0;breachAudio.play().catch(()=>{});return;
 }
 const source=ac.createBufferSource(), gain=ac.createGain();
 source.buffer=screamBuffer;gain.gain.value=.65;source.connect(gain).connect(ac.destination);
 source.onended=()=>{source.disconnect();gain.disconnect();if(screamSource===source)screamSource=null};
 screamSource=source;source.start();
}
function stopScream(){
 if(screamSource){screamSource.stop();screamSource=null}
 breachAudio.pause();breachAudio.currentTime=0;
}
function jumpScare(attacker,onFinish){
 const layer=$('breach');
 const profile=attacker || game.actors.filter(a=>a.level>0).sort((a,b)=>b.step/(b.route.length-1)-a.step/(a.route.length-1))[0];
 const image=profile?.image;
 const delay={nick:160,speed:95,joe:370,caseoh:260,jynxzi:120}[image]??220;
 layer.className='';layer.dataset.actor=image||'static';
 layer.style.setProperty('--face',image?'url(scare-'+image+'.webp)':'none');
 screen.classList.add('breached');
 show('breach',true);
 setTimeout(()=>{
   if(mode!=='end' && mode!=='preview')return;
   layer.classList.add('strike');
   if(profile){playScream();tone(61,.23,.08,'triangle',24)}
   setTimeout(()=>{
     stopScream();layer.classList.remove('strike');show('breach',false);screen.classList.remove('breached');
     if(mode==='end' || mode==='preview')onFinish();
   },profile?1900:650);
 },delay);
}
function flash(){screen.classList.remove('glitch');void screen.offsetWidth;screen.classList.add('glitch')}
function art(name){if(name!==currentArt){scene.style.backgroundImage='url('+name+'.webp)';currentArt=name}}
function show(id,val){$(id).hidden=!val}function setPerson(on,size,x,y){person.hidden=!on;if(on){person.style.backgroundSize='auto '+size+'%';person.style.backgroundPosition=x+'% '+y+'%'}}
function footer(){ $('footName').textContent=custom?'CUSTOM NIGHT':'NIGHT '+String(night).padStart(2,'0')+' / 05'}
function menu(){
  mode='menu';custom=false;paused=false;drag=false;screen.className='title';$('world').style.transform='';
  ['modal','play','doors','motion','person'].forEach(x=>show(x,false));
  ['menu','feedStamp'].forEach(x=>show(x,true));
  sprites.forEach((el,i)=>{el.hidden=true;el.style.cssText=''});
  scene.style.filter='';art('title');$('status').textContent='SYSTEM ONLINE';
  $('start').querySelector('span').textContent=cleared===5?'Replay night 5':cleared?'Continue shift':'Start night 1';footer();syncTitleMusic();
}
function modal(eye,title,html,buttons){$('eyebrow').textContent=eye;$('modalTitle').textContent=title;$('copy').innerHTML=html;$('modalButtons').replaceChildren();buttons.forEach(([label,fn],i)=>{let b=document.createElement('button');b.textContent=label;if(!i)b.className='primary';b.onclick=()=>fadeTo(fn);$('modalButtons').append(b)});show('modal',true);syncTitleMusic();$('modalButtons').firstChild.focus()}
const lessons=[
 ['The security office','office','Move the mouse left or right to pan toward either doorway. On a touchscreen, slide your finger across the office. Use Q and E for the left and right lights.'],
 ['Watch the cameras','stage','Raise the monitor with Space. Pick a camera with 1–4 or the onscreen buttons. Each feed shows everyone currently in that room. Lower the monitor to operate the doors.'],
 ['Know the routes','west','Nick and CaseOh approach from the left. Speed and Jynxzi come from the right. Joe takes a fixed route through the storage room and dinner hall. Watch Joe’s camera to freeze his timer. The cameras cover the ballroom, ball pit, playplace, creepy hallway, storage room and dinner hall.'],
 ['Hold until dawn','east','A and D lower the left and right shutters. Give a shutter time to close before the next attack. Reopen after an impact and check the light for another visitor. Lights, doors and the monitor all draw power. Reach 6 AM to win.']
];
function tutorial(page=0){
 const back=mode==='game'?pauseMenu:menu;
 closeDialog=back;
 const [title,image,body]=lessons[page];
 const buttons=[[page<3?'Next':'Finish tutorial',()=>page<3?tutorial(page+1):back()]];
 if(page)buttons.push(['Previous',()=>tutorial(page-1)]);
 buttons.push(['Back to '+(mode==='game'?'pause':'menu'),back]);
 modal('FIELD MANUAL / '+(page+1)+' OF 4',title,'<div class="lesson" style="background-image:url('+image+'.webp)"></div><p>'+body+'</p>',buttons);
}
function customScreen(){
 menu();mode='setup';custom=true;closeDialog=menu;
 modal('SHIFT SETUP','Custom night','<p>Set the movement chance for each streamer. 0 stays put. 20 moves on every eligible roll.</p><div id="sliders"></div>',[['Start custom night',startGame],['Main menu',menu]]);
 cast.forEach((profile,i)=>{
   const row=document.createElement('label');row.className='aiRow';
   row.innerHTML='<img src="'+profile.image+'.webp" alt=""><strong>'+profile.name+'</strong><output>'+customLevels[i]+'</output><input type="range" min="0" max="20" value="'+customLevels[i]+'" aria-label="'+profile.name+' AI level">';
   row.querySelector('input').oninput=e=>{customLevels[i]=Number(e.target.value);row.querySelector('output').textContent=customLevels[i];try{localStorage.streamerLevels=JSON.stringify(customLevels)}catch{}};
   const preview=document.createElement('button');
   preview.type='button';preview.className='testScare';preview.textContent='Preview scare';
   preview.setAttribute('aria-label','Preview '+profile.name+' jumpscare');
   preview.onclick=e=>{
     e.preventDefault();audioStart();prepareScream();fadeTo(()=>{mode='preview';show('modal',false);jumpScare(profile,customScreen)});
   };
   const group=document.createElement('div');group.className='actorSetup';group.append(row,preview);$('sliders').append(group);
 });
}
function beginNight(){
 if(!custom && night===1){
   mode='paper';syncTitleMusic();['modal','menu','feedStamp'].forEach(id=>show(id,false));
   show('paper',true);$('enterOffice').focus();return;
 }
 startGame();
}
$('enterOffice').onclick=()=>fadeTo(startGame);
function startGame(){
 show('paper',false);
 audioStart();prepareScream();prepareLostAudio();mode='game';syncTitleMusic();paused=false;blackout=0;view=-1;cam=0;targetPan=pan=0;drag=false;
 game={time:0,power:100,closed:[false,false],light:[false,false],pos:[0,0],vel:[0,0],actors:createActors(custom?customLevels:campaignLevels[night-1]),message:'',until:0};
 chain.angle=.11;chain.v=0;['menu','feedStamp','modal','person'].forEach(x=>show(x,false));
 show('play',true);show('motion',true);screen.className='playing';footer();$('status').textContent='SHIFT ACTIVE';note('Move the mouse to look around. Space opens the cameras.',5);renderGame();
}
function note(s,t=3){game.message=s;game.until=game.time+t}
function tick(dt){let g=game;g.time+=dt;if(g.time>=shiftLength)return finish(true);if(blackout){blackout+=dt;if(blackout>3)finish(false,'The backup power failed.');return}let usage=1+g.closed.filter(Boolean).length*2+g.light.filter(Boolean).length+(view>=0?.65:0);g.power=Math.max(0,g.power-dt*(.245+.012*(custom?3:night))*usage);if(!g.power){blackout=.01;view=-1;g.closed=[false,false];g.light=[false,false];tone(110,1,.12,'triangle',20);note('Power lost.',4);renderGame();return}
for(let i=0;i<2;i++){let h=g.pos[i],v=g.vel[i];v+=(g.closed[i]?4.8:-6.2)*dt;h+=v*dt;if(h>1||h<0){let speed=Math.abs(v),floor=h>1;h=floor?1:0;if(speed>1.15){tone(floor?66:110,.14,.04,'triangle',35);chain.v+=(i?1:-1)*speed*.11}v=speed>.8?-v*.16:0}g.pos[i]=h;g.vel[i]=v}
for(const actor of g.actors){
 const result=advanceActor(actor,dt,view,()=>1+Math.floor(Math.random()*20));
 if(result==='door'){tone(72,.25,.08,'triangle',34);note('Footsteps outside the office.',2)}
 if(result==='attack'){
   if(g.pos[actor.side]<.87)return finish(false,actor.name+' entered through the '+(actor.side?'right':'left')+' door.',actor);
   tone(95,.45,.13,'sawtooth',28);chain.v+=(actor.side?1:-1)*.8;
   note('Impact on the '+(actor.side?'right':'left')+' shutter.',3);
   actor.step=0;actor.remaining=actor.interval;
 }
}
pan+=(targetPan-pan)*(1-Math.exp(-7*dt));
renderGame()}
function renderGame(){let g=game,office=view<0;screen.classList.toggle('watching',!office);screen.classList.toggle('office',office);screen.style.setProperty('--lamps',['left','right'].map((side,i)=>'radial-gradient(ellipse at '+side+' center,'+(g.light[i]?'#d8ba7948':'transparent')+',transparent 37%)').join(','));show('map',!office);show('doors',office&&!blackout);art(office?'office':photos[cam]);$('loc').textContent=office?'SECURITY OFFICE':'CAM 0'+(cam+1)+' / '+rooms[cam].toUpperCase();$('clock').textContent=(Math.floor(g.time/(shiftLength/6))||12)+' AM';$('hint').textContent=g.time<g.until?g.message:'';$('charge').textContent=Math.ceil(g.power)+'%';$('loadMeter').textContent='LOAD '+(1+g.closed.filter(Boolean).length+g.light.filter(Boolean).length+Number(!office));$('monitor').textContent=office?'▣  Monitor':'▾  Lower monitor';$('monitor').disabled=!!blackout;scene.style.filter=blackout?'brightness(.025)':office&&g.light.some(Boolean)?'brightness(1.35)':'';
for(let i=0;i<2;i++){let d=$(i?'rd':'ld'),l=$(i?'rl':'ll');d.textContent=(i?'R':'L')+' door '+(g.closed[i]?'↓':'↑');l.textContent=(i?'R':'L')+' light';d.classList.toggle('active',g.closed[i]);l.classList.toggle('active',g.light[i]);d.disabled=l.disabled=!office||!!blackout;d.setAttribute('aria-pressed',g.closed[i]);l.setAttribute('aria-pressed',g.light[i]);doors[i].style.transform='translateY('+((g.pos[i]-1)*100)+'%)'}
$('world').style.transform=office?'translateX('+(-pan*11)+'vw)':'';
 if(!office)[...$('map').children].forEach((b,i)=>b.classList.toggle('active',i===cam));
 const occupants=g.actors.filter(a=>currentRoom(a)===cam);$('roster').textContent=office?'':occupants.map(a=>a.name).join('   /   ');
 const xCam=rooms.map((_,r)=>g.actors.map((a,i)=>34+(i*19+r*7)%38));
 g.actors.forEach((actor,i)=>{
   const el=sprites[i], room=currentRoom(actor);
   el.hidden=blackout || (office ? room<8 || !g.light[actor.side] || g.pos[actor.side]>=.87 : room!==cam);
   if(el.hidden)return;
   el.style.left=(office?([11,85,91][i]):xCam[cam][i])+'%';
   el.style.bottom=(office?26:(cam<2?20:16))+'%';
   el.style.height=(office?56:(cam<2?38:60))+'%';
 });
}
function act(i,light){if(mode!=='game'||paused||blackout||view>=0)return;let a=light?game.light:game.closed;a[i]=!a[i];tone(light?280:130,.09,.045,'square',75);renderGame()}
function monitor(){if(mode==='game'&&!paused&&!blackout)fadeTo(switchMonitor,true)}
function switchMonitor(){if(mode!=='game'||paused||blackout)return;view=view<0?cam:-1;tone(430,.1,.06,'triangle',120);renderGame()}
function selectCam(i){if(cam!==i && mode==='game'&&!paused&&view>=0)fadeTo(()=>switchCamera(i),true)}
function switchCamera(i){if(mode!=='game'||paused||view<0)return;cam=view=i;tone(480,.07,.045);renderGame()}
const lostTrack = new Audio('lost-feed.mp3');
lostTrack.preload='auto';
lostTrack.volume=.44;
const lostDuration=18338;
let lostAnimations=[],lostBuffer,lostLoad,lostSource;
function prepareLostAudio(){
 if(!ac || lostLoad)return;
 lostLoad=fetch(lostTrack.src).then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b))
   .then(b=>{lostBuffer=b}).catch(()=>{});
}
function stopLostAudio(){
 if(lostSource){lostSource.stop();lostSource=null}
 lostTrack.pause();
}
function syncLostEnding(){
 if(mode!=='lost')return;
 stopLostAudio();
 for(const animation of lostAnimations){
   if(document.hidden)animation.pause();else animation.play();
 }
 if(document.hidden || !audioOn)return;
 const offset=(lostAnimations[0]?.currentTime||0)/1000;
 if(lostBuffer && ac?.state==='running'){
   const source=ac.createBufferSource(),gain=ac.createGain();
   source.buffer=lostBuffer;gain.gain.value=.44;
   source.connect(gain).connect(ac.destination);
   source.onended=()=>{source.disconnect();gain.disconnect();if(lostSource===source)lostSource=null};
   lostSource=source;source.start(0,Math.min(offset,lostBuffer.duration));return;
 }
 lostTrack.currentTime=offset;lostTrack.play().catch(()=>{});
}
function lostEnding(){
 mode='lost';
 const layer=$('lostFeed');
 const performer=cast[Math.floor(Math.random()*cast.length)];
 layer.style.setProperty('--lost-face','url(scare-'+performer.image+'.webp)');
 layer.setAttribute('aria-label',performer.name+' plays the music box in the dark');
 show('lostFeed',true);
 const clock=layer.animate([{opacity:1},{opacity:1}],{duration:lostDuration});
 lostAnimations=layer.getAnimations({subtree:true});
 syncLostEnding();
 clock.finished.then(()=>{
   stopLostAudio();lostAnimations=[];show('lostFeed',false);menu();
 });
}
function finish(win,reason,attacker){
 if(mode!=='game')return;
 mode='end';screen.className='playing';$('world').style.transform='';sprites.forEach(el=>el.hidden=true);
 ['play','motion','doors'].forEach(id=>show(id,false));$('status').textContent=win?'SHIFT COMPLETE':'SIGNAL LOST';closeDialog=menu;
 const report=custom?'CUSTOM NIGHT':'NIGHT 0'+night;
 if(win){
   tone(524,.85,.07);
   if(custom)return modal(report,'6:00 AM','<p>You survived with AI levels '+customLevels.join(' / ')+'.</p>',[['Change AI levels',customScreen],['Main menu',menu]]);
   cleared=Math.max(cleared,night);try{localStorage.speedShiftWins=cleared}catch{}
   const complete=night===5;if(!complete)night++;
   modal(report,'6:00 AM',complete?'<p>You survived all five nights.</p>':'<p>The morning crew has arrived. Your next shift is unlocked.</p>',complete?[['Main menu',menu],['Replay night 1',()=>{night=1;beginNight()}]]:[['Start next night',startGame],['Main menu',menu]]);
 }else{
   scene.style.filter='brightness(.1)';
   if(Math.random()<.5){lostEnding();return}
   jumpScare(attacker,()=>modal(report,'Shift failed','<p>'+reason+'</p>',[['Retry night',startGame],[custom?'Change AI levels':'Main menu',custom?customScreen:menu]]));

 }
}
function pauseMenu(){if(mode!=='game')return;paused=true;closeDialog=()=>{paused=false;show('modal',false)};modal('SECURITY / STANDBY','Shift paused','<p>The clock and all three streamers are paused.</p>',[['Resume shift',()=>{paused=false;show('modal',false)}],['Tutorial',()=>tutorial()],['Title screen',menu]])}
$('start').onclick=()=>fadeTo(()=>{custom=false;beginNight()});$('guide').onclick=()=>fadeTo(()=>tutorial());$('custom').onclick=()=>fadeTo(customScreen);$('pause').onclick=()=>fadeTo(pauseMenu);$('monitor').onclick=()=>fadeTo(monitor,true);['ld','ll','rl','rd'].forEach((id,i)=>$(id).onclick=()=>fadeTo(()=>act(Number(i>1),i===1||i===2),true));rooms.forEach((n,i)=>{let b=document.createElement('button');b.textContent='CAM '+String(i+1).padStart(2,'0')+' / '+n;b.onclick=()=>fadeTo(()=>selectCam(i),true);$('map').append(b)});$('sound').onclick=()=>{if(awaitingMusicGesture && titleVisible() && audioOn){syncTitleMusic();return}audioOn=!audioOn;if(!audioOn){stopScream();ac?.suspend()}else audioStart();syncTitleMusic();$('sound').textContent=audioOn?'◖))   AUDIO ON':'◖×   AUDIO OFF'};
addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;let k=e.key.toLowerCase();if(!$('modal').hidden){if(k==='escape' && closeDialog)fadeTo(closeDialog);return}if(k==='enter'&&mode==='menu'&&(document.activeElement===document.body||document.activeElement===$('start'))){e.preventDefault();fadeTo(beginNight)}if(mode!=='game')return;if(k===' '){e.preventDefault();monitor()}if(k==='escape')fadeTo(pauseMenu);if(k==='a'||k==='d')act(Number(k==='d'),false);if(k==='q'||k==='e')act(Number(k==='e'),true);if(/^[1-8]$/.test(k))selectCam(+k-1)});
document.addEventListener('visibilitychange',()=>{syncTitleMusic();syncLostEnding();if(document.hidden){stopScream();if(mode==='game'&&!paused)pauseMenu()}});
function geometry(){return {x:canvas.clientWidth*(.84-pan*.11),len:Math.min(canvas.clientHeight*.21,150)}}
screen.addEventListener('pointerdown',e=>{if(mode!=='game'||paused||view>=0)return;let {x,len}=geometry();if(Math.hypot(e.clientX-x-Math.sin(chain.angle)*len,e.clientY-Math.cos(chain.angle)*len)<32){drag=true;screen.setPointerCapture(e.pointerId)}});screen.addEventListener('pointermove',e=>{if(mode==='game'&&!paused&&view<0&&!drag){targetPan=Math.max(-1,Math.min(1,2*e.clientX/screen.clientWidth-1))}if(!drag)return;let {x}=geometry();chain.angle=Math.max(-1.35,Math.min(1.35,Math.atan2(e.clientX-x,Math.max(1,e.clientY))));chain.v=0});screen.addEventListener('pointerup',()=>drag=false);screen.addEventListener('pointercancel',()=>drag=false);
function motion(dt){const w=canvas.clientWidth,h=canvas.clientHeight;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}pen.clearRect(0,0,w,h);if(view<0&&!blackout){if(!drag){chain.v+=(-12*Math.sin(chain.angle)-.55*chain.v)*dt;chain.angle+=chain.v*dt}const {x,len}=geometry();pen.save();pen.translate(x,0);pen.rotate(-chain.angle);pen.strokeStyle='#777469';pen.lineWidth=2;pen.setLineDash([3,2]);pen.beginPath();pen.moveTo(0,0);pen.lineTo(0,len);pen.stroke();pen.fillStyle='#b8a68a';pen.fillRect(-5,len-2,10,18);pen.restore()}else if(view>=0){pen.fillStyle='rgba(203,224,206,.05)';pen.fillRect(0,(real*34)%h,w,9);pen.fillStyle='rgba(179,183,142,.12)';for(let j=0;j<12;j++)pen.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*12,1)}}
function loop(ms){let dt=Math.min(.05,(ms-last)/1000||0);last=ms;real+=dt;if(mode==='game'&&!paused){tick(dt);if(mode==='game')motion(dt)}else if(mode==='menu')$('stampTime').textContent=new Date(real*1000).toISOString().slice(11,19);titleGlitch();requestAnimationFrame(loop)}
menu();requestAnimationFrame(loop);
