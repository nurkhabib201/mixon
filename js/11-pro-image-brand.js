"use strict";
/* ===== Fitur Pro lokal: gambar, brand, jadwal, tulis cepat ===== */
var pro={bgOn:false,tpl:null,vidBgOn:false,vidExtra:"",caps:[],capRec:null,
  brand:{c1:"#7c5cff",c2:"#19d3c5",font:"'Plus Jakarta Sans',sans-serif",
    logoImg:null,logoData:"",applied:false},
  sched:[],gateGain:null,analyser:null,comp:null,normGain:null,normOn:false};
function lerp(a,b,p){return a+(b-a)*p;}
function hexRgb(hex){
  var m=/^#?([0-9a-f]{6})$/i.exec(hex||"");
  if(!m) return{r:0,g:177,b:64};
  var n=parseInt(m[1],16);
  return{r:(n>>16)&255,g:(n>>8)&255,b:n&255};
}
function rgbHex(r,g,b){
  function h(v){return ("0"+Math.round(clamp(v,0,255)).toString(16)).slice(-2);}
  return "#"+h(r)+h(g)+h(b);
}
function keyOutCanvas(cv,rgb,tol){
  var g=cv.getContext("2d");
  var img;
  try{img=g.getImageData(0,0,cv.width,cv.height);}catch(e){return false;}
  var d=img.data, feather=42;
  for(var i=0;i<d.length;i+=4){
    var dr=d[i]-rgb.r, dg=d[i+1]-rgb.g, db=d[i+2]-rgb.b;
    var dist=Math.sqrt(dr*dr+dg*dg+db*db);
    if(dist<tol+feather){
      var a=clamp((dist-tol)/feather,0,1);
      d[i+3]=Math.round(d[i+3]*a);
    }
  }
  g.putImageData(img,0,0);
  return true;
}
function drawChecker(g,w,h){
  var s=Math.max(14,Math.round(w/36));
  g.fillStyle="#e8e8f2"; g.fillRect(0,0,w,h);
  g.fillStyle="#b9b9cc";
  for(var y=0;y<h;y+=s)for(var x=0;x<w;x+=s){
    if(((x+y)/s)%2===0) g.fillRect(x,y,s,s);
  }
}
function wrapLines(g,text,maxW,maxLines){
  var words=String(text).split(/\s+/).filter(Boolean),lines=[],line="";
  words.forEach(function(word){
    var test=line?line+" "+word:word;
    if(g.measureText(test).width>maxW&&line){lines.push(line);line=word;}
    else line=test;
  });
  if(line)lines.push(line);
  return lines.slice(0,maxLines||3);
}
function drawProImgText(g,w,h,text){
  text=(text||"").trim(); if(!text)return;
  var scale=w/900;
  var fs=(parseFloat($("imgTextSize").value)||64)*scale;
  g.font=(imgEd.bold?"800 ":"600 ")+fs+"px "+$("imgFont").value;
  g.textAlign="center"; g.fillStyle=$("imgTextColor").value;
  if(imgEd.shadow){
    g.shadowColor="rgba(0,0,0,.6)"; g.shadowBlur=16*scale; g.shadowOffsetY=4*scale;
  }
  var lines=wrapLines(g,text,w*0.88,3);
  var pos=$("imgTextPos").value;
  var startY=pos==="atas"?fs*1.4:(pos==="tengah"?h/2-(lines.length-1)*fs*0.6
    :h-fs*0.9-(lines.length-1)*fs*1.2);
  lines.forEach(function(l,i){g.fillText(l,w/2,startY+i*fs*1.2);});
  g.shadowBlur=0; g.shadowOffsetY=0;
}
function drawBrandLogo(g,w,h){
  var img=pro.brand.logoImg;
  if(!pro.brand.applied||!img)return;
  var iw=img.naturalWidth||img.width, ih=img.naturalHeight||img.height;
  if(!iw||!ih)return;
  var lw=w*0.17, lh=lw*ih/iw, pad=w*0.035;
  g.save();
  g.shadowColor="rgba(0,0,0,.35)"; g.shadowBlur=w*0.012;
  g.drawImage(img,w-pad-lw,pad,lw,lh);
  g.restore();
}
var _drawImageTo=drawImageTo;
drawImageTo=function(cv,w,h){
  var savedText=$("imgText").value, savedStickers=imgEd.stickers;
  $("imgText").value=""; imgEd.stickers=[];
  var tmp=document.createElement("canvas");
  if(pro.bgOn&&imgEd.img){
    tmp.width=w; tmp.height=h;
    var tg=tmp.getContext("2d");
    var iw=imgEd.img.naturalWidth||imgEd.img.width;
    var ih=imgEd.img.naturalHeight||imgEd.img.height;
    var rotated=imgEd.rot%180!==0;
    var zoom=(parseFloat($("imgZoom").value)||100)/100;
    var fit=Math.max(w/(rotated?ih:iw),h/(rotated?iw:ih))*zoom;
    tg.save();
    tg.filter=imgFilter(w/900);
    tg.translate(w/2+(parseFloat($("imgX").value)||0)/100*w,
                 h/2+(parseFloat($("imgY").value)||0)/100*h);
    tg.rotate(imgEd.rot*Math.PI/180);
    tg.scale(imgEd.flipH?-1:1,imgEd.flipV?-1:1);
    tg.drawImage(imgEd.img,-iw*fit/2,-ih*fit/2,iw*fit,ih*fit);
    tg.restore(); tg.filter="none";
    keyOutCanvas(tmp,hexRgb($("bgColor").value),
      parseFloat($("bgTol").value)||32);
  }else{
    _drawImageTo(tmp,w,h);
  }
  $("imgText").value=savedText; imgEd.stickers=savedStickers;
  cv.width=w; cv.height=h;
  var g=cv.getContext("2d");
  if(pro.bgOn&&cv.id==="imgCanvas") drawChecker(g,w,h);
  g.drawImage(tmp,0,0);
  savedStickers.forEach(function(st){drawSticker(g,st,w,h);});
  drawProImgText(g,w,h,savedText);
  drawBrandLogo(g,w,h);
};
/* cover ikut Brand Kit */
var _drawCoverTo=drawCoverTo;
drawCoverTo=function(cv,size){
  if(pro.brand.applied&&!coverImg){
    var g=cv.getContext("2d"), u=size/600;
    var grad=g.createLinearGradient(0,0,size,size);
    grad.addColorStop(0,pro.brand.c1); grad.addColorStop(1,pro.brand.c2);
    g.fillStyle=grad; g.fillRect(0,0,size,size);
    g.globalAlpha=.28; g.fillStyle="#ffffff";
    [[470,120,150],[90,470,110],[520,500,70]].forEach(function(c){
      g.beginPath(); g.arc(c[0]*u,c[1]*u,c[2]*u,0,Math.PI*2); g.fill();
    });
    g.globalAlpha=1;
    var title=($("coverTitle").value||"").trim()||($("metaTitle").value||"").trim();
    var artist=($("coverArtist").value||"").trim()||($("metaArtist").value||"").trim();
    g.textAlign="center"; g.fillStyle="#ffffff";
    g.shadowColor="rgba(0,0,0,.5)"; g.shadowBlur=16*u; g.shadowOffsetY=4*u;
    if(title){
      var fs=64*u;
      g.font="800 "+fs+"px "+pro.brand.font;
      while(g.measureText(title).width>size*0.86&&fs>20*u){
        fs-=4*u; g.font="800 "+fs+"px "+pro.brand.font;
      }
      g.fillText(title,size/2,size-118*u);
    }
    if(artist){
      g.font="600 "+(34*u)+"px "+pro.brand.font;
      g.fillText(artist,size/2,size-64*u);
    }
    g.shadowBlur=0; g.shadowOffsetY=0;
    drawBrandLogo(g,size,size);
    return;
  }
  _drawCoverTo(cv,size);
  if(pro.brand.applied){
    var g2=cv.getContext("2d");
    g2.fillStyle=pro.brand.c2;
    g2.fillRect(0,size-Math.max(4,size*0.012),size,Math.max(4,size*0.012));
    drawBrandLogo(g2,size,size);
  }
};
/* ----- template bawaan ----- */
var TEMPLATES={
  cover:{ratio:"1:1",text:"Judul Lagu",pos:"bawah",size:76,pattern:"lingkaran",
    stickers:[{type:"bintang",x:50,y:30,size:20}]},
  poster:{ratio:"4:5",text:"PROMO SPESIAL",pos:"tengah",size:84,pattern:"garis",
    stickers:[{type:"lingkaran",x:82,y:16,size:16}]},
  feed:{ratio:"1:1",text:"Konten Baru",pos:"tengah",size:72,pattern:"titik",
    stickers:[{type:"hati",x:50,y:26,size:16}]},
  story:{ratio:"9:16",text:"Dengarkan Sekarang",pos:"bawah",size:68,pattern:"gelombang",
    stickers:[{type:"bintang",x:50,y:24,size:18}]},
  presentasi:{ratio:"16:9",text:"Judul Presentasi",pos:"tengah",size:64,pattern:"kotak",
    stickers:[{type:"garis",x:50,y:66,size:26}]},
  polos:{ratio:null,text:"",pos:"bawah",size:64,pattern:"lingkaran",stickers:[]}
};
function makeTemplateCanvas(tpl,ratio){
  var dims=IMG_DIMS[ratio]||IMG_DIMS["1:1"];
  var scale=Math.min(1,1400/Math.max(dims[0],dims[1]));
  var w=Math.round(dims[0]*scale), h=Math.round(dims[1]*scale);
  var cv=document.createElement("canvas"); cv.width=w; cv.height=h;
  var g=cv.getContext("2d");
  var c1=pro.brand.applied?pro.brand.c1:"#3b2a8f";
  var c2=pro.brand.applied?pro.brand.c2:"#0b8f83";
  var grad=g.createLinearGradient(0,0,w,h);
  grad.addColorStop(0,c1); grad.addColorStop(.55,"#1756b8"); grad.addColorStop(1,c2);
  g.fillStyle=grad; g.fillRect(0,0,w,h);
  g.fillStyle="rgba(255,255,255,.16)"; g.strokeStyle="rgba(255,255,255,.22)";
  var i,x,y;
  if(tpl.pattern==="lingkaran"){
    [[.82,.16,.30],[.12,.84,.24],[.9,.88,.14]].forEach(function(c){
      g.beginPath(); g.arc(w*c[0],h*c[1],Math.min(w,h)*c[2],0,Math.PI*2); g.fill();
    });
  }else if(tpl.pattern==="garis"){
    g.lineWidth=Math.max(6,w*0.012);
    for(i=-4;i<14;i++){
      g.beginPath(); g.moveTo(i*w/8,h); g.lineTo(i*w/8+w*0.45,0); g.stroke();
    }
  }else if(tpl.pattern==="titik"){
    for(y=0;y<12;y++)for(x=0;x<12;x++){
      g.beginPath(); g.arc((x+.5)*w/12,(y+.5)*h/12,Math.min(w,h)*0.012,0,Math.PI*2); g.fill();
    }
  }else if(tpl.pattern==="gelombang"){
    g.lineWidth=Math.max(5,w*0.01);
    for(i=0;i<6;i++){
      g.beginPath();
      for(x=0;x<=w;x+=16){
        var yy=h*(0.14+i*0.13)+Math.sin(x/w*Math.PI*3+i)*h*0.025;
        if(x===0)g.moveTo(x,yy); else g.lineTo(x,yy);
      }
      g.stroke();
    }
  }else{
    g.lineWidth=2;
    for(x=0;x<=w;x+=w/10){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke();}
    for(y=0;y<=h;y+=h/10){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();}
  }
  var shade=g.createLinearGradient(0,h*0.5,0,h);
  shade.addColorStop(0,"rgba(0,0,0,0)"); shade.addColorStop(1,"rgba(0,0,0,.45)");
  g.fillStyle=shade; g.fillRect(0,0,w,h);
  return cv;
}
function applyTemplate(key){
  var tpl=TEMPLATES[key]; if(!tpl)return;
  pro.tpl=key; pro.bgOn=false;
  $("bgRemoveBtn").setAttribute("aria-pressed","false");
  if(tpl.ratio){
    imgEd.ratio=tpl.ratio;
    document.querySelectorAll("#imgRatios button").forEach(function(b){
      b.setAttribute("aria-pressed",b.dataset.ratio===tpl.ratio?"true":"false");
    });
  }
  imgEd.img=makeTemplateCanvas(tpl,imgEd.ratio);
  imgEd.name="template-"+key;
  imgEd.rot=0; imgEd.flipH=false; imgEd.flipV=false;
  $("imgFlipHBtn").setAttribute("aria-pressed","false");
  $("imgFlipVBtn").setAttribute("aria-pressed","false");
  $("imgZoom").value=100; $("imgX").value=0; $("imgY").value=0;
  Object.keys(IMG_PRESETS.normal).forEach(function(id){
    $(id).value=IMG_PRESETS.normal[id];
  });
  var title=($("metaTitle").value||"").trim();
  if(key==="cover"&&title) $("imgText").value=title;
  else if(tpl.text) $("imgText").value=tpl.text;
  $("imgTextPos").value=tpl.pos;
  $("imgTextSize").value=tpl.size;
  ensureBrandColorOption("#ffffff");
  $("imgTextColor").value="#ffffff";
  imgEd.stickers=tpl.stickers.map(function(s,i){
    return{type:s.type,x:s.x,y:s.y,size:s.size,
      color:pro.brand.applied?pro.brand.c2:STICKER_COLORS[i%STICKER_COLORS.length]};
  });
  imgEd.sel=imgEd.stickers.length?0:-1;
  drawImage();
  imgStatus("Template siap. Ubah teks, warna, stiker, lalu Export.");
}
document.querySelectorAll("#tplGrid button").forEach(function(b){
  b.addEventListener("click",function(){applyTemplate(b.dataset.tpl);});
});
$("imgFont").addEventListener("change",drawImage);
$("imgInput").addEventListener("change",function(){pro.tpl=null;});
$("imgSampleBtn").addEventListener("click",function(){pro.tpl=null;});
/* ----- hapus latar gambar ----- */
function bgStatus(m){$("bgStatus").textContent=m;}
$("bgTol").addEventListener("input",function(){
  $("bgTolVal").textContent=this.value;
  if(pro.bgOn)drawImage();
});
$("bgColor").addEventListener("input",function(){if(pro.bgOn)drawImage();});
$("bgPickBtn").addEventListener("click",function(){
  if(!imgEd.img){bgStatus("Upload gambar / pakai template dulu.");return;}
  var iw=imgEd.img.naturalWidth||imgEd.img.width;
  var ih=imgEd.img.naturalHeight||imgEd.img.height;
  var cv=document.createElement("canvas"); cv.width=iw; cv.height=ih;
  var g=cv.getContext("2d"); g.drawImage(imgEd.img,0,0);
  try{
    var pts=[[2,2],[iw-3,2],[2,ih-3],[iw-3,ih-3]],r=0,gg=0,b=0;
    pts.forEach(function(p){
      var d=g.getImageData(clamp(p[0],0,iw-1),clamp(p[1],0,ih-1),1,1).data;
      r+=d[0]; gg+=d[1]; b+=d[2];
    });
    $("bgColor").value=rgbHex(r/4,gg/4,b/4);
    bgStatus("Warna pojok diambil. Nyalakan Hapus latar.");
    if(pro.bgOn)drawImage();
  }catch(e){bgStatus("Warna tidak terbaca. Pilih manual.");}
});
$("bgRemoveBtn").addEventListener("click",function(){
  if(!imgEd.img){bgStatus("Upload gambar dulu.");return;}
  pro.bgOn=!pro.bgOn;
  this.setAttribute("aria-pressed",pro.bgOn?"true":"false");
  this.textContent=pro.bgOn?"Latar dihapus ✓":"Hapus latar";
  drawImage();
  bgStatus(pro.bgOn?"Pratinjau kotak = transparan. Atur toleransi bila perlu."
    :"Latar dikembalikan.");
});
$("bgExportBtn").addEventListener("click",function(){
  if(!imgEd.img){bgStatus("Upload gambar dulu.");return;}
  if(!pro.bgOn)$("bgRemoveBtn").click();
  $("imgFormat").value="image/png";
  exportImage();
  bgStatus("PNG transparan diunduh.");
});
/* ----- ubah ukuran ----- */
function resizeExport(w,h){
  if(!imgEd.img){
    $("resizeStatus").textContent="Upload gambar / pakai template dulu.";
    imgStatus("Upload gambar / pakai template dulu.");
    return;
  }
  exportImageDims(w,h,w+"x"+h);
  $("resizeStatus").textContent="Export "+w+"×"+h+"…";
}
document.querySelectorAll("#resizeRow button").forEach(function(b){
  b.addEventListener("click",function(){
    var p=b.dataset.resize.split("x");
    resizeExport(parseInt(p[0],10),parseInt(p[1],10));
  });
});
$("resizeAllBtn").addEventListener("click",function(){
  if(!imgEd.img){$("resizeStatus").textContent="Upload gambar / pakai template dulu.";return;}
  var sizes=[[1080,1080],[1080,1350],[1080,1920],[1920,1080],[3000,3000]];
  $("resizeStatus").textContent="Mengunduh 5 ukuran… izinkan unduhan ganda bila ditanya browser.";
  sizes.forEach(function(s,i){
    setTimeout(function(){exportImageDims(s[0],s[1],s[0]+"x"+s[1]);},i*800);
  });
});
/* ----- tulis cepat ----- */
function writeGenerate(){
  var kw=($("writeKeyword").value||"").trim()||"lagu baru";
  var style=$("writeStyle").value;
  var words=kw.toLowerCase().replace(/[^a-z0-9\s]/g,"").split(/\s+/).filter(Boolean);
  var tags=words.map(function(w){return "#"+w;}).join(" ");
  var base="#musikindonesia #lagubaru #fyp #reels";
  var cap=kw.charAt(0).toUpperCase()+kw.slice(1);
  var out="";
  if(style==="promo"){
    out="Judul:\n"+cap+" — Sudah Rilis!\n"+cap.toUpperCase()+" | Dengarkan Sekarang\n\n"+
      "Caption:\n"+cap+" akhirnya rilis. Dengarkan sampai habis, simpan, dan bagikan ke temanmu.\n\n"+
      "Hashtag:\n"+tags+" "+base;
  }else if(style==="santai"){
    out="Judul:\n"+cap+", santai dulu\nLagi pengin "+kw+"? Ini buat kamu\n\n"+
      "Caption:\nTeman santai hari ini: "+kw+". Kamu tim dengar sekali atau diulang terus?\n\n"+
      "Hashtag:\n"+tags+" #santai "+base;
  }else if(style==="sedih"){
    out="Judul:\n"+cap+" yang Tak Selesai\nUntuk yang masih menyimpan "+kw+"\n\n"+
      "Caption:\nKadang "+kw+" cuma bisa didengarkan, bukan dilupakan. Bagian mana yang paling kena?\n\n"+
      "Hashtag:\n"+tags+" #galau #lagusedih "+base;
  }else if(style==="semangat"){
    out="Judul:\n"+cap+" — Gas Terus!\n"+cap+" untuk Hari yang Berat\n\n"+
      "Caption:\nPutar "+kw+", tarik napas, lanjut lagi. Kamu lebih kuat dari kemarin.\n\n"+
      "Hashtag:\n"+tags+" #semangat #motivasi "+base;
  }else{
    out="Judul:\nBelajar dari "+cap+"\n"+cap+": yang Perlu Kamu Tahu\n\n"+
      "Caption:\nTiga hal penting soal "+kw+" yang sering dilewatkan. Simpan biar tidak lupa.\n\n"+
      "Hashtag:\n"+tags+" #edukasi #belajar "+base;
  }
  $("writeOut").value=out;
  $("writeStatus").textContent="Siap. Edit seperlunya, lalu Copy.";
}
$("writeGenBtn").addEventListener("click",writeGenerate);
$("writeCopyBtn").addEventListener("click",function(){
  var out=$("writeOut");
  if(!out.value.trim()){writeGenerate();}
  function done(){$("writeStatus").textContent="Tersalin ✓";}
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(out.value).then(done).catch(function(){
      out.select(); document.execCommand("copy"); done();
    });
  }else{out.select(); document.execCommand("copy"); done();}
});
/* ----- Brand Kit ----- */
function ensureBrandColorOption(val){
  var sel=$("imgTextColor"), found=false;
  Array.prototype.forEach.call(sel.options,function(o){
    if(o.value===val)found=true;
  });
  if(!found){
    var o=document.createElement("option");
    o.value=val; o.textContent="Warna brand"; o.id="brandColorOpt";
    sel.appendChild(o);
  }
}
function brandSave(silent){
  pro.brand.c1=$("brandColor1").value;
  pro.brand.c2=$("brandColor2").value;
  pro.brand.font=$("brandFont").value;
  try{
    localStorage.setItem("mixon.brand.v1",JSON.stringify({
      c1:pro.brand.c1,c2:pro.brand.c2,font:pro.brand.font,
      logoData:pro.brand.logoData}));
  }catch(e){
    if(!silent)$("brandStatus").textContent="Logo terlalu besar untuk disimpan. Kecilkan dulu.";
    return;
  }
  if(!silent)$("brandStatus").textContent="Brand Kit tersimpan di browser ini ✓";
}
function brandApply(){
  brandSave(true);
  pro.brand.applied=true;
  $("imgFont").value=pro.brand.font;
  ensureBrandColorOption(pro.brand.c1);
  $("imgTextColor").value=pro.brand.c1;
  imgEd.stickers.forEach(function(st){st.color=pro.brand.c2;});
  if(pro.tpl&&TEMPLATES[pro.tpl]){
    var keepText=$("imgText").value;
    applyTemplate(pro.tpl);
    if(keepText.trim())$("imgText").value=keepText;
    $("imgFont").value=pro.brand.font;
    ensureBrandColorOption(pro.brand.c1);
    $("imgTextColor").value=pro.brand.c1;
  }
  drawImage(); drawCover();
  $("brandStatus").textContent="Brand diterapkan ke desain & cover ✓";
}
$("brandSaveBtn").addEventListener("click",function(){brandSave(false);});
$("brandApplyBtn").addEventListener("click",brandApply);
$("brandLogoBtn").addEventListener("click",function(){$("brandLogoInput").click();});
$("brandLogoDelBtn").addEventListener("click",function(){
  pro.brand.logoImg=null; pro.brand.logoData="";
  brandSave(true); drawImage(); drawCover();
  $("brandStatus").textContent="Logo dihapus.";
});
$("brandLogoInput").addEventListener("change",function(){
  var file=this.files[0]; this.value="";
  if(!file)return;
  var url=URL.createObjectURL(file), img=new Image();
  img.onload=function(){
    var scale=Math.min(1,512/Math.max(img.naturalWidth,img.naturalHeight));
    var cv=document.createElement("canvas");
    cv.width=Math.max(1,Math.round(img.naturalWidth*scale));
    cv.height=Math.max(1,Math.round(img.naturalHeight*scale));
    cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height);
    pro.brand.logoData=cv.toDataURL("image/png");
    pro.brand.logoImg=cv;
    URL.revokeObjectURL(url);
    brandApply();
    $("brandStatus").textContent="Logo terpasang & tersimpan ✓";
  };
  img.onerror=function(){$("brandStatus").textContent="Logo tidak terbaca. Coba PNG/JPG.";};
  img.src=url;
});
(function loadBrand(){
  try{
    var b=JSON.parse(localStorage.getItem("mixon.brand.v1")||"null");
    if(!b)return;
    pro.brand.c1=b.c1||pro.brand.c1;
    pro.brand.c2=b.c2||pro.brand.c2;
    pro.brand.font=b.font||pro.brand.font;
    pro.brand.logoData=b.logoData||"";
    $("brandColor1").value=pro.brand.c1;
    $("brandColor2").value=pro.brand.c2;
    $("brandFont").value=pro.brand.font;
    if(pro.brand.logoData){
      var img=new Image();
      img.onload=function(){pro.brand.logoImg=img;};
      img.src=pro.brand.logoData;
    }
  }catch(e){}
})();
/* ----- jadwal posting ----- */
function schedSave(){
  try{localStorage.setItem("mixon.sched.v1",JSON.stringify(pro.sched));}catch(e){}
}
function schedRender(){
  var list=$("schedList");
  if(!pro.sched.length){
    list.innerHTML='<p class="empty-note">Belum ada jadwal.</p>';
    return;
  }
  var sorted=pro.sched.slice().sort(function(a,b){
    return a.when<b.when?-1:1;
  });
  list.innerHTML=sorted.map(function(s){
    var d=new Date(s.when);
    var label=isNaN(d)?s.when:d.toLocaleString("id-ID",
      {weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
    return '<div class="sched-item"><span class="grow"><strong>'+
      escapeHtml(s.title)+'</strong><small>'+escapeHtml(label)+
      " · "+escapeHtml(s.platform)+'</small></span>'+
      '<button type="button" data-sched-del="'+s.id+'" aria-label="Hapus jadwal">✕</button></div>';
  }).join("");
}
$("schedList").addEventListener("click",function(e){
  var id=e.target.getAttribute&&e.target.getAttribute("data-sched-del");
  if(!id)return;
  pro.sched=pro.sched.filter(function(s){return String(s.id)!==id;});
  schedSave(); schedRender();
});
$("schedAddBtn").addEventListener("click",function(){
  var title=$("schedTitle").value.trim();
  var when=$("schedWhen").value;
  if(!title||!when){
    $("schedStatus").textContent="Isi judul & tanggal dulu.";
    return;
  }
  pro.sched.push({id:Date.now(),title:title,when:when,
    platform:$("schedPlatform").value});
  schedSave(); schedRender();
  $("schedTitle").value="";
  $("schedStatus").textContent="Jadwal ditambah ✓";
});
function icsDate(d){
  function p(n){return ("0"+n).slice(-2);}
  return d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+"T"+
    p(d.getHours())+p(d.getMinutes())+"00";
}
$("schedIcsBtn").addEventListener("click",function(){
  if(!pro.sched.length){
    $("schedStatus").textContent="Belum ada jadwal untuk di-export.";
    return;
  }
  var lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//MixOn//Jadwal//ID"];
  pro.sched.forEach(function(s){
    var start=new Date(s.when), end=new Date(start.getTime()+30*60000);
    var summary=(s.title+" — "+s.platform).replace(/([,;\\])/g,"\\$1");
    lines.push("BEGIN:VEVENT","UID:"+s.id+"@mixon",
      "DTSTAMP:"+icsDate(new Date()),
      "DTSTART:"+icsDate(start),"DTEND:"+icsDate(end),
      "SUMMARY:Posting: "+summary,"END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  download(new Blob([lines.join("\r\n")],{type:"text/calendar"}),
    "jadwal-mixon.ics");
  $("schedStatus").textContent="File .ics diunduh. Import ke kalender HP ✓";
});
(function initSched(){
  try{pro.sched=JSON.parse(localStorage.getItem("mixon.sched.v1")||"[]");}catch(e){pro.sched=[];}
  var d=new Date(Date.now()+86400000);
  d.setHours(19,0,0,0);
  function p(n){return ("0"+n).slice(-2);}
  $("schedWhen").value=d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+
    "T"+p(d.getHours())+":"+p(d.getMinutes());
  schedRender();
})();
if($("infoProjectBtn"))$("infoProjectBtn").addEventListener("click",function(){
  showPanel("panelProyek");
});
drawImage();
