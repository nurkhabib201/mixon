"use strict";
/* ----- analisis BPM & nada ----- */
var detected={bpm:null,key:null};
function monoRegion(){
  if(!state.buffer) return null;
  var s=settings(), buf=state.buffer, sr=buf.sampleRate;
  var start=s.trimStart, end=Math.min(s.trimEnd,start+90);
  var f0=Math.floor(start*sr), f1=Math.floor(end*sr);
  var ch=buf.numberOfChannels, data=[];
  for(var c=0;c<ch;c++) data.push(buf.getChannelData(c));
  var out=new Float32Array(Math.max(0,f1-f0));
  for(var i=f0;i<f1;i++){
    var v=0; for(var k=0;k<ch;k++) v+=data[k][i];
    out[i-f0]=v/ch;
  }
  return {data:out,sr:sr};
}
function detectBpm(mono){
  var hop=512, sr=mono.sr, d=mono.data;
  var frames=Math.floor(d.length/hop);
  if(frames<200) return null;
  var env=new Float32Array(frames), prev=0;
  for(var i=0;i<frames;i++){
    var sum=0;
    for(var j=0;j<hop;j++){var v=d[i*hop+j];sum+=v*v;}
    var e=Math.sqrt(sum/hop);
    env[i]=Math.max(0,e-prev); prev=e;
  }
  var mean=0; for(i=0;i<frames;i++) mean+=env[i];
  mean/=frames;
  for(i=0;i<frames;i++) env[i]-=mean;
  var frameDur=hop/sr;
  var minLag=Math.floor((60/180)/frameDur), maxLag=Math.ceil((60/55)/frameDur);
  var best=null;
  for(var lag=minLag;lag<=maxLag;lag++){
    var score=0,n=frames-lag;
    for(i=0;i<n;i++) score+=env[i]*env[i+lag];
    score/=n;
    var bpm=60/(lag*frameDur);
    var prior=Math.exp(-Math.pow(Math.log2(bpm/118),2)*0.55);
    var weighted=score*prior;
    if(!best||weighted>best.weighted) best={bpm:bpm,score:score,weighted:weighted};
  }
  if(!best||best.score<=0) return null;
  var bpm=best.bpm;
  while(bpm<70) bpm*=2;
  while(bpm>175) bpm/=2;
  return Math.round(bpm);
}
function detectKey(mono){
  var sr=mono.sr,d=mono.data;
  var win=8192;
  if(d.length<win*2) return null;
  var chroma=new Float64Array(12);
  var windows=24;
  for(var w=0;w<windows;w++){
    var start=Math.floor((d.length-win)*(windows===1?0:w/(windows-1)));
    for(var midi=36;midi<=84;midi++){
      var freq=440*Math.pow(2,(midi-69)/12);
      var coeff=2*Math.cos(2*Math.PI*freq/sr);
      var s0=0,s1=0,s2=0;
      for(var i=0;i<win;i+=2){
        var hann=0.5-0.5*Math.cos(2*Math.PI*i/win);
        s0=d[start+i]*hann+coeff*s1-s2; s2=s1; s1=s0;
      }
      var power=s1*s1+s2*s2-coeff*s1*s2;
      chroma[midi%12]+=Math.sqrt(Math.max(0,power));
    }
  }
  var major=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];
  var minor=[6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
  function corr(profile,root){
    var mp=0,mc=0,i;
    for(i=0;i<12;i++){mp+=profile[i];mc+=chroma[i];}
    mp/=12;mc/=12;
    var num=0,dp=0,dc=0;
    for(i=0;i<12;i++){
      var p=profile[i]-mp,c=chroma[(root+i)%12]-mc;
      num+=p*c;dp+=p*p;dc+=c*c;
    }
    return num/Math.sqrt(dp*dc||1);
  }
  var best=null;
  for(var root=0;root<12;root++){
    [["mayor",major],["minor",minor]].forEach(function(pair){
      var score=corr(pair[1],root);
      if(!best||score>best.score) best={root:root,mode:pair[0],score:score};
    });
  }
  return best;
}
var KEY_NAMES=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
function runDetect(){
  if(!state.buffer){$("analyzeStatus").textContent="Pilih file atau demo dulu.";return;}
  $("analyzeStatus").textContent="Menganalisis\u2026";
  setTimeout(function(){
    var mono=monoRegion();
    detected.bpm=detectBpm(mono);
    detected.key=detectKey(mono);
    $("anBpm").textContent=detected.bpm?detected.bpm+" BPM":"tidak terdeteksi";
    $("anKey").textContent=detected.key?
      KEY_NAMES[detected.key.root]+" "+detected.key.mode:"tidak terdeteksi";
    $("applyBpmBtn").disabled=!detected.bpm;
    $("applyKeyBtn").disabled=!detected.key;
    $("analyzeStatus").textContent="Perkiraan \u2014 cek dengan telinga.";
  },30);
}
var taps=[];
function tapTempo(){
  var now=performance.now();
  if(taps.length&&now-taps[taps.length-1]>2200) taps=[];
  taps.push(now);
  if(taps.length>9) taps.shift();
  if(taps.length<3){
    $("tapStatus").textContent="Ketuk terus\u2026 ("+taps.length+")"; return;
  }
  var intervals=[];
  for(var i=1;i<taps.length;i++) intervals.push(taps[i]-taps[i-1]);
  var avg=intervals.reduce(function(a,b){return a+b;},0)/intervals.length;
  var bpm=Math.round(60000/avg);
  bpm=clamp(bpm,60,160);
  arr.music.bpm=bpm; $("musicBpm").value=bpm;
  renderMusicUI(); renderTracks();
  $("tapStatus").textContent=bpm+" BPM \u00b7 dipakai untuk drum/bass/chord.";
  scheduleHistory(); scheduleAutosave();
}

