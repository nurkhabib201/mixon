"use strict";
/* ---------- memuat audio ---------- */
function setBuffer(buffer,name,size){
  stopNodes(); state.playing=false; updatePlayBtn();
  state.buffer=buffer; state.fileName=name; state.fileSize=size||0;
  state.peaks=computePeaks(buffer);
  state.silence=findSilence(buffer);
  state.currentOffset=0;
  $("fileName").textContent=name;
  var chips=[fmtTime(buffer.duration), buffer.numberOfChannels>=2?"Stereo":"Mono",
    (Math.round(buffer.sampleRate/100)/10).toString().replace(".",",")+" kHz"];
  if(size) chips.push((size/1048576).toFixed(1).replace(".",",")+" MB");
  $("fileMeta").innerHTML=chips.map(function(c){return '<span class="chip">'+c+"</span>";}).join("");
  $("waveEmpty").style.display="none";
  var dur=buffer.duration;
  ["trimStartRange","trimEndRange"].forEach(function(id){ $(id).max=dur; });
  $("trimStartNum").max=dur; $("trimEndNum").max=dur;
  if(!$("metaTitle").value.trim()){
    $("metaTitle").value=name.replace(/\.[^.]+$/,"").replace(/[-_]+/g," ").trim();
  }
  $("vocalHint").textContent=buffer.numberOfChannels>=2 ? "Stereo: bisa dicoba." : "Mono: tidak berpengaruh.";
  setTrim(0,dur,true);
  drawWave(); runAnalysis(); updateLabels();
  if(typeof onNewMainBuffer==="function") onNewMainBuffer(buffer);
  setStatus("Audio siap.");
}
function decodeFile(file){
  var ctx=ensureCtx();
  return file.arrayBuffer().then(function(ab){ return ctx.decodeAudioData(ab); });
}
function loadFile(file){
  if(!file) return;
  setStatus("Membaca file\u2026");
  decodeFile(file).then(function(buffer){
    if(buffer.duration>1800){ setStatus("Maksimal 30 menit.",true); return; }
    setBuffer(buffer,file.name,file.size);
  }).catch(function(){
    setStatus("File tidak bisa dibaca. Coba MP3/WAV/M4A.",true);
  });
}
function mergeFile(file){
  if(!file) return;
  if(!state.buffer){ loadFile(file); return; }
  setStatus("Menggabungkan\u2026");
  decodeFile(file).then(function(other){
    var ctx=ensureCtx(), a=state.buffer;
    var ch=Math.max(a.numberOfChannels,other.numberOfChannels);
    var overlap=Math.min(512,Math.floor(Math.min(a.length,other.length)/4));
    var len=a.length+other.length-overlap;
    var out=ctx.createBuffer(ch,len,ctx.sampleRate);
    for(var c=0;c<ch;c++){
      var da=a.getChannelData(Math.min(c,a.numberOfChannels-1));
      var db=other.getChannelData(Math.min(c,other.numberOfChannels-1));
      var d=out.getChannelData(c);
      d.set(da,0);
      for(var i=0;i<other.length;i++){
        var idx=a.length-overlap+i;
        if(i<overlap){ var t=i/overlap; d[idx]=da[a.length-overlap+i]*(1-t)+db[i]*t; }
        else d[idx]=db[i];
      }
    }
    setBuffer(out,state.fileName.replace(/\.[^.]+$/,"")+" + "+file.name.replace(/\.[^.]+$/,""),0);
    setStatus("Sudah digabung. Total "+fmtTime(out.duration)+".");
  }).catch(function(){ setStatus("File tidak bisa dibaca.",true); });
}

