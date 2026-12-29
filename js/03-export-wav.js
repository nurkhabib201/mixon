"use strict";
/* ---------- ekspor WAV ---------- */
function wavBlob(buffer,scale,meta){
  var ch=2, sr=buffer.sampleRate, frames=buffer.length;
  var left=buffer.getChannelData(0);
  var right=buffer.numberOfChannels>1?buffer.getChannelData(1):left;
  var enc=new TextEncoder();
  function infoChunk(tag,text){
    if(!text) return null;
    var bytes=enc.encode(text);
    var size=bytes.length+1, padded=size+(size%2);
    var out=new Uint8Array(8+padded);
    out.set(enc.encode(tag),0);
    new DataView(out.buffer).setUint32(4,size,true);
    out.set(bytes,8);
    return out;
  }
  var infos=[infoChunk("INAM",meta.title),infoChunk("IART",meta.artist),
    infoChunk("IGNR",meta.genre),infoChunk("ICRD",meta.year),
    infoChunk("ICMT",meta.comment)].filter(Boolean);
  var listSize=4+infos.reduce(function(a,c){return a+c.length;},0);
  var dataBytes=frames*ch*2;
  var total=44+8+listSize+dataBytes;
  var ab=new ArrayBuffer(total), view=new DataView(ab), bytes=new Uint8Array(ab);
  function writeStr(off,str){ for(var i=0;i<str.length;i++) view.setUint8(off+i,str.charCodeAt(i)); }
  writeStr(0,"RIFF"); view.setUint32(4,total-8,true); writeStr(8,"WAVE");
  writeStr(12,"fmt "); view.setUint32(16,16,true); view.setUint16(20,1,true);
  view.setUint16(22,ch,true); view.setUint32(24,sr,true);
  view.setUint32(28,sr*ch*2,true); view.setUint16(32,ch*2,true); view.setUint16(34,16,true);
  var off=36;
  writeStr(off,"LIST"); view.setUint32(off+4,listSize,true); writeStr(off+8,"INFO"); off+=12;
  infos.forEach(function(c){ bytes.set(c,off); off+=c.length; });
  writeStr(off,"data"); view.setUint32(off+4,dataBytes,true); off+=8;
  for(var i=0;i<frames;i++){
    var l=clamp(left[i]*scale,-1,1), r=clamp(right[i]*scale,-1,1);
    view.setInt16(off,Math.round(l<0?l*32768:l*32767),true);
    view.setInt16(off+2,Math.round(r<0?r*32768:r*32767),true);
    off+=4;
  }
  return new Blob([ab],{type:"audio/wav"});
}
function download(blob,name){
  var url=URL.createObjectURL(blob);
  var a=document.createElement("a");
  a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){URL.revokeObjectURL(url);},4000);
}
function exportWav(){
  if(!state.buffer){ $("exportResult").textContent="Pilih file atau demo dulu."; return; }
  var btn=$("exportBtn"); btn.disabled=true; btn.textContent="Memproses\u2026";
  $("exportResult").textContent="Merender audio\u2026";
  var prog=$("exportProgress"), fill=$("exportFill");
  if(prog){prog.hidden=false; fill.style.width="8%";}
  var s=settings();
  var segDur=(s.trimEnd-s.trimStart)/s.tempo;
  var mainBuf=state.buffer, mainStart=s.trimStart;
  if(typeof arrangementExportSource==="function"){
    var aes=arrangementExportSource();
    if(aes){ mainBuf=aes; mainStart=0; segDur=aes.duration/s.tempo; }
  }
  var totalDur=segDur;
  if(typeof extrasDuration==="function") totalDur=Math.max(segDur,extrasDuration(segDur));
  var sr=44100;
  var offline=new OfflineAudioContext(2,Math.ceil(totalDur*sr),sr);
  var nodes=buildGraph(offline,offline.destination,s,mainBuf,false);
  scheduleFade(nodes.fadeGain,0,segDur,s,0);
  nodes.source.start(0,mainStart);
  nodes.modSources.forEach(function(m){ m.start(0); m.stop(segDur+0.15); });
  if(typeof scheduleExtrasOffline==="function") scheduleExtrasOffline(offline,totalDur);
  [0.25,0.5,0.75].forEach(function(f){
    if(totalDur>0.4&&offline.suspend){
      offline.suspend(totalDur*f).then(function(){
        if(fill) fill.style.width=Math.round(8+f*82)+"%";
        $("exportResult").textContent="Merender "+Math.round(f*100)+"%\u2026";
        return offline.resume();
      }).catch(function(){});
    }
  });
  offline.startRendering().then(function(rendered){
    if(fill) fill.style.width="100%";
    var a=analyzeRegion(rendered,0,rendered.duration);
    var scale=1, note="tanpa normalisasi";
    var ceiling=Math.pow(10,-1/20);
    if(s.normalize==="peak"&&a.peak>0){ scale=ceiling/a.peak; note="puncak \u22121 dB"; }
    if(s.normalize==="loudness"&&isFinite(a.loudDb)){
      var target=$("loudTarget")?parseFloat($("loudTarget").value)||-14:-14;
      scale=Math.pow(10,(target-a.loudDb)/20);
      if(a.peak*scale>ceiling) scale=ceiling/a.peak;
      note="loudness "+target+" LUFS";
    }
    var meta={
      title:$("metaTitle").value.trim(), artist:$("metaArtist").value.trim(),
      genre:$("metaGenre").value.trim(), year:$("metaYear").value.trim(),
      comment:"Diedit dengan Pengolah Musik"
    };
    var blob=wavBlob(rendered,scale,meta);
    var name=exportFileName();
    download(blob,name);
    var peakAfter=a.peak*scale;
    $("exportResult").textContent="Selesai: "+name+" ("+(blob.size/1048576).toFixed(1).replace(".",",")+" MB \u00b7 "+fmtTime(rendered.duration)+" \u00b7 puncak "+fmtDb(20*Math.log10(peakAfter||1))+").";
  }).catch(function(err){
    $("exportResult").textContent="Ekspor gagal. Coba potongan lebih pendek.";
  }).then(function(){
    btn.disabled=false; btn.textContent="Unduh WAV";
    setTimeout(function(){ if(prog) prog.hidden=true; },900);
  });
}