/* ----- preset master ----- */
var MASTER_PRESETS={
  pop:{eq:[2,1,2],reverb:12,width:120,volume:0,norm:"loudness",target:"-14",label:"Pop"},
  koplo:{eq:[4,0,2],reverb:8,width:110,volume:1,norm:"loudness",target:"-11",label:"Koplo"},
  akustik:{eq:[0,1,1],reverb:20,width:100,volume:0,norm:"peak",target:"-14",label:"Akustik"},
  podcast:{eq:[-2,3,2],reverb:5,width:70,volume:2,norm:"loudness",target:"-16",label:"Podcast"}
};
function applyMasterPreset(name){
  var p=MASTER_PRESETS[name]; if(!p) return;
  setControl("eqLow",p.eq[0]); setControl("eqMid",p.eq[1]); setControl("eqHigh",p.eq[2]);
  setControl("reverbMix",p.reverb); setControl("stereoWidth",p.width);
  setControl("volume",p.volume); $("normalize").value=p.norm; $("loudTarget").value=p.target;
  state.limiter=true;
  updateLabels(); syncExtraLabels(); applyLive();
  setStatus("Preset master "+p.label+".");
  scheduleHistory(); scheduleAutosave();
}

/* ----- editor cover 3000x3000 ----- */
var coverImg=null, coverSample=false;
function drawCoverTo(cv,size){
  var g=cv.getContext("2d"), u=size/600;
  var grad=g.createLinearGradient(0,0,size,size);
  grad.addColorStop(0,"#3b2a8f"); grad.addColorStop(.55,"#1756b8"); grad.addColorStop(1,"#0b8f83");
  g.fillStyle=grad; g.fillRect(0,0,size,size);
  if(coverImg){
    var iw=coverImg.naturalWidth||coverImg.width, ih=coverImg.naturalHeight||coverImg.height;
    var zoom=(parseFloat($("coverZoom").value)||100)/100;
    var scale=Math.max(size/iw,size/ih)*zoom;
    var w=iw*scale,h=ih*scale;
    var ox=(parseFloat($("coverX").value)||0)/100*size;
    var oy=(parseFloat($("coverY").value)||0)/100*size;
    g.drawImage(coverImg,(size-w)/2+ox,(size-h)/2+oy,w,h);
    var shade=g.createLinearGradient(0,size*0.55,0,size);
    shade.addColorStop(0,"rgba(0,0,0,0)"); shade.addColorStop(1,"rgba(0,0,0,.62)");
    g.fillStyle=shade; g.fillRect(0,0,size,size);
  }else{
    g.globalAlpha=.35; g.fillStyle="#ffffff";
    [[470,120,150],[90,470,110],[520,500,70]].forEach(function(c){
      g.beginPath(); g.arc(c[0]*u,c[1]*u,c[2]*u,0,Math.PI*2); g.fill();
    });
    g.globalAlpha=1;
  }
  var title=($("coverTitle").value||"").trim()||($("metaTitle").value||"").trim();
  var artist=($("coverArtist").value||"").trim()||($("metaArtist").value||"").trim();
  g.textAlign="center"; g.fillStyle="#ffffff";
  g.shadowColor="rgba(0,0,0,.55)"; g.shadowBlur=18*u; g.shadowOffsetY=4*u;
  if(title){
    var fs=64*u;
    g.font="800 "+fs+"px 'Plus Jakarta Sans',sans-serif";
    while(g.measureText(title).width>size*0.86&&fs>20*u){
      fs-=4*u; g.font="800 "+fs+"px 'Plus Jakarta Sans',sans-serif";
    }
    g.fillText(title,size/2,size-118*u);
  }
  if(artist){
    g.font="600 "+(34*u)+"px 'Plus Jakarta Sans',sans-serif";
    g.globalAlpha=.92;
    g.fillText(artist,size/2,size-64*u);
    g.globalAlpha=1;
  }
  g.shadowBlur=0; g.shadowOffsetY=0;
}
function drawCover(){
  var cv=$("coverCanvas"); if(cv) drawCoverTo(cv,600);
}
function resetCoverEditor(){
  coverImg=null; coverSample=false;
  $("coverZoom").value=100; $("coverX").value=0; $("coverY").value=0;
  $("coverTitle").value=""; $("coverArtist").value="";
  syncExtraLabels(); drawCover();
}
function exportCover(){
  var cv=document.createElement("canvas");
  cv.width=3000; cv.height=3000;
  drawCoverTo(cv,3000);
  var type=$("coverFormat").value;
  var ext=type==="image/png"?"png":"jpg";
  cv.toBlob(function(blob){
    if(!blob){$("coverEditStatus").textContent="Export cover gagal di browser ini.";return;}
    var base=(($("metaTitle").value||"cover").trim()||"cover")
      .replace(/[\\/:*?"<>|]/g,"");
    var name=base+"-cover-3000."+ext;
    download(blob,name);
    if(state.cover&&state.cover.url) URL.revokeObjectURL(state.cover.url);
    state.cover={name:name,w:3000,h:3000,size:blob.size,url:URL.createObjectURL(blob)};
    setCoverUI(); updateReadiness();
    $("coverEditStatus").textContent="Cover 3000\u00d73000 diunduh & dipakai untuk cek SoundOn \u2713";
    scheduleAutosave();
  },type,0.92);
}

/* ----- ikatan alat kerja ----- */
function bindWorkTools(){
  $("undoBtn").addEventListener("click",doUndo);
  $("redoBtn").addEventListener("click",doRedo);
  $("projectBtn").addEventListener("click",function(){showPanel("panelProyek");});
  $("saveProjectBtn").addEventListener("click",function(){saveProject(true);});
  $("newProjectBtn").addEventListener("click",newProject);
  $("exportProjectBtn").addEventListener("click",exportProjectJson);
  $("importProjectBtn").addEventListener("click",function(){$("importProjectInput").click();});
  $("importProjectInput").addEventListener("change",function(){
    importProjectJson(this.files[0]); this.value="";
  });
  $("loopSelBtn").addEventListener("click",function(){
    setLoop(!state.loop); syncExtraLabels();
    setStatus(state.loop?"Loop pilihan aktif.":"Loop mati.");
  });
  $("stereoWidth").addEventListener("input",function(){
    syncExtraLabels(); applyLive();
  });
  $("crossfade").addEventListener("input",function(){
    syncExtraLabels(); arr.arrangedCache=null;
    if(arr.applied&&arr.clips.length) clipsChanged();
    else{renderTracks();updateExportSummary();updateReadiness();}
  });
  $("loudTarget").addEventListener("change",updateLabels);
  $("analyzeBtn").addEventListener("click",runDetect);
  $("tapBtn").addEventListener("click",tapTempo);
  $("applyBpmBtn").addEventListener("click",function(){
    if(!detected.bpm) return;
    arr.music.bpm=clamp(detected.bpm,60,160);
    $("musicBpm").value=arr.music.bpm;
    renderMusicUI(); renderTracks();
    $("analyzeStatus").textContent="BPM "+arr.music.bpm+" dipakai.";
    scheduleHistory(); scheduleAutosave();
  });
  $("applyKeyBtn").addEventListener("click",function(){
    if(!detected.key) return;
    arr.music.key=detected.key.root;
    $("musicKey").value=String(detected.key.root);
    $("analyzeStatus").textContent="Nada dasar "+KEY_NAMES[detected.key.root]+" dipakai.";
    scheduleHistory(); scheduleAutosave();
  });
  document.querySelectorAll("[data-master]").forEach(function(b){
    b.addEventListener("click",function(){applyMasterPreset(b.dataset.master);});
  });
  ["coverZoom","coverX","coverY","coverTitle","coverArtist"].forEach(function(id){
    $(id).addEventListener("input",function(){syncExtraLabels();drawCover();});
  });
  $("metaTitle").addEventListener("input",drawCover);
  $("metaArtist").addEventListener("input",drawCover);
  $("metaLyrics").addEventListener("input",syncExtraLabels);
  $("coverExportBtn").addEventListener("click",exportCover);
  $("coverSampleBtn").addEventListener("click",function(){
    coverImg=null; coverSample=true;
    if(!$("coverTitle").value.trim()&&!$("metaTitle").value.trim())
      $("coverTitle").value="Lagu Baru";
    if(!$("coverArtist").value.trim()&&!$("metaArtist").value.trim())
      $("coverArtist").value="Nama Artis";
    drawCover();
    $("coverEditStatus").textContent="Cover contoh siap. Ubah teksnya, lalu Export 3000\u00d73000.";
    scheduleHistory(); scheduleAutosave();
  });
  $("coverInput").addEventListener("change",function(){
    var file=this.files[0]; if(!file) return;
    var url=URL.createObjectURL(file), img=new Image();
    img.onload=function(){
      coverImg=img; coverSample=false; drawCover();
      $("coverEditStatus").textContent="Gambar dimuat. Atur zoom/geser, lalu Export 3000\u00d73000.";
    };
    img.onerror=function(){URL.revokeObjectURL(url);};
    img.src=url;
  });
  document.addEventListener("input",function(){scheduleHistory();scheduleAutosave();});
  document.addEventListener("change",function(){scheduleHistory();scheduleAutosave();});
  document.addEventListener("click",function(){
    setTimeout(function(){scheduleHistory();scheduleAutosave();},60);
  });
  document.addEventListener("keydown",function(e){
    var t=e.target;
    var typing=t&&(t.tagName==="INPUT"&&!/range|checkbox/.test(t.type)||
      t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable);
    if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==="z"){
      if(typing) return; e.preventDefault(); doUndo(); return;
    }
    if((e.ctrlKey||e.metaKey)&&(e.key.toLowerCase()==="y"||
        (e.shiftKey&&e.key.toLowerCase()==="z"))){
      if(typing) return; e.preventDefault(); doRedo(); return;
    }
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="s"){
      e.preventDefault(); saveProject(true); return;
    }
    if(e.code==="Space"&&!typing&&t.tagName!=="BUTTON"&&
       document.body.dataset.appmode!=="gambar"&&document.body.dataset.appmode!=="video"){
      e.preventDefault(); $("playBtn").click();
    }
  });
  setInterval(function(){
    if(suppressWork) return;
    var sig=snapshotSig();
    if(sig!==lastHistorySig) pushHistory();
    if(sig!==lastSavedSig) scheduleAutosave();
    syncExtraLabels();
  },3000);
}

/* ----- mulai alat kerja ----- */
bindWorkTools();
syncExtraLabels();
drawCover();
renderProjectList();
(function initProject(){
  var cur=null;
  try{cur=localStorage.getItem(LS_CURRENT);}catch(e){}
  var exists=cur&&readProjects().some(function(p){return p.id===cur;});
  if(exists){ openProject(cur); }
  else{
    currentProjectId=newProjectId();
    resetHistory();
    lastSavedSig=snapshotSig();
  }
})();