/* ---------- lagu demo (sintesis orisinal) ---------- */
function makeDemo(){
  var ctx=ensureCtx(), sr=ctx.sampleRate, dur=16;
  var buffer=ctx.createBuffer(2,sr*dur,sr);
  var L=buffer.getChannelData(0), R=buffer.getChannelData(1);
  var seed=12345;
  function rand(){ seed=(seed*1103515245+12345)%2147483648; return seed/2147483648; }
  function tone(freq,start,length,gain,pan,type){
    var f0=Math.floor(start*sr), n=Math.floor(length*sr);
    for(var i=0;i<n && f0+i<L.length;i++){
      var t=i/sr, env=Math.min(1,t/0.02)*Math.exp(-t/(length*0.55));
      var v;
      if(type==="tri") v=(2/Math.PI)*Math.asin(Math.sin(2*Math.PI*freq*t));
      else if(type==="kick") v=Math.sin(2*Math.PI*(freq*Math.exp(-t*9)+42)*t)*Math.exp(-t*11);
      else v=Math.sin(2*Math.PI*freq*t)+0.35*Math.sin(4*Math.PI*freq*t);
      v*=gain*env;
      L[f0+i]+=v*(1-Math.max(0,pan)); R[f0+i]+=v*(1-Math.max(0,-pan));
    }
  }
  function hat(start,gain){
    var f0=Math.floor(start*sr), n=Math.floor(0.05*sr), prev=0;
    for(var i=0;i<n && f0+i<L.length;i++){
      var noise=rand()*2-1, hp=noise-prev; prev=noise;
      var v=hp*gain*Math.exp(-i/(n*0.35));
      L[f0+i]+=v*0.8; R[f0+i]+=v*0.8;
    }
  }
  var chords=[[220,261.63,329.63],[174.61,220,261.63],[130.81,164.81,196],[196,246.94,293.66]];
  var roots=[110,87.31,65.41,98];
  var melody=[440,523.25,659.25,523.25, 440,349.23,440,523.25, 392,329.63,392,493.88, 587.33,493.88,440,392];
  for(var bar=0;bar<4;bar++){
    var t0=bar*4;
    chords[bar].forEach(function(f,idx){ tone(f,t0,4,0.075,(idx-1)*0.45,"tri"); });
    for(var beat=0;beat<8;beat++){
      tone(roots[bar],t0+beat*0.5,0.46,0.20,0,"sine");
      if(beat%2===0) tone(120,t0+beat*0.5,0.28,0.55,0,"kick");
      hat(t0+beat*0.5+0.25,0.10);
    }
    for(var m=0;m<4;m++) tone(melody[bar*4+m],t0+m,0.92,0.16,0,"sine");
  }
  var peak=0,i;
  for(i=0;i<L.length;i++) peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));
  var scale=peak>0?0.89/peak:1;
  for(i=0;i<L.length;i++){ L[i]*=scale; R[i]*=scale; }
  setBuffer(buffer,"Lagu Demo.wav",0);
  if(!$("metaArtist").value.trim()) $("metaArtist").value="";
  $("metaTitle").value="Lagu Demo";
}

/* ---------- rekam suara ---------- */
function toggleRecord(){
  if(state.recording){ state.recording.stop(); return; }
  if(!navigator.mediaDevices||!window.MediaRecorder){
    setStatus("Perekaman tidak didukung.",true); return;
  }
  navigator.mediaDevices.getUserMedia({audio:true}).then(function(stream){
    var rec=new MediaRecorder(stream), chunks=[], started=Date.now();
    state.recording=rec;
    $("recordBtn").textContent="Berhenti (0:00)";
    state.recTimer=setInterval(function(){
      $("recordBtn").textContent="Berhenti ("+fmtTime((Date.now()-started)/1000)+")";
    },300);
    rec.ondataavailable=function(e){ if(e.data.size) chunks.push(e.data); };
    rec.onstop=function(){
      clearInterval(state.recTimer); state.recording=null;
      $("recordBtn").textContent="Rekam";
      stream.getTracks().forEach(function(t){t.stop();});
      var blob=new Blob(chunks,{type:rec.mimeType||"audio/webm"});
      blob.arrayBuffer().then(function(ab){ return ensureCtx().decodeAudioData(ab); })
        .then(function(buffer){ setBuffer(buffer,"Rekaman",blob.size); })
        .catch(function(){ setStatus("Rekaman gagal dibaca.",true); });
    };
    rec.start();
    setStatus("Merekam\u2026");
  }).catch(function(){
    setStatus("Izin mikrofon ditolak.",true);
  });
}

