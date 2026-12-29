"use strict";
/* ===== editor video + pemilih mode utama ===== */
var vid={loaded:false,name:"",ratio:"9:16",musicBuffer:null,musicName:"",
  musicSrc:null,musicGain:null,exporting:false,mediaSrc:null,videoGain:null,
  streamDest:null,exportDims:null,segments:null};
var VID_PREVIEW={"9:16":[540,960],"1:1":[720,720],"16:9":[960,540]};
var VID_EXPORT={"9:16":[720,1280],"1:1":[1080,1080],"16:9":[1280,720]};
function vidEl(){return $("vidEl");}
/* segmen yang dipakai: hasil Simpan/Hapus/Belah. Slider lama = batas luar. */
function vidSegments(){
  if(vid.segments&&vid.segments.length) return vid.segments;
  var start=parseFloat($("vidStartNum").value)||0;
  var end=parseFloat($("vidEndNum").value)||0;
  if(vid.loaded&&end<=start) end=vidEl().duration||start+1;
  return[{start:start,end:end}];
}
function vidTrim(){
  var segs=vidSegments();
  return{start:segs[0].start,end:segs[segs.length-1].end};
}
function vidKeptDur(){
  return vidSegments().reduce(function(a,g){return a+Math.max(0,g.end-g.start);},0);
}
function vidElapsedAt(t){
  var segs=vidSegments(), acc=0;
  for(var i=0;i<segs.length;i++){
    if(t<segs[i].start) return acc;
    if(t<=segs[i].end) return acc+(t-segs[i].start);
    acc+=segs[i].end-segs[i].start;
  }
  return acc;
}
function vidSourceAt(elapsed){
  var segs=vidSegments(), acc=0;
  for(var i=0;i<segs.length;i++){
    var d=segs[i].end-segs[i].start;
    if(elapsed<=acc+d||i===segs.length-1)
      return clamp(segs[i].start+Math.max(0,elapsed-acc),segs[i].start,segs[i].end);
    acc+=d;
  }
  return segs[0].start;
}
function vidSegIndexAt(t){
  var segs=vidSegments();
  for(var i=0;i<segs.length;i++)
    if(t>=segs[i].start-0.001&&t<segs[i].end-0.001) return i;
  return -1;
}
function setVidSegments(segs,seekTo){
  if(!segs||!segs.length) return false;
  var dur=vid.loaded&&isFinite(vidEl().duration)?(vidEl().duration||0):0;
  var clean=segs.map(function(g){
    var a=clamp(Math.min(g.start,g.end),0,dur||Math.max(g.start,g.end));
    var b=clamp(Math.max(g.start,g.end),0,dur||Math.max(g.start,g.end));
    return{start:a,end:b};
  }).filter(function(g){return g.end-g.start>=0.05;})
    .sort(function(a,b){return a.start-b.start;});
  var merged=[];
  clean.forEach(function(g){
    var last=merged[merged.length-1];
    if(last&&g.start<last.end-0.001) last.end=Math.max(last.end,g.end);
    else merged.push({start:g.start,end:g.end});
  });
  if(!merged.length) return false;
  vid.segments=merged;
  var tr=vidTrim();
  $("vidStartNum").value=tr.start.toFixed(1);
  $("vidEndNum").value=tr.end.toFixed(1);
  $("vidStart").value=tr.start; $("vidEnd").value=tr.end;
  if(vid.loaded){
    if(seekTo!=null) vidEl().currentTime=clamp(seekTo,0,dur);
    else if(vidSegIndexAt(vidEl().currentTime)<0 &&
            vidEl().currentTime<merged[merged.length-1].end)
      vidEl().currentTime=vidSourceAt(vidElapsedAt(vidEl().currentTime));
    else if(vidEl().currentTime>=merged[merged.length-1].end)
      vidEl().currentTime=merged[0].start;
  }
  syncVidLabels(); updateVidTimeUI(); drawVideoFrame();
  if(typeof renderVidTimeline==="function") renderVidTimeline();
  return true;
}
function vidStatus(msg){$("vidStatus").textContent=msg;}
function drawVideoTo(cv,w,h){
  cv.width=w; cv.height=h;
  var g=cv.getContext("2d"), el=vidEl();
  g.fillStyle="#05060f"; g.fillRect(0,0,w,h);
  if(!vid.loaded||!el.videoWidth){
    var grad=g.createLinearGradient(0,0,w,h);
    grad.addColorStop(0,"#241b52"); grad.addColorStop(1,"#0b3b4a");
    g.fillStyle=grad; g.fillRect(0,0,w,h);
    g.fillStyle="rgba(255,255,255,.8)";
    g.font="700 "+Math.round(w*0.055)+"px 'Plus Jakarta Sans',sans-serif";
    g.textAlign="center";
    g.fillText("Upload video",w/2,h/2);
    return;
  }
  var filter="brightness("+($("vBright").value)+"%) contrast("+($("vContrast").value)+
    "%) saturate("+($("vSaturate").value)+"%)";
  var vw=el.videoWidth, vh=el.videoHeight;
  function drawCover(blurPx,darken){
    var s=Math.max(w/vw,h/vh)*1.04;
    g.save();
    g.filter=filter+(blurPx?" blur("+blurPx+"px)":"");
    g.drawImage(el,(w-vw*s)/2,(h-vh*s)/2,vw*s,vh*s);
    g.restore();
    if(darken){g.fillStyle="rgba(0,0,0,.35)";g.fillRect(0,0,w,h);}
  }
  if($("vidFit").value==="blur"){
    drawCover(Math.round(w*0.03),true);
    var s2=Math.min(w/vw,h/vh);
    g.save(); g.filter=filter;
    g.drawImage(el,(w-vw*s2)/2,(h-vh*s2)/2,vw*s2,vh*s2);
    g.restore();
  }else{
    drawCover(0,false);
  }
  g.filter="none";
  var text=($("vidText").value||"").trim();
  if(text){
    var fs=Math.round(w*0.062);
    g.font="800 "+fs+"px 'Plus Jakarta Sans',sans-serif";
    g.textAlign="center"; g.fillStyle="#ffffff";
    g.shadowColor="rgba(0,0,0,.65)"; g.shadowBlur=w*0.02; g.shadowOffsetY=3;
    var words=text.split(/\s+/),lines=[],line="";
    words.forEach(function(word){
      var test=line?line+" "+word:word;
      if(g.measureText(test).width>w*0.88&&line){lines.push(line);line=word;}
      else line=test;
    });
    if(line)lines.push(line);
    lines.slice(0,2).forEach(function(l,i){
      g.fillText(l,w/2,h*0.09+i*fs*1.25);
    });
    g.shadowBlur=0;g.shadowOffsetY=0;
  }
  var sub=($("vidSub").value||"").trim();
  var t=el.currentTime;
  var subStart=parseFloat($("vidSubStart").value)||0;
  var subEnd=parseFloat($("vidSubEnd").value)||0;
  if(sub&&t>=subStart&&t<=subEnd){
    var sfs=Math.round(w*0.048);
    g.font="700 "+sfs+"px 'Plus Jakarta Sans',sans-serif";
    var tw=Math.min(w*0.92,g.measureText(sub).width+sfs*1.2);
    var bx=(w-tw)/2, by=h-sfs*2.6;
    g.fillStyle="rgba(0,0,0,.62)";
    if(g.roundRect){g.beginPath();g.roundRect(bx,by,tw,sfs*1.7,sfs*0.35);g.fill();}
    else g.fillRect(bx,by,tw,sfs*1.7);
    g.fillStyle="#ffffff"; g.textAlign="center";
    g.fillText(sub,w/2,by+sfs*1.18,w*0.88);
  }
}
function drawVideoFrame(){
  var dims=vid.exportDims||VID_PREVIEW[vid.ratio]||VID_PREVIEW["9:16"];
  drawVideoTo($("vidCanvas"),dims[0],dims[1]);
  syncVidLabels();
}
function syncVidLabels(){
  $("vBrightVal").textContent=$("vBright").value+"%";
  $("vContrastVal").textContent=$("vContrast").value+"%";
  $("vSaturateVal").textContent=$("vSaturate").value+"%";
  $("vidVolVal").textContent=$("vidVol").value+"%";
  $("vidMusicVolVal").textContent=$("vidMusicVol").value+"%";
  var tr=vidTrim();
  $("vidStartVal").textContent=fmtTime(tr.start);
  $("vidEndVal").textContent=fmtTime(tr.end);
}
function updateVidTimeUI(){
  var el=vidEl();
  var kept=vid.loaded?vidKeptDur():0;
  var elapsed=vid.loaded?vidElapsedAt(el.currentTime||0):0;
  $("vidTime").textContent=fmtTime(elapsed)+" / "+fmtTime(kept);
  if(document.activeElement!==$("vidSeek")&&kept>0){
    $("vidSeek").value=Math.round(clamp(elapsed/kept,0,1)*1000);
  }
  $("vidPlayBtn").innerHTML=(!el.paused&&!el.ended)?"&#10073;&#10073;":"&#9654;";
  if(typeof renderVidPlayhead==="function") renderVidPlayhead();
  if(vid.exporting&&kept>0){
    var pct=clamp(elapsed/kept*100,0,100);
    $("vidFill").style.width=pct+"%";
    vidStatus("Merender "+Math.round(pct)+"% \u00b7 jangan tutup halaman.");
  }
}
function stopVidMusic(){
  if(vid.musicSrc){try{vid.musicSrc.stop();}catch(e){} vid.musicSrc=null;}
}
function startVidMusic(extraDest){
  stopVidMusic();
  if(!vid.musicBuffer) return;
  var ctx=ensureCtx();
  var src=ctx.createBufferSource(); src.buffer=vid.musicBuffer;
  src.loop=true;
  src.playbackRate.value=parseFloat($("vidSpeed").value)||1;
  var gain=ctx.createGain();
  gain.gain.value=(parseFloat($("vidMusicVol").value)||0)/100;
  src.connect(gain); gain.connect(ctx.destination);
  if(extraDest) gain.connect(extraDest);
  var offset=clamp(vidElapsedAt(vidEl().currentTime),0,Math.max(0,vid.musicBuffer.duration-0.1));
  src.start(0,offset%vid.musicBuffer.duration);
  vid.musicSrc=src; vid.musicGain=gain;
}
function applyVidVolume(){
  var vol=(parseFloat($("vidVol").value)||0)/100;
  var muted=$("vidMuteBtn").getAttribute("aria-pressed")==="true";
  if(vid.videoGain&&state.ctx){
    vid.videoGain.gain.setTargetAtTime(muted?0:vol,state.ctx.currentTime,0.03);
    vidEl().muted=false; vidEl().volume=1;
  }else{
    vidEl().volume=vol; vidEl().muted=muted;
  }
  if(vid.musicGain&&state.ctx)
    vid.musicGain.gain.setTargetAtTime(
      (parseFloat($("vidMusicVol").value)||0)/100,state.ctx.currentTime,0.03);
  syncVidLabels();
}
function vidPlayPause(){
  if(!vid.loaded){vidStatus("Upload video dulu.");return;}
  var el=vidEl(), segs=vidSegments();
  if(el.paused||el.ended){
    if(vidSegIndexAt(el.currentTime)<0||el.currentTime>=segs[segs.length-1].end-0.05)
      el.currentTime=segs[0].start;
    el.playbackRate=parseFloat($("vidSpeed").value)||1;
    applyVidVolume();
    el.play().then(function(){startVidMusic(null);}).catch(function(){
      vidStatus("Video gagal diputar di browser ini.");
    });
  }else{
    el.pause(); stopVidMusic();
  }
  updateVidTimeUI();
}
function setVidTrim(start,end,seek){
  if(!vid.loaded) return;
  var dur=isFinite(vidEl().duration)?(vidEl().duration||0):0;
  if(!dur) return;
  var segs=vidSegments().map(function(g){return{start:g.start,end:g.end};});
  if(segs.length>1){
    segs[0].start=clamp(start,0,segs[0].end-0.2);
    segs[segs.length-1].end=clamp(end,segs[segs.length-1].start+0.2,dur);
  }else{
    start=clamp(start,0,Math.max(0,dur-0.2));
    end=clamp(end,start+0.2,dur);
    segs=[{start:start,end:end}];
  }
  setVidSegments(segs,seek&&vidEl().paused?segs[0].start:null);
}
function vidExportSupported(){
  var cv=$("vidCanvas");
  return !!(window.MediaRecorder&&cv.captureStream);
}
function exportVideo(){
  if(vid.exporting) return;
  if(!vid.loaded){vidStatus("Upload video dulu.");return;}
  if(!vidExportSupported()){
    vidStatus("Browser ini tidak mendukung export video. Coba Chrome/Edge terbaru.");
    return;
  }
  var el=vidEl(), segs=vidSegments();
  var speed=parseFloat($("vidSpeed").value)||1;
  var ctx=ensureCtx();
  if(!vid.mediaSrc){
    try{
      vid.mediaSrc=ctx.createMediaElementSource(el);
      vid.videoGain=ctx.createGain();
      vid.mediaSrc.connect(vid.videoGain);
      vid.videoGain.connect(ctx.destination);
    }catch(e){ /* audio video mungkin tidak ikut; lanjut render gambar */ }
  }
  vid.streamDest=ctx.createMediaStreamDestination();
  if(vid.videoGain) vid.videoGain.connect(vid.streamDest);
  applyVidVolume();
  vid.exportDims=VID_EXPORT[vid.ratio]||VID_EXPORT["9:16"];
  drawVideoFrame();
  var stream=$("vidCanvas").captureStream(30);
  vid.streamDest.stream.getAudioTracks().forEach(function(track){
    stream.addTrack(track);
  });
  var mime=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"]
    .filter(function(m){return MediaRecorder.isTypeSupported(m);})[0];
  var recorder;
  try{
    recorder=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:8000000}:undefined);
  }catch(e){
    vidStatus("Export video tidak didukung browser ini.");
    vid.exportDims=null; drawVideoFrame(); return;
  }
  var chunks=[];
  recorder.ondataavailable=function(e){if(e.data.size)chunks.push(e.data);};
  recorder.onstop=function(){
    vid.exporting=false; vid.exportDims=null;
    $("vidProgress").hidden=true;
    stopVidMusic();
    var blob=new Blob(chunks,{type:"video/webm"});
    var base=(vid.name||"video").replace(/\.[^.]+$/,"").replace(/[\\/:*?"<>|]/g,"")||"video";
    download(blob,base+"-"+vid.ratio.replace(":","x")+".webm");
    vidStatus("Export selesai: WebM "+vid.ratio+" ("+
      (blob.size/1048576).toFixed(1).replace(".",",")+" MB) \u2713");
    drawVideoFrame(); updateVidTimeUI();
  };
  vid.exporting=true;
  $("vidProgress").hidden=false; $("vidFill").style.width="0%";
  vidStatus("Merender 0% \u00b7 jangan tutup halaman.");
  el.pause(); stopVidMusic();
  el.currentTime=segs[0].start;
  el.playbackRate=speed;
  var started=false;
  function begin(){
    if(started) return; started=true;
    recorder.start(250);
    el.play().then(function(){
      startVidMusic(vid.streamDest);
    }).catch(function(){
      vidStatus("Render gagal: video tidak bisa diputar.");
      try{recorder.stop();}catch(e){}
    });
    (function watch(){
      if(!vid.exporting) return;
      drawVideoFrame(); updateVidTimeUI();
      var idx=vidSegIndexAt(el.currentTime);
      var cur=idx>=0?segs[idx]:null;
      if(el.ended||el.currentTime>=segs[segs.length-1].end-0.03){
        el.pause();
        setTimeout(function(){try{recorder.stop();}catch(e){}},120);
        return;
      }
      if(!cur||el.currentTime>=cur.end-0.03){
        var next=segs.filter(function(g){return g.start>el.currentTime;})[0];
        if(next) el.currentTime=next.start;
      }
      requestAnimationFrame(watch);
    })();
  }
  if(Math.abs(el.currentTime-segs[0].start)<0.05&&el.readyState>=2) begin();
  else{
    el.addEventListener("seeked",function once(){
      el.removeEventListener("seeked",once); begin();
    });
    setTimeout(begin,900);
  }
}
function bindVideoEditor(){
  $("vidUploadBtn").addEventListener("click",function(){$("vidInput").click();});
  $("vidToolsBtn").addEventListener("click",function(){showPanel("panelVideo");});
  $("vidExportBtn").addEventListener("click",exportVideo);
  $("vidExportBtn2").addEventListener("click",exportVideo);
  $("vidPlayBtn").addEventListener("click",vidPlayPause);
  $("vidInput").addEventListener("change",function(){
    var file=this.files[0]; this.value="";
    if(!file) return;
    stopVidMusic();
    var el=vidEl();
    if(el.src) URL.revokeObjectURL(el.src);
    el.src=URL.createObjectURL(file);
    vid.name=file.name; vid.loaded=false;
    vidStatus("Membaca video\u2026");
  });
  function initVidLoaded(){
    var dur=vidEl().duration||0;
    if(!isFinite(dur)||dur<=0) return false;
    vid.loaded=true;
    $("vidStart").max=dur; $("vidEnd").max=dur;
    $("vidStartNum").max=dur; $("vidEndNum").max=dur;
    vid.segments=[{start:0,end:dur}];
    if(typeof vidCutClear==="function") vidCutClear(true);
    setVidSegments(vid.segments,0);
    vidStatus(vid.name+" \u00b7 "+fmtTime(dur)+" \u00b7 "+
      vidEl().videoWidth+"\u00d7"+vidEl().videoHeight);
    drawVideoFrame(); updateVidTimeUI();
    return true;
  }
  vidEl().addEventListener("loadedmetadata",function(){
    if(initVidLoaded()) return;
    /* WebM rekaman: durasi Infinity sampai di-seek jauh */
    vid.loaded=false; vid.segments=null;
    vidStatus("Membaca video\u2026");
    try{ vidEl().currentTime=1e7; }catch(e){}
    setTimeout(function(){
      if(!vid.loaded&&vid.name&&!initVidLoaded())
        vidStatus("Durasi video tidak terbaca. Coba MP4/WebM lain.");
    },4000);
  });
  vidEl().addEventListener("durationchange",function(){
    if(!vid.loaded&&vid.name) initVidLoaded();
  });
  vidEl().addEventListener("error",function(){
    if(vid.name) vidStatus("Video tidak terbaca. Coba MP4/WebM.");
  });
  vidEl().addEventListener("seeked",function(){drawVideoFrame();updateVidTimeUI();});
  vidEl().addEventListener("pause",function(){updateVidTimeUI();});
  vidEl().addEventListener("play",function(){updateVidTimeUI();});
  vidEl().addEventListener("ended",function(){stopVidMusic();updateVidTimeUI();});
  $("vidSeek").addEventListener("input",function(){
    if(!vid.loaded) return;
    vidEl().currentTime=vidSourceAt((this.value/1000)*vidKeptDur());
    updateVidTimeUI(); drawVideoFrame();
  });
  document.querySelectorAll("#vidRatios button").forEach(function(b){
    b.addEventListener("click",function(){
      vid.ratio=b.dataset.vratio;
      document.querySelectorAll("#vidRatios button").forEach(function(x){
        x.setAttribute("aria-pressed",x===b?"true":"false");
      });
      drawVideoFrame();
    });
  });
  $("vidStart").addEventListener("input",function(){
    var tr=vidTrim(); setVidTrim(parseFloat(this.value),tr.end,true);
  });
  $("vidEnd").addEventListener("input",function(){
    var tr=vidTrim(); setVidTrim(tr.start,parseFloat(this.value),false);
  });
  $("vidStartNum").addEventListener("change",function(){
    var tr=vidTrim(); setVidTrim(parseFloat(this.value)||0,tr.end,true);
  });
  $("vidEndNum").addEventListener("change",function(){
    var tr=vidTrim(); setVidTrim(tr.start,parseFloat(this.value)||0,false);
  });
  $("vidSpeed").addEventListener("change",function(){
    vidEl().playbackRate=parseFloat(this.value)||1;
    if(vid.musicSrc) vid.musicSrc.playbackRate.value=parseFloat(this.value)||1;
  });
  $("vidMuteBtn").addEventListener("click",function(){
    var on=this.getAttribute("aria-pressed")!=="true";
    this.setAttribute("aria-pressed",on);
    this.textContent=on?"Mute aktif":"Mute";
    applyVidVolume();
  });
  ["vidVol","vidMusicVol"].forEach(function(id){
    $(id).addEventListener("input",applyVidVolume);
  });
  ["vidFit","vBright","vContrast","vSaturate","vidText","vidSub",
   "vidSubStart","vidSubEnd"].forEach(function(id){
    $(id).addEventListener("input",drawVideoFrame);
    $(id).addEventListener("change",drawVideoFrame);
  });
  $("vidMusicFileBtn").addEventListener("click",function(){$("vidMusicInput").click();});
  $("vidMusicInput").addEventListener("change",function(){
    var file=this.files[0]; this.value="";
    if(!file) return;
    $("vidMusicStatus").textContent="Membaca musik\u2026";
    decodeFile(file).then(function(buffer){
      vid.musicBuffer=buffer; vid.musicName=file.name;
      $("vidMusicStatus").textContent="Musik: "+file.name+" ("+fmtTime(buffer.duration)+")";
    }).catch(function(){
      $("vidMusicStatus").textContent="File audio tidak terbaca.";
    });
  });
  $("vidMusicFromSongBtn").addEventListener("click",function(){
    if(!state.buffer){
      $("vidMusicStatus").textContent="Belum ada lagu di mode Musik. Upload/demo dulu di sana.";
      return;
    }
    var buf=(arr.clips.length&&!arr.applied)?buildArrangedBuffer():state.buffer;
    vid.musicBuffer=buf;
    vid.musicName=($("metaTitle").value||state.fileName||"Lagu Musik").trim();
    $("vidMusicStatus").textContent="Musik dari mode Musik: "+vid.musicName+
      " ("+fmtTime(buf.duration)+")";
  });
  $("vidMusicOffBtn").addEventListener("click",function(){
    vid.musicBuffer=null; vid.musicName=""; stopVidMusic();
    $("vidMusicStatus").textContent="Tanpa musik latar.";
  });
  if(!vidExportSupported()){
    $("vidExportBtn").disabled=true; $("vidExportBtn2").disabled=true;
    vidStatus("Upload video untuk edit. Export WebM tidak didukung browser ini \u2014 coba Chrome/Edge.");
  }
  (function vidLoop(){
    requestAnimationFrame(vidLoop);
    if(document.body.dataset.appmode!=="video") return;
    if(vid.loaded&&!vidEl().paused&&!vid.exporting){
      var segs=vidSegments(), t=vidEl().currentTime;
      if(t>=segs[segs.length-1].end-0.02||vidEl().ended){
        vidEl().pause(); stopVidMusic();
        vidEl().currentTime=segs[0].start;
      }else{
        var idx=vidSegIndexAt(t);
        if(idx<0||t>=segs[idx].end-0.02){
          var next=segs.filter(function(g){return g.start>t;})[0];
          if(next) vidEl().currentTime=next.start;
        }
      }
      drawVideoFrame(); updateVidTimeUI();
    }
  })();
  drawVideoFrame(); updateVidTimeUI();
}

/* ----- pemilih mode utama ----- */
function setAppMode(mode){
  document.body.dataset.appmode=mode;
  document.querySelectorAll("[data-appmode-btn]").forEach(function(b){
    var on=b.dataset.appmodeBtn===mode;
    b.classList.toggle("active",on);
    b.setAttribute("aria-selected",on?"true":"false");
  });
  if(mode!=="musik"&&state.playing) pausePlayback();
  if(mode!=="video"&&vid.loaded&&!vidEl().paused){
    vidEl().pause(); stopVidMusic();
  }
  if(mode==="gambar"){showPanel("panelGambar",false);drawImage();}
  else if(mode==="video"){showPanel("panelVideo",false);drawVideoFrame();updateVidTimeUI();}
  else{showPanel("panelPotong",false);drawWave();}
  if(window.innerWidth<=900) $("sidePanel").classList.remove("open");
}
document.querySelectorAll("[data-appmode-btn]").forEach(function(b){
  b.addEventListener("click",function(){setAppMode(b.dataset.appmodeBtn);});
});
bindVideoEditor();
setAppMode("musik");
