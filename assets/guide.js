/* The Guide: a full-screen genre picker plus a browsable list of everything on the dial.
   Shared by index.html and manga.html, which pass in their data and actions. */
window.CF_initGuide = function (cx) {
  "use strict";
  const { DATA, state, noun, esc, posterUrl } = cx;
  const $ = id => document.getElementById(id);
  const dlg = $("guide"), body = $("gBody"), PAGE = 48;
  const total = new Map();
  DATA.forEach(a => a.g.forEach(g => total.set(g, (total.get(g) || 0) + 1)));
  const groups = window.CF_GENRES.groups.map(gr => ({ n: gr.n, g: gr.g.filter(([n]) => total.has(n)) })).filter(gr => gr.g.length);
  const cells = new Map(), cells0 = groups.reduce((n, gr) => n + gr.g.length, 0), FOLD = 8;
  let tab = "genres", shown = PAGE;

  /* ---- genres ---- */
  $("gJump").innerHTML = groups.map((gr, k) => `<button type="button" data-k="${k}">${esc(gr.n)}</button>`).join("");
  $("gJump").querySelectorAll("button").forEach(b => b.onclick = () => {
    if ($("gFind").value) { $("gFind").value = ""; $("gFind").oninput({ target: $("gFind") }); }
    const sec = $("gg" + b.dataset.k);
    body.scrollTo({ top: sec.offsetTop - $("gJump").offsetHeight - 14, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  $("gFind").placeholder = `Search ${cells0} genres and themes…`;
  $("gGroups").innerHTML = groups.map((gr, k) => `<section class="ggroup" id="gg${k}"><h3>${esc(gr.n)}</h3><div class="ggrid">${gr.g.map(([n, hint]) =>
    `<div class="gcell" data-g="${esc(n)}"><button type="button" class="gwant"><span class="gn">${esc(n)}${hint ? `<small>${esc(hint)}</small>` : ""}</span><span class="gc"></span></button><button type="button" class="gskip"><span aria-hidden="true">Skip</span></button></div>`).join("")}</div>${gr.g.length > FOLD ? `<button type="button" class="gall">Show ${gr.g.length - FOLD} more</button>` : ""}</section>`).join("");
  /* phones fold long groups; the stylesheet decides, so rotating to a wide screen shows everything */
  $("gGroups").querySelectorAll(".gall").forEach(b => b.onclick = () => b.parentElement.classList.add("open"));
  $("gGroups").querySelectorAll(".gcell").forEach(el => {
    const g = el.dataset.g, want = el.querySelector(".gwant"), skip = el.querySelector(".gskip");
    skip.setAttribute("aria-label", "Skip " + g);
    cells.set(g, { el, want, skip, count: el.querySelector(".gc") });
    want.onclick = () => cx.setGenre(g, state.genres.has(g) ? "" : "want");
    skip.onclick = () => cx.setGenre(g, state.avoid.has(g) ? "" : "skip");
  });
  function paintGenres() {
    /* how many titles you'd have if you tapped each genre, given every other filter */
    const n = new Map(), want = [...state.genres], any = state.match === "any";
    const inPool = a => !want.length || (any ? want.some(g => a.g.includes(g)) : want.every(g => a.g.includes(g)));
    for (const a of cx.base()) {
      if (a.g.some(g => state.avoid.has(g))) continue;
      if (!any && !inPool(a)) continue;
      for (const g of a.g) n.set(g, (n.get(g) || 0) + 1);
    }
    for (const [g, c] of cells) {
      const w = state.genres.has(g), s = state.avoid.has(g), k = n.get(g) || 0;
      c.el.classList.toggle("on", w); c.el.classList.toggle("off", s); c.el.classList.toggle("zero", !k && !w && !s);
      c.want.setAttribute("aria-pressed", w); c.skip.setAttribute("aria-pressed", s);
      c.count.textContent = s ? "" : k.toLocaleString("en");
    }
    document.querySelectorAll("#gMatch button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === state.match));
    $("gMatch").hidden = state.genres.size < 2;
  }
  $("gFind").oninput = e => {
    const q = e.target.value.trim().toLowerCase(); let hits = 0;
    $("gGroups").classList.toggle("finding", !!q);
    $("gGroups").querySelectorAll(".ggroup").forEach(sec => {
      let any = false;
      sec.querySelectorAll(".gcell").forEach(c => { const ok = !q || c.textContent.toLowerCase().includes(q); c.hidden = !ok; if (ok) { any = true; hits++; } });
      sec.hidden = !any;
    });
    $("gNone").hidden = !!hits;
  };
  document.querySelectorAll("#gMatch button").forEach(b => b.onclick = () => { state.match = b.dataset.m; cx.changed(); });

  /* ---- list ---- */
  const SORT = {
    pop: (x, y) => y.m - x.m, score: (x, y) => y.s - x.s || y.m - x.m,
    new: (x, y) => y.y - x.y || y.m - x.m, az: (x, y) => x.t.localeCompare(y.t)
  };
  function paintList() {
    const all = [...cx.pool()], by = $("gSort").value;
    if (by !== "fit") all.sort(SORT[by]);
    $("gList").innerHTML = all.slice(0, shown).map(a => `<button type="button" class="rec" data-id="${a.i}"><span class="rp" data-l="${esc((a.t || "?").trim()[0] || "?")}">${posterUrl(a) ? `<img src="${posterUrl(a)}" alt="" loading="lazy" onerror="this.remove()">` : ""}${a.s > 0 ? `<b class="rs">★ ${a.s.toFixed(1)}</b>` : ""}</span><span class="rt">${esc(a.t)}</span><span class="rm2">${esc(a.ty)}, ${a.y || "?"}</span></button>`).join("");
    $("gList").querySelectorAll(".rec").forEach(b => b.onclick = () => { dlg.close(); cx.tuneTo(+b.dataset.id); });
    $("gMore").hidden = all.length <= shown;
    $("gEmpty").hidden = !!all.length;
  }
  $("gSort").onchange = () => { shown = PAGE; paintList(); body.scrollTop = 0; };
  $("gMore").onclick = () => { shown += PAGE; paintList(); };

  /* ---- frame ---- */
  function paint() {
    if (!dlg.open) return;
    const n = cx.pool().length, w = [...state.genres], s = [...state.avoid];
    $("gtList").textContent = `List (${n.toLocaleString("en")})`;
    $("gFlip").textContent = n ? `Flip ${n.toLocaleString("en")} ${noun(n)}` : "Nothing matches";
    $("gFlip").disabled = !n;
    $("gSum").innerHTML = (w.length ? `<b>${w.map(esc).join(state.match === "any" ? " or " : " + ")}</b>` : "Any genre") + (s.length ? `<span>, skipping ${s.map(esc).join(", ")}</span>` : "");
    $("gClear").hidden = !w.length && !s.length;
    if (tab === "genres") paintGenres(); else paintList();
  }
  function setTab(t) {
    tab = t; shown = PAGE; body.scrollTop = 0;
    $("gtGenres").setAttribute("aria-selected", t === "genres"); $("gtList").setAttribute("aria-selected", t === "list");
    $("gpGenres").hidden = t !== "genres"; $("gpList").hidden = t !== "list";
    paint();
  }
  $("gtGenres").onclick = () => setTab("genres");
  $("gtList").onclick = () => setTab("list");
  $("gClose").onclick = () => dlg.close();
  $("gClear").onclick = () => cx.clearGenres();
  $("gFlip").onclick = () => { dlg.close(); cx.flip(); };
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", () => document.documentElement.classList.remove("locked"));
  return {
    open(t) { document.documentElement.classList.add("locked"); if (!dlg.open) dlg.showModal(); setTab(t || "genres"); },
    refresh: paint
  };
};
