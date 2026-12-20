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
    pulse: course('arcade','Импульс',142,Infinity,'Мягкий разгон.','Glass Harbour','01 / EASY'),
    rift: course('arcade','Разлом',163,Infinity,'Быстрые смены проходов.','Copper Circuit','02 / HARD'),
    collapse: course('arcade','Коллапс',184,Infinity,'Плотные серии.','Black Tides','03 / EXPERT'),
    daily: course('trial','Забег дня',154,45,'Общая трасса на день по UTC.','Violet Signal'),
    minute: course('trial','60 секунд',150,60,'Держись 60 секунд.','Sunline'),
    overdrive: course('arcade','Форсаж',202,Infinity,'Узкие проходы и жёсткий темп.','Chrome Velocity','bpm','extreme'),
    singularity: course('arcade','Сингулярность',218,Infinity,'Быстрее всех.','Event Horizon','bpm','extreme'),
    undertow: course('signal','Глубина',128,Infinity,'Длинные дуги, паузы и мягкие развороты.','Tidal Memory','bpm'),
    breakline: course('signal','Сбой',158,Infinity,'Синкопы, короткие серии и смена направления.','Split Current','bpm'),
    prism: course('signal','Призма',176,Infinity,'Акценты 3+3+2 и асимметричная камера.','Chromatic Sky','bpm'),
    vapor: course('signal','Vaporwave',96,Infinity,'Закат и широкие проходы.','Sunset Mall','bpm','vapor-pick')
  });
  const ids=(group)=>Object.freeze(Object.keys(courses).filter(id=>courses[id].group===group));
  const group=(id,label,preset)=>{
    const entries=ids(id);
    return Object.freeze({id,label,ids:preset?Object.freeze([...preset,...entries.filter(k=>!preset.includes(k))]):entries});
  };
  const collections=Object.freeze([
    group('signal','Новые трассы'),group('arcade','Аркада'),group('trial','Испытания',['minute','daily'])
  ]);
  const build='04.4';
  const has=(id)=>typeof id==='string' && Object.prototype.hasOwnProperty.call(courses,id);
  const numberOf=(version)=>typeof version==='string' && /^\d{1,3}\.\d{1,3}$/.test(version)
    ? version.split('.').reduce((n,part)=>n*1000+Number(part),0) : null;
  return Object.freeze({courses,collections,build,has,numberOf,defaultMode:'undertow'});
});
