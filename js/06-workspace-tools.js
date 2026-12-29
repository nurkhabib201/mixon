"use strict";
/* ===== alat kerja: proyek, undo/redo, analisis, cover ===== */
var CTRL_SKIP={seekRange:1,zoomRange:1,vidSeek:1};
function captureControls(){
  var o={};
  document.querySelectorAll("input,select,textarea").forEach(function(el){
    if(el.id&&!CTRL_SKIP[el.id]&&el.type!=="file") o[el.id]=el.value;
  });
  return o;
}
function captureSnapshot(){
  return {
    controls:captureControls(), limiter:state.limiter, mode:state.mode,
    fileName:state.fileName, fileSize:state.fileSize,
    mainBuffer:state.buffer, originalBuffer:arr.original, applied:arr.applied,
    music:JSON.parse(JSON.stringify(arr.music)),
    tracks:JSON.parse(JSON.stringify(arr.tracks)),
    clips:arr.clips.map(function(c){return{label:c.label,start:c.start,end:c.end,buffer:c.buffer};}),
    layers:arr.layers.map(function(l){return{id:l.id,name:l.name,buffer:l.buffer,vol:l.vol,pan:l.pan,offset:l.offset,mute:l.mute,solo:l.solo};}),
    vidSegments:(typeof vid!=="undefined"&&vid.segments)?JSON.parse(JSON.stringify(vid.segments)):null
  };
}
function serializableSnapshot(snap){
  return {
    controls:snap.controls, limiter:snap.limiter, mode:snap.mode,
    fileName:snap.fileName, applied:snap.applied,
    mainDur:snap.mainBuffer?snap.mainBuffer.duration:0,
    music:snap.music, tracks:snap.tracks,
    clips:snap.clips.map(function(c,i){
      return{label:c.label,start:c.start,end:c.end,
        src:c.buffer===snap.originalBuffer?"original":(c.buffer===snap.mainBuffer?"main":"clip"+i)};
    }),
    layers:snap.layers.map(function(l){
      return{name:l.name,vol:l.vol,pan:l.pan,offset:l.offset,mute:l.mute,solo:l.solo,
        dur:l.buffer?l.buffer.duration:0};
    }),
    vidSegments:snap.vidSegments||null
  };
}
function snapshotSig(){ return JSON.stringify(serializableSnapshot(captureSnapshot())); }
function clearAudio(){
  stopNodes(); state.playing=false; updatePlayBtn();
  state.buffer=null; state.peaks=null; state.fileName=""; state.fileSize=0;
  state.currentOffset=0; arr.original=null; arr.applied=false; arr.arrangedCache=null;
  $("fileName").textContent="\u2013"; $("fileMeta").innerHTML="";
  $("waveEmpty").style.display="flex";
  drawWave(); updateTrimUI(); updateLabels(); renderTracks();
}
function syncExtraLabels(){
  if($("widthVal")) $("widthVal").textContent=$("stereoWidth").value+"%";
  if($("crossfadeVal")) $("crossfadeVal").textContent=
    (parseFloat($("crossfade").value)||0).toFixed(1).replace(".",",")+" dtk";
  if($("coverZoomVal")) $("coverZoomVal").textContent=$("coverZoom").value+"%";
  var lb=$("loopSelBtn"); if(lb) lb.setAttribute("aria-pressed",state.loop?"true":"false");
  var lc=$("lyricsCount");
  if(lc){var t=$("metaLyrics").value.trim();lc.textContent=(t?t.split(/\s+/).length:0)+" kata";}
}
function applySnapshot(snap){
  suppressWork=true;
  try{
    if(snap.mainBuffer){
      if(snap.mainBuffer!==state.buffer){
        stopNodes(); state.playing=false; updatePlayBtn();
        state.buffer=snap.mainBuffer; state.peaks=computePeaks(snap.mainBuffer);
        state.silence=findSilence(snap.mainBuffer); state.currentOffset=0;
        $("waveEmpty").style.display="none";
        var dur=snap.mainBuffer.duration;
        ["trimStartRange","trimEndRange"].forEach(function(id){$(id).max=dur;});
        $("trimStartNum").max=dur; $("trimEndNum").max=dur;
        $("fileMeta").innerHTML=[fmtTime(dur),snap.mainBuffer.numberOfChannels>=2?"Stereo":"Mono",
          (Math.round(snap.mainBuffer.sampleRate/100)/10).toString().replace(".",",")+" kHz"]
          .map(function(c){return '<span class="chip">'+c+"</span>";}).join("");
      }
    }else if(state.buffer){ clearAudio(); }
    state.fileName=snap.fileName||""; state.fileSize=snap.fileSize||0;
    $("fileName").textContent=state.fileName||"\u2013";
    arr.original=snap.originalBuffer||snap.mainBuffer||null;
    arr.applied=!!snap.applied; arr.arrangedCache=null;
    arr.music=JSON.parse(JSON.stringify(snap.music));
    arr.tracks=JSON.parse(JSON.stringify(snap.tracks));
    arr.clips=(snap.clips||[]).filter(function(c){return c.buffer;});
    arr.layers=(snap.layers||[]).filter(function(l){return l.buffer;}).map(function(l){
      if(!l.id) l.id=++arr.layerSeq;
      return l;
    });
    Object.keys(snap.controls||{}).forEach(function(id){
      var el=$(id); if(el&&el.type!=="file") el.value=snap.controls[id];
    });
    state.limiter=snap.limiter!==false;
    [["lagu","Lagu"],["layer","Layer"],["musik","Musik"]].forEach(function(p){
      var t=arr.tracks[p[0]];
      var bm=$("trk"+p[1]+"M"), bs=$("trk"+p[1]+"S");
      bm.classList.toggle("on-m",!!t.mute); bm.setAttribute("aria-pressed",!!t.mute);
      bs.classList.toggle("on-s",!!t.solo); bs.setAttribute("aria-pressed",!!t.solo);
    });
    if(state.buffer){
      var s=settings();
      setTrim(clamp(s.trimStart,0,state.buffer.duration),
              clamp(s.trimEnd,0.5,state.buffer.duration),true);
    }
    setMode(snap.mode||"editor");
    renderSeq(); renderMusicUI(); renderClips(); renderLayers(); renderTracks();
    drawWave(); updateLabels(); syncExtraLabels(); applyLive(); refreshTrackGains();
    if(state.buffer) runAnalysis(); else updateReadiness();
    if(typeof drawCover==="function") drawCover();
    if(typeof drawImage==="function") drawImage();
    if(typeof vid!=="undefined"&&"vidSegments" in snap){
      if(snap.vidSegments&&snap.vidSegments.length){
        if(typeof setVidSegments==="function") setVidSegments(JSON.parse(JSON.stringify(snap.vidSegments)),null);
        else vid.segments=JSON.parse(JSON.stringify(snap.vidSegments));
      }else if(vid.loaded&&typeof setVidSegments==="function"){
        setVidSegments([{start:0,end:vidEl().duration||0}],null);
      }
      if(typeof vidCutClear==="function") vidCutClear(true);
    }
    if(typeof musicCutClear==="function") musicCutClear(true);
    if(typeof drawVideoFrame==="function") drawVideoFrame();
    if(typeof syncGenreUI==="function") syncGenreUI();
  }finally{
    setTimeout(function(){suppressWork=false;},650);
  }
}