/* ---------- kesiapan SoundOn ---------- */
function fmtDurShort(s){
  s=Math.max(0,Math.floor(s));
  return Math.floor(s/60)+":"+("0"+(s%60)).slice(-2);
}
function fmtSec1(s){
  s=Math.ceil(s*10-1e-9)/10;
  return s.toFixed(1).replace(".",",")+" dtk";
}
var blockPeakCache=(typeof WeakMap!=="undefined")?new WeakMap():null;
function bufferBlockPeaks(buffer){
  if(blockPeakCache&&blockPeakCache.has(buffer)) return blockPeakCache.get(buffer);
  var block=1024, n=Math.max(1,Math.ceil(buffer.length/block));
  var peaks=new Float32Array(n), ch=buffer.numberOfChannels, data=[];
  for(var c=0;c<ch;c++) data.push(buffer.getChannelData(c));
  for(var i=0;i<n;i++){
    var start=i*block, end=Math.min(buffer.length,start+block), mx=0;
    for(var j=start;j<end;j+=4){
      for(var k=0;k<ch;k++){
        var a=Math.abs(data[k][j]);
        if(a>mx) mx=a;
      }
    }
    peaks[i]=mx;
  }
  var out={peaks:peaks,blockDur:block/buffer.sampleRate};
  if(blockPeakCache) blockPeakCache.set(buffer,out);
  return out;
}
function loudBounds(buffer,start,end,gain){
  if(!buffer||gain<=0||end<=start) return null;
  var thresh=0.0056/gain; /* ambang hening -45 dB */
  var bp=bufferBlockPeaks(buffer), peaks=bp.peaks;
  var i0=clamp(Math.floor(start/bp.blockDur),0,peaks.length-1);
  var i1=clamp(Math.ceil(end/bp.blockDur)-1,0,peaks.length-1);
  var first=-1,last=-1,i;
  for(i=i0;i<=i1;i++){ if(peaks[i]>thresh){first=i;break;} }
  if(first<0) return null;
  for(i=i1;i>=i0;i--){ if(peaks[i]>thresh){last=i;break;} }
  return {first:Math.max(start,first*bp.blockDur),
          last:Math.min(end,(last+1)*bp.blockDur)};
}
function musicBounds(total){
  if(typeof arr==="undefined"||!arr.music) return null;
  var m=arr.music;
  if(!(m.drum||m.bass||m.chord)) return null;
  var track=(typeof effectiveTrackGain==="function")?effectiveTrackGain("musik"):1;
  if(track<=0) return null;
  var stepDur=60/m.bpm/4, cycle=stepDur*64, hits=[];
  for(var s=0;s<64;s++){
    var s16=s%16, sustain=0;
    if(m.drum&&m.volDrum*track>0.01&&(m.kick[s16]||m.snare[s16]||m.hat[s16]))
      sustain=Math.max(sustain,0.25);
    if(m.bass&&m.volBass*track>0.01&&m.bassPat[s16]>0)
      sustain=Math.max(sustain,stepDur*1.8);
    if(m.chord&&m.volChord*track>0.02&&s16===0)
      sustain=Math.max(sustain,stepDur*16);
    if(sustain>0) hits.push({t:s*stepDur,sustain:sustain});
  }
  if(!hits.length) return null;
  var first=null,last=null;
  for(var start=0;start<total;start+=cycle){
    for(var h=0;h<hits.length;h++){
      var t=start+hits[h].t;
      if(t>=total) continue;
      if(first===null||t<first) first=t;
      var end=Math.min(total,t+hits[h].sustain);
      if(last===null||end>last) last=end;
    }
  }
  if(first===null) return null;
  return {first:first,last:last};
}
/* Durasi & hening hasil akhir: susunan/trim + tempo + layer + drum/bass/chord,
   sama seperti yang di-render saat export WAV. */
