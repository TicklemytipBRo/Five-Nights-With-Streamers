'use strict';
const cast = [
  {name:'Nick Eh 30', image:'nick', side:0, interval:5, route:[0,1,2,4,5,13,14], plusRoute:[0,1,3,4,6,12,13,14], camHideRooms:[9]},
  {name:'IShowSpeed', image:'speed', side:1, interval:5, route:[0,1,3,4,6,12,15], plusRoute:[0,1,2,4,5,13,12,15], camHideRooms:[3]},
  {name:'Joe Bartolozzi', image:'joe', side:1, interval:5, route:[0,1,2,4,6,12,15], plusRoute:[0,1,3,4,5,13,12,15], cameraShy:true, camHideRooms:[6]},
  {name:'CaseOh', image:'caseoh', side:0, interval:5, route:[0,1,2,4,5,13,14], plusRoute:[0,1,3,4,5,13,14], camHideRooms:[8]},
  {name:'Jynxzi', image:'jynxzi', side:1, interval:5, route:[0,1,2,10,12,15], plusRoute:[0,1,3,11,13,12,15], camHideRooms:[4]}
];
const campaignLevels = [[1,1,2,3,1],[1,2,2,5,1],[2,5,3,7,3],[5,6,4,11,4],[8,8,6,14,6]];
function createActors(levels,plus=false){
  return cast.map((profile,index)=>{
    const alternate=profile.plusRoute||profile.route;
    const route=(plus?alternate:(Math.random()<.5?profile.route:alternate)).slice();
    return {...profile,route,level:levels[index],step:0,remaining:profile.interval,spriteIndex:index};
  }).filter(actor=>actor.level>0);
}
function currentRoom(actor){return actor.route[actor.step]}
function advanceActor(actor,seconds,camera,roll){
  if(actor.level===0 || (actor.cameraShy && camera===currentRoom(actor)))return;
  actor.remaining-=seconds;
  if(actor.remaining>0)return;
  actor.remaining+=actor.interval;
  if(roll()>actor.level)return 'stay';
  if(actor.step===actor.route.length-1)return 'attack';
  actor.step++;
  return currentRoom(actor)>=14?'door':'move';
}
