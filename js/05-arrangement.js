"use strict";
/* ===== aransemen: susun bagian + drum/bass/chord + layer ===== */
var DEGREES={I:{off:0,min:false},ii:{off:2,min:true},iii:{off:4,min:true},
  IV:{off:5,min:false},V:{off:7,min:false},vi:{off:9,min:true},bVII:{off:10,min:false}};
function stepArr(list){var a=[];for(var i=0;i<16;i++)a.push(list.indexOf(i)>=0);return a;}
var MUSIC_PRESETS={
  pop:{bpm:100,bars:["I","V","vi","IV"],kick:stepArr([0,8]),snare:stepArr([4,12]),
    hat:stepArr([0,2,4,6,8,10,12,14]),bass:[1,0,0,0,0,0,1,0,1,0,0,0,3,0,0,0]},
  koplo:{bpm:120,bars:["I","IV","V","I"],kick:stepArr([0,6,8,14]),snare:stepArr([4,12]),
    hat:stepArr([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]),bass:[1,0,1,0,0,1,0,0,1,0,1,0,3,0,4,0]},
  hiphop:{bpm:85,bars:["vi","IV","I","V"],kick:stepArr([0,7,10]),snare:stepArr([4,12]),
    hat:stepArr([0,2,4,6,8,10,12,14,15]),bass:[1,0,0,0,0,0,0,1,0,0,3,0,0,0,0,0]},
  akustik:{bpm:90,bars:["I","vi","IV","V"],kick:stepArr([0,8]),snare:stepArr([]),
    hat:stepArr([2,6,10,14]),bass:[1,0,0,0,3,0,0,0,1,0,0,0,3,0,0,0]},
  kosong:{bpm:100,bars:["I","V","vi","IV"],kick:stepArr([]),snare:stepArr([]),
    hat:stepArr([]),bass:[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]}
};
var arr={
  clips:[],layers:[],applied:false,original:null,arrangedCache:null,layerSeq:0,
  tracks:{lagu:{vol:1,mute:false,solo:false},layer:{vol:.9,mute:false,solo:false},
          musik:{vol:.9,mute:false,solo:false}},
  music:{bpm:100,key:0,drum:false,bass:false,chord:false,volDrum:.8,volBass:.7,volChord:.5,
    bars:["I","V","vi","IV"],kick:stepArr([0,8]),snare:stepArr([4,12]),
    hat:stepArr([0,2,4,6,8,10,12,14]),bassPat:[1,0,0,0,0,0,1,0,1,0,0,0,3,0,0,0]},
  sched:null,layerNodes:[],liveSources:[],musicBus:null,layerBus:null,
  recStop:null,recBusy:false,trackSig:""
};
function musicAny(){return arr.music.drum||arr.music.bass||arr.music.chord;}
function effectiveTrackGain(name){
  var t=arr.tracks[name]; if(!t) return 1;
  var anySolo=Object.keys(arr.tracks).some(function(k){return arr.tracks[k].solo;});
  if(t.mute||(anySolo&&!t.solo)) return 0;
  return t.vol;
}
function effectiveLayerGain(layer){
  var anySolo=arr.layers.some(function(l){return l.solo;});
  if(layer.mute||(anySolo&&!layer.solo)) return 0;
  return layer.vol;
}
function crossfadeSec(){
  if(arr.clips.length<2) return 0;
  var xf=parseFloat(($("crossfade")||{}).value)||0;
  var minDur=Math.min.apply(null,arr.clips.map(function(c){return c.end-c.start;}));
  return clamp(xf,0,Math.max(0,minDur/2));
}
function clipsDuration(){
  var sum=arr.clips.reduce(function(a,c){return a+(c.end-c.start);},0);
  return Math.max(0,sum-crossfadeSec()*(arr.clips.length-1));
}
function arrangementDuration(){
  return (arr.clips.length&&!arr.applied)?clipsDuration():null;
}
function arrangementSummaryLines(){
  var lines=[];
  var genreEl=$("genreChoice");
  if(genreEl&&genreEl.value&&typeof GENRES!=="undefined"&&GENRES[genreEl.value])
    lines.push("Genre: "+GENRES[genreEl.value].label+" \u00b7 "+arr.music.bpm+" BPM");
  if(arr.clips.length)
    lines.push("Susunan: "+arr.clips.map(function(c){return c.label;}).join(" \u2192 ")+
      " \u00b7 "+fmtTime(clipsDuration()));
  if(musicAny()){
    var parts=[]; if(arr.music.drum)parts.push("Drum");
    if(arr.music.bass)parts.push("Bass"); if(arr.music.chord)parts.push("Chord");
    lines.push("Musik: "+parts.join("/")+" \u00b7 "+arr.music.bpm+" BPM");
  }
  if(arr.layers.length) lines.push("Layer: "+arr.layers.length);
  return lines;
}
function arrangementSheetLines(){
  return arrangementSummaryLines().map(function(l){return "Aransemen \u2014 "+l;});
}

