"use strict";
var $ = function(id){ return document.getElementById(id); };
function escapeHtml(s){
  return String(s).replace(/[&<>"']/g,function(c){
    return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
  });
}
var clamp = function(v,a,b){ return Math.min(b, Math.max(a, v)); };

var state = {
  ctx:null, buffer:null, fileName:"", fileSize:0, mode:"editor",
  playing:false, nodes:null, generation:0, endTimer:null,
  startOffset:0, startedAt:0, currentOffset:0, loop:false, limiter:true,
  peaks:null, silence:{start:0,end:0}, analysis:null, recording:null, recTimer:null,
  restartTimer:null, analysisTimer:null, cover:null
};

function fmtTime(s){
  if(!isFinite(s) || s<0) s=0;
  var m=Math.floor(s/60), sec=s-m*60;
  return m+":"+(sec<10?"0":"")+sec.toFixed(1);
}
function fmtDb(db){ return (db>0?"+":"")+db.toFixed(1).replace(".",",")+" dB"; }
function num(id){ return parseFloat($(id).value) || 0; }
function settings(){
  return {
    trimStart:num("trimStartNum"), trimEnd:num("trimEndNum"),
    fadeIn:num("fadeIn"), fadeOut:num("fadeOut"),
    tempo:num("tempo")/100, pitch:num("pitch"), vocal:num("vocalReduce")/100,
    eqLow:num("eqLow"), eqMid:num("eqMid"), eqHigh:num("eqHigh"),
    reverb:num("reverbMix")/100, volumeDb:num("volume"),
    width:($("stereoWidth")?num("stereoWidth"):100)/100,
    limiter:state.limiter, normalize:$("normalize").value
  };
}
function setStatus(msg, isErr){
  var el=$("fileStatus"); el.textContent=msg||""; el.className=isErr?"err":"";
}
function ensureCtx(){
  if(!state.ctx){
    var AC=window.AudioContext||window.webkitAudioContext;
    if(!AC) throw new Error("Browser ini tidak mendukung Web Audio API.");
    state.ctx=new AC();
  }
  if(state.ctx.state==="suspended") state.ctx.resume();
  return state.ctx;
}