function finalAudioInfo(){
  if(!state.buffer) return null;
  var s=settings();
  var mainGain=Math.pow(10,s.volumeDb/20)*
    ((typeof effectiveTrackGain==="function")?effectiveTrackGain("lagu"):1);
  var segments=[], mainDur;
  if(typeof arr!=="undefined"&&arr.clips&&arr.clips.length&&!arr.applied){
    var pos=0;
    var xf=(typeof crossfadeSec==="function")?crossfadeSec():0;
    arr.clips.forEach(function(clip,ci){
      segments.push({buffer:clip.buffer,start:clip.start,end:clip.end,pos:pos});
      pos+=(clip.end-clip.start)-(ci<arr.clips.length-1?xf:0);
    });
    mainDur=pos/s.tempo;
  }else{
    segments.push({buffer:state.buffer,start:s.trimStart,end:s.trimEnd,pos:0});
    mainDur=(s.trimEnd-s.trimStart)/s.tempo;
  }
  var total=mainDur;
  if(typeof extrasDuration==="function")
    total=Math.max(mainDur,extrasDuration(mainDur));
  var first=null,last=null;
  function addBounds(b){
    if(!b) return;
    if(first===null||b.first<first) first=b.first;
    if(last===null||b.last>last) last=b.last;
  }
  segments.forEach(function(seg){
    var b=loudBounds(seg.buffer,seg.start,seg.end,mainGain);
    if(b) addBounds({first:(seg.pos+(b.first-seg.start))/s.tempo,
                     last:(seg.pos+(b.last-seg.start))/s.tempo});
  });
  if(typeof arr!=="undefined"&&arr.layers){
    var layerTrack=(typeof effectiveTrackGain==="function")?effectiveTrackGain("layer"):1;
    arr.layers.forEach(function(layer){
      var g=((typeof effectiveLayerGain==="function")?
        effectiveLayerGain(layer):layer.vol)*layerTrack;
      var b=loudBounds(layer.buffer,0,layer.buffer.duration,g);
      if(b) addBounds({first:layer.offset+b.first,last:layer.offset+b.last});
    });
  }
  addBounds(musicBounds(total));
  if(first===null)
    return {duration:total,silStart:total,silEnd:total,hasLoud:false};
  return {duration:total,silStart:clamp(first,0,total),
          silEnd:clamp(total-last,0,total),hasLoud:true};
}
function techChecks(){
  var list=[], info=finalAudioInfo();
  if(!info){
    list.push({st:"warn",text:"Durasi \u2014 belum ada lagu"});
    list.push({st:"warn",text:"Hening awal \u2014"});
    list.push({st:"warn",text:"Hening akhir \u2014"});
  }else{
    list.push(info.duration>60
      ?{st:"ok",text:"Durasi "+fmtDurShort(info.duration)+" \u2713"}
      :{st:"bad",text:"Durasi "+fmtDurShort(info.duration)+" \u2014 kurang"});
    list.push(info.silStart<=5
      ?{st:"ok",text:"Hening awal "+fmtSec1(info.silStart)+" \u2713"}
      :{st:"bad",text:"Hening awal "+fmtSec1(info.silStart)+" \u2014 potong"});
    list.push(info.silEnd<=5
      ?{st:"ok",text:"Hening akhir "+fmtSec1(info.silEnd)+" \u2713"}
      :{st:"bad",text:"Hening akhir "+fmtSec1(info.silEnd)+" \u2014 potong"});
  }
  var cover=state.cover;
  if(!cover) list.push({st:"warn",text:"Cover belum dipilih"});
  else if(cover.error) list.push({st:"bad",text:"Cover tidak terbaca \u2014 ganti file"});
  else if(cover.w===3000&&cover.h===3000)
    list.push({st:"ok",text:"Cover 3000\u00d73000 \u2713"});
  else list.push({st:"bad",text:"Cover "+cover.w+"\u00d7"+cover.h+" \u2014 perlu 3000\u00d73000"});
  list.push({st:"ok",text:"Format WAV 16-bit \u00b7 stereo \u00b7 44,1 kHz \u2713"});
  return list;
}
function updateReadiness(){
  var checks=techChecks();
  $("techChecks").innerHTML=checks.map(function(c){
    var mark=c.st==="ok"?"\u2713":(c.st==="warn"?"!":"\u2717");
    return '<li><span class="dot '+c.st+'">'+mark+"</span><span>"+escapeHtml(c.text)+"</span></li>";
  }).join("");

  var techBad=checks.filter(function(c){return c.st==="bad";}).length;
  var techNonOk=checks.filter(function(c){return c.st!=="ok";}).length;
  var sum=$("soSummary");
  if(sum){
    var sTitle=$("soSummaryTitle"), sSub=$("soSummarySub"), sDot=$("soDot");
    if(!state.buffer){
      sum.className="so-summary warn"; sDot.textContent="!";
      sTitle.textContent="Belum ada lagu";
      sSub.textContent="Upload lagu untuk cek durasi & hening.";
    }else if(techNonOk===0){
      sum.className="so-summary good"; sDot.textContent="\u2713";
      sTitle.textContent="Siap export";
      sSub.textContent="Cek teknis lolos. Copyright tetap dicek SoundOn.";
    }else{
      sum.className="so-summary "+(techBad?"bad":"warn");
      sDot.textContent=techBad?"\u2717":"!";
      sTitle.textContent=techNonOk+" perlu diperbaiki";
      sSub.textContent="Lihat tanda di bawah.";
    }
  }
  var ph=$("potongHeningBtn");
  if(ph) ph.disabled=!state.buffer;

  var required=[["metaTitle","judul"],["metaArtist","artis"],["metaGenre","genre"],
    ["metaLanguage","bahasa"],["metaWriter","penulis"]];
  var missing=required.filter(function(r){return !$("meta"+r[0].slice(4)).value.trim();})
    .map(function(r){return r[1];});
  var decls=["declLicense","declOriginal","declSample","declProof","declDisclosure"]
    .map(function(id){return $(id).value;});
  var bad=decls.filter(function(v){return v==="bad";}).length;
  var unknown=decls.filter(function(v){return v==="unknown";}).length;
  var warn=decls.filter(function(v){return v==="warn";}).length;

  var score=0;
  if(state.buffer) score+=15;
  score+=(required.length-missing.length)/required.length*25;
  score+=decls.reduce(function(acc,v){return acc+(v==="good"?8:v==="warn"?4:0);},0);
  score+=(checks.length-techNonOk)/checks.length*20;
  score=Math.round(clamp(score,0,100));
  $("readyFill").style.width=score+"%";

  var box=$("verdictBox"), title=$("verdictTitle"), text=$("verdictText"), reasons=[];
  if(!state.buffer){
    box.className="verdict warn"; title.textContent="Belum ada file";
    text.textContent="Upload lagu untuk mulai. "+score+"%";
  }else if(bad>0){
    box.className="verdict bad"; title.textContent="Jangan rilis dulu";
    text.textContent="Ada risiko penolakan. Edit audio tidak memperbaikinya. "+score+"%";
    if($("declLicense").value==="bad") reasons.push("Lisensi AI tidak komersial.");
    if($("declOriginal").value==="bad") reasons.push("Melodi/lirik milik orang lain.");
    if($("declSample").value==="bad") reasons.push("Sample/cover tanpa izin.");
  }else if(missing.length||unknown||warn||techNonOk){
    box.className="verdict warn"; title.textContent="Belum lengkap";
    text.textContent="Lengkapi yang kurang. "+score+"%";
    if(techNonOk) reasons.push(techNonOk+" cek teknis perlu diperbaiki.");
    if(missing.length) reasons.push("Metadata kurang: "+missing.join(", ")+".");
    if(unknown) reasons.push(unknown+" checklist belum dijawab.");
    if(warn) reasons.push("Ada yang perlu dipastikan.");
  }else{
    box.className="verdict good"; title.textContent="Siap upload";
    text.textContent="Lengkap. Keputusan akhir di SoundOn. "+score+"%";
  }
  $("verdictReasons").innerHTML=reasons.map(function(r){return "<li>"+escapeHtml(r)+"</li>";}).join("");
}