/* ----- buffer hasil susunan ----- */
function buildArrangedBuffer(){
  if(arr.arrangedCache) return arr.arrangedCache;
  var ctx=ensureCtx(), sr=ctx.sampleRate;
  var total=clipsDuration(), len=Math.max(1,Math.ceil(total*sr));
  var out=ctx.createBuffer(2,len,sr), pos=0;
  var xfFrames=Math.round(crossfadeSec()*sr);
  arr.clips.forEach(function(clip,ci){
    var frames=Math.round((clip.end-clip.start)*sr);
    var fade=Math.min(Math.floor(sr*0.004),Math.floor(frames/2));
    for(var c=0;c<2;c++){
      var src=clip.buffer.getChannelData(Math.min(c,clip.buffer.numberOfChannels-1));
      var dst=out.getChannelData(c);
      var ratio=clip.buffer.sampleRate/sr, startF=clip.start*clip.buffer.sampleRate;
      for(var i=0;i<frames&&pos+i<len;i++){
        var idx=startF+i*ratio, i0=Math.floor(idx), frac=idx-i0;
        var v=(src[i0]||0)*(1-frac)+(src[i0+1]||0)*frac;
        if(xfFrames>0){
          if(ci>0&&i<xfFrames) v*=Math.sqrt(i/xfFrames);
          if(ci<arr.clips.length-1&&i>=frames-xfFrames)
            v*=Math.sqrt(Math.max(0,(frames-i)/xfFrames));
        }else if(fade>0) v*=Math.min(1,i/fade,(frames-i)/fade);
        dst[pos+i]+=v;
      }
    }
    pos+=frames-(ci<arr.clips.length-1?xfFrames:0);
  });
  arr.arrangedCache=out;
  return out;
}
function setWorkingBuffer(buffer){
  stopNodes(); state.playing=false; updatePlayBtn();
  state.buffer=buffer;
  state.peaks=computePeaks(buffer);
  state.silence=findSilence(buffer);
  state.currentOffset=0;
  var dur=buffer.duration;
  ["trimStartRange","trimEndRange"].forEach(function(id){$(id).max=dur;});
  $("trimStartNum").max=dur; $("trimEndNum").max=dur;
  $("fileMeta").innerHTML=[fmtTime(dur),buffer.numberOfChannels>=2?"Stereo":"Mono",
    (Math.round(buffer.sampleRate/100)/10).toString().replace(".",",")+" kHz"]
    .map(function(c){return '<span class="chip">'+c+"</span>";}).join("");
  setTrim(0,dur,true);
  drawWave(); runAnalysis(); updateLabels(); renderTracks();
}
function onNewMainBuffer(buffer){
  arr.clips=[]; arr.applied=false; arr.original=buffer; arr.arrangedCache=null;
  renderClips(); renderTracks(); updateExportSummary();
}
function applyArrangement(){
  if(!arr.clips.length){ setStatus("Tambah bagian dulu.",true); return; }
  var buf=buildArrangedBuffer();
  setWorkingBuffer(buf);
  arr.applied=true;
  renderClips(); renderTracks(); updateExportSummary();
  setStatus("Susunan diterapkan \u00b7 "+fmtTime(buf.duration)+".");
}
function maybeApplyArrangement(){
  if(arr.clips.length&&!arr.applied) applyArrangement();
}
function backToOriginal(){
  if(!arr.original){ setStatus("Belum ada lagu.",true); return; }
  setWorkingBuffer(arr.original);
  arr.applied=false;
  renderClips(); renderTracks(); updateExportSummary();
  setStatus("Kembali ke lagu asli.");
}
function arrangementExportSource(){
  if(arr.clips.length&&!arr.applied) return buildArrangedBuffer();
  return null;
}
function clipsChanged(){
  arr.arrangedCache=null;
  if(arr.applied){
    if(arr.clips.length){ setWorkingBuffer(buildArrangedBuffer()); }
    else if(arr.original){ setWorkingBuffer(arr.original); arr.applied=false; }
  }
  renderClips(); renderTracks(); updateExportSummary();
}

