/* NULL ORBIT // lazy, beat-aligned masters; the procedural score remains the offline fallback. */
(function(root){
  'use strict';
  function create(fallback,catalog){
    let epoch=0, voice=null, slot=null, muted=false;
    const hosted=()=>/^https?:$/.test(root.location?.protocol||'');
    const clockTime=(clock,initial)=>{
      const now=typeof clock==='function'?clock():initial;
      return Number.isFinite(now)?Math.max(0,now):0;
    };
    function silence(){
      if(!voice)return;
      const {src,level,ctx}=voice;voice=null;
      const at=ctx.currentTime;
      try{
        level.gain.cancelScheduledValues(at);
        level.gain.setTargetAtTime(0,at,.007);
        src.stop(at+.035);
      }catch{try{src.disconnect();level.disconnect();}catch{}}
    }
    function stop(){
      ++epoch;silence();fallback.stop();
    }
    function buffer(ctx,asset){
      if(slot?.ctx===ctx&&slot?.path===asset.path)return slot.promise;
      slot?.controller.abort();
      const controller=new AbortController();
      const url=new URL(asset.path,root.document.baseURI);
      url.searchParams.set('v',catalog.build);
      const entry={ctx,path:asset.path,controller,promise:null};
      entry.promise=fetch(url,{signal:controller.signal}).then(response=>{
        if(!response.ok)throw Error('Master unavailable');
        return response.arrayBuffer();
      }).then(bytes=>ctx.decodeAudioData(bytes)).catch(error=>{
        if(slot===entry)slot=null;
        throw error;
      });
      slot=entry;
      return entry.promise;
    }
    async function start(id,bpm,offsetSeconds=0,clock){
      stop();
      if(muted)return false;
      const request=epoch, asset=catalog.masters[id];
      if(!asset||!hosted()){
        slot?.controller.abort();slot=null;
        return fallback.start(id,bpm,offsetSeconds);
      }
      try{
        const channel=await fallback.open();
        if(!channel)throw Error('Unavailable audio context');
        if(request!==epoch||muted)return false;
        const {ctx,master}=channel, decoded=await buffer(ctx,asset);
        if(request!==epoch||muted)return false;
        const expected=asset.beats*60/bpm;
        if(!Number.isFinite(expected)||expected<=0||Math.abs(decoded.duration-expected)>.12)throw Error('Incompatible loop');
        const src=ctx.createBufferSource(), level=ctx.createGain(), now=ctx.currentTime, begin=now+.018;
        const end=Math.min(expected,decoded.duration);
        const seek=(clockTime(clock,offsetSeconds)+.018)%end;
        src.buffer=decoded;src.loop=true;src.loopStart=0;src.loopEnd=end;
        level.gain.setValueAtTime(0,now);level.gain.linearRampToValueAtTime(1,begin+.024);
        src.connect(level);level.connect(master);
        voice={src,level,ctx};
        src.onended=()=>{
          if(voice?.src===src)voice=null;
          src.disconnect();level.disconnect();
        };
        src.start(begin,seek);
        return true;
      }catch{
        if(request!==epoch||muted)return false;
        silence();
        return fallback.start(id,bpm,clockTime(clock,offsetSeconds));
      }
    }
    function setMuted(value){
      muted=Boolean(value);
      fallback.setMuted(muted);
      if(muted)stop();
    }
    return Object.freeze({start,stop,pause:stop,setMuted,hit:fallback.hit});
  }
  root.OrbitMusic=Object.freeze({create});
})(typeof window==='undefined'?globalThis:window);