/* ---------- cover ---------- */
function setCoverUI(){
  var img=$("coverPreview"), ph=$("coverPlaceholder"),
      st=$("coverStatus"), rm=$("coverRemoveBtn");
  if(!img) return;
  var cover=state.cover;
  if(cover&&!cover.error&&cover.url){
    img.src=cover.url; img.hidden=false; ph.hidden=true; rm.hidden=false;
    st.textContent=cover.name+" \u00b7 "+cover.w+"\u00d7"+cover.h;
  }else if(cover&&cover.error){
    img.hidden=true; ph.hidden=false; rm.hidden=false;
    st.textContent="File tidak terbaca. Coba JPG/PNG.";
  }else{
    img.hidden=true; img.removeAttribute("src");
    ph.hidden=false; rm.hidden=true;
    st.textContent="Belum dipilih. Perlu 3000\u00d73000.";
  }
}
function clearCover(){
  if(state.cover&&state.cover.url) URL.revokeObjectURL(state.cover.url);
  state.cover=null; setCoverUI(); updateReadiness();
}
function handleCoverFile(file){
  if(!file) return;
  var url=URL.createObjectURL(file);
  var img=new Image();
  img.onload=function(){
    if(state.cover&&state.cover.url) URL.revokeObjectURL(state.cover.url);
    state.cover={name:file.name,w:img.naturalWidth,h:img.naturalHeight,
                 size:file.size,url:url};
    setCoverUI(); updateReadiness();
  };
  img.onerror=function(){
    URL.revokeObjectURL(url);
    if(state.cover&&state.cover.url) URL.revokeObjectURL(state.cover.url);
    state.cover={name:file.name,error:true};
    setCoverUI(); updateReadiness();
  };
  img.src=url;
}
function potongHening(){
  if(!state.buffer){ setStatus("Pilih file dulu.",true); return; }
  if(typeof arr!=="undefined"&&arr.clips&&arr.clips.length&&!arr.applied&&
     typeof applyArrangement==="function")
    applyArrangement();
  autoSilence();
  updateReadiness();
}

