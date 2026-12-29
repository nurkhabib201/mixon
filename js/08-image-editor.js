"use strict";
/* ===== editor gambar ===== */
var imgEd={img:null,name:"",ratio:"1:1",rot:0,flipH:false,flipV:false,cropDims:null,
  stickers:[],sel:-1,bold:true,shadow:true};
var IMG_DIMS={"1:1":[1080,1080],"9:16":[1080,1920],"16:9":[1920,1080],"4:5":[1080,1350]};
var STICKER_COLORS=["#ffc46b","#ff4d7e","#19d3c5","#7c5cff","#ffffff","#2ee6a8"];
function imgFilter(scale){
  var warm=parseFloat($("fWarm").value)||0;
  var parts=[
    "brightness("+($("fBright").value)+"%)",
    "contrast("+($("fContrast").value)+"%)",
    "saturate("+($("fSaturate").value)+"%)",
    "grayscale("+($("fGray").value)+"%)"
  ];
  if(warm>0) parts.push("sepia("+(warm*0.55)+"%)");
  if(warm<0) parts.push("hue-rotate("+(warm*0.22)+"deg) saturate(108%)");
  var blur=(parseFloat($("fBlur").value)||0)*scale;
  if(blur>0) parts.push("blur("+blur+"px)");
  return parts.join(" ");
}
function drawSticker(g,st,w,h){
  var x=st.x/100*w, y=st.y/100*h, s=st.size/100*w;
  g.save(); g.fillStyle=st.color; g.strokeStyle=st.color;
  g.shadowColor="rgba(0,0,0,.35)"; g.shadowBlur=s*0.08; g.shadowOffsetY=s*0.03;
  if(st.type==="lingkaran"){
    g.beginPath(); g.arc(x,y,s/2,0,Math.PI*2); g.fill();
  }else if(st.type==="kotak"){
    var r=s*0.16;
    g.beginPath();
    g.roundRect?g.roundRect(x-s/2,y-s/2,s,s,r):g.rect(x-s/2,y-s/2,s,s);
    g.fill();
  }else if(st.type==="garis"){
    g.lineWidth=s*0.14; g.lineCap="round";
    g.beginPath(); g.moveTo(x-s/2,y); g.lineTo(x+s/2,y); g.stroke();
  }else if(st.type==="bintang"){
    g.beginPath();
    for(var i=0;i<10;i++){
      var ang=-Math.PI/2+i*Math.PI/5, rad=i%2?s*0.22:s*0.5;
      var px=x+Math.cos(ang)*rad, py=y+Math.sin(ang)*rad;
      if(i===0)g.moveTo(px,py); else g.lineTo(px,py);
    }
    g.closePath(); g.fill();
  }else if(st.type==="hati"){
    g.beginPath();
    g.moveTo(x,y+s*0.42);
    g.bezierCurveTo(x-s*0.62,y+s*0.05,x-s*0.42,y-s*0.5,x,y-s*0.16);
    g.bezierCurveTo(x+s*0.42,y-s*0.5,x+s*0.62,y+s*0.05,x,y+s*0.42);
    g.fill();
  }
  g.restore();
}
function drawImageTo(cv,w,h){
  cv.width=w; cv.height=h;
  var g=cv.getContext("2d"), scale=w/900;
  var grad=g.createLinearGradient(0,0,w,h);
  grad.addColorStop(0,"#241b52"); grad.addColorStop(1,"#0b3b4a");
  g.fillStyle=grad; g.fillRect(0,0,w,h);
  if(imgEd.img){
    var iw=imgEd.img.naturalWidth||imgEd.img.width;
    var ih=imgEd.img.naturalHeight||imgEd.img.height;
    var rotated=imgEd.rot%180!==0;
    var zoom=(parseFloat($("imgZoom").value)||100)/100;
    var fit=Math.max(w/(rotated?ih:iw),h/(rotated?iw:ih))*zoom;
    var dw=iw*fit, dh=ih*fit;
    g.save();
    g.filter=imgFilter(scale);
    g.translate(w/2+(parseFloat($("imgX").value)||0)/100*w,
                h/2+(parseFloat($("imgY").value)||0)/100*h);
    g.rotate(imgEd.rot*Math.PI/180);
    g.scale(imgEd.flipH?-1:1,imgEd.flipV?-1:1);
    g.drawImage(imgEd.img,-dw/2,-dh/2,dw,dh);
    g.restore();
    g.filter="none";
  }else{
    g.fillStyle="rgba(255,255,255,.75)";
    g.font="700 "+(34*scale)+"px 'Plus Jakarta Sans',sans-serif";
    g.textAlign="center";
    g.fillText("Upload gambar atau pakai contoh",w/2,h/2);
  }
  imgEd.stickers.forEach(function(st){drawSticker(g,st,w,h);});
  var text=($("imgText").value||"").trim();
  if(text){
    var fs=(parseFloat($("imgTextSize").value)||64)*scale;
    g.font=(imgEd.bold?"800 ":"600 ")+fs+"px 'Plus Jakarta Sans',sans-serif";
    g.textAlign="center"; g.fillStyle=$("imgTextColor").value;
    if(imgEd.shadow){
      g.shadowColor="rgba(0,0,0,.6)"; g.shadowBlur=16*scale; g.shadowOffsetY=4*scale;
    }
    var words=text.split(/\s+/), lines=[], line="";
    words.forEach(function(word){
      var test=line?line+" "+word:word;
      if(g.measureText(test).width>w*0.88&&line){lines.push(line);line=word;}
      else line=test;
    });
    if(line) lines.push(line);
    lines=lines.slice(0,3);
    var pos=$("imgTextPos").value;
    var startY=pos==="atas"?fs*1.4:(pos==="tengah"?h/2-(lines.length-1)*fs*0.6:h-fs*0.9-(lines.length-1)*fs*1.2);
    lines.forEach(function(l,i){g.fillText(l,w/2,startY+i*fs*1.2);});
    g.shadowBlur=0; g.shadowOffsetY=0;
  }
}
function syncImgLabels(){
  $("imgZoomVal").textContent=$("imgZoom").value+"%";
  $("fBrightVal").textContent=$("fBright").value+"%";
  $("fContrastVal").textContent=$("fContrastVal")?$("fContrast").value+"%":"";
  $("fSaturateVal").textContent=$("fSaturate").value+"%";
  $("fWarmVal").textContent=$("fWarm").value;
  $("fBlurVal").textContent=$("fBlur").value;
  $("fGrayVal").textContent=$("fGray").value+"%";
  $("imgTextSizeVal").textContent=$("imgTextSize").value;
  $("stickerSizeVal").textContent=$("stickerSize").value+"%";
}
function drawImage(){
  if(window.__imgCrop&&window.__imgCrop.active){window.__imgCrop.drawPreview();return;}
  var dims=imgEd.cropDims||IMG_DIMS[imgEd.ratio]||IMG_DIMS["1:1"];
  var pw=900, ph=Math.round(900*dims[1]/dims[0]);
  if(ph>1200){ph=1200;pw=Math.round(1200*dims[0]/dims[1]);}
  var cv=$("imgCanvas");
  drawImageTo(cv,pw,ph);
  syncImgLabels();
}
function imgStatus(msg){$("imgStatus").textContent=msg;}
function makeSampleImage(){
  var cv=document.createElement("canvas"); cv.width=1400; cv.height=1400;
  var g=cv.getContext("2d");
  var sky=g.createLinearGradient(0,0,0,1400);
  sky.addColorStop(0,"#2b1b69"); sky.addColorStop(.55,"#b83a6e"); sky.addColorStop(1,"#ff9a5c");
  g.fillStyle=sky; g.fillRect(0,0,1400,1400);
  g.fillStyle="#ffd98a";
  g.beginPath(); g.arc(700,760,230,0,Math.PI*2); g.fill();
  g.fillStyle="#241b52";
  g.beginPath(); g.moveTo(0,1400); g.lineTo(0,980); g.lineTo(420,720);
  g.lineTo(760,1020); g.lineTo(1050,800); g.lineTo(1400,1060); g.lineTo(1400,1400);
  g.closePath(); g.fill();
  g.fillStyle="#171233";
  g.beginPath(); g.moveTo(0,1400); g.lineTo(0,1180); g.lineTo(520,950);
  g.lineTo(980,1220); g.lineTo(1400,1040); g.lineTo(1400,1400); g.closePath(); g.fill();
  g.fillStyle="rgba(255,255,255,.9)";
  for(var i=0;i<90;i++){
    g.globalAlpha=0.35+((i*37)%60)/100;
    g.beginPath(); g.arc((i*173)%1400,(i*211)%620,2.4,0,Math.PI*2); g.fill();
  }
  g.globalAlpha=1;
  imgEd.img=cv; imgEd.name="contoh";
  if(!$("imgText").value.trim()) $("imgText").value="Senja di Kota";
  drawImage();
  imgStatus("Gambar contoh siap. Coba filter, teks, stiker, lalu Export.");
}
function exportImageDims(w,h,label){
  if(!imgEd.img){imgStatus("Upload gambar atau pakai contoh dulu.");return;}
  var cv=document.createElement("canvas");
  drawImageTo(cv,w,h);
  var type=$("imgFormat").value;
  var ext=type==="image/png"?"png":"jpg";
  cv.toBlob(function(blob){
    if(!blob){$("imgExportStatus").textContent="Export gagal di browser ini.";return;}
    var base=(imgEd.name||"gambar").replace(/\.[^.]+$/,"").replace(/[\\/:*?"<>|]/g,"")||"gambar";
    download(blob,base+"-"+label+"."+ext);
    $("imgExportStatus").textContent="Diunduh "+w+"\u00d7"+h+" "+ext.toUpperCase()+" \u2713";
    imgStatus("Export selesai: "+w+"\u00d7"+h+".");
  },type,0.92);
}
function exportImage(){
  if(imgEd.cropDims){
    exportImageDims(imgEd.cropDims[0],imgEd.cropDims[1],"potong");
    return;
  }
  var dims=IMG_DIMS[imgEd.ratio]||IMG_DIMS["1:1"];
  exportImageDims(dims[0],dims[1],imgEd.ratio.replace(":","x"));
}
var IMG_PRESETS={
  normal:{fBright:100,fContrast:100,fSaturate:100,fWarm:0,fBlur:0,fGray:0},
  cerah:{fBright:118,fContrast:104,fSaturate:112,fWarm:0,fBlur:0,fGray:0},
  hangat:{fBright:106,fContrast:102,fSaturate:114,fWarm:55,fBlur:0,fGray:0},
  dingin:{fBright:104,fContrast:104,fSaturate:104,fWarm:-55,fBlur:0,fGray:0},
  vivid:{fBright:108,fContrast:116,fSaturate:165,fWarm:10,fBlur:0,fGray:0},
  mono:{fBright:104,fContrast:112,fSaturate:100,fWarm:0,fBlur:0,fGray:100}
};
function bindImageEditor(){
  $("imgUploadBtn").addEventListener("click",function(){$("imgInput").click();});
  $("imgSampleBtn").addEventListener("click",makeSampleImage);
  $("imgToolsBtn").addEventListener("click",function(){showPanel("panelGambar");});
  $("imgExportBtn").addEventListener("click",exportImage);
  $("imgExportBtn2").addEventListener("click",exportImage);
  $("imgCover3000Btn").addEventListener("click",function(){
    exportImageDims(3000,3000,"cover-3000");
  });
  $("imgInput").addEventListener("change",function(){
    var file=this.files[0]; this.value="";
    if(!file) return;
    var url=URL.createObjectURL(file), img=new Image();
    img.onload=function(){
      imgEd.img=img; imgEd.name=file.name;
      imgEd.rot=0; imgEd.flipH=false; imgEd.flipV=false;
      $("imgFlipHBtn").setAttribute("aria-pressed","false");
      $("imgFlipVBtn").setAttribute("aria-pressed","false");
      drawImage();
      imgStatus(file.name+" \u00b7 "+img.naturalWidth+"\u00d7"+img.naturalHeight);
    };
    img.onerror=function(){imgStatus("Gambar tidak terbaca. Coba JPG/PNG.");};
    img.src=url;
  });
  document.querySelectorAll("#imgRatios button").forEach(function(b){
    b.addEventListener("click",function(){
      imgEd.ratio=b.dataset.ratio;
      document.querySelectorAll("#imgRatios button").forEach(function(x){
        x.setAttribute("aria-pressed",x===b?"true":"false");
      });
      drawImage();
    });
  });
  $("imgRotateBtn").addEventListener("click",function(){
    imgEd.rot=(imgEd.rot+90)%360; drawImage();
  });
  $("imgFlipHBtn").addEventListener("click",function(){
    imgEd.flipH=!imgEd.flipH; this.setAttribute("aria-pressed",imgEd.flipH); drawImage();
  });
  $("imgFlipVBtn").addEventListener("click",function(){
    imgEd.flipV=!imgEd.flipV; this.setAttribute("aria-pressed",imgEd.flipV); drawImage();
  });
  ["imgZoom","imgX","imgY","fBright","fContrast","fSaturate","fWarm","fBlur","fGray",
   "imgText","imgTextPos","imgTextColor","imgTextSize"].forEach(function(id){
    $(id).addEventListener("input",drawImage);
    $(id).addEventListener("change",drawImage);
  });
  document.querySelectorAll("[data-imgpreset]").forEach(function(b){
    b.addEventListener("click",function(){
      var p=IMG_PRESETS[b.dataset.imgpreset]; if(!p) return;
      Object.keys(p).forEach(function(id){$(id).value=p[id];});
      drawImage();
    });
  });
  $("imgTextBold").addEventListener("click",function(){
    imgEd.bold=!imgEd.bold; this.setAttribute("aria-pressed",imgEd.bold); drawImage();
  });
  $("imgTextShadow").addEventListener("click",function(){
    imgEd.shadow=!imgEd.shadow; this.setAttribute("aria-pressed",imgEd.shadow); drawImage();
  });
  document.querySelectorAll("[data-sticker]").forEach(function(b){
    b.addEventListener("click",function(){
      var st={type:b.dataset.sticker,x:50,y:38,size:parseFloat($("stickerSize").value)||18,
        color:STICKER_COLORS[imgEd.stickers.length%STICKER_COLORS.length]};
      imgEd.stickers.push(st); imgEd.sel=imgEd.stickers.length-1;
      drawImage();
      imgStatus("Stiker ditambah. Seret untuk menggeser.");
    });
  });
  $("stickerSize").addEventListener("input",function(){
    var st=imgEd.stickers[imgEd.sel];
    if(st) st.size=parseFloat(this.value)||18;
    drawImage();
  });
  $("stickerColorBtn").addEventListener("click",function(){
    var st=imgEd.stickers[imgEd.sel];
    if(!st){imgStatus("Pilih stiker dulu (klik di kanvas).");return;}
    var i=STICKER_COLORS.indexOf(st.color);
    st.color=STICKER_COLORS[(i+1)%STICKER_COLORS.length];
    drawImage();
  });
  $("stickerDelBtn").addEventListener("click",function(){
    if(imgEd.sel<0||!imgEd.stickers[imgEd.sel]){
      imgStatus("Pilih stiker dulu (klik di kanvas).");return;
    }
    imgEd.stickers.splice(imgEd.sel,1); imgEd.sel=-1; drawImage();
  });
  var cv=$("imgCanvas"), drag=null;
  function canvasPos(e){
    var r=cv.getBoundingClientRect();
    return{x:(e.clientX-r.left)/r.width*100,y:(e.clientY-r.top)/r.height*100};
  }
  cv.addEventListener("pointerdown",function(e){
    var p=canvasPos(e);
    var hit=-1;
    for(var i=imgEd.stickers.length-1;i>=0;i--){
      var st=imgEd.stickers[i];
      var dx=(p.x-st.x), dy=(p.y-st.y)*(cv.width/cv.height);
      if(Math.sqrt(dx*dx+dy*dy)<st.size*0.62){hit=i;break;}
    }
    if(hit>=0){
      imgEd.sel=hit;
      $("stickerSize").value=imgEd.stickers[hit].size;
      drag={kind:"sticker",dx:p.x-imgEd.stickers[hit].x,dy:p.y-imgEd.stickers[hit].y};
    }else{
      drag={kind:"image",x:p.x,y:p.y,
        ox:parseFloat($("imgX").value)||0,oy:parseFloat($("imgY").value)||0};
    }
    cv.setPointerCapture(e.pointerId);
    drawImage();
    e.preventDefault();
  });
  cv.addEventListener("pointermove",function(e){
    if(!drag) return;
    var p=canvasPos(e);
    if(drag.kind==="sticker"){
      var st=imgEd.stickers[imgEd.sel]; if(!st) return;
      st.x=clamp(p.x-drag.dx,0,100); st.y=clamp(p.y-drag.dy,0,100);
    }else{
      $("imgX").value=clamp(drag.ox+(p.x-drag.x),-50,50);
      $("imgY").value=clamp(drag.oy+(p.y-drag.y),-50,50);
    }
    drawImage();
  });
  ["pointerup","pointercancel"].forEach(function(ev){
    cv.addEventListener(ev,function(){drag=null;});
  });
  drawImage();
}
bindImageEditor();
