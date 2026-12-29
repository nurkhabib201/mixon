"use strict";
/* ===== Fitur Pro lokal: video, caption, bersih suara ===== */
function vidFilterStr(w){
  var sharp=parseFloat($("vidSharp").value)||0;
  var bright=parseFloat($("vBright").value)||100;
  var contrast=(parseFloat($("vContrast").value)||100)+sharp*0.18;
  var sat=(parseFloat($("vSaturate").value)||100)+sharp*0.08;
  var f="brightness("+bright+"%) contrast("+contrast+"%) saturate("+sat+"%)";
  if(pro.vidExtra)f+=" "+pro.vidExtra;
  if(sharp<0)f+=" blur("+((-sharp)/60)*(w/720)+"px)";
  return f;
}
function drawVidSource(g,w,h,filter){
  var el=vidEl(), vw=el.videoWidth, vh=el.videoHeight;
  function cover(blurPx,darken){
    var s=Math.max(w/vw,h/vh)*1.04;
    g.save();
    g.filter=filter+(blurPx?" blur("+blurPx+"px)":"");
    g.drawImage(el,(w-vw*s)/2,(h-vh*s)/2,vw*s,vh*s);
    g.restore();
    if(darken){g.fillStyle="rgba(0,0,0,.35)";g.fillRect(0,0,w,h);}
  }
  if($("vidFit").value==="blur"&&!pro.vidBgOn){
    cover(Math.round(w*0.03),true);
    var s2=Math.min(w/vw,h/vh);
    g.save(); g.filter=filter;
    g.drawImage(el,(w-vw*s2)/2,(h-vh*s2)/2,vw*s2,vh*s2);
    g.restore();
  }else{
    cover(0,false);
  }
  g.filter="none";
}
function drawVidBg(g,w,h){
  var mode=$("vidBgMode").value, el=vidEl();
  if(mode==="blur"&&el.videoWidth){
    var vw=el.videoWidth, vh=el.videoHeight;
    var s=Math.max(w/vw,h/vh)*1.1;
    g.save();
    g.filter="blur("+Math.round(w*0.04)+"px) brightness(70%)";
    g.drawImage(el,(w-vw*s)/2,(h-vh*s)/2,vw*s,vh*s);
    g.restore(); g.filter="none";
  }else if(mode==="warna"){
    g.fillStyle=pro.brand.c1; g.fillRect(0,0,w,h);
  }else if(mode==="hitam"){
    g.fillStyle="#000000"; g.fillRect(0,0,w,h);
  }else{
    var grad=g.createLinearGradient(0,0,w,h);
    grad.addColorStop(0,pro.brand.c1);
    grad.addColorStop(.55,"#1756b8");
    grad.addColorStop(1,pro.brand.c2);
    g.fillStyle=grad; g.fillRect(0,0,w,h);
  }
}
function drawVidOverlayText(g,w,h,t,tr){
  var text=($("vidText").value||"").trim();
  var el=vidEl();
  var anim=$("vidTextAnim").value;
  var p=el.paused?1:clamp((t-tr.start)/0.8,0,1);
  if(text){
    var shown=text;
    if(anim==="ketik"&&!el.paused){
      var kp=clamp((t-tr.start)/1.4,0,1);
      shown=text.slice(0,Math.max(1,Math.ceil(text.length*kp)));
    }
    var fs=Math.round(w*0.062*(anim==="zoom"?lerp(.6,1,p):1));
    g.save();
    if(anim==="muncul")g.globalAlpha=p;
    var offX=anim==="geser"?lerp(-w*0.12,0,p):0;
    g.font="800 "+fs+"px "+$("imgFont").value;
    g.textAlign="center"; g.fillStyle="#ffffff";
    g.shadowColor="rgba(0,0,0,.65)"; g.shadowBlur=w*0.02; g.shadowOffsetY=3;
    var lines=wrapLines(g,shown,w*0.88,2);
    var baseY=$("vidEffect").value==="letterbox"?h*0.145:h*0.09;
    lines.forEach(function(l,i){
      g.fillText(l,w/2+offX,baseY+i*fs*1.25);
    });
    g.restore();
  }
  var cap=null;
  for(var i=0;i<pro.caps.length;i++){
    if(t>=pro.caps[i].start&&t<=pro.caps[i].end&&pro.caps[i].text.trim()){
      cap=pro.caps[i].text.trim(); break;
    }
  }
  if(!cap){
    var sub=($("vidSub").value||"").trim();
    var ss=parseFloat($("vidSubStart").value)||0;
    var se=parseFloat($("vidSubEnd").value)||0;
    if(sub&&t>=ss&&t<=se)cap=sub;
  }
  if(cap){
    var sfs=Math.round(w*0.048);
    g.font="700 "+sfs+"px "+$("imgFont").value;
    var lines2=wrapLines(g,cap,w*0.86,2);
    var boxH=sfs*(lines2.length*1.3+0.55);
    var widest=0;
    lines2.forEach(function(l){
      widest=Math.max(widest,g.measureText(l).width);
    });
    var tw=Math.min(w*0.94,widest+sfs*1.4);
    var bx=(w-tw)/2;
    var by=h-boxH-($("vidEffect").value==="letterbox"?h*0.105:sfs*0.7);
    g.fillStyle="rgba(0,0,0,.66)";
    if(g.roundRect){g.beginPath();g.roundRect(bx,by,tw,boxH,sfs*0.35);g.fill();}
    else g.fillRect(bx,by,tw,boxH);
    g.fillStyle="#ffffff"; g.textAlign="center";
    lines2.forEach(function(l,i){
      g.fillText(l,w/2,by+sfs*(1.05+i*1.3),w*0.88);
    });
  }
}
var _drawVideoTo=drawVideoTo;
drawVideoTo=function(cv,w,h){
  var el=vidEl(), tr=vidTrim(), t=el.currentTime||0;
  cv.width=w; cv.height=h;
  var g=cv.getContext("2d");
  if(!vid.loaded||!el.videoWidth){
    var savedT=$("vidText").value, savedS=$("vidSub").value;
    $("vidText").value=""; $("vidSub").value="";
    var tmp0=document.createElement("canvas");
    _drawVideoTo(tmp0,w,h);
    $("vidText").value=savedT; $("vidSub").value=savedS;
    g.drawImage(tmp0,0,0);
    drawVidOverlayText(g,w,h,t,tr);
    return;
  }
  var dur=Math.max(0.1,tr.end-tr.start);
  var p=clamp((t-tr.start)/dur,0,1);
  var zoom=lerp(parseFloat($("kfZoomA").value)||100,
                parseFloat($("kfZoomB").value)||100,p)/100;
  var offX=lerp(parseFloat($("kfXA").value)||0,
                parseFloat($("kfXB").value)||0,p)/100*w;
  var offY=lerp(parseFloat($("kfYA").value)||0,
                parseFloat($("kfYB").value)||0,p)/100*h;
  var alpha=1, tZoom=1, tOffX=0;
  var inP=clamp((t-tr.start)/0.6,0,1);
  var outP=clamp((tr.end-t)/0.6,0,1);
  var transIn=$("vidTransIn").value, transOut=$("vidTransOut").value;
  if(!el.paused||vid.exporting){
    if(transIn==="fade")alpha*=inP;
    if(transIn==="zoom")tZoom*=lerp(.9,1,inP);
    if(transIn==="geser")tOffX+=lerp(-w*0.1,0,inP);
    if(transOut==="fade")alpha*=outP;
    if(transOut==="zoom")tZoom*=lerp(.9,1,outP);
    if(transOut==="geser")tOffX+=lerp(-w*0.1,0,outP);
  }
  var tmp=document.createElement("canvas");
  if(pro.vidBgOn){
    var ks=w>760?0.5:0.66;
    tmp.width=Math.max(2,Math.round(w*ks));
    tmp.height=Math.max(2,Math.round(h*ks));
    drawVidSource(tmp.getContext("2d"),tmp.width,tmp.height,
      vidFilterStr(tmp.width));
    keyOutCanvas(tmp,hexRgb($("vidBgColor").value),
      parseFloat($("vidBgTol").value)||70);
    drawVidBg(g,w,h);
  }else{
    tmp.width=w; tmp.height=h;
    g.fillStyle="#05060f"; g.fillRect(0,0,w,h);
    drawVidSource(tmp.getContext("2d"),w,h,vidFilterStr(w));
  }
  g.save();
  g.globalAlpha=alpha;
  g.translate(w/2+offX+tOffX,h/2+offY);
  g.scale(zoom*tZoom,zoom*tZoom);
  g.imageSmoothingEnabled=true;
  g.drawImage(tmp,-w/2,-h/2,w,h);
  g.restore();
  var fx=$("vidEffect").value;
  if(fx==="vignette"||fx==="glow"){
    var rg=g.createRadialGradient(w/2,h/2,Math.min(w,h)*0.35,
      w/2,h/2,Math.max(w,h)*0.75);
    if(fx==="vignette"){
      rg.addColorStop(0,"rgba(0,0,0,0)");
      rg.addColorStop(1,"rgba(0,0,0,.5)");
    }else{
      rg.addColorStop(0,"rgba(255,255,255,.16)");
      rg.addColorStop(1,"rgba(255,255,255,0)");
    }
    g.fillStyle=rg; g.fillRect(0,0,w,h);
  }else if(fx==="grain"){
    g.fillStyle="rgba(255,255,255,.07)";
    var gs=Math.max(1.4,w/540);
    for(var i=0;i<650;i++){
      g.fillRect(Math.random()*w,Math.random()*h,gs,gs);
    }
    g.fillStyle="rgba(0,0,0,.08)";
    for(var j=0;j<450;j++){
      g.fillRect(Math.random()*w,Math.random()*h,gs,gs);
    }
  }else if(fx==="letterbox"){
    g.fillStyle="#000000";
    g.fillRect(0,0,w,h*0.09);
    g.fillRect(0,h*0.91,w,h*0.09);
  }
  drawVidOverlayText(g,w,h,t,tr);
};
/* ----- warna otomatis & filter ----- */
$("vidAutoColorBtn").addEventListener("click",function(){
  var el=vidEl();
  if(!vid.loaded||!el.videoWidth){
    vidStatus("Upload video dulu, lalu Warna otomatis.");
    return;
  }
  var cv=document.createElement("canvas"); cv.width=72; cv.height=72;
  var g=cv.getContext("2d");
  g.drawImage(el,0,0,72,72);
  var d;
  try{d=g.getImageData(0,0,72,72).data;}
  catch(e){vidStatus("Frame tidak terbaca untuk analisis warna.");return;}
  var n=d.length/4,sumL=0,sumSq=0,sumS=0;
  for(var i=0;i<d.length;i+=4){
    var r=d[i],gg=d[i+1],b=d[i+2];
    var lum=0.2126*r+0.7152*gg+0.0722*b;
    sumL+=lum; sumSq+=lum*lum;
    var mx=Math.max(r,gg,b),mn=Math.min(r,gg,b);
    sumS+=mx?(mx-mn)/mx:0;
  }
  var avgL=sumL/n;
  var std=Math.sqrt(Math.max(0,sumSq/n-avgL*avgL));
  var avgS=sumS/n;
  $("vBright").value=Math.round(clamp(100+(128-avgL)*0.32,78,138));
  $("vContrast").value=Math.round(clamp(118-std*0.45,96,126));
  $("vSaturate").value=Math.round(clamp(112-avgS*55,92,140));
  pro.vidExtra="";
  drawVideoFrame();
  vidStatus("Warna otomatis diterapkan. Geser manual bila perlu.");
});
var VFILTERS={
  normal:{b:100,c:100,s:100,extra:""},
  sinema:{b:98,c:114,s:86,extra:"sepia(18%)"},
  tealorange:{b:102,c:110,s:120,extra:"sepia(14%) hue-rotate(-10deg)"},
  hangat:{b:105,c:104,s:112,extra:"sepia(38%)"},
  dingin:{b:104,c:106,s:104,extra:"hue-rotate(-18deg) saturate(106%)"},
  mono:{b:103,c:112,s:100,extra:"grayscale(100%)"}
};
document.querySelectorAll("[data-vfilter]").forEach(function(b){
  b.addEventListener("click",function(){
    var f=VFILTERS[b.dataset.vfilter]; if(!f)return;
    $("vBright").value=f.b; $("vContrast").value=f.c;
    $("vSaturate").value=f.s; pro.vidExtra=f.extra;
    drawVideoFrame();
    vidStatus("Filter "+b.textContent+" aktif.");
  });
});
["vidEffect","vidTransIn","vidTransOut","vidTextAnim","vidBgMode"].forEach(function(id){
  $(id).addEventListener("change",drawVideoFrame);
});
$("vidSharp").addEventListener("input",function(){
  $("vidSharpVal").textContent=this.value;
  drawVideoFrame();
});
$("vidBgTol").addEventListener("input",function(){
  $("vidBgTolVal").textContent=this.value;
  if(pro.vidBgOn)drawVideoFrame();
});
$("vidBgColor").addEventListener("input",function(){
  if(pro.vidBgOn)drawVideoFrame();
});
$("vidBgBtn").addEventListener("click",function(){
  pro.vidBgOn=!pro.vidBgOn;
  this.setAttribute("aria-pressed",pro.vidBgOn?"true":"false");
  this.textContent=pro.vidBgOn?"Latar video dihapus ✓":"Hapus latar video";
  drawVideoFrame();
  vidStatus(pro.vidBgOn
    ?"Hapus latar aktif. Atur warna & toleransi sampai bersih."
    :"Hapus latar mati.");
});
["kfZoomA","kfZoomB","kfXA","kfXB","kfYA","kfYB"].forEach(function(id){
  $(id).addEventListener("input",function(){
    $("kfZoomAVal").textContent=$("kfZoomA").value+"%";
    $("kfZoomBVal").textContent=$("kfZoomB").value+"%";
    drawVideoFrame();
  });
});
/* ----- caption & SRT ----- */
function capStatus(m){$("capStatus").textContent=m;}
function capRender(){
  var list=$("capList");
  if(!pro.caps.length){
    list.innerHTML='<p class="empty-note">Belum ada caption. Rekam suara, tambah manual, atau import SRT.</p>';
    return;
  }
  list.innerHTML=pro.caps.map(function(c,i){
    return '<div class="cap-item"><div class="cap-times">'+
      '<input type="number" min="0" step="0.1" value="'+c.start.toFixed(1)+
      '" data-cap-start="'+i+'" aria-label="Caption mulai detik">'+
      '<input type="number" min="0" step="0.1" value="'+c.end.toFixed(1)+
      '" data-cap-end="'+i+'" aria-label="Caption selesai detik">'+
      '<button type="button" data-cap-del="'+i+'" aria-label="Hapus caption">✕</button></div>'+
      '<input type="text" value="'+escapeHtml(c.text)+
      '" data-cap-text="'+i+'" placeholder="Teks caption…" aria-label="Teks caption"></div>';
  }).join("");
}
$("capList").addEventListener("input",function(e){
  var el=e.target;
  if(el.dataset.capText!==undefined&&el.dataset.capText!==""){
    pro.caps[+el.dataset.capText].text=el.value;
    drawVideoFrame();
  }
});
$("capList").addEventListener("change",function(e){
  var el=e.target;
  if(el.dataset.capStart!==undefined&&el.dataset.capStart!==""){
    pro.caps[+el.dataset.capStart].start=Math.max(0,parseFloat(el.value)||0);
  }
  if(el.dataset.capEnd!==undefined&&el.dataset.capEnd!==""){
    var c=pro.caps[+el.dataset.capEnd];
    c.end=Math.max(c.start+0.3,parseFloat(el.value)||c.start+1);
  }
  pro.caps.sort(function(a,b){return a.start-b.start;});
  capRender(); drawVideoFrame();
});
$("capList").addEventListener("click",function(e){
  var idx=e.target.getAttribute&&e.target.getAttribute("data-cap-del");
  if(idx===null||idx===undefined)return;
  pro.caps.splice(+idx,1);
  capRender(); drawVideoFrame();
});
$("capAddBtn").addEventListener("click",function(){
  var start=vid.loaded?(vidEl().currentTime||0)
    :(pro.caps.length?pro.caps[pro.caps.length-1].end:0);
  pro.caps.push({start:start,end:start+3,text:""});
  pro.caps.sort(function(a,b){return a.start-b.start;});
  capRender();
  var inputs=document.querySelectorAll("[data-cap-text]");
  if(inputs.length)inputs[inputs.length-1].focus();
  capStatus("Baris caption ditambah di "+fmtTime(start)+". Isi teksnya.");
});
$("capClearBtn").addEventListener("click",function(){
  pro.caps=[]; capRender(); drawVideoFrame();
  capStatus("Semua caption dihapus.");
});
function srtTime(sec){
  sec=Math.max(0,sec);
  var ms=Math.round((sec%1)*1000);
  var s=Math.floor(sec)%60, m=Math.floor(sec/60)%60, h=Math.floor(sec/3600);
  function p(n,l){return ("000"+n).slice(-(l||2));}
  return p(h)+":"+p(m)+":"+p(s)+","+p(ms,3);
}
function parseSrtTime(str){
  var m=/(\d+):(\d+):(\d+)[,.](\d+)/.exec(str||"");
  if(!m)return 0;
  return (+m[1])*3600+(+m[2])*60+(+m[3])+(+m[4])/1000;
}
$("srtExportBtn").addEventListener("click",function(){
  if(!pro.caps.length){capStatus("Belum ada caption untuk di-export.");return;}
  var out=pro.caps.slice().sort(function(a,b){return a.start-b.start;})
    .map(function(c,i){
      return (i+1)+"\n"+srtTime(c.start)+" --> "+srtTime(c.end)+"\n"+
        (c.text||"")+"\n";
    }).join("\n");
  download(new Blob([out],{type:"text/plain;charset=utf-8"}),
    "caption-mixon.srt");
  capStatus("SRT diunduh ✓");
});
$("srtImportBtn").addEventListener("click",function(){$("srtInput").click();});
$("srtInput").addEventListener("change",function(){
  var file=this.files[0]; this.value="";
  if(!file)return;
  file.text().then(function(txt){
    var blocks=txt.replace(/\r/g,"").split(/\n\n+/), added=0;
    blocks.forEach(function(block){
      var lines=block.split("\n").filter(function(l){return l.trim();});
      var ti=lines.findIndex(function(l){return l.indexOf("-->")>=0;});
      if(ti<0)return;
      var parts=lines[ti].split("-->");
      var text=lines.slice(ti+1).join(" ").trim();
      if(!text)return;
      pro.caps.push({start:parseSrtTime(parts[0]),
        end:Math.max(parseSrtTime(parts[0])+0.3,parseSrtTime(parts[1])),
        text:text});
      added++;
    });
    pro.caps.sort(function(a,b){return a.start-b.start;});
    capRender(); drawVideoFrame();
    capStatus(added?added+" caption dari SRT masuk ✓"
      :"SRT tidak terbaca. Cek format filenya.");
  }).catch(function(){capStatus("File SRT gagal dibaca.");});
});
var SpeechRec=window.SpeechRecognition||window.webkitSpeechRecognition;
if(!SpeechRec){
  capStatus("Browser ini belum dukung caption suara. Pakai manual / SRT — tetap ikut export.");
}
$("capRecBtn").addEventListener("click",function(){
  if(pro.capRec){
    try{pro.capRec.stop();}catch(e){}
    return;
  }
  if(!SpeechRec){
    capStatus("Caption suara tidak didukung browser ini. Pakai + Baris manual atau Import SRT.");
    return;
  }
  var rec=new SpeechRec();
  rec.lang="id-ID"; rec.continuous=true; rec.interimResults=false;
  var startedAt=Date.now();
  rec.onresult=function(e){
    for(var i=e.resultIndex;i<e.results.length;i++){
      if(!e.results[i].isFinal)continue;
      var text=e.results[i][0].transcript.trim();
      if(!text)continue;
      var start=vid.loaded?(vidEl().currentTime||0)
        :(Date.now()-startedAt)/1000;
      var dur=Math.max(2,text.split(/\s+/).length*0.45);
      pro.caps.push({start:start,end:start+dur,text:text});
      pro.caps.sort(function(a,b){return a.start-b.start;});
      capRender(); drawVideoFrame();
      capStatus("Caption: “"+text+"”");
    }
  };
  rec.onerror=function(e){
    capStatus("Caption suara berhenti ("+(e.error||"error")+
      "). Cek izin mikrofon, atau pakai manual/SRT.");
  };
  rec.onend=function(){
    pro.capRec=null;
    $("capRecBtn").textContent="Rekam suara jadi caption";
  };
  try{
    rec.start();
    pro.capRec=rec;
    this.textContent="Berhenti merekam caption";
    capStatus("Mendengarkan… bicara, atau putar suara dekat mikrofon.");
  }catch(e){
    capStatus("Mikrofon tidak bisa dimulai. Pakai manual/SRT.");
  }
});
capRender();
/* ----- bersih suara video ----- */
function ensureVidAudioChain(){
  if(pro.gateGain||vid.mediaSrc)return;
  try{
    var ctx=ensureCtx();
    vid.mediaSrc=ctx.createMediaElementSource(vidEl());
    pro.gateGain=ctx.createGain();
    pro.analyser=ctx.createAnalyser();
    pro.analyser.fftSize=1024;
    pro.comp=ctx.createDynamicsCompressor();
    pro.comp.threshold.value=0; pro.comp.ratio.value=1;
    pro.normGain=ctx.createGain();
    vid.videoGain=ctx.createGain();
    vid.mediaSrc.connect(pro.gateGain);
    pro.gateGain.connect(pro.analyser);
    pro.analyser.connect(pro.comp);
    pro.comp.connect(pro.normGain);
    pro.normGain.connect(vid.videoGain);
    vid.videoGain.connect(ctx.destination);
    applyVidVolume();
  }catch(e){/* audio video tetap jalan tanpa gate */}
}
vidEl().addEventListener("loadedmetadata",ensureVidAudioChain);
["vidPlayBtn","vidExportBtn","vidExportBtn2"].forEach(function(id){
  $(id).addEventListener("click",function(){
    try{ensureCtx();}catch(e){}
    ensureVidAudioChain();
  });
});
(function gateLoop(){
  requestAnimationFrame(gateLoop);
  if(!pro.gateGain||!pro.analyser||!state.ctx)return;
  var gate=parseFloat($("vidGate").value)||0;
  var now=state.ctx.currentTime;
  if(gate<=0){
    pro.gateGain.gain.setTargetAtTime(1,now,0.05);
    return;
  }
  var buf=new Float32Array(pro.analyser.fftSize);
  pro.analyser.getFloatTimeDomainData(buf);
  var sum=0;
  for(var i=0;i<buf.length;i++)sum+=buf[i]*buf[i];
  var rms=Math.sqrt(sum/buf.length);
  var thr=gate/100*0.09;
  pro.gateGain.gain.setTargetAtTime(rms>thr?1:0.06,now,0.04);
})();
$("vidGate").addEventListener("input",function(){
  var v=parseFloat(this.value)||0;
  $("gateVal").textContent=v?v+"%":"Mati";
  ensureVidAudioChain();
  $("vidCleanStatus").textContent=v
    ?"Noise gate "+v+"% aktif saat putar & export."
    :"Noise gate mati.";
});
$("vidNormalizeBtn").addEventListener("click",function(){
  ensureVidAudioChain();
  pro.normOn=!pro.normOn;
  this.setAttribute("aria-pressed",pro.normOn?"true":"false");
  this.textContent=pro.normOn?"Normalisasi aktif ✓":"Normalisasi suara";
  if(pro.comp&&pro.normGain){
    pro.comp.threshold.value=pro.normOn?-24:0;
    pro.comp.ratio.value=pro.normOn?4:1;
    pro.comp.attack.value=0.01; pro.comp.release.value=0.25;
    pro.normGain.gain.value=pro.normOn?1.5:1;
  }
  $("vidCleanStatus").textContent=pro.normOn
    ?"Suara video diratakan (kompresor + penguat)."
    :"Normalisasi mati.";
});
$("vidVocalBtn").addEventListener("click",function(){
  $("vocalReduce").value=75;
  updateLabels(); applyLive();
  $("vidCleanStatus").textContent=
    "Kurangi vokal 75% aktif di lagu mode Musik. Pakai lagu itu sebagai musik latar di bawah.";
});
/* ----- resolusi export bersih ----- */
function applyVidRes(){
  var res=$("vidRes").value;
  if(res==="1080"){
    VID_EXPORT["9:16"]=[1080,1920];
    VID_EXPORT["1:1"]=[1080,1080];
    VID_EXPORT["16:9"]=[1920,1080];
  }else{
    VID_EXPORT["9:16"]=[720,1280];
    VID_EXPORT["1:1"]=[1080,1080];
    VID_EXPORT["16:9"]=[1280,720];
  }
}
$("vidRes").addEventListener("change",function(){
  applyVidRes();
  vidStatus("Export bersih "+this.value+"p, tanpa watermark.");
});
applyVidRes();
drawVideoFrame();
