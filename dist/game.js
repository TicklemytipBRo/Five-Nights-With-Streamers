'use strict';
const $=id=>document.getElementById(id), screen=$('screen'), scene=$('scene'), person=$('person'), doors=[...$('doors').children], canvas=$('motion'), pen=canvas.getContext('2d');
const rooms=['Show stage','Arcade floor','Ballroom','Ball pit','Playplace','Creepy hallway','Storage room','Dinner hall','Prize corner','Backstage','Kitchen','Maintenance','East corridor','West corridor'], photos=rooms.map((_,i)=>'cam'+String(i+1).padStart(2,'0')), shiftLength=205;
let night=1,cleared=0;
try{cleared=Math.min(5,Math.max(0,Number(localStorage.speedShiftWins)||0));night=Math.min(5,cleared+1)}catch{}
let mode='menu',paused=false,audioOn=true,ac,masterGain,hum,game,view=-1,cam=0,last=0,real=0,drag=false,blackout=0,swipeStart=null,lureCooldown=0,lastFreePointer=null,lastMonitorFlick=0,mouthClicks=0,mouthEggBusy=false;
const defaultSettings={volume:.8,staticLevel:2,cameraNoise:true,reducedMotion:false,screenShake:true,lookSensitivity:7,hints:true};
let settings={...defaultSettings};
try{const saved=JSON.parse(localStorage.streamerSettings);if(saved&&typeof saved==='object')settings={...settings,...saved}}catch{}
settings.volume=Math.max(0,Math.min(1,Number(settings.volume)||0));
settings.staticLevel=Math.max(0,Math.min(3,Math.round(Number(settings.staticLevel)||0)));
settings.lookSensitivity=Math.max(3,Math.min(12,Number(settings.lookSensitivity)||7));
for(const key of ['cameraNoise','reducedMotion','screenShake','hints'])settings[key]=Boolean(settings[key]);
let custom=false,challenge=false,challengeModifiers={powerSurge:false,lightsOut:false,cameraFault:false},customLevels=[5,5,5,5,5],targetPan=0,pan=0,closeDialog=null;
try {const values=JSON.parse(localStorage.streamerLevels);if(Array.isArray(values)&&values.length===cast.length&&values.every(v=>Number.isInteger(v)&&v>=0&&v<=20))customLevels=values}catch{}
const sprites=cast.map(p=>{const el=document.createElement('img');el.src=p.image+'.webp';el.alt=p.name;$('actors').append(el);return el});
let chain={angle:.05,v:0}, currentArt='';