/* ---------- lembar rilis ---------- */
function downloadSheet(){
  var s=settings();
  function selText(id){ var el=$(id); return el.options[el.selectedIndex].text; }
  var lines=[
    "LEMBAR RILIS",
    "Dibuat: "+new Date().toLocaleString("id-ID"),
    "",
    "METADATA",
    "Judul: "+($("metaTitle").value||"-"),
    "Artis: "+($("metaArtist").value||"-"),
    "Genre: "+($("metaGenre").value||"-"),
    "Genre preset MixOn: "+(($("genreChoice")&&typeof GENRES!=="undefined"&&GENRES[$("genreChoice").value])?GENRES[$("genreChoice").value].label:"-"),
    "Bahasa: "+($("metaLanguage").value||"-"),
    "Penulis/komposer: "+($("metaWriter").value||"-"),
    "Tahun: "+($("metaYear").value||"-"),
    "ISRC: "+($("metaIsrc").value||"(belum ada)"),
    "Generator AI: "+($("metaGenerator").value||"-"),
    "Paket/lisensi: "+($("metaLicense").value||"-"),
    "Tanggal lagu dibuat: "+($("metaDate").value||"-"),
    "",
    "FILE & EDIT",
    "File sumber: "+(state.fileName||"-"),
    "Mode: "+modeInfo[state.mode].title,
    "Potongan: "+fmtTime(s.trimStart)+" - "+fmtTime(s.trimEnd),
    "Tempo: "+Math.round(s.tempo*100)+"%, Pitch: "+s.pitch+" semitone, Kurangi vokal: "+Math.round(s.vocal*100)+"%",
    "EQ: bass "+s.eqLow+" dB, tengah "+s.eqMid+" dB, treble "+s.eqHigh+" dB; Reverb: "+Math.round(s.reverb*100)+"%",
    "Fade in/out: "+s.fadeIn+" / "+s.fadeOut+" detik; Normalisasi: "+s.normalize,
    "Ekspor: WAV 16-bit 44,1 kHz stereo ("+exportFileName()+")",
    (typeof arrangementSheetLines==="function"?arrangementSheetLines().join("\n"):""),
    "",
    "CEK SOUNDON",
    techChecks().map(function(c){
      return (c.st==="ok"?"[OK] ":"[!] ")+c.text;
    }).join("\n"),
    "Cover file: "+(state.cover?state.cover.name:"-"),
    "",
    "PERNYATAAN",
    "Hak komersial generator: "+selText("declLicense"),
    "Lirik & melodi orisinal: "+selText("declOriginal"),
    "Sample/cover/kloning suara: "+selText("declSample"),
    "Bukti tersimpan: "+selText("declProof"),
    "Disclosure AI: "+selText("declDisclosure"),
    "",
    "STATUS: "+$("verdictTitle").textContent,
    $("verdictText").textContent,
    "",
    "LIRIK",
    ($("metaLyrics")&&$("metaLyrics").value.trim())?$("metaLyrics").value.trim():"(kosong)",
    "",
    "Edit audio tidak mengubah hak cipta.",
    "Simpan file asli, prompt, dan bukti lisensi."
  ];
  var name=exportFileName().replace(/\.wav$/,"")+"-lembar-rilis.txt";
  download(new Blob([lines.join("\n")],{type:"text/plain;charset=utf-8"}),name);
  $("exportResult").textContent="Lembar rilis diunduh.";
}

