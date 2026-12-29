/* Cek Update tanpa Play Store */
(function(){
  "use strict";
  var APP_VERSION = { code: 1, name: "1.0.0" };
  var VERSION_URL = "https://raw.githubusercontent.com/nurkhabib201/mixon/main/version.json";

  function cmpVersion(a, b){
    var pa = String(a||"0").split(".").map(function(n){return parseInt(n,10)||0;});
    var pb = String(b||"0").split(".").map(function(n){return parseInt(n,10)||0;});
    for(var i=0;i<Math.max(pa.length,pb.length);i++){
      var d = (pa[i]||0) - (pb[i]||0);
      if(d) return d;
    }
    return 0;
  }
  function isNewer(remote){
    if(!remote) return false;
    var code = parseInt(remote.versionCode,10);
    if(!isNaN(code) && code !== APP_VERSION.code) return code > APP_VERSION.code;
    return cmpVersion(remote.versionName, APP_VERSION.name) > 0;
  }
  // untuk tes
  window.MixonUpdate = { APP_VERSION: APP_VERSION, cmpVersion: cmpVersion, isNewer: isNewer };

  function init(){
    var btn = document.getElementById("checkUpdateBtn");
    if(!btn) return;
    var label = btn.querySelector("span") || btn;
    btn.addEventListener("click", function(){
      if(btn.dataset.busy) return;
      btn.dataset.busy = "1";
      label.textContent = "Mengecek…";
      fetch(VERSION_URL + "?t=" + Date.now(), { cache: "no-store" })
        .then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); })
        .then(function(v){
          if(isNewer(v)){
            label.textContent = "Update v" + (v.versionName || "");
            btn.title = v.notes || "Update tersedia";
            if(confirm("Update tersedia v" + (v.versionName||"") + (v.notes ? "\n" + v.notes : "") + "\nDownload sekarang? Install menimpa yang lama, data aman.")){
              window.open(v.apkUrl, "_blank");
            }
          } else {
            label.textContent = "Sudah terbaru";
            setTimeout(function(){ label.textContent = "Cek Update"; }, 2500);
          }
        })
        .catch(function(){
          label.textContent = "Gagal cek";
          setTimeout(function(){ label.textContent = "Cek Update"; }, 2500);
        })
        .then(function(){ delete btn.dataset.busy; });
    });
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