/* ----- UI bagian ----- */
function renderClips(){
  var box=$("clipList"); box.innerHTML="";
  if(!arr.clips.length){
    box.innerHTML='<p class="empty-note">Belum ada bagian.</p>'; return;
  }
  var head=document.createElement("p");
  head.className="hint"; head.style.margin="0 0 8px";
  head.textContent=arr.clips.length+" bagian \u00b7 "+fmtTime(clipsDuration())+
    (arr.applied?" \u00b7 diterapkan":" \u00b7 belum diterapkan");
  box.appendChild(head);
  arr.clips.forEach(function(clip,idx){
    var item=document.createElement("div"); item.className="arr-item";
    var top=document.createElement("div"); top.className="top";
    var nm=document.createElement("span"); nm.className="nm";
    nm.textContent=(idx+1)+". "+clip.label;
    var tm=document.createElement("span"); tm.className="tm";
    tm.textContent=fmtTime(clip.start)+"\u2013"+fmtTime(clip.end);
    var acts=document.createElement("span"); acts.className="acts";
    [["\u2191","Naik",function(){moveClip(idx,-1);}],
     ["\u2193","Turun",function(){moveClip(idx,1);}],
     ["\u29c9","Gandakan",function(){
        arr.clips.splice(idx+1,0,{label:clip.label,start:clip.start,end:clip.end,buffer:clip.buffer});
        clipsChanged();}],
     ["\u2715","Hapus",function(){arr.clips.splice(idx,1);clipsChanged();}]
    ].forEach(function(def){
      var b=document.createElement("button"); b.type="button";
      b.textContent=def[0]; b.title=def[1]; b.setAttribute("aria-label",def[1]+" "+clip.label);
      b.addEventListener("click",def[2]); acts.appendChild(b);
    });
    top.appendChild(nm); top.appendChild(tm); top.appendChild(acts);
    item.appendChild(top); box.appendChild(item);
  });
}
function moveClip(idx,dir){
  var j=idx+dir;
  if(j<0||j>=arr.clips.length) return;
  var t=arr.clips[idx]; arr.clips[idx]=arr.clips[j]; arr.clips[j]=t;
  clipsChanged();
}

/* ----- timeline multi-track ----- */
function laneBlock(lane,leftPct,widthPct,cls,text){
  var b=document.createElement("div");
  b.className="tblock "+cls;
  b.style.left=leftPct+"%"; b.style.width=Math.max(3,widthPct)+"%";
  b.textContent=text; lane.appendChild(b);
}
function laneEmpty(lane,text){
  var e=document.createElement("span"); e.className="tempty"; e.textContent=text;
  lane.appendChild(e);
}
function renderTracks(){
  var mainDur=arr.clips.length&&!arr.applied?clipsDuration():
    (state.buffer?state.buffer.duration:0);
  var layerEnd=arr.layers.reduce(function(a,l){return Math.max(a,l.offset+l.buffer.duration);},0);
  var sig=JSON.stringify([mainDur,arr.applied,state.fileName,
    arr.clips.map(function(c){return c.label+(c.end-c.start);}),
    arr.layers.map(function(l){return l.name+l.offset+l.buffer.duration;}),
    musicAny(),arr.music.bpm,arr.music.bars]);
  if(sig===arr.trackSig) return;
  arr.trackSig=sig;
  var total=Math.max(mainDur,layerEnd,1);
  var laneL=$("laneLagu"),laneY=$("laneLayer"),laneM=$("laneMusik");
  laneL.innerHTML=""; laneY.innerHTML=""; laneM.innerHTML="";
  if(arr.clips.length){
    var pos=0;
    arr.clips.forEach(function(c,ci){
      laneBlock(laneL,pos/total*100,(c.end-c.start)/total*100,"lagu",c.label);
      pos+=(c.end-c.start)-(ci<arr.clips.length-1?crossfadeSec():0);
    });
  }else if(state.buffer){
    laneBlock(laneL,0,mainDur/total*100,"lagu",state.fileName||"Lagu");
  }else laneEmpty(laneL,"Belum ada lagu");
  if(arr.layers.length){
    arr.layers.forEach(function(l){
      laneBlock(laneY,l.offset/total*100,l.buffer.duration/total*100,"layer",l.name);
    });
  }else laneEmpty(laneY,"Belum ada layer");
  if(musicAny()){
    var barDur=240/arr.music.bpm;
    var span=mainDur>0?total:barDur*4;
    var count=Math.min(32,Math.ceil(span/barDur));
    for(var i=0;i<count;i++)
      laneBlock(laneM,i*barDur/span*100,barDur/span*100,"musik",arr.music.bars[i%4]);
  }else laneEmpty(laneM,"Drum/bass/chord mati");
}

