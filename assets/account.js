/* Accounts: sign in, and keep loved / watchlist / seen lists and filters the same on every device.
   Lists always live in this browser first; the account is a copy that both sides are merged into. Each sync
   compares with what was last synced, so additions and removals from several devices all survive. */
window.CF_initAccount = function (cx) {
  "use strict";
  const cfg = window.CF_ACCOUNT;
  if (!cfg) return { touch() {} };
  const PRE = { anime: "cf3.", manga: "cfm." }, LISTS = ["loved", "saved", "seen", "friend"];
  const PREFS = ["pool", "genres", "avoid", "match", "types", "lengths", "eras", "studios", "time", "min", "starters", "unaired", "hideSeen"];
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const drop = k => { try { localStorage.removeItem(k); } catch (e) {} };
  const BASE = "cf.account.base", ON = "cf.account.on";
  let api = null, user = null, timer = 0, busy = null, again = false, note = "", mode = "in", loading = null;

  /* ---- data ---- */
  const ids = l => Array.isArray(l) ? [...new Set(l.filter(Number.isInteger))] : [];
  const clean = d => { const o = { prefs: d && d.prefs && typeof d.prefs === "object" ? d.prefs : null }; LISTS.forEach(k => o[k] = ids(d && d[k])); return o; };
  const parse = s => { try { return clean(JSON.parse(s)); } catch (e) { return clean(null); } };
  const readLocal = () => Object.fromEntries(Object.entries(PRE).map(([sec, p]) => {
    const prefs = {}; PREFS.forEach(k => { const v = get(p + k, undefined); if (v !== undefined) prefs[k] = v; });
    return [sec, clean({ ...Object.fromEntries(LISTS.map(k => [k, get(p + k, [])])), prefs: Object.keys(prefs).length ? prefs : null })];
  }));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function mergeList(base, local, remote) {
    const b = new Set(base), l = new Set(local), out = remote.filter(x => l.has(x) || !b.has(x));
    const has = new Set(out); local.forEach(x => { if (!b.has(x) && !has.has(x)) out.push(x); });
    return out;
  }
  const mergeSec = (b, l, r) => ({
    prefs: b.prefs && !same(b.prefs, l.prefs) ? l.prefs : r.prefs || l.prefs,
    ...Object.fromEntries(LISTS.map(k => [k, mergeList(b[k], l[k], r[k])]))
  });
  const merge = (b, l, r) => ({ anime: mergeSec(b.anime, l.anime, r.anime), manga: mergeSec(b.manga, l.manga, r.manga) });
  const blank = () => ({ anime: clean(null), manga: clean(null) });
  function base() { const b = get(BASE, null); return b && user && b.uid === user.uid ? { anime: clean(b.anime), manga: clean(b.manga) } : blank(); }
  function writeLocal(d) {
    const now = readLocal();
    for (const sec in PRE) {
      LISTS.forEach(k => { if (!same(now[sec][k], d[sec][k])) put(PRE[sec] + k, d[sec][k]); });
      if (d[sec].prefs && !same(now[sec].prefs, d[sec].prefs)) for (const k in d[sec].prefs) if (PREFS.includes(k)) put(PRE[sec] + k, d[sec].prefs[k]);
    }
    if (!same(now[cx.section], readLocal()[cx.section])) cx.reload();
  }

  async function sync() {
    if (!api || !user) return;
    if (busy) { again = true; return busy; }
    clearTimeout(timer); say("Saving…");
    const uid = user.uid;
    busy = (async () => {
      const start = readLocal(), b = base();
      const res = await api.sync(doc => {
        const remote = doc ? { anime: parse(doc.anime), manga: parse(doc.manga) } : blank();
        const out = merge(b, start, remote);
        return { out, changed: !doc || !same(out, remote), data: { anime: JSON.stringify(out.anime), manga: JSON.stringify(out.manga) } };
      });
      if (!user || user.uid !== uid) return;
      const late = readLocal(), done = merge(start, late, res.out);     /* keep anything tapped while saving */
      put(BASE, { uid, ...res.out }); writeLocal(done);
      say("Everything is saved.");
      if (!same(done, res.out)) again = true;
    })();
    try { await busy; }
    catch (e) { console.warn("sync", e && e.code || e); say(navigator.onLine === false ? "You're offline. Changes are kept here and saved when you're back." : "Couldn't reach your account just now. Your changes are kept on this device; trying again shortly."); later(30000); busy = null; throw e; }
    busy = null;
    if (again) { again = false; later(800); }
  }
  const later = ms => { clearTimeout(timer); timer = setTimeout(() => sync().catch(() => {}), ms); };

  /* ---- interface ---- */
  const $ = id => document.getElementById(id);
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "acc-btn"; btn.id = "accBtn"; btn.setAttribute("aria-haspopup", "dialog"); btn.textContent = "Sign in";
  document.querySelector("nav.sect").after(btn);
  const dlg = document.createElement("dialog");
  dlg.className = "acc"; dlg.id = "accDlg"; dlg.setAttribute("aria-labelledby", "accTitle");
  dlg.innerHTML = `<button type="button" class="gx" id="accClose" aria-label="Close">✕</button>
  <div id="accOut"><h2 id="accTitle">Save your progress</h2><p class="acc-p">Sign in and your loved list, watchlist, seen list and filters follow you to every device.</p>
    <button type="button" class="acc-g" id="accGoogle">Continue with Google</button>
    <p class="acc-or">or use your email</p>
    <form id="accForm"><label for="accEmail">Email</label><input class="mini-in" type="email" id="accEmail" autocomplete="email" required>
      <label for="accPass">Password</label><input class="mini-in" type="password" id="accPass" required minlength="8">
      <p class="acc-err" id="accErr" role="alert" hidden></p>
      <button type="submit" class="acc-go" id="accGo"></button></form>
    <div class="acc-row"><button type="button" class="linkbtn" id="accMode"></button><button type="button" class="linkbtn" id="accForgot">Forgot password?</button></div>
    <p class="acc-fine">Only your email address and your lists are stored, using Google Firebase. You can delete your account here at any time.</p></div>
  <div id="accIn" hidden><h2>Your account</h2><p class="acc-p" id="accWho"></p><p class="acc-state" id="accState" role="status"></p>
    <dl class="acc-n" id="accNums"></dl>
    <button type="button" class="btn" id="accLeave">Sign out</button>
    <details class="acc-del"><summary>Delete my account</summary><p>This removes your account and the lists saved in it. The lists on this device stay.</p>
      <form id="accDelForm"><label for="accDelPass" id="accDelLab">Your password, to confirm</label><input class="mini-in" type="password" id="accDelPass" autocomplete="current-password"><p class="acc-err" id="accDelErr" role="alert" hidden></p><button type="submit" class="btn acc-danger">Delete account</button></form></details></div>`;
  document.body.appendChild(dlg);

  function say(t) { note = t; $("accState").textContent = t; }
  function paint() {
    $("accOut").hidden = !!user; $("accIn").hidden = !user;
    btn.textContent = user ? (user.email[0] || "•").toUpperCase() : "Sign in"; btn.classList.toggle("on", !!user);
    btn.setAttribute("aria-label", user ? "Your account, " + user.email : "Sign in"); btn.title = user ? user.email : "";
    if (user) {
      const d = readLocal(), n = k => (d.anime[k].length + d.manga[k].length).toLocaleString("en");
      $("accWho").textContent = user.email; $("accNums").innerHTML = `<div><dt>Loved</dt><dd>${n("loved")}</dd></div><div><dt>Watchlist</dt><dd>${n("saved")}</dd></div><div><dt>Seen or read</dt><dd>${n("seen")}</dd></div>`;
      $("accDelPass").hidden = $("accDelLab").hidden = user.google; $("accDelPass").required = !user.google;
    }
    const up = mode === "up";
    $("accGo").textContent = up ? "Create account" : "Sign in"; $("accMode").textContent = up ? "I already have an account" : "New here? Create an account";
    $("accForgot").hidden = up; $("accPass").autocomplete = up ? "new-password" : "current-password";
  }
  const MSG = {
    "auth/invalid-credential": "That email and password don't match. Check them, or create an account.", "auth/user-not-found": "There's no account with that email yet.", "auth/wrong-password": "That password isn't right.",
    "auth/email-already-in-use": "There's already an account with that email. Sign in instead.", "auth/weak-password": "Use a password of at least 8 characters.", "auth/invalid-email": "That email address doesn't look right.",
    "auth/too-many-requests": "Too many tries. Wait a few minutes, or reset your password.", "auth/network-request-failed": "No connection. Check your internet and try again.", "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site, or use your email.",
    "auth/user-disabled": "This account has been turned off.",
    "auth/unauthorized-domain": "This site's address isn't on the Authorized domains list in Firebase yet.",
    "auth/operation-not-allowed": "This way of signing in isn't switched on in Firebase yet.",
    "auth/configuration-not-found": "Authentication isn't set up in Firebase yet.",
    "auth/account-exists-with-different-credential": "You already have an account with this email. Sign in with your email and password instead."
  };
  function fail(e, where) {
    const c = e && e.code, el = $(where || "accErr");
    if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") { el.hidden = true; return; }
    console.warn("account", c || e); el.classList.remove("good"); el.textContent = MSG[c] || "That didn't work. Try again in a moment. (" + String(c || e && e.message || "unknown").slice(0, 120) + ")"; el.hidden = false;
  }
  async function act(el, fn, where) {
    const all = [...dlg.querySelectorAll("button:not(.gx)")]; all.forEach(b => b.disabled = true); $(where || "accErr").hidden = true;
    try { await fn(await load()); } catch (e) { fail(e, where); } finally { all.forEach(b => b.disabled = false); }
  }
  function load() {
    return loading || (loading = import(new URL("assets/firebase.js?v=1", document.baseURI).href).then(m => {
      api = m.connect(cfg);
      return new Promise(ready => api.onUser(u => {
        const before = user; user = u; if (!u) say(""); else if (!before) say("Saving…");
        if (u) { put(ON, 1); $("accPass").value = ""; if (!before || before.uid !== u.uid) sync().catch(() => {}).then(paint); } else drop(ON);
        paint(); ready(api);
      }));
    }).catch(e => { loading = null; throw e; }));
  }
  async function leave() {
    /* the account has a copy of everything, so clear this device for whoever uses it next */
    try { await sync(); if (busy) await busy; } catch (e) { say("Couldn't save your latest changes, so you're still signed in. Check your connection and try again."); return; }
    clearTimeout(timer); again = false; user = null; drop(BASE); drop(ON);
    for (const p of Object.values(PRE)) LISTS.forEach(k => put(p + k, []));
    await api.signOut(); cx.reload(); paint(); dlg.close();
  }
  btn.onclick = () => { paint(); dlg.showModal(); load().catch(e => fail(e)); };
  $("accClose").onclick = () => dlg.close();
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  $("accMode").onclick = () => { mode = mode === "in" ? "up" : "in"; $("accErr").hidden = true; paint(); };
  /* no waiting before the Google window opens, or Safari treats it as an unwanted pop-up */
  $("accGoogle").onclick = e => { if (api) act(e.target, () => api.google()); else act(e.target, a => a.google()); };
  $("accForm").onsubmit = e => { e.preventDefault(); const m = $("accEmail").value.trim(), p = $("accPass").value; act($("accGo"), a => mode === "up" ? a.signUp(m, p) : a.signIn(m, p)); };
  $("accForgot").onclick = e => {
    const m = $("accEmail").value.trim(), er = $("accErr");
    if (!m) { er.classList.remove("good"); er.textContent = "Type your email address first, then tap this again."; er.hidden = false; $("accEmail").focus(); return; }
    act(e.target, async a => { await a.reset(m).catch(x => { if (x.code !== "auth/user-not-found") throw x; }); er.classList.add("good"); er.textContent = "If there's an account for " + m + ", a reset link is on its way."; er.hidden = false; });
  };
  $("accLeave").onclick = e => act(e.target, leave, "accDelErr");
  $("accDelForm").onsubmit = e => {
    e.preventDefault(); clearTimeout(timer); const pw = $("accDelPass").value;
    act(e.target, async a => { if (busy) await busy.catch(() => {}); clearTimeout(timer); await a.remove(user.google ? undefined : pw); clearTimeout(timer); $("accDelPass").value = ""; drop(BASE); drop(ON); paint(); dlg.close(); }, "accDelErr");
  };
  addEventListener("online", () => later(500));
  document.addEventListener("visibilitychange", () => { if (user) document.hidden ? sync().catch(() => {}) : later(300); });
  if (get(ON, 0)) load().catch(() => {});
  paint();
  return { touch() { if (user) { const b = base(), l = readLocal(); if (!same(b, l)) later(1500); } } };
};