/* ---------- label & ringkasan ---------- */
function updateLabels(){
  var s=settings();
  $("trimStartVal").textContent=fmtTime(s.trimStart);
  $("trimEndVal").textContent=fmtTime(s.trimEnd);
  $("fadeInVal").textContent=s.fadeIn.toFixed(1).replace(".",",")+" dtk";
  $("fadeOutVal").textContent=s.fadeOut.toFixed(1).replace(".",",")+" dtk";
  $("tempoVal").textContent=Math.round(s.tempo*100)+"%";
  $("pitchVal").textContent=(s.pitch>0?"+":"")+s.pitch.toString().replace(".",",")+" semitone";
  $("vocalVal").textContent=Math.round(s.vocal*100)+"%";
  $("eqLowVal").textContent=fmtDb(s.eqLow);
  $("eqMidVal").textContent=fmtDb(s.eqMid);
  $("eqHighVal").textContent=fmtDb(s.eqHigh);
  $("reverbVal").textContent=Math.round(s.reverb*100)+"%";
  $("volumeVal").textContent=fmtDb(s.volumeDb);
  $("limiterVal").textContent=s.limiter?"Aktif":"Mati";
  $("limiterBtn").textContent=s.limiter?"Aktif":"Mati";
  $("limiterBtn").setAttribute("aria-pressed", s.limiter?"true":"false");
  updateExportSummary();
}
function exportFileName(){
  var title=($("metaTitle").value||"").trim();
  var artist=($("metaArtist").value||"").trim();
  var base=title? (artist? artist+" - "+title : title) : (state.fileName.replace(/\.[^.]+$/,"")||"hasil-edit");
  var suffix=state.mode==="ringtone"?"-ringtone":(state.mode==="karaoke"?"-karaoke":"");
  return (base+suffix).replace(/[\\/:*?"<>|]/g,"").replace(/\s+/g," ").trim()+".wav";
}
function updateExportSummary(){
  var ul=$("exportSummary"); if(!ul) return;
  var s=settings();
  if(!state.buffer){
    ul.innerHTML="<li>WAV 16-bit \u00b7 44,1 kHz \u00b7 stereo</li>";
    if(typeof updateReadiness==="function") updateReadiness();
    return;
  }
  var dur=(s.trimEnd-s.trimStart)/s.tempo;
  if(typeof arrangementDuration==="function"){
    var ad=arrangementDuration(); if(ad) dur=ad/s.tempo;
  }
  var norm=s.normalize==="peak"?"puncak \u22121 dB":(s.normalize==="loudness"?"loudness "+($("loudTarget")?$("loudTarget").value:"-14")+" LUFS":"tanpa");
  var items=[
    "File: "+exportFileName(),
    "WAV 16-bit \u00b7 44,1 kHz \u00b7 stereo",
    "Durasi: "+fmtTime(dur),
    "Tempo "+Math.round(s.tempo*100)+"% \u00b7 Pitch "+(s.pitch>0?"+":"")+s.pitch+" \u00b7 Vokal \u2212"+Math.round(s.vocal*100)+"%",
    "EQ "+fmtDb(s.eqLow)+" / "+fmtDb(s.eqMid)+" / "+fmtDb(s.eqHigh)+" \u00b7 Reverb "+Math.round(s.reverb*100)+"%",
    "Fade "+s.fadeIn.toFixed(1).replace(".",",")+" / "+s.fadeOut.toFixed(1).replace(".",",")+" dtk \u00b7 Normalisasi: "+norm
  ];
  if(typeof arrangementSummaryLines==="function")
    arrangementSummaryLines().forEach(function(l){items.push(l);});
  ul.innerHTML=items.map(function(i){return "<li>"+escapeHtml(i)+"</li>";}).join("");
  if(typeof updateReadiness==="function") updateReadiness();
}

/* ---------- waveform ---------- */
function computePeaks(buffer){
  var buckets=1400, frames=buffer.length, ch=buffer.numberOfChannels;
  var data=[]; for(var c=0;c<ch;c++) data.push(buffer.getChannelData(c));
  var peaks=new Float32Array(buckets*2);
  var per=frames/buckets;
  for(var i=0;i<buckets;i++){
    var start=Math.floor(i*per), end=Math.max(start+1,Math.floor((i+1)*per));
    var step=Math.max(1,Math.floor((end-start)/400));
    var mn=1,mx=-1;
    for(var j=start;j<end;j+=step){
      var v=0; for(var k=0;k<ch;k++) v+=data[k][j];
      v/=ch;
      if(v<mn)mn=v; if(v>mx)mx=v;
    }
    peaks[i*2]=mn; peaks[i*2+1]=mx;
  }
  return peaks;
}
function drawWave(){
  var canvas=$("waveCanvas"), wrap=$("waveWrap");
  var dpr=Math.min(2,window.devicePixelRatio||1);
  var w=wrap.clientWidth, h=wrap.clientHeight;
  if(w===0) return;
  canvas.width=w*dpr; canvas.height=h*dpr;
  var g=canvas.getContext("2d"); g.scale(dpr,dpr);
  var barColor=getComputedStyle(document.documentElement).getPropertyValue("--wavebar").trim()||"#5b3df0";
  g.clearRect(0,0,w,h);
  g.strokeStyle=barColor; g.globalAlpha=.35; g.beginPath();
  g.moveTo(0,h/2); g.lineTo(w,h/2); g.stroke(); g.globalAlpha=1;
  g.fillStyle=barColor;
  if(!state.peaks){
    for(var x=6;x<w-6;x+=7){
      var bh=14+Math.abs(Math.sin(x*0.045))*44+Math.abs(Math.sin(x*0.013))*22;
      g.globalAlpha=.28; g.fillRect(x,(h-bh)/2,3.4,bh);
    }
    g.globalAlpha=1; return;
  }
  var buckets=state.peaks.length/2;
  var bw=w/buckets;
  for(var i=0;i<buckets;i++){
    var mn=state.peaks[i*2], mx=state.peaks[i*2+1];
    var y1=(1-(mx+1)/2)*h, y2=(1-(mn+1)/2)*h;
    g.fillRect(i*bw, y1, Math.max(1,bw*0.72), Math.max(1.4,y2-y1));
  }
}
function updateTrimUI(){
  var s=settings();
  var dur=state.buffer?state.buffer.duration:0;
  var p1=dur? s.trimStart/dur*100:0, p2=dur? s.trimEnd/dur*100:100;
  $("dimLeft").style.width=p1+"%";
  $("dimRight").style.width=(100-p2)+"%";
  $("handleStart").style.left=p1+"%";
  $("handleEnd").style.left=p2+"%";
  $("trimStartRange").value=s.trimStart;
  $("trimEndRange").value=s.trimEnd;
  $("timeTrim").textContent=state.buffer? fmtTime(s.trimStart)+" \u2013 "+fmtTime(s.trimEnd)+" ("+fmtTime(s.trimEnd-s.trimStart)+")" : "\u2013";
  $("timeTotal").textContent="Total: "+fmtTime(dur);
  updatePlayhead(state.playing? currentPos() : state.currentOffset);
  updateLabels();
}
function setTrim(start,end,skipAnalysis){
  if(!state.buffer) return;
  var dur=state.buffer.duration;
  start=clamp(start,0,Math.max(0,dur-0.5));
  end=clamp(end,start+0.5,dur);
  $("trimStartNum").value=start.toFixed(1);
  $("trimEndNum").value=end.toFixed(1);
  state.currentOffset=clamp(state.currentOffset,start,end);
  updateTrimUI();
  if(!skipAnalysis) scheduleAnalysis();
  updateReadiness();
}
function updatePlayhead(pos){
  var dur=state.buffer?state.buffer.duration:0;
  var pct=dur? clamp(pos/dur*100,0,100):0;
  $("playhead").style.left=pct+"%";
  $("timeNow").textContent=fmtTime(pos);
  var s=settings();
  if(document.activeElement!==$("seekRange") && s.trimEnd>s.trimStart){
    $("seekRange").value=Math.round(clamp((pos-s.trimStart)/(s.trimEnd-s.trimStart),0,1)*1000);
  }
}

/* ---------- analisis ---------- */
function analyzeRegion(buffer,start,end){
  var sr=buffer.sampleRate, ch=buffer.numberOfChannels;
  var f0=Math.floor(start*sr), f1=Math.min(buffer.length,Math.ceil(end*sr));
  var data=[]; for(var c=0;c<ch;c++) data.push(buffer.getChannelData(c));
  var peak=0, sumSq=0, count=0, clipped=0;
  var step=Math.max(1,Math.floor((f1-f0)/1500000));
  for(var i=f0;i<f1;i+=step){
    for(var k=0;k<ch;k++){
      var v=data[k][i], a=Math.abs(v);
      if(a>peak)peak=a;
      if(a>=0.999)clipped++;
      sumSq+=v*v; count++;
    }
  }
  var rms=count? Math.sqrt(sumSq/count):0;
  return {
    peak:peak, peakDb:peak>0?20*Math.log10(peak):-Infinity,
    rms:rms, loudDb:rms>0?20*Math.log10(rms)-0.691:-Infinity,
    clippedRatio:count?clipped/count:0
  };
}
function findSilence(buffer){
  var ch=buffer.numberOfChannels, data=[];
  for(var c=0;c<ch;c++) data.push(buffer.getChannelData(c));
  var thresh=0.0056, step=256, first=buffer.length, last=0;
  for(var i=0;i<buffer.length;i+=step){
    var loud=false;
    for(var k=0;k<ch;k++) if(Math.abs(data[k][i])>thresh){loud=true;break;}
    if(loud){ if(i<first)first=i; last=i; }
  }
  if(first===buffer.length) return {start:0,end:buffer.duration};
  return {start:first/buffer.sampleRate, end:Math.min(buffer.duration,(last+step)/buffer.sampleRate)};
}
function scheduleAnalysis(){
  clearTimeout(state.analysisTimer);
  state.analysisTimer=setTimeout(runAnalysis,180);
}
function runAnalysis(){
  if(!state.buffer) return;
  var s=settings();
  var a=analyzeRegion(state.buffer,s.trimStart,s.trimEnd);
  state.analysis=a;
  var info=(typeof finalAudioInfo==="function")?finalAudioInfo():null;
  $("anDur").textContent=fmtTime(info?info.duration:(s.trimEnd-s.trimStart)/s.tempo);
  $("anPeak").textContent=isFinite(a.peakDb)?fmtDb(a.peakDb):"\u2013";
  $("anLoud").textContent=isFinite(a.loudDb)?a.loudDb.toFixed(1).replace(".",",")+" LUFS*":"\u2013";
  $("anClip").textContent=a.clippedRatio>0.0001? (a.clippedRatio*100).toFixed(2).replace(".",",")+"% sampel":"Tidak ada";
  var silStart=info?info.silStart:state.silence.start;
  var silEnd=info?info.silEnd:(state.buffer.duration-state.silence.end);
  $("anSilence").textContent=silStart.toFixed(1).replace(".",",")+" dtk / "+silEnd.toFixed(1).replace(".",",")+" dtk";
  $("anFormat").textContent=(state.buffer.numberOfChannels>=2?"Stereo":"Mono")+", "+Math.round(state.buffer.sampleRate/100)/10+" kHz";
  updateReadiness();
}

/* ---------- grafik audio ---------- */
var impulseCache=new WeakMap(), shifterCache=new WeakMap();
function impulseBuffer(actx){
  if(impulseCache.has(actx)) return impulseCache.get(actx);
  var sr=actx.sampleRate, len=Math.floor(sr*2.2);
  var buf=actx.createBuffer(2,len,sr);
  for(var c=0;c<2;c++){
    var d=buf.getChannelData(c);
    for(var i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6);
  }
  impulseCache.set(actx,buf); return buf;
}
function shifterBuffers(actx){
  if(shifterCache.has(actx)) return shifterCache.get(actx);
  var W=0.08, N=Math.round(W*actx.sampleRate);
  function make(fn){
    var b=actx.createBuffer(1,N,actx.sampleRate), d=b.getChannelData(0);
    for(var i=0;i<N;i++) d[i]=fn(i/N);
    return b;
  }
  var out={
    W:W,
    ramp1:make(function(p){return p-0.5;}),
    ramp2:make(function(p){return ((p+0.5)%1)-0.5;}),
    win1:make(function(p){return 0.5-0.5*Math.cos(2*Math.PI*p);}),
    win2:make(function(p){var q=(p+0.5)%1; return 0.5-0.5*Math.cos(2*Math.PI*q);})
  };
  shifterCache.set(actx,out); return out;
}
function buildGraph(actx,destination,s,buffer,withAnalyser){
  var source=actx.createBufferSource();
  source.buffer=buffer; source.playbackRate.value=s.tempo;
  var head=source, vocalGains=null, modSources=[], pitchRampGain=null;

  if(buffer.numberOfChannels>=2){
    var splitter=actx.createChannelSplitter(2);
    var merger=actx.createChannelMerger(2);
    var gL0=actx.createGain(), gL1=actx.createGain(), gR0=actx.createGain(), gR1=actx.createGain();
    source.connect(splitter);
    splitter.connect(gL0,0); splitter.connect(gL1,0);
    splitter.connect(gR0,1); splitter.connect(gR1,1);
    gL0.connect(merger,0,0); gR0.connect(merger,0,0);
    gL1.connect(merger,0,1); gR1.connect(merger,0,1);
    vocalGains={gL0:gL0,gL1:gL1,gR0:gR0,gR1:gR1};
    setVocalGains(vocalGains,s.vocal,s.width);
    head=merger;
  }

  var ratio=Math.pow(2,s.pitch/12)/s.tempo;
  if(Math.abs(ratio-1)>0.0015){
    var sb=shifterBuffers(actx);
    var input=actx.createGain(), output=actx.createGain();
    [[sb.ramp1,sb.win1],[sb.ramp2,sb.win2]].forEach(function(pair){
      var delay=actx.createDelay(0.5); delay.delayTime.value=0.09;
      var fade=actx.createGain(); fade.gain.value=0;
      input.connect(delay); delay.connect(fade); fade.connect(output);
      var rampGain=actx.createGain();
      rampGain.gain.value=(1-ratio)*sb.W;
      pitchRampGain=rampGain;
      var rampSrc=actx.createBufferSource(); rampSrc.buffer=pair[0]; rampSrc.loop=true;
      rampSrc.connect(rampGain); rampGain.connect(delay.delayTime);
      var winSrc=actx.createBufferSource(); winSrc.buffer=pair[1]; winSrc.loop=true;
      winSrc.connect(fade.gain);
      modSources.push(rampSrc,winSrc);
    });
    head.connect(input); head=output;
  }

  var eqLow=actx.createBiquadFilter(); eqLow.type="lowshelf"; eqLow.frequency.value=200; eqLow.gain.value=s.eqLow;
  var eqMid=actx.createBiquadFilter(); eqMid.type="peaking"; eqMid.frequency.value=1000; eqMid.Q.value=0.9; eqMid.gain.value=s.eqMid;
  var eqHigh=actx.createBiquadFilter(); eqHigh.type="highshelf"; eqHigh.frequency.value=4000; eqHigh.gain.value=s.eqHigh;
  head.connect(eqLow); eqLow.connect(eqMid); eqMid.connect(eqHigh);

  var fadeGain=actx.createGain();
  var dry=actx.createGain(); dry.gain.value=1-s.reverb*0.4;
  var wet=actx.createGain(); wet.gain.value=s.reverb;
  var conv=actx.createConvolver(); conv.buffer=impulseBuffer(actx);
  eqHigh.connect(dry); dry.connect(fadeGain);
  eqHigh.connect(conv); conv.connect(wet); wet.connect(fadeGain);

  var volumeGain=actx.createGain(); volumeGain.gain.value=Math.pow(10,s.volumeDb/20);
  var trackGain=actx.createGain();
  trackGain.gain.value=(typeof effectiveTrackGain==="function")?effectiveTrackGain("lagu"):1;
  var comp=actx.createDynamicsCompressor();
  setLimiter(comp,s.limiter);
  fadeGain.connect(volumeGain); volumeGain.connect(trackGain); trackGain.connect(comp);

  var analyser=null;
  if(withAnalyser){
    analyser=actx.createAnalyser(); analyser.fftSize=2048;
    comp.connect(analyser); analyser.connect(destination);
  }else{
    comp.connect(destination);
  }
  return {source:source,modSources:modSources,vocalGains:vocalGains,pitchRampGain:pitchRampGain,
    eqLow:eqLow,eqMid:eqMid,eqHigh:eqHigh,dry:dry,wet:wet,fadeGain:fadeGain,
    volumeGain:volumeGain,trackGain:trackGain,comp:comp,analyser:analyser};
}
function setVocalGains(v,a,width){
  if(!v) return;
  var w=(width==null?1:width);
  var m=(1+w)/2, s=(1-w)/2;
  var norm=1/(1+a*0.35)/(1+Math.max(0,w-1)*0.35);
  v.gL0.gain.value=(m-s*a)*norm; v.gR1.gain.value=(m-s*a)*norm;
  v.gR0.gain.value=(s-m*a)*norm; v.gL1.gain.value=(s-m*a)*norm;
}
function setLimiter(comp,on){
  if(on){ comp.threshold.value=-3; comp.knee.value=0; comp.ratio.value=20; comp.attack.value=0.003; comp.release.value=0.25; }
  else{ comp.threshold.value=0; comp.knee.value=0; comp.ratio.value=1; comp.attack.value=0.003; comp.release.value=0.25; }
}
function fadeEnv(t,segDur,fadeIn,fadeOut){
  var fi=Math.min(fadeIn,segDur/2), fo=Math.min(fadeOut,segDur/2), v=1;
  if(fi>0 && t<fi) v=Math.min(v,t/fi);
  if(fo>0 && t>segDur-fo) v=Math.min(v,(segDur-t)/fo);
  return clamp(v,0,1);
}
function scheduleFade(gainNode,posOut,segDur,s,when){
  var fi=Math.min(s.fadeIn,segDur/2), fo=Math.min(s.fadeOut,segDur/2);
  var points=[0,fi,segDur-fo,segDur].filter(function(t,i,a){return a.indexOf(t)===i;}).sort(function(a,b){return a-b;});
  gainNode.gain.cancelScheduledValues(when);
  gainNode.gain.setValueAtTime(fadeEnv(posOut,segDur,s.fadeIn,s.fadeOut),when);
  points.forEach(function(t){
    if(t>posOut) gainNode.gain.linearRampToValueAtTime(fadeEnv(t,segDur,s.fadeIn,s.fadeOut),when+(t-posOut));
  });
}

/* ---------- pemutaran ---------- */
var playIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';
var pauseIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"/></svg>';
function updatePlayBtn(){ $("playBtn").innerHTML=state.playing?pauseIcon:playIcon; }
function currentPos(){
  if(!state.playing||!state.ctx) return state.currentOffset;
  var s=settings();
  return clamp(state.startOffset+(state.ctx.currentTime-state.startedAt)*s.tempo, s.trimStart, s.trimEnd);
}
function stopNodes(){
  state.generation++;
  clearTimeout(state.endTimer);
  if(typeof stopExtras==="function") stopExtras();
  if(state.nodes){
    try{state.nodes.source.stop();}catch(e){}
    state.nodes.modSources.forEach(function(m){try{m.stop();}catch(e){}});
    try{state.nodes.source.disconnect();}catch(e){}
    state.nodes=null;
  }
}
function playAt(offset){
  if(!state.buffer){ setStatus("Pilih file atau demo dulu.",true); return; }
  var ctx=ensureCtx(), s=settings();
  offset=clamp(offset,s.trimStart,Math.max(s.trimStart,s.trimEnd-0.05));
  stopNodes();
  var gen=state.generation;
  var nodes=buildGraph(ctx,ctx.destination,s,state.buffer,true);
  state.nodes=nodes;
  var when=ctx.currentTime+0.03;
  var segOut=(s.trimEnd-s.trimStart)/s.tempo;
  var posOut=(offset-s.trimStart)/s.tempo;
  scheduleFade(nodes.fadeGain,posOut,segOut,s,when);
  nodes.source.onended=function(){
    if(gen===state.generation && state.playing) handleEnd();
  };
  nodes.source.start(when,offset);
  nodes.modSources.forEach(function(m){ m.start(when); m.stop(when+(segOut-posOut)+0.15); });
  if(typeof startExtras==="function") startExtras(ctx,when,posOut,segOut-posOut);
  state.startOffset=offset; state.startedAt=when; state.currentOffset=offset;
  state.playing=true; updatePlayBtn();
  var remainMs=Math.max(60,(segOut-posOut)*1000+80);
  state.endTimer=setTimeout(function(){ if(gen===state.generation&&state.playing) handleEnd(); },remainMs);
}
function handleEnd(){
  var s=settings();
  if(state.loop){ playAt(s.trimStart); return; }
  stopNodes(); state.playing=false; state.currentOffset=s.trimStart;
  updatePlayBtn(); updatePlayhead(state.currentOffset);
}
function pausePlayback(){
  state.currentOffset=currentPos();
  stopNodes(); state.playing=false; updatePlayBtn(); updatePlayhead(state.currentOffset);
}
function applyLive(){
  if(!state.nodes) return;
  var s=settings(), n=state.nodes, t=state.ctx.currentTime;
  n.eqLow.gain.setTargetAtTime(s.eqLow,t,0.03);
  n.eqMid.gain.setTargetAtTime(s.eqMid,t,0.03);
  n.eqHigh.gain.setTargetAtTime(s.eqHigh,t,0.03);
  n.dry.gain.setTargetAtTime(1-s.reverb*0.4,t,0.03);
  n.wet.gain.setTargetAtTime(s.reverb,t,0.03);
  n.volumeGain.gain.setTargetAtTime(Math.pow(10,s.volumeDb/20),t,0.03);
  if(n.trackGain&&typeof effectiveTrackGain==="function")
    n.trackGain.gain.setTargetAtTime(effectiveTrackGain("lagu"),t,0.03);
  setVocalGains(n.vocalGains,s.vocal,s.width);
  setLimiter(n.comp,s.limiter);
}
function scheduleRestart(){
  if(!state.playing) return;
  clearTimeout(state.restartTimer);
  state.restartTimer=setTimeout(function(){ if(state.playing) playAt(currentPos()); },260);
}
function meterLoop(){
  requestAnimationFrame(meterLoop);
  if(!state.buffer) return;
  if(state.playing){
    updatePlayhead(currentPos());
    if(state.nodes&&state.nodes.analyser){
      var buf=new Float32Array(state.nodes.analyser.fftSize);
      state.nodes.analyser.getFloatTimeDomainData(buf);
      var peak=0; for(var i=0;i<buf.length;i++) peak=Math.max(peak,Math.abs(buf[i]));
      var db=peak>0?20*Math.log10(peak):-60;
      $("meterFill").style.width=clamp((db+60)/60*100,0,100)+"%";
      $("meterFill").className=peak>0.99?"hot":"";
      $("meterFill").id="meterFill";
      $("meterLabel").textContent=(isFinite(db)?db.toFixed(1).replace(".",",")+" dB":"\u2013")+(peak>0.99?" clipping!":"");
    }
  }
}