/* ----- sintesis drum/bass/chord ----- */
var noiseCache=new WeakMap();
function noiseBuffer(ctx){
  if(noiseCache.has(ctx)) return noiseCache.get(ctx);
  var len=ctx.sampleRate, buf=ctx.createBuffer(1,len,ctx.sampleRate);
  var d=buf.getChannelData(0);
  for(var i=0;i<len;i++) d[i]=Math.random()*2-1;
  noiseCache.set(ctx,buf); return buf;
}
function regLive(ctx,src){
  if(ctx!==state.ctx) return;
  arr.liveSources.push(src);
  src.onended=function(){
    var i=arr.liveSources.indexOf(src);
    if(i>=0) arr.liveSources.splice(i,1);
  };
}
function midiFreq(m){return 440*Math.pow(2,(m-69)/12);}
function voiceKick(ctx,dest,t,vol){
  var o=ctx.createOscillator(),g=ctx.createGain();
  o.type="sine";
  o.frequency.setValueAtTime(150,t);
  o.frequency.exponentialRampToValueAtTime(45,t+0.12);
  g.gain.setValueAtTime(0.9*vol,t);
  g.gain.exponentialRampToValueAtTime(0.001,t+0.25);
  o.connect(g); g.connect(dest); regLive(ctx,o);
  o.start(t); o.stop(t+0.3);
}
function voiceSnare(ctx,dest,t,vol){
  var src=ctx.createBufferSource(); src.buffer=noiseBuffer(ctx);
  var bp=ctx.createBiquadFilter(); bp.type="bandpass"; bp.frequency.value=1800; bp.Q.value=0.8;
  var g=ctx.createGain();
  g.gain.setValueAtTime(0.55*vol,t);
  g.gain.exponentialRampToValueAtTime(0.001,t+0.16);
  src.connect(bp); bp.connect(g); g.connect(dest); regLive(ctx,src);
  src.start(t); src.stop(t+0.2);
  var o=ctx.createOscillator(),g2=ctx.createGain();
  o.type="triangle"; o.frequency.value=190;
  g2.gain.setValueAtTime(0.25*vol,t);
  g2.gain.exponentialRampToValueAtTime(0.001,t+0.08);
  o.connect(g2); g2.connect(dest); regLive(ctx,o);
  o.start(t); o.stop(t+0.1);
}
function voiceHat(ctx,dest,t,vol,open){
  var src=ctx.createBufferSource(); src.buffer=noiseBuffer(ctx);
  var hp=ctx.createBiquadFilter(); hp.type="highpass"; hp.frequency.value=7500;
  var g=ctx.createGain(), dur=open?0.12:0.05;
  g.gain.setValueAtTime(0.22*vol,t);
  g.gain.exponentialRampToValueAtTime(0.001,t+dur);
  src.connect(hp); hp.connect(g); g.connect(dest); regLive(ctx,src);
  src.start(t); src.stop(t+dur+0.02);
}
function voiceBass(ctx,dest,t,midi,vol,dur){
  var o=ctx.createOscillator(),f=ctx.createBiquadFilter(),g=ctx.createGain();
  o.type="sawtooth"; o.frequency.value=midiFreq(midi);
  f.type="lowpass"; f.frequency.value=520;
  g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(0.55*vol,t+0.01);
  g.gain.exponentialRampToValueAtTime(0.001,t+Math.max(0.12,dur));
  o.connect(f); f.connect(g); g.connect(dest); regLive(ctx,o);
  o.start(t); o.stop(t+Math.max(0.12,dur)+0.05);
}
function voiceChord(ctx,dest,t,rootMidi,isMin,vol,dur){
  var f=ctx.createBiquadFilter(); f.type="lowpass"; f.frequency.value=1400;
  f.connect(dest);
  [0,isMin?3:4,7,12].forEach(function(iv,idx){
    var o=ctx.createOscillator(),g=ctx.createGain();
    o.type="triangle"; o.frequency.value=midiFreq(rootMidi+iv);
    o.detune.value=idx%2?4:-4;
    var peak=vol*(idx===3?0.08:0.16);
    g.gain.setValueAtTime(0.0001,t);
    g.gain.linearRampToValueAtTime(peak,t+Math.min(0.4,dur/3));
    g.gain.setValueAtTime(peak,t+Math.max(0.4,dur-0.4));
    g.gain.linearRampToValueAtTime(0.0001,t+dur);
    o.connect(g); g.connect(f); regLive(ctx,o);
    o.start(t); o.stop(t+dur+0.05);
  });
}
function scheduleStep(ctx,dest,t,step){
  var m=arr.music, s16=step%16;
  var deg=DEGREES[m.bars[Math.floor(step/16)%4]]||DEGREES.I;
  var stepDur=60/m.bpm/4;
  if(m.drum){
    if(m.kick[s16]) voiceKick(ctx,dest,t,m.volDrum);
    if(m.snare[s16]) voiceSnare(ctx,dest,t,m.volDrum);
    if(m.hat[s16]) voiceHat(ctx,dest,t,m.volDrum,s16%8===6);
  }
  if(m.bass&&m.bassPat[s16]>0){
    var iv=[0,0,deg.min?3:4,7,12][m.bassPat[s16]];
    voiceBass(ctx,dest,t,36+m.key+deg.off+iv,m.volBass,stepDur*1.8);
  }
  if(m.chord&&s16===0){
    var root=57+m.key+deg.off;
    while(root>69) root-=12;
    voiceChord(ctx,dest,t,root,deg.min,m.volChord,stepDur*16);
  }
}
function ensureBus(kind){
  var ctx=ensureCtx();
  if(kind==="music"){
    if(!arr.musicBus){arr.musicBus=ctx.createGain();arr.musicBus.connect(ctx.destination);}
    arr.musicBus.gain.value=effectiveTrackGain("musik");
    return arr.musicBus;
  }
  if(!arr.layerBus){arr.layerBus=ctx.createGain();arr.layerBus.connect(ctx.destination);}
  arr.layerBus.gain.value=effectiveTrackGain("layer");
  return arr.layerBus;
}
function startMusicScheduler(when){
  stopMusicScheduler();
  if(!musicAny()) return;
  var ctx=ensureCtx(), bus=ensureBus("music");
  var sched={step:0,next:when,timer:null};
  arr.sched=sched;
  function tick(){
    if(arr.sched!==sched) return;
    while(sched.next<ctx.currentTime+0.14){
      scheduleStep(ctx,bus,sched.next,sched.step);
      sched.next+=60/arr.music.bpm/4;
      sched.step++;
    }
  }
  sched.timer=setInterval(tick,25);
  tick();
  renderMusicUI();
}
function stopMusicScheduler(){
  if(arr.sched){clearInterval(arr.sched.timer);arr.sched=null;}
  renderMusicUI();
}