/* ----- undo / redo ----- */
var suppressWork=false, historyStack=[], historyIdx=-1, lastHistorySig="", historyTimer=null;
function updateUndoBtns(){
  $("undoBtn").disabled=historyIdx<=0;
  $("redoBtn").disabled=historyIdx>=historyStack.length-1;
}
function resetHistory(){
  historyStack=[captureSnapshot()]; historyIdx=0;
  lastHistorySig=snapshotSig(); updateUndoBtns();
}
function pushHistory(){
  if(suppressWork) return;
  var sig=snapshotSig();
  if(sig===lastHistorySig) return;
  historyStack=historyStack.slice(0,historyIdx+1);
  historyStack.push(captureSnapshot());
  if(historyStack.length>60) historyStack.shift();
  historyIdx=historyStack.length-1;
  lastHistorySig=sig; updateUndoBtns();
}
function scheduleHistory(){
  if(suppressWork) return;
  clearTimeout(historyTimer); historyTimer=setTimeout(pushHistory,450);
}
function doUndo(){
  if(historyIdx<=0) return;
  historyIdx--; applySnapshot(historyStack[historyIdx]);
  lastHistorySig=snapshotSig(); updateUndoBtns(); scheduleAutosave();
}
function doRedo(){
  if(historyIdx>=historyStack.length-1) return;
  historyIdx++; applySnapshot(historyStack[historyIdx]);
  lastHistorySig=snapshotSig(); updateUndoBtns(); scheduleAutosave();
}