/* ---------- kejadian / events ---------- */
function bindEvents(){
  $("chooseBtn").addEventListener("click",function(){$("fileInput").click();});
  $("heroUpload").addEventListener("click",function(){
    $("studio").scrollIntoView({behavior:"smooth"}); $("fileInput").click();
  });
  $("heroDemo").addEventListener("click",function(){
    makeDemo(); $("studio").scrollIntoView({behavior:"smooth"});
  });
  $("demoBtn").addEventListener("click",makeDemo);
  $("recordBtn").addEventListener("click",toggleRecord);
  $("mergeBtn").addEventListener("click",function(){$("mergeInput").click();});
  $("fileInput").addEventListener("change",function(){ loadFile(this.files[0]); this.value=""; });
  $("mergeInput").addEventListener("change",function(){ mergeFile(this.files[0]); this.value=""; });

  var dz=$("dropZone");
  ["dragenter","dragover"].forEach(function(ev){
    dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.add("drag");});
  });
  ["dragleave","drop"].forEach(function(ev){
    dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.remove("drag");});
  });
  dz.addEventListener("drop",function(e){
    var f=e.dataTransfer.files&&e.dataTransfer.files[0];
    if(f) loadFile(f);
  });

  document.querySelectorAll(".tabs button").forEach(function(b){
    b.addEventListener("click",function(){ setMode(b.dataset.mode); });
  });
  $("modePrimaryBtn").addEventListener("click",function(){ modeInfo[state.mode].onPrimary(); });
  $("modeSecondaryBtn").addEventListener("click",function(){ modeInfo[state.mode].onSecondary(); });

  $("playBtn").addEventListener("click",function(){
    if(state.playing) pausePlayback();
    else{
      if(typeof maybeApplyArrangement==="function") maybeApplyArrangement();
      var s=settings();
      var pos=state.currentOffset;
      if(pos<s.trimStart||pos>=s.trimEnd-0.05) pos=s.trimStart;
      playAt(pos);
    }
  });
  $("stopBtn").addEventListener("click",function(){
    var s=settings(); stopNodes(); state.playing=false; state.currentOffset=s.trimStart;
    updatePlayBtn(); updatePlayhead(state.currentOffset);
    $("meterFill").style.width="0%"; $("meterLabel").textContent="\u2013";
  });
  $("backBtn").addEventListener("click",function(){ seekBy(-10); });
  $("fwdBtn").addEventListener("click",function(){ seekBy(10); });
  $("loopBtn").addEventListener("click",function(){ setLoop(!state.loop); });
  function seekBy(delta){
    if(!state.buffer) return;
    var s=settings();
    var pos=clamp((state.playing?currentPos():state.currentOffset)+delta,s.trimStart,s.trimEnd-0.05);
    state.currentOffset=pos; updatePlayhead(pos);
    if(state.playing) playAt(pos);
  }
  $("seekRange").addEventListener("input",function(){
    if(!state.buffer) return;
    var s=settings();
    var pos=s.trimStart+(this.value/1000)*(s.trimEnd-s.trimStart);
    state.currentOffset=pos; updatePlayhead(pos);
  });
  $("seekRange").addEventListener("change",function(){
    if(state.playing) playAt(state.currentOffset);
  });

  /* gelombang: seret = pilih bagian, klik = lompat, pegangan = atur awal/akhir */
  var wrap=$("waveWrap"), dragging=null;
  function posFromEvent(e){
    var rect=wrap.getBoundingClientRect();
    var ratio=clamp((e.clientX-rect.left)/rect.width,0,1);
    return state.buffer? ratio*state.buffer.duration:0;
  }
  wrap.addEventListener("pointerdown",function(e){
    if(!state.buffer) return;
    try{wrap.setPointerCapture(e.pointerId);}catch(err){}
    if(e.target.dataset&&e.target.dataset.handle){
      dragging=e.target.dataset.handle;
    }else if(typeof musicCutDown==="function"){
      dragging="cut"; musicCutDown(e,posFromEvent(e));
    }else{
      dragging="seek";
      var s=settings();
      var pos=clamp(posFromEvent(e),s.trimStart,s.trimEnd-0.05);
      state.currentOffset=pos; updatePlayhead(pos);
      if(state.playing) playAt(pos);
    }
    e.preventDefault();
  });
  wrap.addEventListener("pointermove",function(e){
    if(!state.buffer) return;
    var t=posFromEvent(e);
    if(!dragging){
      if(typeof musicCutHover==="function") musicCutHover(e,t);
      return;
    }
    var s=settings();
    if(dragging==="start") setTrim(Math.min(t,s.trimEnd-0.5),s.trimEnd);
    else if(dragging==="end") setTrim(s.trimStart,Math.max(t,s.trimStart+0.5));
    else if(dragging==="cut"){ if(typeof musicCutMove==="function") musicCutMove(e,t); }
    else if(dragging==="seek"){
      var pos=clamp(t,s.trimStart,s.trimEnd-0.05);
      state.currentOffset=pos; updatePlayhead(pos);
    }
  });
  ["pointerup","pointercancel"].forEach(function(ev){
    wrap.addEventListener(ev,function(e){
      if(dragging==="seek"&&state.playing) playAt(state.currentOffset);
      else if(dragging==="cut"&&typeof musicCutUp==="function")
        musicCutUp(e,state.buffer?posFromEvent(e):0,ev==="pointercancel");
      dragging=null;
    });
  });

  $("trimStartRange").addEventListener("input",function(){
    var s=settings(); setTrim(Math.min(parseFloat(this.value),s.trimEnd-0.5),s.trimEnd);
  });
  $("trimEndRange").addEventListener("input",function(){
    var s=settings(); setTrim(s.trimStart,Math.max(parseFloat(this.value),s.trimStart+0.5));
  });
  $("trimStartNum").addEventListener("change",function(){
    var s=settings(); setTrim(Math.min(parseFloat(this.value)||0,s.trimEnd-0.5),s.trimEnd);
  });
  $("trimEndNum").addEventListener("change",function(){
    var s=settings(); setTrim(s.trimStart,Math.max(parseFloat(this.value)||0,s.trimStart+0.5));
  });
  $("resetTrimBtn").addEventListener("click",function(){
    if(state.buffer) setTrim(0,state.buffer.duration);
  });
  $("autoSilenceBtn").addEventListener("click",autoSilence);
  $("loudestBtn").addEventListener("click",function(){ loudestSegment(30); });

  ["fadeIn","fadeOut"].forEach(function(id){
    $(id).addEventListener("input",updateLabels);
  });
  ["tempo","pitch"].forEach(function(id){
    $(id).addEventListener("input",function(){ updateLabels(); scheduleRestart(); scheduleAnalysis(); });
  });
  ["vocalReduce","eqLow","eqMid","eqHigh","reverbMix","volume"].forEach(function(id){
    $(id).addEventListener("input",function(){ updateLabels(); applyLive(); });
  });
  $("limiterBtn").addEventListener("click",function(){
    state.limiter=!state.limiter; updateLabels(); applyLive();
  });
  $("normalize").addEventListener("change",function(){ updateLabels(); updateReadiness(); });
  $("resetPitchBtn").addEventListener("click",function(){
    setControl("tempo",100); setControl("pitch",0); setControl("vocalReduce",0);
    updateLabels(); applyLive(); scheduleRestart();
  });
  $("vocal75Btn").addEventListener("click",function(){
    setControl("vocalReduce",75); updateLabels(); applyLive();
  });
  document.querySelectorAll("[data-preset]").forEach(function(b){
    b.addEventListener("click",function(){ applyPreset(b.dataset.preset); });
  });
  $("loudnessBtn").addEventListener("click",function(){
    if(!state.buffer||!state.analysis){ setStatus("Pilih file dulu.",true); return; }
    var a=state.analysis;
    if(!isFinite(a.loudDb)){ setStatus("Audio terlalu hening.",true); return; }
    var target=$("loudTarget")?parseFloat($("loudTarget").value)||-14:-14;
    var gain=clamp(target-a.loudDb,-18,12);
    setControl("volume",Math.round(gain*2)/2);
    updateLabels(); applyLive();
    setStatus("Gain diatur ke "+fmtDb(num("volume"))+".");
  });

  $("exportBtn").addEventListener("click",exportWav);
  $("sheetBtn").addEventListener("click",downloadSheet);
  $("coverBtn").addEventListener("click",function(){$("coverInput").click();});
  $("coverInput").addEventListener("change",function(){
    handleCoverFile(this.files[0]); this.value="";
  });
  $("coverRemoveBtn").addEventListener("click",clearCover);
  $("potongHeningBtn").addEventListener("click",potongHening);

  ["metaTitle","metaArtist","metaGenre","metaLanguage","metaWriter","metaYear","metaIsrc",
   "metaGenerator","metaLicense","metaDate","declLicense","declOriginal","declSample",
   "declProof","declDisclosure"].forEach(function(id){
    $(id).addEventListener("input",function(){ updateExportSummary(); updateReadiness(); });
    $(id).addEventListener("change",function(){ updateExportSummary(); updateReadiness(); });
  });

  var resizeTimer=null;
  window.addEventListener("resize",function(){
    clearTimeout(resizeTimer); resizeTimer=setTimeout(drawWave,150);
  });
}

/* ---------- mulai ---------- */
$("metaYear").value=new Date().getFullYear();
updatePlayBtn();
bindEvents();
setMode("editor");
updateLabels();
drawWave();
updateReadiness();
meterLoop();
