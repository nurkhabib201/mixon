"use strict";
(function () {
  var TOKEN_KEY = "mixon_auth_token";
  var API_KEY = "mixon_api_base";

  function isNativeShell() {
    return location.protocol === "capacitor:" || (location.hostname === "localhost" && location.port === "" && !location.pathname.startsWith("/Mixon"));
  }

  function defaultApiBase() {
    var saved = localStorage.getItem(API_KEY);
    if (saved) return saved.replace(/\/+$/, "");
    if (isNativeShell()) return "http://192.168.1.4/Mixon/api";
    return "./api";
  }

  function getApiBase() {
    var el = document.getElementById("authApiUrl");
    var val = el ? el.value.trim() : "";
    return (val || defaultApiBase()).replace(/\/+$/, "");
  }

  var gate = document.getElementById("authGate");
  var tabLogin = document.getElementById("authTabLogin");
  var tabReg = document.getElementById("authTabReg");
  var nameWrap = document.getElementById("authNameWrap");
  var form = document.getElementById("authForm");
  var submitBtn = document.getElementById("authSubmitBtn");
  var errBox = document.getElementById("authError");
  var apiInput = document.getElementById("authApiUrl");
  var userNameEl = document.getElementById("authUserName");
  var userRoleEl = document.getElementById("authUserRole");
  var adminLinkEl = document.getElementById("authAdminLink");
  var logoutBtn = document.getElementById("authLogoutBtn");

  var mode = "login";

  if (apiInput) {
    apiInput.value = defaultApiBase();
    apiInput.addEventListener("change", function () {
      var v = apiInput.value.trim().replace(/\/+$/, "");
      if (v) localStorage.setItem(API_KEY, v);
    });
  }

  function setError(msg) {
    if (!errBox) return;
    if (!msg) {
      errBox.textContent = "";
      errBox.classList.remove("show");
    } else {
      errBox.textContent = msg;
      errBox.classList.add("show");
    }
  }

  function setMode(next) {
    mode = next;
    setError("");
    var isReg = mode === "register";
    if (tabLogin) tabLogin.classList.toggle("active", !isReg);
    if (tabReg) tabReg.classList.toggle("active", isReg);
    if (nameWrap) nameWrap.style.display = isReg ? "block" : "none";
    var nameInput = document.getElementById("authName");
    if (nameInput) nameInput.required = isReg;
    if (submitBtn) submitBtn.textContent = isReg ? "Daftar & Masuk sebagai Client" : "Masuk ke Studio";
  }

  if (tabLogin) tabLogin.addEventListener("click", function () { setMode("login"); });
  if (tabReg) tabReg.addEventListener("click", function () { setMode("register"); });

  function applyAuthenticatedUser(user) {
    document.body.classList.add("auth-ready");
    if (userNameEl) userNameEl.textContent = user.name || user.email || "User";
    if (userRoleEl) {
      userRoleEl.textContent = user.role === "admin" ? "Admin" : "Client";
      userRoleEl.classList.toggle("admin", user.role === "admin");
    }
    if (adminLinkEl) {
      adminLinkEl.style.display = user.role === "admin" ? "inline-flex" : "none";
    }
    window.MIXON_USER = user;
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    document.body.classList.remove("auth-ready");
    window.MIXON_USER = null;
  }

  async function apiFetch(path, options) {
    var base = getApiBase();
    var res = await fetch(base + path, options);
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok || !data.ok) {
      throw new Error(data.error || ("HTTP " + res.status));
    }
    return data;
  }

  if (form) {
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      setError("");
      var email = (document.getElementById("authEmail").value || "").trim();
      var password = document.getElementById("authPassword").value || "";
      var name = (document.getElementById("authName").value || "").trim();

      if (apiInput && apiInput.value.trim()) {
        localStorage.setItem(API_KEY, apiInput.value.trim().replace(/\/+$/, ""));
      }

      submitBtn.disabled = true;
      var prevText = submitBtn.textContent;
      submitBtn.textContent = "Memproses...";
      try {
        var endpoint = mode === "register" ? "/auth.php?action=register" : "/auth.php?action=login";
        var payload = mode === "register" ? { name: name, email: email, password: password } : { email: email, password: password };
        var data = await apiFetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        localStorage.setItem(TOKEN_KEY, data.token);
        applyAuthenticatedUser(data.user);
      } catch (err) {
        setError(err.message || "Gagal terhubung ke server.");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = prevText;
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async function () {
      var token = localStorage.getItem(TOKEN_KEY);
      if (token) {
        try {
          await apiFetch("/auth.php?action=logout", {
            method: "POST",
            headers: { "Authorization": "Bearer " + token }
          });
        } catch (_) {}
      }
      clearSession();
    });
  }

  (async function verifyExistingSession() {
    var token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      clearSession();
      return;
    }
    try {
      var data = await apiFetch("/auth.php?action=me", {
        method: "GET",
        headers: { "Authorization": "Bearer " + token }
      });
      applyAuthenticatedUser(data.user);
    } catch (_) {
      clearSession();
    }
  })();
})();
