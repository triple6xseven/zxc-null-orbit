/* NULL ORBIT // stable public metadata used by the game and the release tool. */
(function (root, factory) {
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.OrbitCatalog=api;
})(typeof globalThis==='object'?globalThis:this,function () {
  'use strict';
  const course=(group, label, bpm, goal, description, track, badge='', style='')=>
    Object.freeze({group,label,bpm,goal,description,track,badge,style});
  const courses=Object.freeze({
    pulse: course('arcade','Pulse',142,Infinity,'A gentle ramp-up.','Glass Harbour','01 / EASY'),
    rift: course('arcade','Rift',163,Infinity,'Quick gap changes.','Copper Circuit','02 / HARD'),
    collapse: course('arcade','Collapse',184,Infinity,'Tight sequences.','Black Tides','03 / EXPERT'),
    daily: course('trial','Daily Run',154,45,'The same course for everyone each UTC day.','Violet Signal'),
    minute: course('trial','60 Seconds',150,60,'Survive for 60 seconds.','Sunline'),
    overdrive: course('arcade','Overdrive',202,Infinity,'Narrow gaps and a demanding pace.','Chrome Velocity','bpm','extreme'),
    singularity: course('arcade','Singularity',218,Infinity,'The fastest course.','Event Horizon','bpm','extreme'),
    undertow: course('signal','Undertow',128,Infinity,'Long sweeps, breathing room and gentle reversals.','Tidal Memory','bpm'),
    breakline: course('signal','Breakline',158,Infinity,'Syncopated bursts and direction changes.','Split Current','bpm'),
    prism: course('signal','Prism',176,Infinity,'3+3+2 accents and asymmetric camera moves.','Chromatic Sky','bpm'),
    vapor: course('signal','Vaporwave',96,Infinity,'A sunset cruise with wider gaps.','Sunset Mall','bpm','vapor-pick')
  });
  const ids=(group)=>Object.freeze(Object.keys(courses).filter(id=>courses[id].group===group));
  const group=(id,label,preset)=>{
    const entries=ids(id);
    return Object.freeze({id,label,ids:preset?Object.freeze([...preset,...entries.filter(k=>!preset.includes(k))]):entries});
  };
  const collections=Object.freeze([
    group('signal','New Courses'),group('arcade','Arcade'),group('trial','Challenges',['minute','daily'])
  ]);
  const build='04.7';
  const masters=Object.freeze({
    pulse:Object.freeze({path:'music/pulse.m4a',beats:128}),
    rift:Object.freeze({path:'music/rift.m4a',beats:128}),
    vapor:Object.freeze({path:'music/vapor.m4a',beats:128})
  });
  const has=(id)=>typeof id==='string' && Object.prototype.hasOwnProperty.call(courses,id);
  const numberOf=(version)=>typeof version==='string' && /^\d{1,3}\.\d{1,3}$/.test(version)
    ? version.split('.').reduce((n,part)=>n*1000+Number(part),0) : null;
  return Object.freeze({courses,collections,masters,build,has,numberOf,defaultMode:'undertow'});
});
