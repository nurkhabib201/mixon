"use strict";
/* ===== potong langsung: klik awal-akhir ATAU seret (musik & video) ===== */
function fmtCut(t){
  t=Math.max(0,t||0);
  var m=Math.floor(t/60), sec=Math.round(t-m*60);
  if(sec===60){m++;sec=0;}
  return m+":"+(sec<10?"0":"")+sec;
}
function fmtDurCut(d){
  return d>=9.95? Math.round(d)+" dtk" : d.toFixed(1).replace(".",",")+" dtk";
}
function cutLabel(sel){
  return "Pilih "+fmtCut(sel.a)+"\u2013"+fmtCut(sel.b)+" \u00b7 "+fmtDurCut(sel.b-sel.a);
}
function cutHistory(){
  if(typeof scheduleHistory==="function") scheduleHistory();
  if(typeof scheduleAutosave==="function") scheduleAutosave();
}

/* mesin pilih bersama: Potong+klik-klik, atau langsung seret */
function makeCut(opts){
  var c={armed:false,anchor:null,sel:null,final:false,drag:null};
  function hint(txt){ if(opts.hintEl) opts.hintEl.textContent=txt; }
  function render(){ opts.render(c); }
  c.clear=function(silent){
    c.armed=false;c.anchor=null;c.sel=null;c.final=false;c.drag=null;
    hint(opts.defaultHint); render();
  };
  c.armToggle=function(){
    if(!opts.ready()){ opts.notReady(); return; }
    if(c.armed){ c.clear(); return; }
    c.armed=true;c.anchor=null;c.sel=null;c.final=false;
    hint("Klik titik awal\u2026"); render();
  };
  function finalize(){
    if(!c.sel){ c.clear(); return; }
    var a=Math.min(c.sel.a,c.sel.b), b=Math.max(c.sel.a,c.sel.b);
    if(b-a<opts.minDur){
      c.clear();
      opts.msg("Pilih bagian yang lebih panjang.");
      return;
    }
    c.sel={a:a,b:b}; c.final=true; c.armed=false; c.anchor=null;
    hint("Simpan, hapus, atau seret lagi."); render();
    if(opts.onFinal) opts.onFinal();
  }
  c.down=function(e,t){
    if(!opts.ready()){ opts.notReady(); return; }
    c.drag={id:e.pointerId,x:e.clientX,t0:t,moved:false,
      role:c.armed?(c.anchor==null?"anchor":"finish"):"maybe"};
    if(c.drag.role==="anchor"){
      c.anchor=t;c.sel={a:t,b:t};c.final=false;
      hint("Klik titik akhir\u2026");
    }else if(c.drag.role==="finish"){
      c.sel={a:c.anchor,b:t};c.final=false;
    }
    render();
  };
  c.move=function(e,t){
    if(!c.drag||e.pointerId!==c.drag.id) return;
    if(Math.abs(e.clientX-c.drag.x)>7) c.drag.moved=true;
    if(c.drag.role==="anchor"||c.drag.role==="finish"){
      c.sel={a:c.anchor,b:t};
      if(c.drag.moved) hint("Lepas untuk selesai\u2026");
    }else if(c.drag.moved){
      c.anchor=c.drag.t0;c.sel={a:c.anchor,b:t};c.final=false;
      hint("Lepas untuk selesai\u2026");
    }
    render();
  };
  c.markAt=function(t){
    if(!c.armed) return false;
    if(c.anchor==null){
      c.anchor=t;c.sel={a:t,b:t};c.final=false;
      hint("Geser playhead, lalu Enter lagi\u2026"); render();
    }else{
      c.sel={a:c.anchor,b:t}; finalize();
    }
    return true;
  };
  c.hover=function(e,t){
    if(c.armed&&c.anchor!=null&&!c.drag){
      c.sel={a:c.anchor,b:t}; render();
    }
  };
  c.up=function(e,t,cancelled){
    if(!c.drag) return;
    var d=c.drag; c.drag=null;
    if(cancelled){
      if(d.role==="maybe"&&d.moved) c.clear();
      else render();
      return;
    }
    if(d.role==="anchor"){
      if(d.moved){ c.sel={a:c.anchor,b:t}; finalize(); }
      else{ c.sel={a:c.anchor,b:c.anchor}; hint("Klik titik akhir\u2026"); render(); }
    }else if(d.role==="finish"){
      c.sel={a:c.anchor,b:t}; finalize();
    }else if(d.moved){
      c.sel={a:d.t0,b:t}; finalize();
    }else{
      opts.seek(t); render();
    }
  };
  return c;
}