/* ----- layer: putar & render ----- */
function scheduleLayerInto(ctx,dest,layer,whenStart,srcOffset){
  var src=ctx.createBufferSource(); src.buffer=layer.buffer;
  var g=ctx.createGain(); g.gain.value=effectiveLayerGain(layer);
  var node=g;
  if(ctx.createStereoPanner){
    var pan=ctx.createStereoPanner(); pan.pan.value=layer.pan;
    g.connect(pan); node=pan;
    layer._panNode=pan;
  }
  src.connect(g); node.connect(dest);
  layer._gainNode=g;
  src.start(whenStart,srcOffset);
  return src;
}
function startExtras(ctx,when,posOut,remain){
  var bus=ensureBus("layer");
  arr.layers.forEach(function(layer){
    var end=layer.offset+layer.buffer.duration;
    if(end<=posOut||layer.offset>=posOut+remain) return;
    var startAt=when+Math.max(0,layer.offset-posOut);
    var srcOff=Math.max(0,posOut-layer.offset);
    var src=scheduleLayerInto(ctx,bus,layer,startAt,srcOff);
    arr.layerNodes.push(src);
  });
  if(musicAny()) startMusicScheduler(when);
}
function stopExtras(){
  stopMusicScheduler();
  arr.layerNodes.forEach(function(s){try{s.stop();}catch(e){}});
  arr.layerNodes=[];
  arr.liveSources.slice().forEach(function(s){try{s.stop();}catch(e){}});
  arr.liveSources=[];
}
function extrasDuration(segDur){
  var end=segDur;
  arr.layers.forEach(function(l){
    if(effectiveLayerGain(l)>0) end=Math.max(end,l.offset+l.buffer.duration);
  });
  return Math.min(end,segDur+600);
}
function scheduleExtrasOffline(offline,totalDur){
  if(musicAny()){
    var bus=offline.createGain();
    bus.gain.value=effectiveTrackGain("musik");
    bus.connect(offline.destination);
    var step=0,t=0,stepDur=60/arr.music.bpm/4;
    while(t<totalDur&&step<40000){
      scheduleStep(offline,bus,t,step);
      t+=stepDur; step++;
    }
  }
  if(arr.layers.length){
    var lbus=offline.createGain();
    lbus.gain.value=effectiveTrackGain("layer");
    lbus.connect(offline.destination);
    arr.layers.forEach(function(layer){
      if(layer.offset<totalDur)
        scheduleLayerInto(offline,lbus,layer,layer.offset,0);
    });
  }
}

