"use strict";
/* ===== potong langsung di gambar ===== */
var imgCrop={
  active:false,ratio:"bebas",
  rect:{x:.06,y:.06,w:.88,h:.88},
  drag:null,stack:[]
};
window.__imgCrop=imgCrop;
var CROP_RATIOS={"bebas":0,"1:1":1,"4:5":4/5,"9:16":9/16,"16:9":16/9,"cover":1};
function cropSrcDims(){
  if(!imgEd.img)return null;
  var iw=imgEd.img.naturalWidth||imgEd.img.width;
  var ih=imgEd.img.naturalHeight||imgEd.img.height;
  if(!iw||!ih)return null;
  return imgEd.rot%180!==0?{w:ih,h:iw,iw:iw,ih:ih}:{w:iw,h:ih,iw:iw,ih:ih};
}
function cropMinW(){var d=cropSrcDims();return d?Math.min(.3,48/d.w):.05;}
function cropMinH(){var d=cropSrcDims();return d?Math.min(.3,48/d.h):.05;}
function cropRatioN(){
  var r=CROP_RATIOS[imgCrop.ratio],d=cropSrcDims();
  return (r&&d)?r*d.h/d.w:0;
}
function cropPx(){
  var d=cropSrcDims();if(!d)return{w:0,h:0};
  return{w:Math.max(1,Math.round(imgCrop.rect.w*d.w)),
         h:Math.max(1,Math.round(imgCrop.rect.h*d.h))};
}
function cropSyncBox(){
  var r=imgCrop.rect,box=$("cropBox");
  box.style.left=(r.x*100)+"%";box.style.top=(r.y*100)+"%";
  box.style.width=(r.w*100)+"%";box.style.height=(r.h*100)+"%";
  var px=cropPx(),label=px.w+" \u00d7 "+px.h+" px";
  $("cropSize").textContent=label;
  $("cropSizeLabel").textContent=label;
}
function cropSyncOverlay(){
  var ov=$("cropOverlay");
  if(!imgCrop.active){ov.hidden=true;return;}
  ov.hidden=false;
  var stage=$("imgStage"),cv=$("imgCanvas");
  var sr=stage.getBoundingClientRect(),cr=cv.getBoundingClientRect();
  ov.style.left=(cr.left-sr.left+stage.scrollLeft)+"px";
  ov.style.top=(cr.top-sr.top+stage.scrollTop)+"px";
  ov.style.width=cr.width+"px";
  ov.style.height=cr.height+"px";
  cropSyncBox();
}
imgCrop.drawPreview=function(){
  var d=cropSrcDims();if(!d)return;
  var scale=Math.min(900/d.w,1200/d.h);
  var pw=Math.max(2,Math.round(d.w*scale)),ph=Math.max(2,Math.round(d.h*scale));
  var cv=$("imgCanvas");
  var tmp=document.createElement("canvas");
  tmp.width=pw;tmp.height=ph;
  var tg=tmp.getContext("2d");
  tg.save();
  tg.filter=imgFilter(pw/900);
  tg.translate(pw/2,ph/2);
  tg.rotate(imgEd.rot*Math.PI/180);
  tg.scale(imgEd.flipH?-1:1,imgEd.flipV?-1:1);
  tg.drawImage(imgEd.img,-d.iw*scale/2,-d.ih*scale/2,d.iw*scale,d.ih*scale);
  tg.restore();tg.filter="none";
  if(pro.bgOn){
    keyOutCanvas(tmp,hexRgb($("bgColor").value),
      parseFloat($("bgTol").value)||32);
  }
  cv.width=pw;cv.height=ph;
  var g=cv.getContext("2d");
  if(pro.bgOn)drawChecker(g,pw,ph);
  else{
    var grad=g.createLinearGradient(0,0,pw,ph);
    grad.addColorStop(0,"#241b52");grad.addColorStop(1,"#0b3b4a");
    g.fillStyle=grad;g.fillRect(0,0,pw,ph);
  }
  g.drawImage(tmp,0,0);
  syncImgLabels();
  requestAnimationFrame(cropSyncOverlay);
};
function cropSetRatioUI(){
  document.querySelectorAll("[data-crop-ratio]").forEach(function(b){
    b.setAttribute("aria-pressed",b.dataset.cropRatio===imgCrop.ratio?"true":"false");
  });
}
function cropFitRatio(){
  var rn=cropRatioN();if(!rn)return;
  var r=imgCrop.rect;
  var cx=r.x+r.w/2,cy=r.y+r.h/2;
  var w=Math.sqrt(Math.max(r.w*r.h,.001)*rn);
  var h=w/rn;
  if(w>1){w=1;h=w/rn;}
  if(h>1){h=1;w=h*rn;}
  w=Math.max(w,cropMinW(),cropMinH()*rn);
  h=w/rn;
  if(h>1){h=1;w=h*rn;}
  r.w=w;r.h=h;
  r.x=clamp(cx-w/2,0,1-w);
  r.y=clamp(cy-h/2,0,1-h);
}
function cropResetButtons(){
  var show=imgCrop.stack.length>0;
  $("imgCropResetBtn").hidden=!show;
  $("imgCropResetBtn2").hidden=!show;
}
function cropSnapshot(){
  return{
    img:imgEd.img,name:imgEd.name,rot:imgEd.rot,
    flipH:imgEd.flipH,flipV:imgEd.flipV,ratio:imgEd.ratio,
    cropDims:imgEd.cropDims?imgEd.cropDims.slice():null,
    zoom:$("imgZoom").value,x:$("imgX").value,y:$("imgY").value,
    stickers:JSON.parse(JSON.stringify(imgEd.stickers)),sel:imgEd.sel,
    text:$("imgText").value,textPos:$("imgTextPos").value,
    textColor:$("imgTextColor").value,textSize:$("imgTextSize").value,
    font:$("imgFont").value,bold:imgEd.bold,shadow:imgEd.shadow,
    tpl:pro.tpl
  };
}
function cropRestore(s){
  imgEd.img=s.img;imgEd.name=s.name;imgEd.rot=s.rot;
  imgEd.flipH=s.flipH;imgEd.flipV=s.flipV;imgEd.ratio=s.ratio;
  imgEd.cropDims=s.cropDims;
  $("imgZoom").value=s.zoom;$("imgX").value=s.x;$("imgY").value=s.y;
  imgEd.stickers=s.stickers;imgEd.sel=s.sel;
  $("imgText").value=s.text;$("imgTextPos").value=s.textPos;
  $("imgTextSize").value=s.textSize;$("imgFont").value=s.font;
  if(s.textColor&&s.textColor.charAt(0)==="#")ensureBrandColorOption(s.textColor);
  $("imgTextColor").value=s.textColor;
  imgEd.bold=s.bold;imgEd.shadow=s.shadow;
  $("imgTextBold").setAttribute("aria-pressed",s.bold?"true":"false");
  $("imgTextShadow").setAttribute("aria-pressed",s.shadow?"true":"false");
  $("imgFlipHBtn").setAttribute("aria-pressed",s.flipH?"true":"false");
  $("imgFlipVBtn").setAttribute("aria-pressed",s.flipV?"true":"false");
  document.querySelectorAll("#imgRatios button").forEach(function(b){
    b.setAttribute("aria-pressed",b.dataset.ratio===s.ratio?"true":"false");
  });
  pro.tpl=s.tpl;
  drawImage();
}
function cropOpen(){
  if(document.body.dataset.appmode!=="gambar")setAppMode("gambar");
  if(!imgEd.img){
    imgStatus("Upload gambar atau tekan Contoh dulu, lalu Potong.");
    $("cropPanelStatus").textContent="Upload gambar atau tekan Contoh dulu.";
    return;
  }
  imgCrop.active=true;
  imgCrop.ratio="bebas";
  imgCrop.rect={x:.06,y:.06,w:.88,h:.88};
  imgCrop.drag=null;
  cropSetRatioUI();
  $("cropBar").hidden=false;
  $("sidePanel").classList.remove("open");
  drawImage();
  requestAnimationFrame(function(){
    cropSyncOverlay();
    $("cropBar").scrollIntoView({block:"nearest"});
  });
  imgStatus("Seret kotak / pegangannya. Teks & stiker tetap.");
  $("cropPanelStatus").textContent="Kotak potong aktif di gambar.";
}
function cropClose(msg){
  imgCrop.active=false;
  imgCrop.drag=null;
  $("cropBar").hidden=true;
  $("cropOverlay").hidden=true;
  drawImage();
  if(msg){
    imgStatus(msg);
    $("cropPanelStatus").textContent=msg;
  }
}
function cropApply(){
  var d=cropSrcDims();
  if(!d){cropClose("Upload gambar atau tekan Contoh dulu.");return;}
  var px=cropPx();
  var sx=clamp(Math.round(imgCrop.rect.x*d.w),0,d.w-1);
  var sy=clamp(Math.round(imgCrop.rect.y*d.h),0,d.h-1);
  var cw=clamp(px.w,1,d.w-sx),ch=clamp(px.h,1,d.h-sy);
  var full=document.createElement("canvas");
  full.width=d.w;full.height=d.h;
  var fg=full.getContext("2d");
  fg.translate(d.w/2,d.h/2);
  fg.rotate(imgEd.rot*Math.PI/180);
  fg.scale(imgEd.flipH?-1:1,imgEd.flipV?-1:1);
  fg.drawImage(imgEd.img,-d.iw/2,-d.ih/2,d.iw,d.ih);
  var out=document.createElement("canvas");
  out.width=cw;out.height=ch;
  out.getContext("2d").drawImage(full,sx,sy,cw,ch,0,0,cw,ch);
  imgCrop.stack.push(cropSnapshot());
  imgEd.img=out;
  imgEd.rot=0;imgEd.flipH=false;imgEd.flipV=false;
  $("imgFlipHBtn").setAttribute("aria-pressed","false");
  $("imgFlipVBtn").setAttribute("aria-pressed","false");
  $("imgZoom").value=100;$("imgX").value=0;$("imgY").value=0;
  imgEd.cropDims=[cw,ch];
  pro.tpl=null;
  var map={"1:1":"1:1","4:5":"4:5","9:16":"9:16","16:9":"16:9","cover":"1:1"};
  if(map[imgCrop.ratio]){
    imgEd.ratio=map[imgCrop.ratio];
    document.querySelectorAll("#imgRatios button").forEach(function(b){
      b.setAttribute("aria-pressed",b.dataset.ratio===imgEd.ratio?"true":"false");
    });
  }
  cropResetButtons();
  cropClose("Terpotong "+cw+" \u00d7 "+ch+" px. Export siap.");
}
function cropReset(){
  if(imgCrop.active){
    imgCrop.active=false;imgCrop.drag=null;
    $("cropBar").hidden=true;$("cropOverlay").hidden=true;
  }
  var s=imgCrop.stack.pop();
  if(!s){drawImage();return;}
  cropRestore(s);
  cropResetButtons();
  imgStatus("Potong dibatalkan. Gambar kembali.");
  $("cropPanelStatus").textContent="Gambar kembali sebelum potong.";
}
$("imgCropBtn").addEventListener("click",cropOpen);
$("imgCropBtn2").addEventListener("click",cropOpen);
$("cropCancelBtn").addEventListener("click",function(){cropClose("Potong dibatalkan.");});
$("cropApplyBtn").addEventListener("click",cropApply);
$("imgCropResetBtn").addEventListener("click",cropReset);
$("imgCropResetBtn2").addEventListener("click",cropReset);
document.querySelectorAll("[data-crop-ratio]").forEach(function(b){
  b.addEventListener("click",function(){
    imgCrop.ratio=b.dataset.cropRatio;
    cropSetRatioUI();
    cropFitRatio();
    cropSyncBox();
  });
});
/* seret kotak + pegangan */
function cropPoint(e){
  var r=$("cropOverlay").getBoundingClientRect();
  return{x:clamp((e.clientX-r.left)/r.width,0,1),
         y:clamp((e.clientY-r.top)/r.height,0,1)};
}
function cropInside(p,r){
  return p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h;
}
$("cropOverlay").addEventListener("pointerdown",function(e){
  if(!imgCrop.active)return;
  var p=cropPoint(e);
  var hEl=e.target.closest?e.target.closest(".crop-h"):null;
  var start=JSON.parse(JSON.stringify(imgCrop.rect));
  if(hEl){
    imgCrop.drag={kind:"handle",h:hEl.dataset.h,start:start};
  }else if(cropInside(p,imgCrop.rect)){
    imgCrop.drag={kind:"move",start:start,px:p.x,py:p.y};
  }else{
    imgCrop.drag={kind:"new",start:start,px:p.x,py:p.y};
    imgCrop.rect={x:p.x,y:p.y,w:cropMinW(),h:cropMinH()};
    cropSyncBox();
  }
  this.setPointerCapture(e.pointerId);
  e.preventDefault();
});
$("cropOverlay").addEventListener("pointermove",function(e){
  var drag=imgCrop.drag;
  if(!imgCrop.active||!drag)return;
  var p=cropPoint(e),s=drag.start,r=imgCrop.rect;
  var rn=cropRatioN(),minW=cropMinW(),minH=cropMinH();
  if(drag.kind==="move"){
    r.x=clamp(s.x+(p.x-drag.px),0,1-s.w);
    r.y=clamp(s.y+(p.y-drag.py),0,1-s.h);
    r.w=s.w;r.h=s.h;
  }else if(drag.kind==="new"){
    var dx=p.x-drag.px,dy=p.y-drag.py;
    if(rn){
      var w=Math.max(Math.abs(dx),Math.abs(dy)*rn,minW,minH*rn);
      var maxW=dx>=0?1-drag.px:drag.px;
      var maxH=dy>=0?1-drag.py:drag.py;
      w=Math.min(w,maxW,maxH*rn);
      var h=w/rn;
      r.x=dx>=0?drag.px:drag.px-w;
      r.y=dy>=0?drag.py:drag.py-h;
      r.w=w;r.h=h;
    }else{
      r.x=Math.min(drag.px,p.x);r.y=Math.min(drag.py,p.y);
      r.w=Math.max(Math.abs(dx),minW);r.h=Math.max(Math.abs(dy),minH);
      if(r.x+r.w>1)r.x=1-r.w;
      if(r.y+r.h>1)r.y=1-r.h;
    }
  }else{
    var hnd=drag.h;
    var hasN=hnd.indexOf("n")>=0,hasS=hnd.indexOf("s")>=0;
    var hasW=hnd.indexOf("w")>=0,hasE=hnd.indexOf("e")>=0;
    if(!rn){
      var l=s.x,rr=s.x+s.w,t=s.y,bb=s.y+s.h;
      if(hasW)l=clamp(p.x,0,rr-minW);
      if(hasE)rr=clamp(p.x,l+minW,1);
      if(hasN)t=clamp(p.y,0,bb-minH);
      if(hasS)bb=clamp(p.y,t+minH,1);
      r.x=l;r.y=t;r.w=rr-l;r.h=bb-t;
    }else if((hasN||hasS)&&(hasW||hasE)){
      var ax=hasE?s.x:s.x+s.w, ay=hasS?s.y:s.y+s.h;
      var dirX=hasE?1:-1, dirY=hasS?1:-1;
      var maxW2=dirX>0?1-ax:ax, maxH2=dirY>0?1-ay:ay;
      var w2=Math.max(Math.abs(p.x-ax),Math.abs(p.y-ay)*rn,minW,minH*rn);
      w2=Math.min(w2,maxW2,maxH2*rn);
      var h2=w2/rn;
      r.x=dirX>0?ax:ax-w2;
      r.y=dirY>0?ay:ay-h2;
      r.w=w2;r.h=h2;
    }else if(hasE||hasW){
      var ax2=hasE?s.x:s.x+s.w, dirX2=hasE?1:-1;
      var cy=s.y+s.h/2;
      var w3=Math.max(Math.abs(p.x-ax2),minW,minH*rn);
      w3=Math.min(w3,dirX2>0?1-ax2:ax2,rn);
      var h3=w3/rn;
      r.x=dirX2>0?ax2:ax2-w3;
      r.y=clamp(cy-h3/2,0,1-h3);
      r.w=w3;r.h=h3;
    }else{
      var ay2=hasS?s.y:s.y+s.h, dirY2=hasS?1:-1;
      var cx2=s.x+s.w/2;
      var h4=Math.max(Math.abs(p.y-ay2),minH,minW/rn);
      h4=Math.min(h4,dirY2>0?1-ay2:ay2,1/rn);
      var w4=h4*rn;
      r.y=dirY2>0?ay2:ay2-h4;
      r.x=clamp(cx2-w4/2,0,1-w4);
      r.w=w4;r.h=h4;
    }
  }
  cropSyncBox();
  e.preventDefault();
});
["pointerup","pointercancel"].forEach(function(ev){
  $("cropOverlay").addEventListener(ev,function(){imgCrop.drag=null;});
});
$("cropOverlay").addEventListener("keydown",function(e){
  if(!imgCrop.active)return;
  var r=imgCrop.rect,step=e.shiftKey?0:0.01,used=true;
  var rn=cropRatioN();
  if(e.key==="ArrowLeft"){if(e.shiftKey)r.w=clamp(r.w-0.01,cropMinW(),1-r.x);else r.x=clamp(r.x-step,0,1-r.w);}
  else if(e.key==="ArrowRight"){if(e.shiftKey)r.w=clamp(r.w+0.01,cropMinW(),1-r.x);else r.x=clamp(r.x+step,0,1-r.w);}
  else if(e.key==="ArrowUp"){if(e.shiftKey)r.h=clamp(r.h-0.01,cropMinH(),1-r.y);else r.y=clamp(r.y-step,0,1-r.h);}
  else if(e.key==="ArrowDown"){if(e.shiftKey)r.h=clamp(r.h+0.01,cropMinH(),1-r.y);else r.y=clamp(r.y+step,0,1-r.h);}
  else if(e.key==="Enter"){cropApply();}
  else if(e.key==="Escape"){cropClose("Potong dibatalkan.");}
  else used=false;
  if(used){
    if(rn&&e.shiftKey){r.h=clamp(r.w/rn,cropMinH(),1-r.y);r.w=r.h*rn;}
    cropSyncBox();
    e.preventDefault();
  }
});
window.addEventListener("resize",function(){
  if(imgCrop.active)requestAnimationFrame(cropSyncOverlay);
});
if(window.ResizeObserver){
  new ResizeObserver(function(){
    if(imgCrop.active)requestAnimationFrame(cropSyncOverlay);
  }).observe($("imgCanvas"));
}
/* gambar baru: hasil potong lama tidak berlaku */
function cropForget(){
  imgEd.cropDims=null;
  imgCrop.stack=[];
  cropResetButtons();
}
$("imgInput").addEventListener("change",cropForget);
$("imgSampleBtn").addEventListener("click",function(){cropForget();drawImage();});
document.querySelectorAll("#tplGrid button").forEach(function(b){
  b.addEventListener("click",function(){cropForget();drawImage();});
});
/* ganti rasio desain / putar setelah potong */
document.querySelectorAll("#imgRatios button").forEach(function(b){
  b.addEventListener("click",function(){
    if(imgEd.cropDims){imgEd.cropDims=null;drawImage();}
  });
});
$("imgRotateBtn").addEventListener("click",function(){
  if(imgEd.cropDims){
    imgEd.cropDims=[imgEd.cropDims[1],imgEd.cropDims[0]];
    drawImage();
  }
});
/* saat potong aktif: aksi lain menutup kotak dulu / ditahan */
["imgUploadBtn","imgSampleBtn","imgRotateBtn","imgFlipHBtn","imgFlipVBtn"].forEach(function(id){
  $(id).addEventListener("click",function(){
    if(imgCrop.active)cropClose();
  },true);
});
document.querySelectorAll("#tplGrid button").forEach(function(b){
  b.addEventListener("click",function(){
    if(imgCrop.active)cropClose();
  },true);
});
document.addEventListener("click",function(e){
  if(!imgCrop.active)return;
  var t=e.target.closest?e.target.closest(
    "#imgExportBtn,#imgExportBtn2,#imgCover3000Btn,#topExport"):null;
  if(t){
    e.stopPropagation();e.preventDefault();
    imgStatus("Tekan Terapkan dulu, baru Export.");
  }
},true);
cropResetButtons();
