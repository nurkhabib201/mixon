"use strict";
/* ===== genre preset: pola + BPM + EQ/reverb/master ===== */
var GENRES={
  pop:{label:"Pop",bpm:100,bars:["I","V","vi","IV"],kick:[0,8],snare:[4,12],
    hat:[0,2,4,6,8,10,12,14],bass:[1,0,0,0,0,0,1,0,1,0,0,0,3,0,0,0],
    eq:[2,1,2],reverb:12,width:120,volume:0,norm:"loudness",target:"-14",vols:[80,70,50]},
  poprock:{label:"Pop Rock",bpm:128,bars:["I","V","vi","IV"],kick:[0,8,10],snare:[4,12],
    hat:[0,2,4,6,8,10,12,14],bass:[1,0,1,0,1,0,1,0,1,0,1,0,3,0,4,0],
    eq:[2,2,3],reverb:10,width:115,volume:0,norm:"loudness",target:"-11",vols:[85,75,45]},
  rock:{label:"Rock",bpm:140,bars:["vi","IV","I","V"],kick:[0,8],snare:[4,12],
    hat:[0,4,8,12],bass:[1,1,0,1,1,0,1,0,1,1,0,1,3,0,4,0],
    eq:[3,1,3],reverb:8,width:110,volume:1,norm:"loudness",target:"-11",vols:[90,80,40]},
  reggae:{label:"Reggae",bpm:76,bars:["I","IV","I","V"],kick:[8],snare:[8],
    hat:[2,6,10,14],bass:[0,0,1,0,0,0,3,0,0,0,1,0,0,4,0,0],
    eq:[3,0,1],reverb:16,width:105,volume:0,norm:"loudness",target:"-14",vols:[70,85,55]},
  remix:{label:"Remix",bpm:128,bars:["vi","IV","I","V"],kick:[0,4,8,12],snare:[4,12],
    hat:[2,6,10,14,15],bass:[0,0,1,0,0,0,1,0,0,0,1,0,0,0,3,0],
    eq:[4,0,3],reverb:14,width:130,volume:1,norm:"loudness",target:"-11",vols:[95,85,50]},
  koplo:{label:"Koplo",bpm:120,bars:["I","IV","V","I"],kick:[0,6,8,14],snare:[4,12],
    hat:[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],bass:[1,0,1,0,0,1,0,0,1,0,1,0,3,0,4,0],
    eq:[4,0,2],reverb:8,width:110,volume:1,norm:"loudness",target:"-11",vols:[90,80,45]},
  dangdut:{label:"Dangdut",bpm:104,bars:["I","IV","V","I"],kick:[0,6,8,14],snare:[4,12],
    hat:[0,2,4,6,8,10,12,14],bass:[1,0,0,1,0,0,1,0,1,0,0,1,3,0,0,0],
    eq:[3,2,2],reverb:14,width:105,volume:0,norm:"loudness",target:"-14",vols:[85,75,55]},
  hiphop:{label:"Hip-hop",bpm:85,bars:["vi","IV","I","V"],kick:[0,7,10],snare:[4,12],
    hat:[0,2,4,6,8,10,12,14,15],bass:[1,0,0,0,0,0,0,1,0,0,3,0,0,0,0,0],
    eq:[4,0,2],reverb:10,width:115,volume:1,norm:"loudness",target:"-11",vols:[90,90,40]},
  rnb:{label:"R&B",bpm:82,bars:["vi","ii","IV","I"],kick:[0,7,10],snare:[4,12],
    hat:[0,3,6,8,11,14],bass:[1,0,0,0,0,0,3,0,0,0,1,0,0,0,4,0],
    eq:[3,1,2],reverb:20,width:120,volume:0,norm:"loudness",target:"-14",vols:[75,80,55]},
  akustik:{label:"Akustik",bpm:90,bars:["I","vi","IV","V"],kick:[0,8],snare:[],
    hat:[2,6,10,14],bass:[1,0,0,0,3,0,0,0,1,0,0,0,3,0,0,0],
    eq:[0,1,1],reverb:20,width:100,volume:0,norm:"peak",target:"-14",vols:[55,60,60]},
  jazz:{label:"Jazz",bpm:112,bars:["ii","V","I","vi"],kick:[0,10],snare:[7,15],
    hat:[0,3,4,7,8,11,12,15],bass:[1,0,0,0,2,0,0,0,3,0,0,0,4,0,0,0],
    eq:[1,1,2],reverb:18,width:110,volume:0,norm:"loudness",target:"-16",vols:[60,75,55]},
  blues:{label:"Blues",bpm:96,bars:["I","IV","I","V"],kick:[0,8],snare:[4,12],
    hat:[0,3,4,7,8,11,12,15],bass:[1,0,0,3,0,0,4,0,1,0,0,3,0,0,2,0],
    eq:[2,2,1],reverb:14,width:100,volume:0,norm:"loudness",target:"-14",vols:[75,80,50]},
  metal:{label:"Metal",bpm:160,bars:["vi","vi","IV","V"],kick:[0,2,4,6,8,10,12,14],snare:[4,12],
    hat:[0,2,4,6,8,10,12,14],bass:[1,1,1,0,1,1,0,1,1,1,1,0,3,0,4,0],
    eq:[3,-1,4],reverb:6,width:115,volume:1,norm:"loudness",target:"-11",vols:[95,85,35]},
  edm:{label:"EDM",bpm:128,bars:["vi","IV","I","V"],kick:[0,4,8,12],snare:[4,12],
    hat:[2,6,10,14],bass:[0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0],
    eq:[4,-1,3],reverb:12,width:135,volume:1,norm:"loudness",target:"-11",vols:[95,90,55]},
  lofi:{label:"Lo-fi",bpm:74,bars:["ii","V","I","vi"],kick:[0,10],snare:[4,12],
    hat:[0,4,8,12],bass:[1,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0],
    eq:[2,0,-6],reverb:25,width:80,volume:0,norm:"loudness",target:"-16",vols:[65,70,60]},
  podcast:{label:"Podcast",bpm:90,bars:["I","V","vi","IV"],kick:[],snare:[],
    hat:[],bass:[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
    eq:[-2,3,2],reverb:5,width:70,volume:2,norm:"loudness",target:"-16",vols:[0,0,0],
    musicOff:true}
};
function syncGenreUI(){
  var cur=$("genreChoice")?$("genreChoice").value:"";
  document.querySelectorAll("#genreGrid button").forEach(function(b){
    b.classList.toggle("active",b.dataset.genre===cur);
    b.setAttribute("aria-pressed",b.dataset.genre===cur?"true":"false");
  });
}
function applyGenre(key){
  var g=GENRES[key]; if(!g) return;
  arr.music.bpm=g.bpm;
  arr.music.bars=g.bars.slice();
  arr.music.kick=stepArr(g.kick);
  arr.music.snare=stepArr(g.snare);
  arr.music.hat=stepArr(g.hat);
  arr.music.bassPat=g.bass.slice();
  arr.music.drum=!g.musicOff; arr.music.bass=!g.musicOff; arr.music.chord=!g.musicOff;
  arr.music.volDrum=g.vols[0]/100; arr.music.volBass=g.vols[1]/100;
  arr.music.volChord=g.vols[2]/100;
  $("musicBpm").value=g.bpm;
  for(var i=0;i<4;i++) $("bar"+(i+1)).value=g.bars[i];
  $("volDrum").value=g.vols[0]; $("volBass").value=g.vols[1]; $("volChord").value=g.vols[2];
  setControl("eqLow",g.eq[0]); setControl("eqMid",g.eq[1]); setControl("eqHigh",g.eq[2]);
  setControl("reverbMix",g.reverb); setControl("stereoWidth",g.width);
  setControl("volume",g.volume);
  $("normalize").value=g.norm; $("loudTarget").value=g.target;
  state.limiter=true;
  $("genreChoice").value=key;
  $("metaGenre").value=g.label;
  syncGenreUI();
  renderSeq(); renderMusicUI(); renderTracks();
  updateLabels(); syncExtraLabels(); applyLive(); updateReadiness();
  setStatus("Genre "+g.label+" \u00b7 "+g.bpm+" BPM. Pola & bunyi diterapkan.");
  if(state.playing&&musicAny()&&!arr.sched)
    startMusicScheduler(ensureCtx().currentTime+0.05);
  if(!musicAny()) stopMusicScheduler();
  scheduleHistory(); scheduleAutosave();
}
document.querySelectorAll("#genreGrid button").forEach(function(b){
  b.addEventListener("click",function(){applyGenre(b.dataset.genre);});
});
syncGenreUI();