/* ----- UI layer ----- */
function layerStatus(msg){$("layerStatus").textContent=msg||"";}
function addLayer(buffer,name){
  var layer={id:++arr.layerSeq,name:name,buffer:buffer,vol:.9,pan:0,offset:0,
    mute:false,solo:false};
  arr.layers.push(layer);
  renderLayers(); renderTracks(); updateExportSummary();
  layerStatus("Layer ditambah: "+name+" ("+fmtTime(buffer.duration)+").");
  return layer;
}
function refreshLayerGains(){
  arr.layers.forEach(function(l){
    if(l._gainNode&&state.ctx)
      l._gainNode.gain.setTargetAtTime(effectiveLayerGain(l),state.ctx.currentTime,0.03);
  });
  if(typeof updateReadiness==="function") updateReadiness();
}
function renderLayers(){
  var box=$("layerList"); box.innerHTML="";
  if(!arr.layers.length){
    box.innerHTML='<p class="empty-note">Belum ada layer.</p>'; return;
  }
  arr.layers.forEach(function(layer){
    var item=document.createElement("div"); item.className="arr-item";
    var top=document.createElement("div"); top.className="top";
    var nm=document.createElement("span"); nm.className="nm"; nm.textContent=layer.name;
    var tm=document.createElement("span"); tm.className="tm";
    tm.textContent=fmtTime(layer.buffer.duration);
    var acts=document.createElement("span"); acts.className="acts";
    var bM=document.createElement("button"); bM.type="button"; bM.textContent="M";
    bM.className="ms"+(layer.mute?" on-m":""); bM.setAttribute("aria-pressed",layer.mute);
    bM.addEventListener("click",function(){layer.mute=!layer.mute;renderLayers();refreshLayerGains();});
    var bS=document.createElement("button"); bS.type="button"; bS.textContent="S";
    bS.className="ms"+(layer.solo?" on-s":""); bS.setAttribute("aria-pressed",layer.solo);
    bS.addEventListener("click",function(){layer.solo=!layer.solo;renderLayers();refreshLayerGains();});
    var bX=document.createElement("button"); bX.type="button"; bX.textContent="\u2715";
    bX.title="Hapus layer";
    bX.addEventListener("click",function(){
      arr.layers=arr.layers.filter(function(l){return l!==layer;});
      renderLayers(); renderTracks(); updateExportSummary(); refreshLayerGains();
    });
    acts.appendChild(bM); acts.appendChild(bS); acts.appendChild(bX);
    top.appendChild(nm); top.appendChild(tm); top.appendChild(acts);
    item.appendChild(top);
    var sliders=document.createElement("div"); sliders.className="sliders";
    var labV=document.createElement("label"); labV.textContent="Volume";
    var vol=document.createElement("input"); vol.type="range";
    vol.min=0; vol.max=120; vol.step=1; vol.value=Math.round(layer.vol*100);
    vol.setAttribute("aria-label","Volume layer "+layer.name);
    vol.addEventListener("input",function(){
      layer.vol=this.value/100; refreshLayerGains();
    });
    labV.appendChild(vol);
    var labP=document.createElement("label"); labP.textContent="Pan kiri\u2013kanan";
    var pan=document.createElement("input"); pan.type="range";
    pan.min=-100; pan.max=100; pan.step=5; pan.value=Math.round(layer.pan*100);
    pan.setAttribute("aria-label","Pan layer "+layer.name);
    pan.addEventListener("input",function(){
      layer.pan=this.value/100;
      if(layer._panNode&&state.ctx)
        layer._panNode.pan.setTargetAtTime(layer.pan,state.ctx.currentTime,0.03);
    });
    labP.appendChild(pan);
    sliders.appendChild(labV); sliders.appendChild(labP);
    item.appendChild(sliders);
    var off=document.createElement("div"); off.className="offrow";
    var offLab=document.createElement("span"); offLab.textContent="Mulai (dtk)";
    var offIn=document.createElement("input"); offIn.type="number";
    offIn.min=0; offIn.step=0.5; offIn.value=layer.offset;
    offIn.setAttribute("aria-label","Posisi mulai layer "+layer.name);
    offIn.addEventListener("change",function(){
      layer.offset=clamp(parseFloat(this.value)||0,0,600);
      this.value=layer.offset; renderTracks(); updateExportSummary();
    });
    off.appendChild(offLab); off.appendChild(offIn);
    item.appendChild(off);
    box.appendChild(item);
  });
}
function demoLayer(){
  var ctx=ensureCtx(), sr=ctx.sampleRate, dur=8;
  var buffer=ctx.createBuffer(2,sr*dur,sr);
  var L=buffer.getChannelData(0),R=buffer.getChannelData(1);
  var notes=[329.63,392,493.88,587.33,493.88,392,440,523.25];
  notes.forEach(function(freq,i){
    var start=i*0.95, f0=Math.floor(start*sr), n=Math.floor(1.4*sr);
    var pan=i%2?0.35:-0.35;
    for(var j=0;j<n&&f0+j<L.length;j++){
      var t=j/sr;
      var v=(Math.sin(2*Math.PI*freq*t)+0.4*Math.sin(4*Math.PI*freq*t))*
        0.22*Math.exp(-t*2.6)*Math.min(1,t/0.01);
      L[f0+j]+=v*(1-Math.max(0,pan));
      R[f0+j]+=v*(1-Math.max(0,-pan));
    }
  });
  addLayer(buffer,"Demo layer");
}
function beep(freq){
  var ctx=ensureCtx(),o=ctx.createOscillator(),g=ctx.createGain();
  o.type="sine"; o.frequency.value=freq;
  g.gain.setValueAtTime(0.25,ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.15);
  o.connect(g); g.connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime+0.18);
}
function recordLayer(){
  if(arr.recStop){arr.recStop();return;}
  if(arr.recBusy) return;
  if(!navigator.mediaDevices||!window.MediaRecorder){
    layerStatus("Mikrofon tidak didukung. Coba Demo layer."); return;
  }
  arr.recBusy=true;
  layerStatus("Meminta izin mikrofon\u2026");
  navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})
  .then(function(stream){
    var btn=$("recLayerBtn"), count=3;
    function countdown(){
      if(count>0){
        btn.textContent="Siap\u2026 "+count;
        beep(count===1?1320:880);
        count--; setTimeout(countdown,600); return;
      }
      var rec=new MediaRecorder(stream), chunks=[], started=Date.now();
      arr.recBusy=false;
      btn.textContent="\u25a0 Berhenti (0:00)";
      var timer=setInterval(function(){
        btn.textContent="\u25a0 Berhenti ("+fmtTime((Date.now()-started)/1000)+")";
      },300);
      arr.recStop=function(){try{rec.stop();}catch(e){}};
      rec.ondataavailable=function(e){if(e.data.size)chunks.push(e.data);};
      rec.onstop=function(){
        clearInterval(timer); arr.recStop=null;
        btn.textContent="Rekam layer";
        stream.getTracks().forEach(function(t){t.stop();});
        if(state.playing) pausePlayback();
        var blob=new Blob(chunks,{type:rec.mimeType||"audio/webm"});
        blob.arrayBuffer()
          .then(function(ab){return ensureCtx().decodeAudioData(ab);})
          .then(function(buffer){addLayer(buffer,"Rekaman layer "+(arr.layerSeq+1));})
          .catch(function(){layerStatus("Rekaman gagal dibaca.");});
      };
      rec.start();
      layerStatus("Merekam layer\u2026");
      if(state.buffer&&!state.playing){
        maybeApplyArrangement();
        playAt(settings().trimStart);
      }
    }
    countdown();
  }).catch(function(){
    arr.recBusy=false;
    layerStatus("Izin mikrofon ditolak. Coba Demo layer.");
  });
}