/* ----- penyimpanan proyek (localStorage + IndexedDB audio) ----- */
var LS_PROJECTS="mixon.projects.v1", LS_CURRENT="mixon.currentProject";
var currentProjectId=null, lastSavedSig="", autosaveTimer=null, savingProject=false, saveQueued=false;
var savedAudioRefs={};
function newProjectId(){return "p"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);}
function readProjects(){
  try{return JSON.parse(localStorage.getItem(LS_PROJECTS)||"[]");}catch(e){return[];}
}
function writeProjects(list){ localStorage.setItem(LS_PROJECTS,JSON.stringify(list)); }
function idbOpen(){
  return new Promise(function(resolve,reject){
    if(!window.indexedDB){reject(new Error("no-idb"));return;}
    var req=indexedDB.open("mixon-db",1);
    req.onupgradeneeded=function(){req.result.createObjectStore("audio");};
    req.onsuccess=function(){resolve(req.result);};
    req.onerror=function(){reject(req.error);};
  });
}
function idbOp(mode,fn){
  return idbOpen().then(function(db){
    return new Promise(function(resolve,reject){
      var tx=db.transaction("audio",mode), store=tx.objectStore("audio");
      var req=fn(store);
      tx.oncomplete=function(){db.close();resolve(req?req.result:undefined);};
      tx.onerror=function(){db.close();reject(tx.error);};
    });
  });
}
function idbPut(key,blob){return idbOp("readwrite",function(s){return s.put(blob,key);});}
function idbGet(key){return idbOp("readonly",function(s){return s.get(key);});}
function idbDel(key){return idbOp("readwrite",function(s){return s.delete(key);});}
function bufferBlob(buffer){
  return wavBlob(buffer,1,{title:"",artist:"",genre:"",year:"",comment:""});
}
function projectStatus(msg){ var el=$("projectStatus"); if(el) el.textContent=msg||""; }
function saveProject(manual){
  if(savingProject){saveQueued=true;return Promise.resolve();}
  savingProject=true;
  if(!currentProjectId) currentProjectId=newProjectId();
  var id=currentProjectId, snap=captureSnapshot(), ser=serializableSnapshot(snap);
  var name=($("projectName").value||"").trim()||($("metaTitle").value||"").trim()||"Proyek baru";
  $("saveStatus").textContent="Menyimpan\u2026";
  var slots=[];
  var jobs=[];
  function queueAudio(slot,buffer){
    if(!buffer) return;
    slots.push(slot);
    var key=id+":"+slot;
    if(savedAudioRefs[key]!==buffer){
      jobs.push(idbPut(key,bufferBlob(buffer)).then(function(){savedAudioRefs[key]=buffer;}));
    }
  }
  queueAudio("main",snap.mainBuffer);
  if(snap.originalBuffer&&snap.originalBuffer!==snap.mainBuffer)
    queueAudio("original",snap.originalBuffer);
  snap.layers.forEach(function(l,i){queueAudio("layer"+i,l.buffer);});
  snap.clips.forEach(function(c,i){
    if(c.buffer!==snap.originalBuffer&&c.buffer!==snap.mainBuffer)
      queueAudio("clip"+i,c.buffer);
  });
  return Promise.all(jobs).then(function(){
    var list=readProjects().filter(function(p){return p.id!==id;});
    list.unshift({id:id,name:name,updated:Date.now(),snapshot:ser,audioSlots:slots});
    writeProjects(list.slice(0,30));
    try{localStorage.setItem(LS_CURRENT,id);}catch(e){}
    lastSavedSig=JSON.stringify(ser);
    var jam=new Date().toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"});
    $("saveStatus").textContent="Tersimpan "+jam;
    projectStatus("Tersimpan "+jam+(snap.mainBuffer?" \u00b7 audio ikut tersimpan.":" \u00b7 belum ada audio."));
    renderProjectList();
  }).catch(function(){
    $("saveStatus").textContent="Gagal menyimpan";
    projectStatus("Penyimpanan browser penuh/ditolak. Hapus proyek lama atau Export JSON.");
  }).then(function(){
    savingProject=false;
    if(saveQueued){saveQueued=false;scheduleAutosave();}
  });
}
function scheduleAutosave(){
  if(suppressWork) return;
  clearTimeout(autosaveTimer);
  autosaveTimer=setTimeout(function(){
    if(snapshotSig()!==lastSavedSig) saveProject(false);
  },1200);
}
function renderProjectList(){
  var box=$("projectList"); if(!box) return;
  var list=readProjects(); box.innerHTML="";
  if(!list.length){
    box.innerHTML='<p class="empty-note">Belum ada proyek tersimpan.</p>'; return;
  }
  list.forEach(function(p){
    var item=document.createElement("div");
    item.className="proj-item"+(p.id===currentProjectId?" cur":"");
    var nm=document.createElement("div"); nm.className="nm"; nm.textContent=p.name;
    var dt=document.createElement("div"); dt.className="dt";
    dt.textContent=new Date(p.updated).toLocaleString("id-ID",
      {day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})+
      (p.id===currentProjectId?" \u00b7 dibuka":"");
    var row=document.createElement("div"); row.className="btnrow";
    [["Buka",function(){openProject(p.id);}],
     ["Duplikat",function(){duplicateProject(p.id);}],
     ["Hapus",function(){deleteProject(p.id);}]].forEach(function(def){
      var b=document.createElement("button"); b.type="button"; b.textContent=def[0];
      b.addEventListener("click",def[1]); row.appendChild(b);
    });
    item.appendChild(nm); item.appendChild(dt); item.appendChild(row);
    box.appendChild(item);
  });
}
function decodeBlob(blob){
  if(!blob) return Promise.resolve(null);
  return blob.arrayBuffer().then(function(ab){return ensureCtx().decodeAudioData(ab);})
    .catch(function(){return null;});
}
function openProject(id){
  var p=readProjects().filter(function(x){return x.id===id;})[0];
  if(!p){projectStatus("Proyek tidak ditemukan.");return Promise.resolve();}
  projectStatus("Membuka proyek\u2026");
  var ser=p.snapshot;
  var slots=p.audioSlots||[];
  var gets={};
  return Promise.all(slots.map(function(slot){
    return idbGet(id+":"+slot).then(decodeBlob).then(function(buf){gets[slot]=buf;});
  })).then(function(){
    currentProjectId=id;
    try{localStorage.setItem(LS_CURRENT,id);}catch(e){}
    var main=gets.main||null;
    var original=gets.original||main;
    if(main){
      setBuffer(main,ser.fileName||p.name,0);
      savedAudioRefs[id+":main"]=main;
      if(gets.original) savedAudioRefs[id+":original"]=gets.original;
    }
    var snap={
      controls:ser.controls,limiter:ser.limiter,mode:ser.mode,
      fileName:ser.fileName,mainBuffer:main,originalBuffer:original,
      applied:ser.applied,music:ser.music,tracks:ser.tracks,
      clips:(ser.clips||[]).map(function(c,i){
        return{label:c.label,start:c.start,end:c.end,
          buffer:c.src==="original"?original:(c.src==="main"?main:gets["clip"+i])};
      }),
      layers:(ser.layers||[]).map(function(l,i){
        if(gets["layer"+i]) savedAudioRefs[id+":layer"+i]=gets["layer"+i];
        return{name:l.name,buffer:gets["layer"+i]||null,vol:l.vol,pan:l.pan,
          offset:l.offset,mute:l.mute,solo:l.solo};
      }),
      vidSegments:ser.vidSegments||null
    };
    applySnapshot(snap);
    $("projectName").value=p.name;
    lastSavedSig=JSON.stringify(ser);
    resetHistory(); renderProjectList();
    projectStatus(main?"Proyek dibuka.":"Proyek dibuka. Audio belum tersimpan \u2014 pilih file lagi.");
    setStatus(main?"Proyek dibuka: "+p.name:"Pilih file audio lagi.",!main);
  }).catch(function(){
    projectStatus("Proyek gagal dibuka.");
  });
}
function duplicateProject(id){
  var list=readProjects();
  var p=list.filter(function(x){return x.id===id;})[0];
  if(!p) return;
  var nid=newProjectId();
  var copy=JSON.parse(JSON.stringify(p));
  copy.id=nid; copy.name=p.name+" (salinan)"; copy.updated=Date.now();
  var jobs=(p.audioSlots||[]).map(function(slot){
    return idbGet(id+":"+slot).then(function(blob){
      return blob?idbPut(nid+":"+slot,blob):null;
    });
  });
  Promise.all(jobs).then(function(){
    var l=readProjects(); l.unshift(copy); writeProjects(l.slice(0,30));
    renderProjectList(); projectStatus("Proyek diduplikat.");
  }).catch(function(){projectStatus("Duplikat gagal: penyimpanan penuh.");});
}
function deleteProject(id){
  var list=readProjects();
  var p=list.filter(function(x){return x.id===id;})[0];
  writeProjects(list.filter(function(x){return x.id!==id;}));
  (p&&p.audioSlots||[]).forEach(function(slot){
    delete savedAudioRefs[id+":"+slot];
    idbDel(id+":"+slot).catch(function(){});
  });
  if(currentProjectId===id){
    currentProjectId=newProjectId(); lastSavedSig="";
    try{localStorage.removeItem(LS_CURRENT);}catch(e){}
  }
  renderProjectList(); projectStatus("Proyek dihapus.");
}
function resetControlsToDefault(){
  document.querySelectorAll("input,select,textarea").forEach(function(el){
    if(el.type==="file") return;
    if(el.tagName==="SELECT"){
      var idx=0;
      for(var i=0;i<el.options.length;i++) if(el.options[i].defaultSelected) idx=i;
      el.selectedIndex=idx;
    }else el.value=el.defaultValue;
  });
  $("metaYear").value=new Date().getFullYear();
}
function newProject(){
  suppressWork=true;
  currentProjectId=newProjectId(); lastSavedSig="";
  clearAudio();
  arr.clips=[]; arr.layers=[]; arr.layerSeq=0;
  arr.tracks={lagu:{vol:1,mute:false,solo:false},layer:{vol:.9,mute:false,solo:false},
    musik:{vol:.9,mute:false,solo:false}};
  resetControlsToDefault();
  $("projectName").value="Proyek baru";
  state.limiter=true; setLoop(false);
  applyMusicPreset("pop",false);
  setMode("editor");
  renderClips(); renderLayers(); renderTracks(); updateLabels(); syncExtraLabels();
  updateReadiness(); setStatus("");
  if(typeof clearCover==="function") clearCover();
  if(typeof resetCoverEditor==="function") resetCoverEditor();
  setTimeout(function(){
    suppressWork=false; resetHistory(); renderProjectList();
    projectStatus("Proyek baru. Tersimpan otomatis saat kamu bekerja.");
  },650);
}
function exportProjectJson(){
  var snap=serializableSnapshot(captureSnapshot());
  var name=($("projectName").value||"proyek").trim()||"proyek";
  var data={app:"MixOn",version:1,name:name,exportedAt:new Date().toISOString(),snapshot:snap};
  download(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),
    name.replace(/[\\/:*?"<>|]/g,"")+"-proyek.json");
  projectStatus("JSON diunduh (pengaturan, susunan, pola, metadata, lirik). Audio tidak ikut.");
}
function importProjectJson(file){
  if(!file) return;
  file.text().then(function(text){
    var data=JSON.parse(text);
    var ser=data.snapshot||data;
    if(!ser||!ser.controls) throw new Error("format");
    currentProjectId=newProjectId(); lastSavedSig="";
    var snap={
      controls:ser.controls,limiter:ser.limiter,mode:ser.mode,
      fileName:state.fileName,mainBuffer:state.buffer,originalBuffer:arr.original,
      applied:false,music:ser.music,tracks:ser.tracks,
      clips:(ser.clips||[]).map(function(c){
        return{label:c.label,start:c.start,end:c.end,
          buffer:c.src==="main"?state.buffer:(arr.original||state.buffer)};
      }).filter(function(c){return c.buffer;}),
      layers:[], vidSegments:ser.vidSegments||null
    };
    applySnapshot(snap);
    if(data.name) $("projectName").value=data.name;
    resetHistory();
    projectStatus(state.buffer?
      "JSON dimuat. Layer audio tidak ikut \u2014 tambah lagi bila perlu.":
      "JSON dimuat. Pilih file audio lagi.");
    scheduleAutosave();
  }).catch(function(){
    projectStatus("File JSON tidak valid.");
  });
}