const titleMusic = new Audio('title-music.mp3');
titleMusic.loop = true;
titleMusic.preload = 'auto';
titleMusic.volume = .40*settings.volume;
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
let fading=false,fadeQueue=[];
function fadeTo(action,fast=false){
 if(fading){fadeQueue.push({action,fast});return}
 if(document.hidden || reduceMotion.matches || settings.reducedMotion){action();return}
 fading=true;
 const veil=$('screenFade'), time=fast?65:105;
 veil.animate([{opacity:0},{opacity:1}],{duration:time,fill:'forwards'}).finished.then(()=>{
   action();
   const reveal=veil.animate([{opacity:1},{opacity:0}],{duration:time+45,fill:'forwards'});
   return reveal.finished;
 }).finally(()=>{veil.getAnimations().forEach(a=>a.cancel());fading=false;if(fadeQueue.length){const next=fadeQueue.shift();requestAnimationFrame(()=>fadeTo(next.action,next.fast))}});
}
const poster=new Image();poster.src='title.webp';
const preloadMouthEggImage=new Image();preloadMouthEggImage.src='speed-mouth-secret.webp';preloadMouthEggImage.decode?.().catch(()=>{});
const secretMouth=$('secretMouth');
function layoutSecretMouth(){
 if(!poster.naturalWidth||!scene.clientWidth||!scene.clientHeight)return;
 const scale=Math.min(scene.clientWidth/poster.naturalWidth,scene.clientHeight/poster.naturalHeight);
 const ox=(scene.clientWidth-poster.naturalWidth*scale)/2,oy=(scene.clientHeight-poster.naturalHeight*scale)/2;
 secretMouth.style.left=((ox+poster.naturalWidth*.752*scale)/scene.clientWidth*100)+'%';
 secretMouth.style.top=((oy+poster.naturalHeight*.67*scale)/scene.clientHeight*100)+'%';
 secretMouth.style.width=(poster.naturalWidth*.055*scale/scene.clientWidth*100)+'%';
 secretMouth.style.height=(poster.naturalHeight*.085*scale/scene.clientHeight*100)+'%';
}
poster.addEventListener('load',layoutSecretMouth);addEventListener('resize',layoutSecretMouth);
const faultCanvas=$('titleFault'), faultPen=faultCanvas.getContext('2d');
// Regions follow the three faces in the original 1672:941 title artwork.
const faceRegions=[
 [[.333,.36],[.392,.275],[.473,.282],[.501,.475],[.406,.695],[.338,.655]],
 [[.466,.27],[.513,.152],[.633,.113],[.686,.191],[.666,.618],[.571,.754],[.505,.657]],
 [[.661,.12],[.730,.035],[.844,.014],[.940,.103],[.927,.421],[.856,.775],[.776,.738],[.693,.504]]
];
let nextFault=1.1, faultUntil=0, faultIndex=0, faultSeed=0, faultDrawn=false;
function titleGlitch(){
 const active=titleVisible() && !document.hidden && poster.naturalWidth && !reduceMotion.matches && !settings.reducedMotion;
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
const staticCanvas=$('titleStatic'), staticPen=staticCanvas.getContext('2d');
staticCanvas.width=320;staticCanvas.height=180;
let nextStatic=0;
function updateStatic(){
 const title=titleVisible(),camera=mode==='game'&&view>=0&&settings.cameraNoise;
 const active=(title&&settings.staticLevel>0)||camera;
 if(!active||document.hidden||settings.reducedMotion){screen.classList.remove('signal-live');if(settings.reducedMotion)staticPen.clearRect(0,0,staticCanvas.width,staticCanvas.height);return}
 screen.classList.add('signal-live');
 if(real<nextStatic)return;
 nextStatic=real+(camera?.11:.065);
 const image=staticPen.createImageData(staticCanvas.width,staticCanvas.height),data=image.data;
 for(let i=0;i<data.length;i+=4){const shade=Math.random()<.5?0:255;data[i]=shade;data[i+1]=shade;data[i+2]=shade;data[i+3]=Math.random()*190}
 staticPen.putImageData(image,0,0);
 staticPen.fillStyle='rgba(255,255,255,.28)';
 for(let n=0;n<3;n++){const y=Math.random()*staticCanvas.height;staticPen.fillRect(0,y,staticCanvas.width,1+Math.random()*3)}
}
const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
function audioStart(){try{if(!ac){ac=new AudioContext();masterGain=ac.createGain();masterGain.gain.value=settings.volume;masterGain.connect(ac.destination);hum=ac.createOscillator();const gain=ac.createGain();hum.type='sine';hum.frequency.value=45;gain.gain.value=.025;hum.connect(gain).connect(masterGain);hum.start()}if(audioOn)ac.resume().catch(()=>{})}catch{}}
function tone(f,d=.14,level=.07,type='sine',end=f){if(!audioOn||!ac)return;const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,ac.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(15,end),ac.currentTime+d);g.gain.setValueAtTime(.001,ac.currentTime);g.gain.exponentialRampToValueAtTime(level,ac.currentTime+.015);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);o.connect(g).connect(masterGain||ac.destination);o.start();o.stop(ac.currentTime+d+.02)}
const fx={
 door:new Audio('https://www.myinstants.com/media/sounds/animatronic-in-door.mp3'),
 ambient:new Audio('https://www.myinstants.com/media/sounds/fnaf-ambience-extended_trim.mp3'),
 caseohFirstMove:new Audio('https://www.myinstants.com/media/sounds/ballora-music-box.mp3'),
 doorMove:new Audio('https://www.myinstants.com/media/sounds/door-slamming-fnaf-1-sound-effects.mp3'),
 lightPress:new Audio('https://www.myinstants.com/media/sounds/fnaf-light-sound.mp3'),
 sixAm:new Audio('https://www.myinstants.com/media/sounds/6am-fnaf1.mp3'),
 secret:new Audio('https://www.myinstants.com/media/sounds/fnaf-ennard-jumpscare_srRsKIJ.mp3'),
 monitor:new Audio('https://www.myinstants.com/media/sounds/fnaf-open-camera-sound.mp3'),
 footsteps:new Audio('https://www.myinstants.com/media/sounds/fnaf-1-footsteps.mp3')
};
Object.values(fx).forEach(a=>{a.preload='auto'});
const phoneSounds={
 ring:new Audio('https://www.myinstants.com/media/sounds/old-old-phone-ringing.mp3'),
 voice:new Audio('phone-guy.mp3'),
 hangup:new Audio('https://www.myinstants.com/media/sounds/dial-tone.mp3')
};
const finalSounds={
 stabbing:new Audio('https://www.myinstants.com/media/sounds/stabbing-x3.mp3'),
 groan:new Audio('https://www.myinstants.com/media/sounds/fnaf-groan.mp3'),
 music:new Audio('https://www.myinstants.com/media/sounds/fnaf-bad-ending.mp3')
};
const mouthEggSounds={
 whisper:new Audio('https://www.myinstants.com/media/sounds/why-are-you-hiding.mp3'),
 jumpscare:new Audio('https://www.myinstants.com/media/sounds/fnaf-ennard-jumpscare_srRsKIJ.mp3')
};
phoneSounds.ring.loop=true;phoneSounds.ring.volume=.72;phoneSounds.voice.volume=1;phoneSounds.hangup.volume=.78;
Object.values(phoneSounds).forEach(a=>{a.preload='auto';a.muted=!audioOn});
Object.values(finalSounds).forEach(a=>{a.preload='auto';a.muted=!audioOn});
Object.values(mouthEggSounds).forEach(a=>{a.preload='auto';a.muted=!audioOn});
let phoneCallState='idle';
function resetPhoneCall(){phoneCallState='idle';$('answerPhone').classList.remove('ringing');show('answerPhone',false);for(const audio of Object.values(phoneSounds)){audio.pause();try{audio.currentTime=0}catch{}}}
function completePhoneCall(){if(phoneCallState!=='hangup')return;phoneCallState='complete';show('answerPhone',false);if(game)renderGame()}
function playPhoneHangup(){if(phoneCallState!=='message')return;phoneCallState='hangup';phoneSounds.hangup.currentTime=0;if(!audioOn){completePhoneCall();return}phoneSounds.hangup.play().catch(completePhoneCall)}
function startPhoneCall(){phoneCallState='ringing';$('answerPhone').classList.add('ringing');show('answerPhone',true);if(audioOn)phoneSounds.ring.play().catch(()=>{});renderGame()}
function answerPhone(){if(phoneCallState!=='ringing')return;phoneCallState='message';$('answerPhone').classList.remove('ringing');show('answerPhone',false);phoneSounds.ring.pause();phoneSounds.ring.currentTime=0;phoneSounds.voice.currentTime=0;if(!audioOn){playPhoneHangup();return}phoneSounds.voice.play().catch(playPhoneHangup)}
function syncPhoneAudio(){for(const audio of Object.values(phoneSounds))audio.muted=!audioOn;if(!audioOn){for(const audio of Object.values(phoneSounds))audio.pause();return}if(phoneCallState==='ringing')phoneSounds.ring.play().catch(()=>{});else if(phoneCallState==='message')phoneSounds.voice.play().catch(playPhoneHangup);else if(phoneCallState==='hangup')phoneSounds.hangup.play().catch(completePhoneCall)}
phoneSounds.voice.onended=playPhoneHangup;phoneSounds.voice.onerror=playPhoneHangup;phoneSounds.hangup.onended=completePhoneCall;phoneSounds.hangup.onerror=completePhoneCall;
function playFx(name,volume=1){if(!audioOn)return;const a=fx[name];if(!a)return;try{a.pause();a.currentTime=0}catch{}a.volume=volume*settings.volume;a.play().catch(()=>{})}
function stopFx(){Object.values(fx).forEach(a=>{a.pause();try{a.currentTime=0}catch{}})}
function applySettings(){
 titleMusic.volume=.40*settings.volume;
 for(const a of Object.values(fx))a.volume=settings.volume;
 phoneSounds.ring.volume=.72*settings.volume;phoneSounds.voice.volume=settings.volume;phoneSounds.hangup.volume=.78*settings.volume;
 for(const a of Object.values(finalSounds))a.volume=settings.volume;
 for(const a of Object.values(characterScareSounds))a.volume=.65*settings.volume;
 breachAudio.volume=.65*settings.volume;
 if(masterGain&&ac)masterGain.gain.setTargetAtTime(settings.volume,ac.currentTime,.04);
 screen.style.setProperty('--intro-static',[0,.08,.18,.31][settings.staticLevel]);
 screen.classList.toggle('camera-noise',settings.cameraNoise);
 screen.classList.toggle('reduced-motion',settings.reducedMotion);
}
function saveSettings(){try{localStorage.streamerSettings=JSON.stringify(settings)}catch{}applySettings()}
function settingsScreen(){
 menu();mode='settings';closeDialog=menu;
 const html='<p>Adjust the sound, signal and controls for your shift.</p><div class="settings-list">'+
 '<label class="setting-row"><span>Master volume <output id="volumeValue"></output></span><input id="settingVolume" type="range" min="0" max="100" step="1" value="'+Math.round(settings.volume*100)+'"></label>'+
 '<label class="setting-row"><span>Intro static</span><select id="settingStatic"><option value="0">Off</option><option value="1">Light</option><option value="2">Medium</option><option value="3">Heavy</option></select></label>'+
 '<label class="setting-row"><span>Camera interference</span><input id="settingCameraNoise" type="checkbox" '+(settings.cameraNoise?'checked':'')+'></label>'+
 '<label class="setting-row"><span>Reduce flashing and motion</span><input id="settingReducedMotion" type="checkbox" '+(settings.reducedMotion?'checked':'')+'></label>'+
 '<label class="setting-row"><span>Screen shake</span><input id="settingScreenShake" type="checkbox" '+(settings.screenShake?'checked':'')+'></label>'+
 '<label class="setting-row"><span>Mouse look sensitivity <output id="sensitivityValue"></output></span><input id="settingSensitivity" type="range" min="3" max="12" step="1" value="'+settings.lookSensitivity+'"></label>'+ 
 '<label class="setting-row"><span>Gameplay hints</span><input id="settingHints" type="checkbox" '+(settings.hints?'checked':'')+'></label></div>';
 modal('SYSTEM / PREFERENCES','Options',html,[['Done',menu],['Reset defaults',()=>{settings={...defaultSettings};saveSettings();settingsScreen()}]]);
 const volume=$('settingVolume'),sensitivity=$('settingSensitivity');
 $('settingStatic').value=String(settings.staticLevel);
 const refresh=()=>{$('volumeValue').textContent=volume.value+'%';$('sensitivityValue').textContent=sensitivity.value};refresh();
 volume.oninput=()=>{settings.volume=Number(volume.value)/100;refresh();saveSettings()};
 sensitivity.oninput=()=>{settings.lookSensitivity=Number(sensitivity.value);refresh();saveSettings()};
 $('settingStatic').onchange=e=>{settings.staticLevel=Number(e.target.value);saveSettings()};
 for(const [id,key] of [['settingCameraNoise','cameraNoise'],['settingReducedMotion','reducedMotion'],['settingScreenShake','screenShake'],['settingHints','hints']])$(id).onchange=e=>{settings[key]=e.target.checked;saveSettings()};
}
const breachAudio = new Audio('breach.mp3');
breachAudio.preload = 'auto';
breachAudio.volume = .65;
const characterScareSounds = Object.fromEntries(Object.entries({
 speed:'https://www.myinstants.com/media/sounds/jumpscare-sound-fnaf-4.mp3',
 joe:'https://www.myinstants.com/media/sounds/five-nights-at-freddys-full-scream-sound_2.mp3',
 nick:'https://www.myinstants.com/media/sounds/five-nights-at-freddys-3-springtraps-jumpscare-brightened.mp3',
 caseoh:'https://www.myinstants.com/media/sounds/fnaf-6-jumpscare-sound-effect.mp3',
 jynxzi:'https://www.myinstants.com/media/sounds/fnaf-2-screamer-jumpscare.mp3'
}).map(([image,url])=>{const audio=new Audio(url);audio.preload='auto';audio.volume=.65;return [image,audio]}));
applySettings();
let screamBuffer, screamLoad, screamSource;
const scareFrames = cast.map(actor=>{
 const frame = new Image(); frame.src='scare-'+actor.image+'.webp'; return frame;
});
function prepareScream(){
 if(!ac || screamLoad)return;
 screamLoad=fetch(breachAudio.src).then(r=>r.arrayBuffer()).then(bytes=>ac.decodeAudioData(bytes))
   .then(buffer=>{screamBuffer=buffer}).catch(()=>{});
}
function playScream(image){
 if(!audioOn || document.hidden)return;
 const characterSound=characterScareSounds[image];
 if(characterSound){
   characterSound.pause();characterSound.currentTime=0;characterSound.volume=.65*settings.volume;characterSound.muted=false;
   characterSound.play().catch(()=>{if(audioOn){breachAudio.currentTime=0;breachAudio.play().catch(()=>{})}});
   return;
 }
 if(!screamBuffer || !ac || ac.state!=='running'){
   breachAudio.currentTime=0;breachAudio.play().catch(()=>{});return;
 }
 const source=ac.createBufferSource(), gain=ac.createGain();
 source.buffer=screamBuffer;gain.gain.value=.65;source.connect(gain).connect(masterGain||ac.destination);
 source.onended=()=>{source.disconnect();gain.disconnect();if(screamSource===source)screamSource=null};
 screamSource=source;source.start();
}
function stopScream(){
 if(screamSource){screamSource.stop();screamSource=null}
 Object.values(characterScareSounds).forEach(audio=>{audio.pause();try{audio.currentTime=0}catch{}});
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
   if(profile){playScream(image);tone(61,.23,.08,'triangle',24)}
   setTimeout(()=>{
     stopScream();layer.classList.remove('strike');show('breach',false);screen.classList.remove('breached');
     if(mode==='end' || mode==='preview')onFinish();
   },profile?1900:650);
 },delay);
}
function flash(){if(!settings.screenShake||settings.reducedMotion)return;screen.classList.remove('glitch');void screen.offsetWidth;screen.classList.add('glitch')}
function art(name){if(name!==currentArt){scene.style.backgroundImage='url('+name+'.webp'+(name==='office'?'?v=preplaced-office-20261207':'')+')';currentArt=name}}
function show(id,val){$(id).hidden=!val}function setPerson(on,size,x,y){person.hidden=!on;if(on){person.style.backgroundSize='auto '+size+'%';person.style.backgroundPosition=x+'% '+y+'%'}}
function footer(){ $('footName').textContent=challenge?'CHALLENGE NIGHT':custom?'CUSTOM NIGHT':'NIGHT '+String(night).padStart(2,'0')+' / 05'}
function menu(){
  resetPhoneCall();stopFx();for(const a of [...Object.values(finalSounds),...Object.values(mouthEggSounds)]){a.pause();try{a.currentTime=0}catch{}}mode='menu';custom=false;challenge=false;paused=false;drag=false;mouthClicks=0;mouthEggBusy=false;screen.className='title';$('world').style.transform='';
  ['modal','play','doors','motion','person','nightEnd','secretScare','finalEnding','mouthEgg','mouthEggImage','bonusEnding'].forEach(x=>show(x,false));$('mouthEgg').classList.remove('show-image');show('secretMouth',true);layoutSecretMouth();
  ['menu','feedStamp'].forEach(x=>show(x,true));
  sprites.forEach(el=>{el.hidden=true;el.style.cssText='';el.className=''});
  scene.style.filter='';art('title');$('status').textContent='SYSTEM ONLINE';show('extras',cleared>=5);
  $('start').querySelector('span').textContent=cleared===5?'Replay night 5':cleared?'Continue shift':'Start night 1';footer();applySettings();syncTitleMusic();
}
function modal(eye,title,html,buttons){$('eyebrow').textContent=eye;$('modalTitle').textContent=title;$('copy').innerHTML=html;$('modalButtons').replaceChildren();buttons.forEach(([label,fn],i)=>{let b=document.createElement('button');b.textContent=label;if(!i)b.className='primary';b.onclick=()=>fadeTo(fn);$('modalButtons').append(b)});show('modal',true);syncTitleMusic();$('modalButtons').firstChild.focus()}
const lessons=[
  ['The security office','office','Move the mouse left or right to look toward either doorway. Move your cursor downward across the long monitor bar to raise or lower the cameras. Hold Q or E, or press and hold a wall light, to illuminate that hallway; release to switch it off.'],
 ['Watch the cameras','stage','Move your cursor downward across the long monitor bar to open or close the cameras. Pick a camera from the map. Each feed shows every streamer currently in that room. Use the audio lure button to draw nearby streamers toward the selected camera.'],
 ['Know the routes','west','Nick and CaseOh approach from the left. Speed and Jynxzi come from the right. Joe takes a fixed route through the storage room and dinner hall. Watch Joe’s camera to freeze his timer. The cameras cover the ballroom, ball pit, playplace, creepy hallway, storage room and dinner hall.'],
 ['Hold until dawn','east','A and D lower the left and right shutters. CaseOh and Nick use the left doorway. Speed, Joe and Jynxzi use the right. Lights, doors, monitor and audio lure draw power. Reach 6 AM to win.']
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
 modal('SHIFT SETUP','Custom night','<p>Set each streamer’s AI level. Level 0 leaves them out of the night; levels 1–20 include them and set their movement chance.</p><div id="sliders"></div>',[['Start custom night',startGame],['Main menu',menu]]);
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
function challengeScreen(){
 menu();challenge=true;custom=false;mode='setup';closeDialog=menu;
 const options=[
  ['powerSurge','Power surge','Battery drains 65% faster.'],
  ['lightsOut','Hall lights out','Door lights cannot be used.'],
  ['cameraFault','Camera fault','A random camera loses its feed for 8 seconds every 30 seconds.']
 ];
 const html='<p>Pick one or more modifiers. Campaign AI levels stay the same.</p><div class="challenge-options">'+options.map(([key,label,desc])=>'<label><span><strong>'+label+'</strong><small>'+desc+'</small></span><input type="checkbox" data-modifier="'+key+'" '+(challengeModifiers[key]?'checked':'')+'></label>').join('')+'</div>';
 modal('SHIFT SETUP / CHALLENGE','Challenge night',html,[['Start challenge',()=>{challenge=true;custom=false;beginNight()}],['Main menu',menu]]);
 footer();
 document.querySelectorAll('[data-modifier]').forEach(input=>input.onchange=()=>{challengeModifiers[input.dataset.modifier]=input.checked});
}
function extrasScreen(){
 if(cleared<5)return;
 menu();mode='extras';closeDialog=menu;
 const bios=[
  ['Nick Eh 30','LEFT ROUTE','Moves through the west hall. Listen for two hollow knocks.'],
  ['IShowSpeed','RIGHT ROUTE','Rushes down the east side. His warning is a sharp descending chirp.'],
  ['Joe Bartolozzi','CAMERA SHY','Follows a fixed route and pauses while you watch his current camera.'],
  ['CaseOh','LEFT ROUTE','Uses the ballroom and creepy hall. His warning is a low double thud.'],
  ['Jynxzi','RIGHT ROUTE','Cuts through the playplace and dinner hall. Listen for three quick beeps.']
 ];
 let found=false;try{found=localStorage.speedHiddenMessage==='1'}catch{}
 const cards=bios.map(([name,role,body])=>'<article><small>'+role+'</small><strong>'+name+'</strong><p>'+body+'</p></article>').join('');
 const message=found?'<div class="hidden-message"><small>RECOVERED TRANSMISSION</small><p>“If the feed shows an empty room, keep watching. The cameras remember where they went.”</p></div>':'<div class="hidden-message locked"><small>UNREAD TRANSMISSION</small><p>A message is buried somewhere in the title signal.</p></div>';
 modal('ARCHIVE / UNLOCKED','Extras',message+'<div class="extra-bios">'+cards+'</div>',[['Play bonus ending',bonusEnding],['Main menu',menu]]);
}
function biosScreen(){
 menu();mode='bios';closeDialog=menu;
 const bios=[
  ['IShowSpeed','THE RED-LIT RUNNER','The cameras catch him sprinting, then freeze on an empty hall. At the door, the only warning is the sound of his breath getting closer.'],
  ['Joe Bartolozzi','THE CAMERA-BOUND SHADOW','Joe follows a route that bends toward the right doorway. Keep his feed on screen and he waits; look away, and the next frame may be much closer.'],
  ['Nick Eh 30','THE WEST-HALL WATCHER','Nick keeps to the left side of the building. His silhouette appears at the end of the hall, then slips out of sight whenever the light flickers.'],
  ['CaseOh','THE HEAVY FOOTFALL','The floorboards announce CaseOh before the cameras do. A low rumble rolls through the ballroom and storage room as he closes in.'],
  ['Jynxzi','THE STATIC VOICE','Jynxzi moves between the playplace and dinner hall. His camera feed fills with static, and three clipped beeps mark the moment he leaves.']
 ];
 const cards=bios.map(([name,title,body])=>'<article><small>'+title+'</small><strong>'+name+'</strong><p>'+body+'</p></article>').join('');
 modal('PERSONNEL FILES / CLASSIFIED','Streamer Bios','<p>Every face on the monitor belongs to someone still moving through the building.</p><div class="streamer-bios">'+cards+'</div>',[['Back to title',menu]]);
}
function bonusEnding(){
 menu();mode='bonus';titleMusic.pause();show('menu',false);show('feedStamp',false);show('secretMouth',false);show('bonusEnding',true);
 $('bonusReturn').onclick=()=>fadeTo(menu);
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
 resetPhoneCall();phoneCallState='scheduled';show('paper',false);show('nightEnd',false);show('secretScare',false);
 sprites.forEach(el=>{el.hidden=true;el.style.cssText=''});
 audioStart();prepareScream();prepareLostAudio();mode='game';syncTitleMusic();paused=false;blackout=0;view=-1;cam=0;targetPan=pan=0;drag=false;
 game={time:0,power:100,closed:[false,false],light:[false,false],pos:[0,0],vel:[0,0],lureCooldown:0,nextAmbient:25,events:[],challenge,modifiers:{...challengeModifiers},cameraOutage:-1,cameraOutageUntil:0,nextCameraFault:32+Math.random()*8,actors:createActors(custom?customLevels:campaignLevels[night-1]),message:'',until:0};
 chain.angle=.11;chain.v=0;['menu','feedStamp','modal','person'].forEach(x=>show(x,false));
 show('play',true);show('motion',true);screen.className='playing';footer();$('status').textContent='SHIFT ACTIVE';note('Move the mouse to look around. Move down across the monitor bar to open or close cameras.',5);renderGame();
}
function note(s,t=3){game.message=s;game.until=game.time+t}
function recordIncident(actor,from,to,kind='move'){
 const destination=to>=14?(actor.side?'Right door':'Left door'):rooms[to]||rooms[from];
 const origin=from>=14?(actor.side?'East hall':'West hall'):rooms[from]||'Unknown room';
 game.events.push({time:game.time,actor:actor.name,from:origin,to:destination,kind});
}
function streamerTell(actor){
 const i=cast.findIndex(p=>p.image===actor.image),cues=[
  ['Two hollow knocks in the west hall.',()=>{tone(96,.13,.08,'triangle',68);setTimeout(()=>tone(78,.15,.07,'triangle',52),170)}],
  ['A sharp descending chirp cuts through the east hall.',()=>tone(760,.32,.07,'square',260)],
  ['A low camera hum pulses once.',()=>tone(170,.48,.06,'sine',58)],
  ['Two heavy thuds rumble from the west side.',()=>{tone(70,.22,.12,'triangle',45);setTimeout(()=>tone(62,.22,.1,'triangle',38),230)}],
  ['Three quick beeps echo from the east hall.',()=>{[560,690,820].forEach((f,n)=>setTimeout(()=>tone(f,.08,.055,'square',f+80),n*110))}]
 ];
 const [message,cue]=cues[i]||cues[0];note(message,2.2);cue();screen.classList.remove('tell-nick','tell-speed','tell-joe','tell-caseoh','tell-jynxzi');screen.classList.add('tell-'+actor.image);setTimeout(()=>screen.classList.remove('tell-'+actor.image),520);
}
function clockStamp(seconds){const segment=shiftLength/6,hour=Math.floor(seconds/segment)||12,minute=Math.min(59,Math.floor((seconds%segment)/segment*60));return hour+':'+String(minute).padStart(2,'0')+' AM'}
function incidentReportHtml(){
 const g=game;if(!g)return '<p>No incident data is available.</p>';
 const events=g.events||[],recent=events.slice(-18),older=events.length-recent.length;
 const list=recent.map(e=>'<li><time>'+clockStamp(e.time)+'</time><strong>'+e.actor+'</strong><span>'+e.from+' → '+e.to+'</span></li>').join('');
 return '<div class="report-stats"><span>POWER USED <strong>'+Math.round(100-g.power)+'%</strong></span><span>POWER LEFT <strong>'+Math.ceil(g.power)+'%</strong></span><span>STREAMER MOVES <strong>'+events.length+'</strong></span></div><h3>Incident log</h3>'+(events.length?'<ul class="incident-list">'+(older?'<li class="older">'+older+' earlier movements</li>':'')+list+'</ul>':'<p>No streamer movements were recorded this shift.</p>');
}
function showIncidentReport(title,buttons,isChallenge=challenge){modal(isChallenge?'CHALLENGE REPORT':'SHIFT REPORT',title,incidentReportHtml(),buttons)}
function tick(dt){let g=game;if(!g||['ringing','message','hangup'].includes(phoneCallState))return;g.time+=dt;if(phoneCallState==='scheduled'&&g.time>=10){startPhoneCall();return}g.lureCooldown=Math.max(0,g.lureCooldown-dt);if(g.time>=g.nextAmbient){playFx('ambient',.38);g.nextAmbient+=25}if(g.time>=shiftLength)return finish(true);if(blackout){blackout+=dt;if(blackout>3)finish(false,'The backup power failed.');return}
 if(g.challenge&&g.modifiers.cameraFault&&g.time>=g.nextCameraFault){g.cameraOutage=Math.floor(Math.random()*rooms.length);g.cameraOutageUntil=g.time+8;g.nextCameraFault=g.cameraOutageUntil+22+Math.random()*8;if(view>=0&&cam===g.cameraOutage)note('Camera '+String(cam+1).padStart(2,'0')+' feed lost.',8);tone(105,.35,.08,'sawtooth',32)}
 if(g.cameraOutage>=0&&g.time>=g.cameraOutageUntil)g.cameraOutage=-1;
 let usage=1+g.closed.filter(Boolean).length*2+g.light.filter(Boolean).length+(view>=0?.65:0);if(g.challenge&&g.modifiers.powerSurge)usage*=1.65;g.power=Math.max(0,g.power-dt*(.245+.012*(custom?3:night))*usage*.75);if(!g.power){blackout=.01;view=-1;g.closed=[false,false];g.light=[false,false];tone(110,1,.12,'triangle',20);note('Power lost.',4);renderGame();return}
for(let i=0;i<2;i++){let h=g.pos[i],v=g.vel[i],doorDt=dt*1.3;v+=(g.closed[i]?4.8:-6.2)*doorDt;h+=v*doorDt;if(h>1||h<0){let speed=Math.abs(v),floor=h>1;h=floor?1:0;if(speed>1.15)chain.v+=(i?1:-1)*speed*.11;v=speed>.8?-v*.16:0}g.pos[i]=h;g.vel[i]=v}
for(const actor of g.actors){
 if(g.time<shiftLength/6)continue; // Hold every streamer in place until the clock reaches 1 AM.
 const previousRoom=currentRoom(actor);
 const result=advanceActor(actor,dt,view,()=>1+Math.floor(Math.random()*20));
 if(result==='tell'){streamerTell(actor);continue}
 if(actor.image==='caseoh'&&(result==='move'||result==='door')&&actor.step===1&&!actor.firstMoveAudioPlayed){actor.firstMoveAudioPlayed=true;playFx('caseohFirstMove',.04)}
 if(result==='move'||result==='door')recordIncident(actor,previousRoom,currentRoom(actor),result);
 if(result==='attack')recordIncident(actor,currentRoom(actor),actor.side?15:14,'attack');
 if(result==='move'&&[5,12,13].includes(currentRoom(actor)))playFx('footsteps',.18);
 if(result==='door'){playFx('footsteps',.18);if(g.light[actor.side]&&g.pos[actor.side]<.87)playFx('door',.78);tone(72,.25,.08,'triangle',34);note(actor.name+' reached the '+(actor.side?'right':'left')+' hall.',2)}
 if(result==='attack'){
   if(g.pos[actor.side]<.87)return finish(false,actor.name+' entered through the '+(actor.side?'right':'left')+' door.',actor);
   tone(95,.45,.13,'sawtooth',28);chain.v+=(actor.side?1:-1)*.8;
   note('Impact on the '+(actor.side?'right':'left')+' shutter.',3);
   actor.step=0;actor.remaining=actor.interval;
 }
}
pan+=(targetPan-pan)*(1-Math.exp(-settings.lookSensitivity*dt));
renderGame()}
function renderGame(){let g=game,office=view<0,cameraDown=!office&&g.challenge&&g.modifiers.cameraFault&&g.cameraOutage===cam&&g.time<g.cameraOutageUntil;screen.classList.toggle('camera-outage',cameraDown);screen.classList.toggle('watching',!office);screen.classList.toggle('office',office);screen.style.setProperty('--lamps',['left','right'].map((side,i)=>'radial-gradient(ellipse at '+side+' center,'+(g.light[i]?'#d8ba7948':'transparent')+',transparent 37%)').join(','));show('map',!office);show('doors',office&&!blackout);art(office?'office':photos[cam]);$('loc').textContent=office?'SECURITY OFFICE':'CAM '+String(cam+1).padStart(2,'0')+' / '+rooms[cam].toUpperCase();$('clock').textContent=(Math.floor(g.time/(shiftLength/6))||12)+' AM';$('hint').textContent=settings.hints&&g.time<g.until?g.message:'';$('charge').textContent=Math.ceil(g.power)+'%';$('loadMeter').textContent='LOAD '+(1+g.closed.filter(Boolean).length+g.light.filter(Boolean).length+Number(!office));show('lure',!office);show('monitorGrip',!blackout);$('monitorGrip').querySelector('span').textContent='MOVE DOWN ACROSS BAR TO TOGGLE CAMERAS';$('monitorGrip').setAttribute('aria-label','Move the cursor down across the monitor bar to open or close cameras');$('lure').disabled=blackout||g.lureCooldown>0; $('lure').textContent=g.lureCooldown>0?'LURE RECHARGING '+Math.ceil(g.lureCooldown)+'s':'PLAY AUDIO LURE';scene.style.filter=blackout||cameraDown?'brightness(.025)':office&&g.light.some(Boolean)?'brightness(1.35)':'';
for(let i=0;i<2;i++){let d=$(i?'rd':'ld'),l=$(i?'rl':'ll'),lightsOut=g.challenge&&g.modifiers.lightsOut;d.textContent=(i?'R':'L')+' door '+(g.closed[i]?'↓':'↑');l.textContent=lightsOut?(i?'R':'L')+' light OUT':(i?'R':'L')+' light';d.classList.toggle('active',g.closed[i]);l.classList.toggle('active',g.light[i]);d.disabled=!office||!!blackout;l.disabled=!office||!!blackout||lightsOut;d.setAttribute('aria-pressed',g.closed[i]);l.setAttribute('aria-pressed',g.light[i]);doors[i].style.transform='translateY('+((g.pos[i]-1)*100)+'%)'}
$('world').style.transform=office?'translateX('+(-pan*11)+'vw)':'';
 [...$('map').querySelectorAll('button')].forEach(b=>{const selected=Number(b.dataset.camera)===cam+1;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected))});
 const occupants=g.actors.filter(a=>currentRoom(a)===cam);$('roster').textContent=office?'':cameraDown?'NO SIGNAL':occupants.map(a=>a.name).join('   /   ');
 const cameraHeight=35,cameraGap=1.6;
 const cameraWidths=occupants.map(actor=>{const el=sprites[actor.spriteIndex],ratio=el.naturalWidth&&el.naturalHeight?el.naturalWidth/el.naturalHeight:.5;return cameraHeight*screen.clientHeight*ratio/screen.clientWidth});
 const cameraTotal=cameraWidths.reduce((sum,width)=>sum+width,0)+cameraGap*Math.max(0,occupants.length-1);
 const cameraSlots=[];const cameraStart=5,cameraEnd=69;let cameraCursor=cameraStart+Math.max(0,(cameraEnd-cameraStart-cameraTotal)/2);
 cameraWidths.forEach(width=>{cameraSlots.push(cameraCursor+width/2);cameraCursor+=width+cameraGap});
 const hallwayCamera=[5,12,13].includes(cam);
 const doorwaySlots=new Map();
 for(let side=0;side<2;side++){
   const group=g.actors.filter(actor=>currentRoom(actor)>=14&&actor.side===side),widths=group.map(actor=>{const el=sprites[actor.spriteIndex],ratio=el.naturalWidth&&el.naturalHeight?el.naturalWidth/el.naturalHeight:.5;return 35*screen.clientHeight*ratio/screen.clientWidth});
   const zoneStart=side?52:5,zoneWidth=side?44:42,total=widths.reduce((sum,width)=>sum+width,0)+cameraGap*Math.max(0,group.length-1);let cursor=zoneStart+Math.max(0,(zoneWidth-total)/2);
   group.forEach((actor,index)=>{doorwaySlots.set(actor,cursor+widths[index]/2);cursor+=widths[index]+cameraGap});
 }
 g.actors.forEach((actor,i)=>{
   const el=sprites[actor.spriteIndex], room=currentRoom(actor), occupantIndex=occupants.indexOf(actor);
   el.hidden=blackout || (office ? room<14 || !g.light[actor.side] || g.pos[actor.side]>=.87 : room!==cam||cameraDown);
   if(el.hidden)return;
   el.style.left=(office?(doorwaySlots.get(actor)??(actor.side?75:25)):cameraSlots[occupantIndex])+'%';
   el.style.bottom=(office?26:(hallwayCamera?14:16))+'%';
   el.style.height=cameraHeight+'%';
 });
}
function holdLight(i){if(mode!=='game'||paused||blackout||view>=0||(game.challenge&&game.modifiers.lightsOut)||game.light[i])return;game.light[i]=true;playFx('lightPress',.72);if(game.pos[i]<.87&&game.actors.some(actor=>actor.side===i&&currentRoom(actor)>=14))playFx('door',.78);renderGame()}
function releaseLight(i){if(!game||!game.light[i])return;game.light[i]=false;renderGame()}
function act(i,light){if(light){holdLight(i);return}if(mode!=='game'||paused||blackout||view>=0)return;game.closed[i]=!game.closed[i];playFx('doorMove',.82);renderGame()}
function switchMonitor(){
 if(mode!=='game'||paused||blackout)return;
 view=view<0?cam:-1;playFx('monitor',.55);tone(430,.1,.06,'triangle',120);renderGame()
}
function playLure(){
 if(mode!=='game'||paused||blackout||view<0||game.lureCooldown>0)return;
 const lureAudio=new Audio('audio-lure.mp3');lureAudio.volume=.8;lureAudio.play().catch(()=>{});
 const nearby=[cam,...cameraLinks[cam]];
 for(const actor of game.actors){
  let current=actor.route.indexOf(currentRoom(actor));
  if(current<0||!nearby.includes(currentRoom(actor))||current>=actor.route.length-1)continue;
  const next=actor.route[current+1],nextDistance=cameraDistance[next]?.[cam]??99,currentDistance=cameraDistance[currentRoom(actor)]?.[cam]??99;
  if(nextDistance<currentDistance){actor.step=current+1;actor.remaining=Math.min(actor.remaining,1.2)}
 }
 game.lureCooldown=18;note('Audio lure played. Nearby streamers are moving toward this camera.',4);tone(420,.18,.09,'triangle',180);renderGame()
}
const cameraLinks=[[1,8,9],[0,2,3,8],[1,4,9,10],[1,4,11],[2,3,5,6],[4,6,9,11,13],[4,5,7,10,11,12],[6,10,12],[0,1,9],[0,2,5,8,10],[2,6,7,9,11,12],[3,5,6,10,13],[6,7,10,13],[5,11,12]];
const cameraPoints=[[50,8],[23,25],[50,25],[77,25],[88,44],[66,50],[38,50],[12,52],[14,74],[39,74],[65,75],[88,75],[34,84],[65,84]];
const cameraShort=['SHOW','ARCADE','BALLROOM','BALL PIT','PLAYPLACE','CREEPY HALL','STORAGE','DINNER HALL','PRIZES','BACKSTAGE','KITCHEN','MAINT.','EAST HALL','WEST HALL'];
function drawCameraMap(){
 const map=$('map'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.id='mapWires';svg.setAttribute('viewBox','0 0 1000 1000');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
 cameraLinks.forEach((links,from)=>links.forEach(to=>{if(to<=from)return;const line=document.createElementNS('http://www.w3.org/2000/svg','line');line.setAttribute('x1',cameraPoints[from][0]*10);line.setAttribute('y1',cameraPoints[from][1]*10);line.setAttribute('x2',cameraPoints[to][0]*10);line.setAttribute('y2',cameraPoints[to][1]*10);svg.append(line)}));
 map.replaceChildren(svg);
 rooms.forEach((name,i)=>{const b=document.createElement('button');b.type='button';b.textContent=String(i+1).padStart(2,'0')+' '+cameraShort[i];b.dataset.camera=String(i+1);b.title='CAM '+String(i+1).padStart(2,'0')+' / '+name;b.setAttribute('aria-label','Camera '+(i+1)+': '+name);b.style.left=cameraPoints[i][0]+'%';b.style.top=cameraPoints[i][1]+'%';b.onclick=()=>selectCam(Number(b.dataset.camera)-1);map.append(b)});
}
const cameraDistance=rooms.map((_,start)=>{const distances=Array(rooms.length).fill(99);distances[start]=0;const queue=[start];while(queue.length){const room=queue.shift();for(const next of cameraLinks[room])if(distances[next]>distances[room]+1){distances[next]=distances[room]+1;queue.push(next)}}return distances});
function monitorGesture(start,end){
 const dx=end.x-start.x,dy=end.y-start.y,r=$('monitorGrip').getBoundingClientRect();
 const landedInBar=end.x>=r.left-10&&end.x<=r.right+10&&end.y>=r.top-18&&end.y<=screen.clientHeight;
 if(Math.abs(dy)<Math.max(28,screen.clientHeight*.045)||Math.abs(dy)<Math.abs(dx)*1.15||!landedInBar)return false;
 if(dy>0){fadeTo(switchMonitor,true);return true}
 return false
}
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
 const reportChallenge=challenge,reportCustom=custom;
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
   stopLostAudio();lostAnimations=[];show('lostFeed',false);menu();showIncidentReport('Shift failed',[['Retry night',()=>reportChallenge?challengeScreen():reportCustom?customScreen():startGame()],[reportCustom?'Change AI levels':'Main menu',reportCustom?customScreen:menu]],reportChallenge);
 });
}
function nightTwoSecret(attacker){
 const reportChallenge=challenge;
 mode='secret';stopScream();stopLostAudio();show('modal',false);
 const profile=attacker||game.actors.filter(a=>currentRoom(a)>=14).sort((a,b)=>b.step/(b.route.length-1)-a.step/(a.route.length-1))[0]||game.actors.slice().sort((a,b)=>b.step/(b.route.length-1)-a.step/(a.route.length-1))[0];
 const layer=$('secretScare');layer.dataset.side=profile?.side?'right':'left';layer.classList.remove('dark','eyes-on');show('secretScare',true);screen.classList.add('secret-flicker');
 setTimeout(()=>{if(mode!=='secret')return;screen.classList.remove('secret-flicker');layer.classList.add('dark')},1050);
 setTimeout(()=>{if(mode!=='secret')return;layer.classList.add('eyes-on');playFx('secret',.95)},1400);
 setTimeout(()=>{if(mode!=='secret')return;stopFx();layer.classList.remove('dark','eyes-on');show('secretScare',false);menu();showIncidentReport('Shift failed',[['Retry night',()=>{if(reportChallenge)challengeScreen();else startGame()}],['Main menu',menu]],reportChallenge)},4800);
}
function nightEndSequence(onDone){
 const layer=$('nightEnd'),clock=$('endClock');layer.classList.remove('arrived');clock.textContent='5:59';show('nightEnd',true);
 setTimeout(()=>{if(mode!=='end')return;clock.textContent='6:00';layer.classList.add('arrived');playFx('sixAm',.78);setTimeout(()=>{if(mode!=='end')return;show('nightEnd',false);layer.classList.remove('arrived');onDone()},2200)},1100);
}
function playFinalSound(audio,fallbackMs,onDone){
 let finished=false;
 const finish=()=>{if(finished)return;finished=true;clearTimeout(fallback);audio.removeEventListener('ended',finish);audio.removeEventListener('error',finish);if(mode==='final')onDone()};
 const fallback=setTimeout(finish,fallbackMs);
 audio.currentTime=0;audio.volume=settings.volume;audio.muted=!audioOn;
 audio.addEventListener('ended',finish,{once:true});audio.addEventListener('error',finish,{once:true});
 if(audioOn)audio.play().catch(finish);else setTimeout(finish,250);
}
function playMouthEggSound(audio,volume,fallbackMs,onStart=()=>{}){
 return new Promise(resolve=>{
   let finished=false,started=false;
   const start=()=>{if(started)return;started=true;onStart()};
   const done=()=>{if(finished)return;finished=true;clearTimeout(timer);audio.removeEventListener('ended',done);audio.removeEventListener('error',done);resolve()};
   const timer=setTimeout(done,fallbackMs);
   audio.pause();try{audio.currentTime=0}catch{}
   audio.volume=volume*settings.volume;audio.muted=!audioOn;
   audio.addEventListener('ended',done,{once:true});audio.addEventListener('error',done,{once:true});
   if(audioOn)audio.play().then(start).catch(()=>{start();done()});else{start();setTimeout(done,500)}
 });
}
const waitMouthEgg=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function playMouthEgg(){
 if(mouthEggBusy||mode!=='menu')return;
 mouthEggBusy=true;mouthClicks=0;try{localStorage.speedHiddenMessage='1'}catch{}mode='mouth-easter';titleMusic.pause();stopFx();stopScream();stopLostAudio();resetPhoneCall();
 show('menu',false);show('feedStamp',false);show('secretMouth',false);show('mouthEgg',true);show('mouthEggImage',false);$('mouthEgg').classList.remove('show-image');
 await waitMouthEgg(650);if(mode!=='mouth-easter')return;
 await playMouthEggSound(mouthEggSounds.whisper,.24,12000);if(mode!=='mouth-easter')return;
 await playMouthEggSound(mouthEggSounds.jumpscare,1,12000,()=>{show('mouthEggImage',true);$('mouthEgg').classList.add('show-image')});if(mode!=='mouth-easter')return;
 await playMouthEggSound(mouthEggSounds.whisper,.24,12000);if(mode!=='mouth-easter')return;
 show('mouthEgg',false);menu();
}
secretMouth.addEventListener('click',e=>{
 e.preventDefault();e.stopPropagation();
 if(mode!=='menu'||mouthEggBusy)return;
 mouthClicks++;if(mouthClicks>=5)playMouthEgg();
});
function finalEndingSequence(){
 mode='final';stopFx();stopScream();stopLostAudio();resetPhoneCall();screen.className='final-black';$('status').textContent='SIGNAL LOST';
 ['menu','play','doors','motion','person','modal','paper','nightEnd','secretScare','lostFeed'].forEach(id=>show(id,false));
 $('world').style.transform='';show('finalEnding',true);show('finalImage',false);
 setTimeout(()=>{if(mode!=='final')return;playFinalSound(finalSounds.stabbing,4200,()=>{
   setTimeout(()=>{if(mode!=='final')return;playFinalSound(finalSounds.groan,5200,()=>{
     if(mode!=='final')return;show('finalImage',true);
     playFinalSound(finalSounds.music,22000,()=>{show('finalEnding',false);menu();showIncidentReport('Night 5 complete',[['View extras',extrasScreen],['Main menu',menu]])});
   })},2000);
 })},3000);
}
function finish(win,reason,attacker){
 if(mode!=='game')return;
 mode='end';screen.className='playing';$('world').style.transform='';sprites.forEach(el=>{el.hidden=true});
 ['play','motion','doors'].forEach(id=>show(id,false));$('status').textContent=win?'SHIFT COMPLETE':'SIGNAL LOST';closeDialog=menu;
 const report=custom?'CUSTOM NIGHT':'NIGHT 0'+night;
 if(win){
   if(custom||challenge){const wasChallenge=challenge;nightEndSequence(()=>showIncidentReport(report+' cleared',[['Play again',()=>wasChallenge?challengeScreen():customScreen],['Main menu',menu]],wasChallenge));return}
   cleared=Math.max(cleared,night);try{localStorage.speedShiftWins=cleared}catch{}
   const complete=night===5;if(!complete)night++;
   if(complete){nightEndSequence(finalEndingSequence);return}
   nightEndSequence(()=>showIncidentReport(report+' cleared',[['Start next night',startGame],['Main menu',menu]]));return;
 }else{
   scene.style.filter='brightness(.1)';
   if(!custom&&night===2&&Math.random()<.5){nightTwoSecret(attacker);return}
   if(Math.random()<.5){lostEnding();return}
   const wasChallenge=challenge;
   jumpScare(attacker,()=>modal(wasChallenge?'CHALLENGE REPORT':'SHIFT REPORT','Shift failed','<p>'+reason+'</p>'+incidentReportHtml(),[['Retry night',()=>wasChallenge?challengeScreen():custom?customScreen:startGame],[custom?'Change AI levels':'Main menu',custom?customScreen:menu]]));

 }
}
function pauseMenu(){if(mode!=='game')return;releaseLight(0);releaseLight(1);paused=true;closeDialog=()=>{paused=false;show('modal',false)};modal('SECURITY / STANDBY','Shift paused','<p>The clock and all three streamers are paused.</p>',[['Resume shift',()=>{paused=false;show('modal',false)}],['Tutorial',()=>tutorial()],['Title screen',menu]])}
$('start').onclick=()=>fadeTo(()=>{custom=false;beginNight()});$('guide').onclick=()=>fadeTo(()=>tutorial());$('custom').onclick=()=>fadeTo(customScreen);$('challenge').onclick=()=>fadeTo(challengeScreen);$('extras').onclick=()=>fadeTo(extrasScreen);$('options').onclick=()=>fadeTo(settingsScreen);$('bios').onclick=()=>fadeTo(biosScreen);$('pause').onclick=()=>fadeTo(pauseMenu);$('lure').onclick=()=>fadeTo(playLure,true);
[['ld',0],['rd',1]].forEach(([id,side])=>$(id).onclick=()=>fadeTo(()=>act(side,false),true));
[['ll',0],['rl',1]].forEach(([id,side])=>{const button=$(id);const down=e=>{if(e){e.preventDefault();if(e.pointerId!==undefined&&button.setPointerCapture)try{button.setPointerCapture(e.pointerId)}catch{}}holdLight(side)};const up=()=>releaseLight(side);button.onpointerdown=down;button.onpointerup=up;button.onpointercancel=up;button.onlostpointercapture=up;button.onkeydown=e=>{if(e.repeat||![' ','enter'].includes(e.key.toLowerCase()))return;down(e)};button.onkeyup=e=>{if([' ','enter'].includes(e.key.toLowerCase()))up()};button.onblur=up;button.onclick=e=>{if(e.detail===0){holdLight(side);releaseLight(side)}}});
drawCameraMap();$('sound').onclick=()=>{if(awaitingMusicGesture && titleVisible() && audioOn){syncTitleMusic();return}audioOn=!audioOn;if(!audioOn){stopScream();stopFx();ac?.suspend()}else audioStart();syncPhoneAudio();syncTitleMusic();$('sound').textContent=audioOn?'◖))   AUDIO ON':'◖×   AUDIO OFF'};$('answerPhone').onclick=answerPhone;
addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(k==='q')releaseLight(0);if(k==='e')releaseLight(1)});
addEventListener('blur',()=>{releaseLight(0);releaseLight(1)});
addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;let k=e.key.toLowerCase();if(!$('modal').hidden){if(k==='escape' && closeDialog)fadeTo(closeDialog);return}if(k==='enter'&&mode==='menu'&&(document.activeElement===document.body||document.activeElement===$('start'))){e.preventDefault();fadeTo(beginNight)}if(mode!=='game')return;if(k===' '){e.preventDefault();fadeTo(switchMonitor,true)}if(k==='escape')fadeTo(pauseMenu);if(k==='a'||k==='d')act(Number(k==='d'),false);if(k==='q'||k==='e')holdLight(Number(k==='e'));if(/^[1-9]$/.test(k))selectCam(+k-1)});
document.addEventListener('visibilitychange',()=>{syncTitleMusic();syncLostEnding();if(document.hidden){stopScream();stopFx();if(mode==='game'&&!paused)pauseMenu()}});
function geometry(){return {x:canvas.clientWidth*(.84-pan*.11),len:Math.min(canvas.clientHeight*.21,150)}}
screen.addEventListener('pointerdown',e=>{
 if(mode!=='game'||paused||e.target.closest('button'))return;
 swipeStart={x:e.clientX,y:e.clientY,id:e.pointerId};
 if(screen.setPointerCapture)screen.setPointerCapture(e.pointerId)
});
screen.addEventListener('pointermove',e=>{
 if(!swipeStart&&mode==='game'&&!paused&&e.buttons===0){
   const now=performance.now(),r=$('monitorGrip').getBoundingClientRect();
   if(view<0){
     // Give the pointer room to reach the pre-placed wall controls before the
     // office pan responds. Without this buffer, the target slides away as it is approached.
     const nearWallControl=[...document.querySelectorAll('.office-hitbox')].some(el=>{
       const r=el.getBoundingClientRect();
       return r.left>0&&r.right<screen.clientWidth&&e.clientX>=r.left-140&&e.clientX<=r.right+140&&e.clientY>=r.top-42&&e.clientY<=r.bottom+42;
     });
     targetPan=nearWallControl?pan:Math.max(-1,Math.min(1,2*e.clientX/screen.clientWidth-1));
   }
   const crossedBar=lastFreePointer&&lastFreePointer.y<r.top&&e.clientY>=r.top&&e.clientY<=r.bottom&&e.clientX>=r.left&&e.clientX<=r.right;
   if(crossedBar&&now-lastMonitorFlick>320){lastMonitorFlick=now;lastFreePointer=null;fadeTo(switchMonitor,true);return}
   lastFreePointer={x:e.clientX,y:e.clientY,time:now};
 }
 if(!drag)return;let {x}=geometry();chain.angle=Math.max(-1.35,Math.min(1.35,Math.atan2(e.clientX-x,Math.max(1,e.clientY))));chain.v=0
});
screen.addEventListener('pointerup',e=>{if(swipeStart){const start=swipeStart;swipeStart=null;monitorGesture(start,{x:e.clientX,y:e.clientY})}drag=false});
screen.addEventListener('pointercancel',()=>{swipeStart=null;drag=false});
$('monitorGrip').addEventListener('click',()=>{if(mode==='game'&&!paused)fadeTo(switchMonitor,true)});
 $('monitorGrip').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&mode==='game'&&!paused){e.preventDefault();fadeTo(switchMonitor,true)}});