/* ----- UI musik ----- */
function renderMusicUI(){
  $("tgDrum").setAttribute("aria-pressed",arr.music.drum);
  $("tgBass").setAttribute("aria-pressed",arr.music.bass);
  $("tgChord").setAttribute("aria-pressed",arr.music.chord);
  $("bpmVal").textContent=arr.music.bpm;
  $("volDrumVal").textContent=Math.round(arr.music.volDrum*100)+"%";
  $("volBassVal").textContent=Math.round(arr.music.volBass*100)+"%";
  $("volChordVal").textContent=Math.round(arr.music.volChord*100)+"%";
  $("patternBtn").innerHTML=arr.sched?"\u25a0 Pola":"\u25b6 Pola";
  if(typeof updateReadiness==="function") updateReadiness();
}
function renderSeq(){
  [["seqKick","kick"],["seqSnare","snare"],["seqHat","hat"]].forEach(function(pair){
    var grid=$(pair[0]); grid.innerHTML="";
    for(var i=0;i<16;i++)(function(i){
      var b=document.createElement("button"); b.type="button";
      b.className=(arr.music[pair[1]][i]?"on ":"")+(i%4===0?"beat":"");
      b.setAttribute("aria-label",pair[1]+" langkah "+(i+1));
      b.setAttribute("aria-pressed",arr.music[pair[1]][i]);
      b.addEventListener("click",function(){
        arr.music[pair[1]][i]=!arr.music[pair[1]][i];
        if(!arr.music.drum){arr.music.drum=true;renderMusicUI();}
        renderSeq(); renderTracks(); updateExportSummary();
      });
      grid.appendChild(b);
    })(i);
  });
  var grid=$("seqBass"); grid.innerHTML="";
  var labels=["\u00b7","R","3","5","8"];
  for(var i=0;i<16;i++)(function(i){
    var b=document.createElement("button"); b.type="button";
    b.textContent=labels[arr.music.bassPat[i]];
    b.className=(arr.music.bassPat[i]>0?"on ":"")+(i%4===0?"beat":"");
    b.setAttribute("aria-label","Bass langkah "+(i+1));
    b.addEventListener("click",function(){
      arr.music.bassPat[i]=(arr.music.bassPat[i]+1)%5;
      if(!arr.music.bass){arr.music.bass=true;renderMusicUI();}
      renderSeq(); renderTracks(); updateExportSummary();
    });
    grid.appendChild(b);
  })(i);
}
function applyMusicPreset(name,enable){
  var p=MUSIC_PRESETS[name]; if(!p) return;
  arr.music.bpm=p.bpm; arr.music.bars=p.bars.slice();
  arr.music.kick=p.kick.slice(); arr.music.snare=p.snare.slice();
  arr.music.hat=p.hat.slice(); arr.music.bassPat=p.bass.slice();
  if(enable){arr.music.drum=true;arr.music.bass=true;arr.music.chord=true;}
  $("musicBpm").value=p.bpm;
  for(var i=0;i<4;i++) $("bar"+(i+1)).value=p.bars[i];
  renderSeq(); renderMusicUI(); renderTracks(); updateExportSummary();
}
function refreshTrackGains(){
  if(arr.musicBus) arr.musicBus.gain.value=effectiveTrackGain("musik");
  if(arr.layerBus) arr.layerBus.gain.value=effectiveTrackGain("layer");
  applyLive();
  if(typeof updateReadiness==="function") updateReadiness();
}
function bindTrackCtl(name,cap){
  $( "trk"+cap+"Vol").addEventListener("input",function(){
    arr.tracks[name].vol=this.value/100; refreshTrackGains();
  });
  [["M","mute","on-m"],["S","solo","on-s"]].forEach(function(def){
    var btn=$("trk"+cap+def[0]);
    btn.addEventListener("click",function(){
      arr.tracks[name][def[1]]=!arr.tracks[name][def[1]];
      btn.classList.toggle(def[2],arr.tracks[name][def[1]]);
      btn.setAttribute("aria-pressed",arr.tracks[name][def[1]]);
      refreshTrackGains();
    });
  });
}

