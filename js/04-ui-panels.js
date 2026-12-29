"use strict";
/* ===== lapisan UI editor premium ===== */
function showPanel(id,openSheet){
  document.querySelectorAll(".panel-sec").forEach(function(s){s.classList.toggle("active",s.id===id);});
  document.querySelectorAll(".rail [data-panel]").forEach(function(b){b.classList.toggle("active",b.dataset.panel===id);});
  if(openSheet!==false && window.innerWidth<=900) document.getElementById("sidePanel").classList.add("open");
  document.getElementById("sidePanel").scrollTop=0;
}
document.querySelectorAll(".rail [data-panel]").forEach(function(b){
  b.addEventListener("click",function(){showPanel(b.dataset.panel);});
});
document.querySelector(".rail [data-panel]").classList.add("active");
/* mode -> panel relevan */
document.querySelectorAll(".tabs button[data-mode]").forEach(function(b){
  b.addEventListener("click",function(){
    document.getElementById("modeSheet").classList.remove("show");
    if(b.dataset.mode==="karaoke") showPanel("panelNada");
    else if(b.dataset.mode==="ringtone") showPanel("panelPotong");
    else showPanel("panelPotong");
  });
});
/* bottom nav mobile */
var navMap={susun:"panelAransemen",alat:"panelEfek",properti:"panelMaster",rilis:"panelRilis"};
document.querySelectorAll(".bottomnav button").forEach(function(b){
  b.addEventListener("click",function(){
    var was=b.classList.contains("active");
    document.querySelectorAll(".bottomnav button").forEach(function(x){x.classList.remove("active");});
    var panel=document.getElementById("sidePanel");
    if(b.dataset.nav==="mode"){
      panel.classList.remove("open");
      document.getElementById("modeSheet").classList.toggle("show",!was);
      if(!was)b.classList.add("active");
      return;
    }
    document.getElementById("modeSheet").classList.remove("show");
    if(was && panel.classList.contains("open")){panel.classList.remove("open");return;}
    b.classList.add("active");
    showPanel(navMap[b.dataset.nav]);
  });
});
/* export dari top bar */
document.getElementById("topExport").addEventListener("click",function(){
  if(document.body.dataset.appmode==="gambar"&&typeof exportImage==="function"){exportImage();return;}
  if(document.body.dataset.appmode==="video"&&typeof exportVideo==="function"){exportVideo();return;}
  if(!state.buffer){showPanel("panelMaster");document.getElementById("exportBtn").click();return;}
  showPanel("panelMaster",window.innerWidth>900?false:true);
  document.getElementById("exportBtn").click();
});
/* nama proyek <-> judul metadata */
var proj=document.getElementById("projectName");
proj.addEventListener("input",function(){
  document.getElementById("metaTitle").value=proj.value;
  document.getElementById("saveStatus").textContent="Menyimpan\u2026";
  updateExportSummary();updateReadiness();
  clearTimeout(proj._t);proj._t=setTimeout(function(){
    document.getElementById("saveStatus").textContent="Tersimpan";
  },600);
});
document.getElementById("metaTitle").addEventListener("input",function(){
  if(this.value.trim()) proj.value=this.value;
});
/* zoom gelombang (amplitudo) */
var zoomScale=1;
document.getElementById("zoomRange").addEventListener("input",function(){
  zoomScale=this.value/100;
  document.getElementById("zoomVal").textContent=this.value+"%";
  drawWave();
});
var _drawWave=drawWave;
drawWave=function(){
  var canvas=document.getElementById("waveCanvas"),wrap=document.getElementById("waveWrap");
  var dpr=Math.min(2,window.devicePixelRatio||1),w=wrap.clientWidth,h=wrap.clientHeight;
  if(!w)return;
  canvas.width=w*dpr;canvas.height=h*dpr;
  var g=canvas.getContext("2d");g.scale(dpr,dpr);g.clearRect(0,0,w,h);
  g.strokeStyle="rgba(255,255,255,.14)";g.beginPath();g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke();
  var grad=g.createLinearGradient(0,0,w,0);
  grad.addColorStop(0,"#7c5cff");grad.addColorStop(.55,"#3d8bff");grad.addColorStop(1,"#19d3c5");
  g.fillStyle=grad;
  if(!state.peaks){
    for(var x=6;x<w-6;x+=7){
      var bh=(14+Math.abs(Math.sin(x*0.045))*44+Math.abs(Math.sin(x*0.013))*22)*zoomScale;
      g.globalAlpha=.30;g.fillRect(x,(h-bh)/2,3.4,bh);
    }
    g.globalAlpha=1;return;
  }
  var buckets=state.peaks.length/2,bw=w/buckets;
  for(var i=0;i<buckets;i++){
    var mn=clamp(state.peaks[i*2]*zoomScale,-1,1),mx=clamp(state.peaks[i*2+1]*zoomScale,-1,1);
    var y1=(1-(mx+1)/2)*h,y2=(1-(mn+1)/2)*h;
    g.fillRect(i*bw,y1,Math.max(1,bw*0.72),Math.max(1.6,y2-y1));
  }
};
/* ruler + klip timeline + status audio */
var lastDur=-1;
function syncStudio(){
  var dur=state.buffer?state.buffer.duration:0;
  document.body.classList.toggle("has-audio",!!state.buffer);
  if(dur!==lastDur){
    lastDur=dur;
    var ruler=document.getElementById("ruler");ruler.innerHTML="";
    var total=dur||60,steps=window.innerWidth<=900?4:8;
    for(var i=0;i<=steps;i++){
      var s=document.createElement("span");
      s.style.left=(i/steps*100)+"%";
      s.textContent=fmtTime(total*i/steps);
      ruler.appendChild(s);
    }
    if(state.buffer&&document.getElementById("metaTitle").value.trim())
      proj.value=document.getElementById("metaTitle").value;
    drawWave();
  }
  var clip=document.getElementById("clip");
  if(state.buffer&&dur>0){
    var st=parseFloat(document.getElementById("trimStartNum").value)||0;
    var en=parseFloat(document.getElementById("trimEndNum").value)||dur;
    clip.style.left=(st/dur*100)+"%";
    clip.style.width=Math.max(4,(en-st)/dur*100)+"%";
    clip.textContent=state.fileName+"  \u00b7  "+fmtTime(en-st);
  }else{
    clip.style.left="0";clip.style.width="100%";clip.textContent="\u2013";
  }
}
setInterval(syncStudio,350);syncStudio();drawWave();