function motion(dt){const w=canvas.clientWidth,h=canvas.clientHeight;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}pen.clearRect(0,0,w,h);if(view<0&&!blackout){if(!drag){chain.v+=(-12*Math.sin(chain.angle)-.55*chain.v)*dt;chain.angle+=chain.v*dt}const {x,len}=geometry();pen.save();pen.translate(x,0);pen.rotate(-chain.angle);pen.strokeStyle='#777469';pen.lineWidth=2;pen.setLineDash([3,2]);pen.beginPath();pen.moveTo(0,0);pen.lineTo(0,len);pen.stroke();pen.fillStyle='#b8a68a';pen.fillRect(-5,len-2,10,18);pen.restore()}else if(view>=0){pen.fillStyle='rgba(203,224,206,.05)';pen.fillRect(0,(real*34)%h,w,9);pen.fillStyle='rgba(179,183,142,.12)';for(let j=0;j<12;j++)pen.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*12,1)}}
function loop(ms){let dt=Math.min(.05,(ms-last)/1000||0);last=ms;real+=dt;if(mode==='game'&&!paused){tick(dt);if(mode==='game')motion(dt)}else if(mode==='menu')$('stampTime').textContent=new Date(real*1000).toISOString().slice(11,19);updateStatic();titleGlitch();requestAnimationFrame(loop)}
menu();requestAnimationFrame(loop);
