"use strict";
(function () {
  var TOKEN_KEY = "mixon_auth_token";
  var API_KEY = "mixon_api_base";

  function getApiBase() {
    var saved = localStorage.getItem(API_KEY);
    if (saved) return saved.replace(/\/+$/, "");
    var isNative = location.protocol === "capacitor:" ||
      (location.hostname === "localhost" && location.port === "" && !location.pathname.startsWith("/Mixon"));
    return isNative ? "http://192.168.1.4/Mixon/api" : "./api";
  }

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || "";
  }

  function fmtBytes(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + " B";
    if (n < 1048576) return (n / 1024).toFixed(1) + " KB";
    return (n / 1048576).toFixed(1) + " MB";
  }

  var modal = document.getElementById("mediaLibModal");
  var closeBtn = document.getElementById("libCloseBtn");
  var uploadBtn = document.getElementById("libUploadBtn");
  var uploadInput = document.getElementById("libUploadInput");
  var statusEl = document.getElementById("libStatus");
  var listEl = document.getElementById("libList");
  var filterBtns = Array.from(document.querySelectorAll("[data-lib-filter]"));

  var activeFilter = "all";
  var skipAutoUpload = false;
  var previewUrls = [];
  var previewAudio = null;
  var previewAudioBtn = null;

  function clearPreviews() {
    if (previewAudio) {
      previewAudio.pause();
      previewAudio = null;
    }
    previewAudioBtn = null;
    while (previewUrls.length) {
      URL.revokeObjectURL(previewUrls.pop());
    }
  }

  async function fetchBlobUrl(id) {
    var token = getToken();
    if (!token) return null;
    var res = await fetch(getApiBase() + "/files.php?download=" + encodeURIComponent(id), {
      headers: { "Authorization": "Bearer " + token }
    });
    if (!res.ok) return null;
    var blob = await res.blob();
    var url = URL.createObjectURL(blob);
    previewUrls.push(url);
    return url;
  }

  function setLibStatus(msg, isErr) {
    if (!statusEl) return;
    statusEl.textContent = msg || "";
    statusEl.style.color = isErr ? "var(--red)" : "var(--teal)";
  }

  function setFilter(kind) {
    activeFilter = kind;
    filterBtns.forEach(function (b) {
      b.classList.toggle("active", b.dataset.libFilter === kind);
    });
  }

  async function uploadToLibrary(file, kind) {
    var token = getToken();
    if (!token || !file) return null;
    var fd = new FormData();
    fd.append("file", file);
    if (kind) fd.append("kind", kind);
    var res = await fetch(getApiBase() + "/files.php", {
      method: "POST",
      headers: { "Authorization": "Bearer " + token },
      body: fd
    });
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok || !data.ok) {
      throw new Error(data.error || ("Upload gagal (" + res.status + ")"));
    }
    return data.file;
  }

  async function loadLibraryList() {
    var token = getToken();
    if (!token) {
      setLibStatus("Silakan login dulu untuk mengakses Library.", true);
      listEl.innerHTML = "";
      return;
    }
    setLibStatus("Memuat daftar file...");
    try {
      var q = activeFilter !== "all" ? ("?kind=" + encodeURIComponent(activeFilter)) : "";
      var res = await fetch(getApiBase() + "/files.php" + q, {
        headers: { "Authorization": "Bearer " + token }
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok || !data.ok) throw new Error(data.error || "Gagal memuat library.");

      var files = data.files || [];
      setLibStatus(files.length ? (files.length + " file tersimpan di Library.") : "Belum ada file di Library.");
      renderList(files);
    } catch (err) {
      setLibStatus(err.message || "Gagal terhubung ke server.", true);
      listEl.innerHTML = "";
    }
  }

  function renderList(files) {
    clearPreviews();
    listEl.innerHTML = "";
    files.forEach(function (f) {
      var row = document.createElement("div");
      row.className = "lib-item";

      var preview = document.createElement("div");
      preview.className = "lib-preview";

      var badge = document.createElement("span");
      badge.className = "lib-badge";
      badge.textContent = String(f.kind).toUpperCase();
      preview.appendChild(badge);

      if (f.kind === "image") {
        var img = document.createElement("img");
        img.alt = f.original_name;
        img.loading = "lazy";
        preview.appendChild(img);
        fetchBlobUrl(f.id).then(function (url) {
          if (url) img.src = url;
        });
      } else if (f.kind === "video") {
        var vid = document.createElement("video");
        vid.muted = true;
        vid.playsInline = true;
        vid.preload = "metadata";
        preview.appendChild(vid);
        fetchBlobUrl(f.id).then(function (url) {
          if (!url) return;
          vid.src = url;
          vid.addEventListener("loadeddata", function () {
            try { vid.currentTime = 0.5; } catch (_) {}
          }, { once: true });
        });
      } else {
        var playBtn = document.createElement("button");
        playBtn.type = "button";
        playBtn.className = "lib-audio-btn";
        playBtn.title = "Putar pratinjau audio";
        playBtn.textContent = "▶";
        playBtn.addEventListener("click", async function () {
          if (previewAudio && previewAudioBtn === playBtn) {
            previewAudio.pause();
            previewAudio = null;
            playBtn.textContent = "▶";
            previewAudioBtn = null;
            return;
          }
          if (previewAudio) {
            previewAudio.pause();
            if (previewAudioBtn) previewAudioBtn.textContent = "▶";
          }
          playBtn.textContent = "…";
          var url = await fetchBlobUrl(f.id);
          if (!url) { playBtn.textContent = "▶"; return; }
          previewAudio = new Audio(url);
          previewAudioBtn = playBtn;
          playBtn.textContent = "■";
          previewAudio.addEventListener("ended", function () {
            playBtn.textContent = "▶";
            previewAudio = null;
            previewAudioBtn = null;
          });
          previewAudio.play().catch(function () { playBtn.textContent = "▶"; });
        });
        preview.appendChild(playBtn);
      }

      var meta = document.createElement("div");
      meta.className = "lib-meta";
      var nameEl = document.createElement("div");
      nameEl.className = "lib-name";
      nameEl.title = f.original_name;
      nameEl.textContent = f.original_name;
      var subEl = document.createElement("div");
      subEl.className = "lib-sub";
      subEl.textContent = fmtBytes(f.size_bytes);
      meta.appendChild(nameEl);
      meta.appendChild(subEl);

      var acts = document.createElement("div");
      acts.className = "lib-acts";

      var useBtn = document.createElement("button");
      useBtn.type = "button";
      useBtn.className = "primary";
      useBtn.textContent = "Pakai";
      useBtn.addEventListener("click", function () { useLibraryFile(f, useBtn); });

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.textContent = "Hapus";
      delBtn.addEventListener("click", function () { deleteLibraryFile(f, delBtn); });

      acts.appendChild(useBtn);
      acts.appendChild(delBtn);
      row.appendChild(preview);
      row.appendChild(meta);
      row.appendChild(acts);
      listEl.appendChild(row);
    });
  }

  async function useLibraryFile(item, btn) {
    var token = getToken();
    if (!token) return;
    btn.disabled = true;
    var prev = btn.textContent;
    btn.textContent = "Memuat...";
    try {
      var res = await fetch(getApiBase() + "/files.php?download=" + encodeURIComponent(item.id), {
        headers: { "Authorization": "Bearer " + token }
      });
      if (!res.ok) throw new Error("Gagal mengunduh file (" + res.status + ")");
      var blob = await res.blob();
      var file = new File([blob], item.original_name, { type: item.mime_type || blob.type });

      var appMode = item.kind === "image" ? "gambar" : (item.kind === "video" ? "video" : "musik");
      var modeBtn = document.querySelector('[data-appmode-btn="' + appMode + '"]');
      if (modeBtn) modeBtn.click();

      var inputId = item.kind === "image" ? "imgInput" : (item.kind === "video" ? "vidInput" : "fileInput");
      var input = document.getElementById(inputId);
      if (input && typeof DataTransfer !== "undefined") {
        var dt = new DataTransfer();
        dt.items.add(file);
        skipAutoUpload = true;
        input.files = dt.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
      closeModal();
    } catch (err) {
      setLibStatus(err.message || "Gagal memuat file.", true);
    } finally {
      btn.disabled = false;
      btn.textContent = prev;
    }
  }

  async function deleteLibraryFile(item, btn) {
    var token = getToken();
    if (!token) return;
    btn.disabled = true;
    try {
      var res = await fetch(getApiBase() + "/files.php?id=" + encodeURIComponent(item.id), {
        method: "DELETE",
        headers: { "Authorization": "Bearer " + token }
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok || !data.ok) throw new Error(data.error || "Gagal menghapus file.");
      loadLibraryList();
    } catch (err) {
      setLibStatus(err.message || "Gagal menghapus file.", true);
      btn.disabled = false;
    }
  }

  function openModal(defaultFilter) {
    if (!modal) return;
    setFilter(defaultFilter || "all");
    modal.hidden = false;
    loadLibraryList();
  }

  function closeModal() {
    clearPreviews();
    if (modal) modal.hidden = true;
  }

  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  if (modal) {
    modal.addEventListener("click", function (e) {
      if (e.target === modal) closeModal();
    });
  }

  filterBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      setFilter(b.dataset.libFilter || "all");
      loadLibraryList();
    });
  });

  if (uploadBtn && uploadInput) {
    uploadBtn.addEventListener("click", function () { uploadInput.click(); });
    uploadInput.addEventListener("change", async function () {
      var file = this.files && this.files[0];
      this.value = "";
      if (!file) return;
      setLibStatus("Mengupload " + file.name + " ke Library...");
      try {
        await uploadToLibrary(file, activeFilter === "all" ? "" : activeFilter);
        loadLibraryList();
      } catch (err) {
        setLibStatus(err.message || "Upload gagal.", true);
      }
    });
  }

  var openBindings = [
    ["libraryBtn", "audio"],
    ["imgLibraryBtn", "image"],
    ["vidLibraryBtn", "video"]
  ];
  openBindings.forEach(function (pair) {
    var el = document.getElementById(pair[0]);
    if (el) el.addEventListener("click", function () { openModal(pair[1]); });
  });

  [["fileInput", "audio"], ["imgInput", "image"], ["vidInput", "video"]].forEach(function (pair) {
    var input = document.getElementById(pair[0]);
    if (!input) return;
    input.addEventListener("change", function () {
      if (skipAutoUpload) {
        skipAutoUpload = false;
        return;
      }
      var file = this.files && this.files[0];
      if (!file || !getToken()) return;
      uploadToLibrary(file, pair[1]).catch(function () {});
    });
  });
})();