/* ---------- aksi potong ---------- */
function autoSilence(){
  if(!state.buffer){ setStatus("Pilih file dulu.",true); return; }
  var start=Math.max(0,state.silence.start-0.1);
  var end=Math.min(state.buffer.duration,state.silence.end+0.1);
  if(end-start<0.5){ setStatus("Audio hampir semua hening.",true); return; }
  setTrim(start,end);
  setStatus("Hening dipotong: "+fmtTime(start)+" \u2013 "+fmtTime(end)+".");
}
function loudestSegment(seconds){
  if(!state.buffer){ setStatus("Pilih file dulu.",true); return; }
  var buffer=state.buffer, dur=buffer.duration;
  var win=Math.min(seconds||30,dur);
  var hop=0.5, steps=Math.max(1,Math.floor((dur-win)/hop)+1);
  var bestStart=0,bestEnergy=-1;
  var ch=buffer.numberOfChannels, data=[];
  for(var c=0;c<ch;c++) data.push(buffer.getChannelData(c));
  for(var sIdx=0;sIdx<steps;sIdx++){
    var start=sIdx*hop;
    var f0=Math.floor(start*buffer.sampleRate), f1=Math.floor((start+win)*buffer.sampleRate);
    var step=Math.max(1,Math.floor((f1-f0)/20000)), sum=0,n=0;
    for(var i=f0;i<f1;i+=step){
      var v=0; for(var k=0;k<ch;k++) v+=data[k][i];
      sum+=(v/ch)*(v/ch); n++;
    }
    var energy=n?sum/n:0;
    if(energy>bestEnergy){bestEnergy=energy;bestStart=start;}
  }
  setTrim(bestStart,Math.min(dur,bestStart+win));
  setStatus("Bagian ramai: "+fmtTime(bestStart)+" \u2013 "+fmtTime(bestStart+win)+".");
}

/* ---------- preset & mode ---------- */
function setControl(id,value){ $(id).value=value; }
function applyPreset(name){
  if(name==="netral"){
    setControl("eqLow",0);setControl("eqMid",0);setControl("eqHigh",0);
    setControl("reverbMix",0);setControl("vocalReduce",0);setControl("volume",0);
    setControl("tempo",100);setControl("pitch",0);
  }else if(name==="podcast"){
    setControl("eqLow",-2);setControl("eqMid",3);setControl("eqHigh",2);
    setControl("reverbMix",5);setControl("volume",2);$("normalize").value="loudness";
  }else if(name==="vokal"){
    setControl("eqLow",-3);setControl("eqMid",4);setControl("eqHigh",3);setControl("reverbMix",18);
  }else if(name==="bass"){
    setControl("eqLow",5);setControl("eqMid",-1);setControl("eqHigh",1);setControl("reverbMix",8);
  }else if(name==="karaoke"){
    setControl("vocalReduce",75);setControl("reverbMix",15);setControl("eqMid",-2);
    setLoop(true);
  }else if(name==="ringtone"){
    setControl("fadeIn",0.3);setControl("fadeOut",1.5);$("normalize").value="peak";
    setLoop(true);
    if(state.buffer) loudestSegment(30);
  }
  updateLabels(); applyLive(); scheduleRestart(); updateReadiness();
}
function setLoop(on){
  state.loop=on;
  $("loopBtn").setAttribute("aria-pressed",on?"true":"false");
  $("loopBtn").textContent=on?"Loop aktif":"Loop";
}
var modeInfo={
  editor:{title:"Editor",desc:"Potong, atur suara, ekspor.",
    primary:"Preset podcast",secondary:"Potong hening",
    onPrimary:function(){applyPreset("podcast");},onSecondary:autoSilence},
  ringtone:{title:"Ringtone",desc:"Ambil 30 detik terbaik.",
    primary:"Bagian ramai",secondary:"Fade halus",
    onPrimary:function(){loudestSegment(30);setLoop(true);},
    onSecondary:function(){setControl("fadeIn",0.3);setControl("fadeOut",1.5);setLoop(true);updateLabels();}},
  karaoke:{title:"Karaoke",desc:"Kurangi vokal, atur nada.",
    primary:"Vokal \u221275%",secondary:"Loop + putar",
    onPrimary:function(){applyPreset("karaoke");},
    onSecondary:function(){setLoop(true);var s=settings();playAt(s.trimStart);}}
};
function setMode(mode){
  state.mode=mode;
  document.querySelectorAll(".tabs button").forEach(function(b){
    b.setAttribute("aria-selected",b.dataset.mode===mode?"true":"false");
  });
  var info=modeInfo[mode];
  $("modeTitle").textContent=info.title;
  $("modeDesc").textContent=info.desc;
  $("modePrimaryBtn").textContent=info.primary;
  $("modeSecondaryBtn").textContent=info.secondary;
  if(mode==="ringtone"||mode==="karaoke") setLoop(true);
  updateExportSummary(); updateReadiness();
}
