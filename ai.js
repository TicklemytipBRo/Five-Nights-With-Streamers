'use strict';
const cast = [
  {name:'Nick Eh 30', image:'nick', side:0, interval:4.8, route:[0,1,10,2,5,8,14], plusRoute:[0,9,10,2,5,8,14], camHideRooms:[9]},
  {name:'IShowSpeed', image:'speed', side:1, interval:4.2, route:[0,3,11,4,7,9,15], plusRoute:[0,2,11,4,7,9,15], camHideRooms:[3]},
  {name:'Joe Bartolozzi', image:'joe', side:1, interval:5.4, route:[0,1,12,6,7,9,15], plusRoute:[0,3,12,6,7,9,15], cameraShy:true, camHideRooms:[6]},
  {name:'CaseOh', image:'caseoh', side:0, interval:5.1, route:[0,2,13,4,5,10,8,14], plusRoute:[0,1,13,4,5,10,8,14], camHideRooms:[8]},
  {name:'Jynxzi', image:'jynxzi', side:1, interval:4.6, route:[0,3,11,12,6,7,10,9,15], plusRoute:[0,2,11,12,6,7,10,9,15], camHideRooms:[4]}
];
const campaignLevels = [[1,1,2,3,1],[1,2,2,5,1],[2,5,3,7,3],[5,6,4,11,4],[8,8,6,14,6]];
function createActors(levels,plus=false){
  return cast.map((profile,index)=>({...profile,route:(plus&&profile.plusRoute?profile.plusRoute:profile.route).slice(),level:levels[index],step:0,remaining:profile.interval,spriteIndex:index})).filter(actor=>actor.level>0);
}
function currentRoom(actor){return actor.route[actor.step]}
function advanceActor(actor,seconds,camera,roll){
  if(actor.level===0 || (actor.cameraShy && camera===currentRoom(actor)))return;
  actor.remaining-=seconds;
  if(actor.remaining>.65)return;
  if(!actor.warningSent){actor.warningSent=true;return 'tell'}
  if(actor.remaining>0)return;
  actor.remaining+=actor.interval;
  actor.warningSent=false;
  if(roll()>actor.level)return;
  if(actor.step===actor.route.length-1)return 'attack';
  actor.step++;
  return currentRoom(actor)>=14?'door':'move';
}