/* ---------- MUSIK: pilih di gelombang ---------- */
var musicCut=makeCut({
  minDur:0.5,
  hintEl:$("musicCutHint"),
  defaultHint:"Seret di gelombang, atau tekan Potong lalu klik awal\u2013akhir.",
  ready:function(){ return !!state.buffer; },
  notReady:function(){ setStatus("Pilih file atau demo dulu.",true); },
  msg:function(m){ setStatus(m,true); },
  seek:function(t){
    var s=settings();
    var pos=clamp(t,s.trimStart,Math.max(s.trimStart,s.trimEnd-0.05));
    state.currentOffset=pos; updatePlayhead(pos);
    if(state.playing) playAt(pos);
  },
  onFinal:function(){
    var el=$("musicCutActions");
    if(el) el.scrollIntoView({block:"nearest",
      behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  },
  render:function(c){
    var dur=state.buffer?state.buffer.duration:0;
    var selEl=$("musicSel"), mA=$("musicMarkA"), mB=$("musicMarkB");
    $("musicCutBtn").setAttribute("aria-pressed",c.armed?"true":"false");
    $("waveWrap").classList.toggle("cut-armed",c.armed);
    if(c.sel&&dur>0){
      var a=Math.min(c.sel.a,c.sel.b), b=Math.max(c.sel.a,c.sel.b);
      selEl.hidden=false;
      selEl.style.left=(a/dur*100)+"%";
      selEl.style.width=Math.max(0.4,(b-a)/dur*100)+"%";
      mA.hidden=false; mA.style.left=(a/dur*100)+"%";
      mB.hidden=!(c.final||b-a>0.05); mB.style.left=(b/dur*100)+"%";
    }else{ selEl.hidden=true;mA.hidden=true;mB.hidden=true; }
    $("musicCutActions").hidden=!c.final;
    if(c.final&&c.sel) $("musicCutLabel").textContent=cutLabel(c.sel);
  }
});
function musicCutDown(e,t){ musicCut.down(e,t); }
function musicCutMove(e,t){ musicCut.move(e,t); }
function musicCutUp(e,t,cancelled){ musicCut.up(e,t,cancelled); }
function musicCutHover(e,t){ musicCut.hover(e,t); }
function musicCutClear(silent){ musicCut.clear(silent); }

function musicKeep(){
  if(!musicCut.final||!musicCut.sel||!state.buffer) return;
  var a=musicCut.sel.a, b=musicCut.sel.b;
  musicCut.clear(true);
  arr.clips=[];arr.applied=false;arr.arrangedCache=null;
  renderClips();renderTracks();
  setTrim(a,b);
  state.currentOffset=a; updatePlayhead(a);
  if(state.playing) playAt(a);
  setStatus("Bagian disimpan \u00b7 "+fmtCut(a)+"\u2013"+fmtCut(b)+
    " ("+fmtDurCut(b-a)+").");
  cutHistory();
}
function musicDelete(){
  if(!musicCut.final||!musicCut.sel||!state.buffer) return;
  var s=settings();
  var a=Math.max(musicCut.sel.a,s.trimStart);
  var b=Math.min(musicCut.sel.b,s.trimEnd);
  if(b-a<0.1){ setStatus("Pilih bagian di dalam potongan.",true); return; }
  var parts=[
    {label:"Bagian 1",start:s.trimStart,end:a,buffer:state.buffer},
    {label:"Bagian 2",start:b,end:s.trimEnd,buffer:state.buffer}
  ].filter(function(p){return p.end-p.start>=0.25;});
  if(!parts.length){ setStatus("Sisanya terlalu pendek.",true); return; }
  musicCut.clear(true);
  if(parts.length===1){
    arr.clips=[];arr.applied=false;arr.arrangedCache=null;
    renderClips();renderTracks();
    setTrim(parts[0].start,parts[0].end);
    state.currentOffset=parts[0].start; updatePlayhead(parts[0].start);
    if(state.playing) playAt(parts[0].start);
    setStatus("Bagian dihapus \u00b7 sisa "+fmtDurCut(parts[0].end-parts[0].start)+".");
  }else{
    if($("crossfade")){ $("crossfade").value=0; syncExtraLabels(); }
    var join=parts[0].end-parts[0].start;
    arr.clips=parts;arr.applied=false;arr.arrangedCache=null;
    applyArrangement();
    state.currentOffset=clamp(join,0,Math.max(0,state.buffer.duration-0.05));
    updatePlayhead(state.currentOffset);
    setStatus("Bagian dihapus \u00b7 sisa "+fmtDurCut(state.buffer.duration)+
      " \u00b7 menyambung di "+fmtCut(join)+".");
  }
  cutHistory();
}
function musicSplit(){
  if(!state.buffer){ setStatus("Pilih file atau demo dulu.",true); return; }
  var s=settings();
  var pos=state.playing?currentPos():state.currentOffset;
  musicCut.clear(true);
  if(arr.clips.length&&!arr.applied){
    var idx=-1;
    arr.clips.forEach(function(cl,i){
      if(pos>cl.start+0.5&&pos<cl.end-0.5) idx=i;
    });
    if(idx<0){ setStatus("Geser playhead ke tengah bagian Susun dulu.",true); return; }
    var cl=arr.clips[idx];
    arr.clips.splice(idx,1,
      {label:cl.label,start:cl.start,end:pos,buffer:cl.buffer},
      {label:cl.label+" 2",start:pos,end:cl.end,buffer:cl.buffer});
    clipsChanged();
    setStatus("Dibelah di "+fmtCut(pos)+" \u00b7 "+arr.clips.length+" bagian di Susun.");
    cutHistory(); return;
  }
  var from=arr.applied?0:s.trimStart;
  var to=arr.applied?state.buffer.duration:s.trimEnd;
  if(pos<from+0.5||pos>to-0.5){
    setStatus("Geser playhead ke tengah lagu dulu.",true); return;
  }
  if($("crossfade")){ $("crossfade").value=0; syncExtraLabels(); }
  arr.clips=[
    {label:"Bagian 1",start:from,end:pos,buffer:state.buffer},
    {label:"Bagian 2",start:pos,end:to,buffer:state.buffer}
  ];
  arr.applied=false;arr.arrangedCache=null;
  renderClips();renderTracks();updateExportSummary();
  setStatus("Dibelah di "+fmtCut(pos)+" \u00b7 2 bagian di panel Susun.");
  cutHistory();
}
$("musicCutBtn").addEventListener("click",function(){ musicCut.armToggle(); });
$("musicSplitBtn").addEventListener("click",musicSplit);
$("musicKeepBtn").addEventListener("click",musicKeep);
$("musicDeleteBtn").addEventListener("click",musicDelete);
$("musicCancelBtn").addEventListener("click",function(){ musicCut.clear(); });
$("waveWrap").addEventListener("keydown",function(e){
  if(!state.buffer) return;
  if(e.key==="Enter"&&musicCut.armed){
    musicCut.markAt(state.playing?currentPos():state.currentOffset);
    e.preventDefault(); return;
  }
  if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight") return;
  var s=settings(), step=(e.shiftKey?5:1)*(e.key==="ArrowRight"?1:-1);
  var pos=clamp((state.playing?currentPos():state.currentOffset)+step,
    s.trimStart,Math.max(s.trimStart,s.trimEnd-0.05));
  state.currentOffset=pos; updatePlayhead(pos);
  if(state.playing) playAt(pos);
  e.preventDefault();
});

/* ---------- VIDEO: timeline + pilih langsung ---------- */
function vidDur(){ var d=vid.loaded?(vidEl().duration||0):0; return isFinite(d)?d:0; }
function vidX(t){
  var w=$("vidTimeline").clientWidth||320;
  var dur=vidDur()||1;
  return 12+clamp(t/dur,0,1)*Math.max(40,w-24);
}
function renderVidPlayhead(){
  var ph=$("vidPlayhead"); if(!ph) return;
  ph.style.left=vidX(vid.loaded?vidEl().currentTime||0:0)+"px";
}
function renderVidTimeline(){
  var strip=$("vidStrip"), ruler=$("vidRuler");
  if(!strip) return;
  var dur=vidDur();
  ruler.innerHTML=""; strip.innerHTML="";
  if(!vid.loaded||!dur){
    var empty=document.createElement("span");
    empty.className="vid-strip-empty";
    empty.textContent=vid.name?"Membaca video\u2026":"Upload video atau tekan Contoh \u2014 timeline muncul di sini.";
    strip.appendChild(empty);
    renderVidPlayhead();
    return;
  }
  var steps=[1,2,5,10,15,30,60,120,300,600];
  var step=steps.filter(function(x){return dur/x<=8;})[0]||600;
  for(var t=0,guard=0;t<=dur+0.001&&guard<24;t+=step,guard++){
    var sp=document.createElement("span");
    sp.style.left=(12+clamp(t/dur,0,1)*Math.max(40,$("vidTimeline").clientWidth-24))+"px";
    sp.textContent=fmtCut(t);
    ruler.appendChild(sp);
  }
  var segs=vidSegments(), cursor=0;
  segs.forEach(function(g,i){
    if(g.start>cursor+0.05){
      var gap=document.createElement("div"); gap.className="vid-gap";
      gap.style.left=(cursor/dur*100)+"%";
      gap.style.width=((g.start-cursor)/dur*100)+"%";
      strip.appendChild(gap);
    }
    var clip=document.createElement("div"); clip.className="vid-clip";
    clip.style.left=(g.start/dur*100)+"%";
    clip.style.width=Math.max(1.5,(g.end-g.start)/dur*100)+"%";
    clip.textContent=(segs.length>1?"Klip "+(i+1)+" \u00b7 ":"")+
      fmtCut(g.start)+"\u2013"+fmtCut(g.end);
    strip.appendChild(clip);
    cursor=g.end;
  });
  if(cursor<dur-0.05){
    var tail=document.createElement("div"); tail.className="vid-gap";
    tail.style.left=(cursor/dur*100)+"%";
    tail.style.width=((dur-cursor)/dur*100)+"%";
    strip.appendChild(tail);
  }
  renderVidPlayhead();
  vidCutRender(vidCut);
}
function vidCutRender(c){
  var selEl=$("vidSel"), mA=$("vidMarkA"), mB=$("vidMarkB");
  if(!selEl) return;
  $("vidCutBtn").setAttribute("aria-pressed",c.armed?"true":"false");
  $("vidTimeline").classList.toggle("cut-armed",c.armed);
  if(c.sel&&vidDur()>0){
    var a=Math.min(c.sel.a,c.sel.b), b=Math.max(c.sel.a,c.sel.b);
    selEl.hidden=false;
    selEl.style.left=vidX(a)+"px";
    selEl.style.width=Math.max(3,vidX(b)-vidX(a))+"px";
    selEl.style.right="auto";
    mA.hidden=false; mA.style.left=vidX(a)+"px";
    mB.hidden=!(c.final||b-a>0.05); mB.style.left=vidX(b)+"px";
  }else{ selEl.hidden=true;mA.hidden=true;mB.hidden=true; }
  $("vidCutActions").hidden=!c.final;
  if(c.final&&c.sel) $("vidCutLabel").textContent=cutLabel(c.sel);
}
var vidCut=makeCut({
  minDur:0.2,
  hintEl:$("vidCutHint"),
  defaultHint:"Seret di timeline, atau tekan Potong lalu klik awal\u2013akhir.",
  ready:function(){ return vid.loaded&&!vid.exporting; },
  notReady:function(){
    vidStatus(vid.exporting?"Tunggu render selesai.":
      "Upload video atau tekan Contoh dulu.");
  },
  msg:function(m){ vidStatus(m); },
  seek:function(t){
    var segs=vidSegments(), target=t;
    if(vidSegIndexAt(t)<0){
      var next=segs.filter(function(g){return g.start>t;})[0];
      target=next?next.start:segs[segs.length-1].end-0.05;
    }
    vidEl().currentTime=clamp(target,0,vidDur());
    drawVideoFrame(); updateVidTimeUI();
    if(!vidEl().paused&&vid.musicSrc) startVidMusic(null);
  },
  onFinal:function(){
    var el=$("vidCutActions");
    if(el) el.scrollIntoView({block:"nearest",
      behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  },
  render:vidCutRender
});
function vidCutClear(silent){ vidCut.clear(silent); }
function vidTimeFromEvent(e){
  var rect=$("vidStrip").getBoundingClientRect();
  var ratio=clamp((e.clientX-rect.left)/Math.max(1,rect.width),0,1);
  return ratio*vidDur();
}
(function bindVidTimeline(){
  var tl=$("vidTimeline");
  tl.addEventListener("pointerdown",function(e){
    if(!vid.loaded){ vidStatus("Upload video atau tekan Contoh dulu."); return; }
    try{tl.setPointerCapture(e.pointerId);}catch(err){}
    vidCut.down(e,vidTimeFromEvent(e));
    e.preventDefault();
  });
  tl.addEventListener("pointermove",function(e){
    if(!vid.loaded) return;
    if(vidCut.drag) vidCut.move(e,vidTimeFromEvent(e));
    else vidCut.hover(e,vidTimeFromEvent(e));
  });
  ["pointerup","pointercancel"].forEach(function(ev){
    tl.addEventListener(ev,function(e){
      vidCut.up(e,vid.loaded?vidTimeFromEvent(e):0,ev==="pointercancel");
    });
  });
  tl.addEventListener("keydown",function(e){
    if(!vid.loaded) return;
    if(e.key==="Enter"&&vidCut.armed){
      vidCut.markAt(vidEl().currentTime||0);
      e.preventDefault(); return;
    }
    if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight") return;
    var step=(e.shiftKey?5:1)*(e.key==="ArrowRight"?1:-1);
    vidEl().currentTime=clamp(vidEl().currentTime+step,0,vidDur());
    drawVideoFrame(); updateVidTimeUI();
    e.preventDefault();
  });
})();
function vidGuard(){
  if(vid.exporting){ vidStatus("Tunggu render selesai."); return false; }
  if(!vid.loaded){ vidStatus("Upload video atau tekan Contoh dulu."); return false; }
  return true;
}
function vidKeep(){
  if(!vidGuard()||!vidCut.final||!vidCut.sel) return;
  var a=vidCut.sel.a, b=vidCut.sel.b;
  vidCut.clear(true);
  setVidSegments([{start:a,end:b}],a);
  vidStatus("Bagian disimpan \u00b7 "+fmtCut(a)+"\u2013"+fmtCut(b)+
    " ("+fmtDurCut(b-a)+").");
  cutHistory();
}
function vidDelete(){
  if(!vidGuard()||!vidCut.final||!vidCut.sel) return;
  var a=vidCut.sel.a, b=vidCut.sel.b, before=vidKeptDur(), out=[];
  vidSegments().forEach(function(g){
    if(b<=g.start||a>=g.end){ out.push({start:g.start,end:g.end}); return; }
    if(a-g.start>=0.2) out.push({start:g.start,end:a});
    if(g.end-b>=0.2) out.push({start:b,end:g.end});
  });
  if(!out.length){ vidStatus("Semua terpilih \u2014 sisakan sedikit."); return; }
  var after=out.reduce(function(x,g){return x+(g.end-g.start);},0);
  if(before-after<0.05){ vidStatus("Bagian itu sudah tidak dipakai."); return; }
  vidCut.clear(true);
  setVidSegments(out,null);
  vidStatus("Bagian dihapus \u00b7 sisa "+fmtDurCut(after)+
    " \u00b7 "+out.length+" klip menyambung.");
  cutHistory();
}
function vidSplit(){
  if(!vidGuard()) return;
  var pos=vidEl().currentTime||0;
  var segs=vidSegments().map(function(g){return{start:g.start,end:g.end};});
  var idx=vidSegIndexAt(pos);
  vidCut.clear(true);
  if(idx<0||pos<segs[idx].start+0.2||pos>segs[idx].end-0.2){
    vidStatus("Geser playhead ke tengah klip dulu."); return;
  }
  var g=segs[idx];
  segs.splice(idx,1,{start:g.start,end:pos},{start:pos,end:g.end});
  setVidSegments(segs,pos);
  vidStatus("Dibelah di "+fmtCut(pos)+" \u00b7 "+segs.length+" klip.");
  cutHistory();
}
$("vidCutBtn").addEventListener("click",function(){ vidCut.armToggle(); });
$("vidSplitBtn").addEventListener("click",vidSplit);
$("vidKeepBtn").addEventListener("click",vidKeep);
$("vidDeleteBtn").addEventListener("click",vidDelete);
$("vidCancelBtn").addEventListener("click",function(){ vidCut.clear(); });

/* video contoh 6 detik: warna + angka tiap detik, enak buat coba potong */
var vidDemoBusy=false;
function makeVidDemo(){
  if(vidDemoBusy||vid.exporting) return;
  var probe=document.createElement("canvas");
  if(!window.MediaRecorder||!probe.captureStream){
    vidStatus("Contoh tidak didukung browser ini. Upload video saja."); return;
  }
  vidDemoBusy=true;
  $("vidDemoBtn").disabled=true;
  vidStatus("Membuat contoh 6 dtk\u2026");
  var cv=document.createElement("canvas"); cv.width=540; cv.height=960;
  var g=cv.getContext("2d");
  var stream=cv.captureStream(30), osc=null;
  try{
    var ctx=ensureCtx(), dest=ctx.createMediaStreamDestination();
    osc=ctx.createOscillator();
    var gn=ctx.createGain(); gn.gain.value=0.035;
    osc.frequency.value=196;
    osc.connect(gn); gn.connect(dest);
    dest.stream.getAudioTracks().forEach(function(t){stream.addTrack(t);});
    osc.start();
  }catch(e){ osc=null; }
  var mime=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"]
    .filter(function(m){return MediaRecorder.isTypeSupported(m);})[0];
  var rec;
  try{ rec=new MediaRecorder(stream,mime?{mimeType:mime}:undefined); }
  catch(e){
    vidDemoBusy=false;$("vidDemoBtn").disabled=false;
    if(osc){try{osc.stop();}catch(err){}}
    vidStatus("Contoh tidak didukung browser ini. Upload video saja."); return;
  }
  var chunks=[];
  rec.ondataavailable=function(e){ if(e.data.size) chunks.push(e.data); };
  rec.onstop=function(){
    if(osc){try{osc.stop();}catch(e){}}
    vidDemoBusy=false;$("vidDemoBtn").disabled=false;
    var blob=new Blob(chunks,{type:"video/webm"});
    var el=vidEl();
    stopVidMusic();
    if(el.src&&el.src.indexOf("blob:")===0) URL.revokeObjectURL(el.src);
    vid.name="Video Contoh.webm"; vid.loaded=false;
    el.src=URL.createObjectURL(blob);
    vidStatus("Membaca video contoh\u2026");
  };
  rec.start(250);
  var t0=performance.now(), hues=[262,205,168,32,340,120];
  (function frame(){
    var t=(performance.now()-t0)/1000;
    var sec=Math.min(5,Math.floor(t));
    var grad=g.createLinearGradient(0,0,540,960);
    grad.addColorStop(0,"hsl("+hues[sec]+",72%,34%)");
    grad.addColorStop(1,"hsl("+((hues[sec]+70)%360)+",78%,18%)");
    g.fillStyle=grad; g.fillRect(0,0,540,960);
    g.fillStyle="rgba(255,255,255,.16)";
    g.beginPath();
    g.arc(90+((t*140)%360),240+Math.sin(t*2.2)*70,86,0,Math.PI*2);
    g.fill();
    g.fillStyle="#ffffff"; g.textAlign="center";
    g.font="800 54px 'Plus Jakarta Sans',sans-serif";
    g.fillText("CONTOH",270,420);
    g.font="800 190px 'Plus Jakarta Sans',sans-serif";
    g.fillText(String(sec+1),270,640);
    g.font="700 34px 'Plus Jakarta Sans',sans-serif";
    g.fillText("detik "+(sec+1)+" dari 6",270,720);
    g.fillStyle="rgba(255,255,255,.35)"; g.fillRect(60,800,420,14);
    g.fillStyle="#ffffff"; g.fillRect(60,800,420*clamp(t/6,0,1),14);
    if(t<6) requestAnimationFrame(frame);
    else{ try{rec.stop();}catch(e){} }
  })();
}
$("vidDemoBtn").addEventListener("click",makeVidDemo);

/* Esc batal pilih; sinkron tombol & timeline */
document.addEventListener("keydown",function(e){
  if(e.key!=="Escape") return;
  var t=e.target;
  if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT")) return;
  if(musicCut.armed||musicCut.final) musicCut.clear();
  if(vidCut.armed||vidCut.final) vidCut.clear();
});
var lastVidDur=-1,lastVidSegSig="";
setInterval(function(){
  $("musicCutBtn").disabled=!state.buffer;
  $("musicSplitBtn").disabled=!state.buffer;
  var vOff=!vid.loaded||vid.exporting;
  $("vidCutBtn").disabled=vOff;
  $("vidSplitBtn").disabled=vOff;
  var sig=vid.loaded?JSON.stringify(vidSegments()):"";
  if(vidDur()!==lastVidDur||sig!==lastVidSegSig){
    lastVidDur=vidDur();lastVidSegSig=sig;
    renderVidTimeline();
  }
},700);
window.addEventListener("resize",function(){
  renderVidTimeline();
});
renderVidTimeline();
musicCut.clear(true);
vidCut.clear(true);