/* ----- kejadian aransemen ----- */
function bindArrangement(){
  $("addClipBtn").addEventListener("click",function(){
    if(!state.buffer){setStatus("Pilih file atau demo dulu.",true);return;}
    var s=settings(), label=$("clipLabel").value;
    if(label==="Bagian") label="Bagian "+(arr.clips.length+1);
    arr.clips.push({label:label,start:s.trimStart,end:s.trimEnd,buffer:state.buffer});
    clipsChanged();
    setStatus("Bagian ditambah: "+label+" ("+fmtTime(s.trimEnd-s.trimStart)+").");
  });
  $("split4Btn").addEventListener("click",function(){
    if(!state.buffer){setStatus("Pilih file atau demo dulu.",true);return;}
    var dur=state.buffer.duration, labels=["Intro","Verse","Chorus","Outro"];
    arr.clips=labels.map(function(label,i){
      return {label:label,start:dur*i/4,end:dur*(i+1)/4,buffer:state.buffer};
    });
    arr.applied=false;
    clipsChanged();
    setStatus("Dibagi 4 bagian. Geser urutannya, lalu Terapkan.");
  });
  $("applyArrBtn").addEventListener("click",applyArrangement);
  $("origArrBtn").addEventListener("click",backToOriginal);
  $("resetArrBtn").addEventListener("click",function(){
    arr.clips=[]; clipsChanged();
    setStatus("Susunan dikosongkan.");
  });

  bindTrackCtl("lagu","Lagu"); bindTrackCtl("layer","Layer"); bindTrackCtl("musik","Musik");

  [["tgDrum","drum"],["tgBass","bass"],["tgChord","chord"]].forEach(function(pair){
    $(pair[0]).addEventListener("click",function(){
      arr.music[pair[1]]=!arr.music[pair[1]];
      renderMusicUI(); renderTracks(); updateExportSummary();
      if(arr.music[pair[1]]&&state.playing&&!arr.sched)
        startMusicScheduler(ensureCtx().currentTime+0.05);
      if(!musicAny()) stopMusicScheduler();
    });
  });
  if($("musicPreset")) $("musicPreset").addEventListener("change",function(){
    applyMusicPreset(this.value,true);
    if(state.playing&&!arr.sched) startMusicScheduler(ensureCtx().currentTime+0.05);
  });
  $("musicKey").addEventListener("change",function(){
    arr.music.key=parseInt(this.value,10)||0; updateExportSummary();
  });
  $("musicBpm").addEventListener("input",function(){
    arr.music.bpm=parseInt(this.value,10)||100;
    renderMusicUI(); renderTracks(); updateExportSummary();
  });
  [["volDrum","volDrum"],["volBass","volBass"],["volChord","volChord"]].forEach(function(pair){
    $(pair[0]).addEventListener("input",function(){
      arr.music[pair[1]]=this.value/100; renderMusicUI();
    });
  });
  for(var i=0;i<4;i++)(function(i){
    $("bar"+(i+1)).addEventListener("change",function(){
      arr.music.bars[i]=this.value;
      if(!arr.music.chord){arr.music.chord=true;renderMusicUI();}
      renderTracks(); updateExportSummary();
    });
  })(i);
  $("patternBtn").addEventListener("click",function(){
    if(arr.sched){stopMusicScheduler();return;}
    if(!musicAny()){
      arr.music.drum=true;arr.music.bass=true;arr.music.chord=true;
    }
    renderMusicUI(); renderTracks(); updateExportSummary();
    startMusicScheduler(ensureCtx().currentTime+0.05);
  });

  $("recLayerBtn").addEventListener("click",recordLayer);
  $("demoLayerBtn").addEventListener("click",demoLayer);
  $("addLayerBtn").addEventListener("click",function(){$("layerInput").click();});
  $("layerInput").addEventListener("change",function(){
    var file=this.files[0]; this.value="";
    if(!file) return;
    layerStatus("Membaca file layer\u2026");
    decodeFile(file).then(function(buffer){
      addLayer(buffer,file.name.replace(/\.[^.]+$/,""));
    }).catch(function(){layerStatus("File layer tidak bisa dibaca.");});
  });
}

/* ----- mulai aransemen ----- */
(function initArrangement(){
  var opts=Object.keys(DEGREES).map(function(k){
    return '<option value="'+k+'">'+(k==="bVII"?"\u266dVII":k)+"</option>";
  }).join("");
  for(var i=1;i<=4;i++) $("bar"+i).innerHTML=opts;
  applyMusicPreset("pop",false);
  bindArrangement();
  renderClips(); renderLayers(); renderTracks(); renderMusicUI();
  setInterval(renderTracks,900);
})();
