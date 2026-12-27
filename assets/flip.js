/* The flip is one uninterrupted movement: the current page rolls up and out, a few channels stream past, and the
   new page is the last channel in that same roll, so it glides to rest instead of stopping and then appearing.
   All building and image decoding happens before anything moves; only transforms and opacity are animated. */
window.CF_initFlip = function (cx) {
  "use strict";
  const { esc, posterUrl, chLabel } = cx;
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const T = 1500, ROLL = "cubic-bezier(.5,0,.1,1)", SETTLE = "cubic-bezier(.16,1,.3,1)", ENTER = .4;
  const el = document.createElement("div");
  el.className = "reel"; el.setAttribute("aria-hidden", "true");
  el.innerHTML = '<div class="reel-strip"></div><canvas class="reel-noise" width="480" height="300"></canvas>';
  document.body.appendChild(el);
  const strip = el.firstChild, cv = el.lastChild, g = cv.getContext("2d");
  let run = 0, live = null, raf = 0, ready = null;

  const snow = [0, 1, 2, 3].map(() => {
    const im = g.createImageData(480, 300), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 210; d[i] = d[i + 1] = v; d[i + 2] = v + 14; d[i + 3] = 255; }
    return im;
  });
  let beat = 0;
  const hiss = () => { if (++beat & 1) g.putImageData(snow[Math.random() * 4 | 0], 0, 0); raf = requestAnimationFrame(hiss); };

  const panel = (a, k) => {
    const u = posterUrl(a);
    return `<div class="rf" style="top:${(k + 1) * 100}%">${u ? `<i style="background-image:url('${u}')"></i><img src="${u}" alt="" onerror="this.remove()">` : ""}<div class="rf-t"><span>${esc(chLabel(a))}</span><b>${esc(a.t)}</b></div></div>`;
  };
  /* build the passing channels ahead of time, while nothing is moving */
  function prepare(by) {
    if (live) return;
    strip.innerHTML = by.map(panel).join(""); ready = by;
    strip.querySelectorAll("img").forEach(i => i.decode && i.decode().catch(() => {}));
  }
  const parts = () => [...document.querySelectorAll("#tvContent [data-in]")];
  const frame = () => new Promise(z => { let n = 0; const go = () => ++n > 1 ? z() : requestAnimationFrame(go); requestAnimationFrame(go); setTimeout(z, 120); });

  /* a light version for Back and for tapping a recommendation: the new page eases in from the given side */
  function enter(dir) {
    if (still()) return;
    const p = document.querySelector("#tvContent .poster"), o = d => ({ duration: d, easing: SETTLE, fill: "backwards" });
    if (p) p.animate([{ opacity: 0, transform: `translate3d(0,${dir * 70}px,0) scale(.97)` }, { opacity: 1, transform: "none" }], o(750));
    parts().forEach((x, k) => x.animate([{ opacity: 0, transform: `translate3d(0,${dir * (34 + k * 8)}px,0)` }, { opacity: 1, transform: "none" }], o(620 + k * 50)));
  }

  return {
    get busy() { return !!live; },
    skip() { if (live) live.forEach(x => { try { x.finish(); } catch (e) {} }); },
    prepare, enter,
    async run(by, swap) {
      if (still()) { swap(); return; }
      const me = ++run; live = [];
      if (ready !== by) { live = null; prepare(by); live = []; }
      const box = document.getElementById("screen"), old = document.getElementById("tvContent");

      /* the page on screen now becomes the first panel, exactly where it is */
      const r = old.getBoundingClientRect(), ghost = old.cloneNode(true), first = document.createElement("div");
      ghost.removeAttribute("id"); ghost.querySelectorAll("[id]").forEach(x => x.removeAttribute("id"));
      ghost.className = "ghost"; ghost.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px`;
      first.className = "rf0"; first.appendChild(ghost); strip.prepend(first);
      el.classList.add("on"); box.classList.add("rolling"); document.documentElement.classList.add("rolling");
      const n = by.length + 1, vh = innerHeight;
      scrollTo(0, 0);
      swap();                                   /* build the new page now, before anything moves */
      const page = document.getElementById("tvContent"), poster = page.querySelector(".poster");
      const hold = page.animate([{ transform: `translate3d(0,${n * vh}px,0)` }, { transform: `translate3d(0,${n * vh}px,0)` }], { duration: 1e5 });
      const b = poster && poster.offsetWidth ? { x: poster.offsetLeft + poster.offsetWidth / 2, w: poster.offsetWidth, h: poster.offsetHeight } : null;
      const left = page.offsetLeft ? 0 : page.getBoundingClientRect().left;
      const big = poster && poster.querySelector("img");
      if (big && big.decode) await Promise.race([big.decode().catch(() => {}), new Promise(z => setTimeout(z, 90))]);
      await frame();
      if (me !== run) return;

      const o = { duration: T, easing: ROLL, fill: "both" }, add = (x, k, t) => { const a = x.animate(k, t); live.push(a); return a; };
      hiss();
      add(cv, [{ opacity: 0 }, { opacity: .3, offset: .22 }, { opacity: .12, offset: .5 }, { opacity: 0, offset: .8 }, { opacity: 0 }], { duration: T, fill: "both" });
      const roll = add(strip, [{ transform: "translate3d(0,0,0)" }, { transform: `translate3d(0,${-n * vh}px,0)` }], o);
      add(page, [{ transform: `translate3d(0,${n * vh}px,0)` }, { transform: "translate3d(0,0,0)" }], { ...o, fill: "backwards" });
      hold.cancel();
      /* inside the moving page everything trails a little and settles one after another, still in motion */
      const late = { delay: T * ENTER, easing: SETTLE, fill: "backwards" };
      if (b) {
        const phone = innerWidth <= 760, px = poster.getBoundingClientRect(), dx = innerWidth / 2 - (px.left + px.width / 2), s = Math.min(1.5, Math.min(vh * .54, 540) / b.h);
        add(poster, [{ transform: `translate3d(${dx}px,${phone ? 60 : 30}px,0) scale(${s})` }, { transform: "none" }], { ...late, duration: 1150 });
      }
      parts().forEach((x, k) => {
        add(x, [{ transform: `translate3d(0,${70 + k * 30}px,0)` }, { transform: "none" }], { ...late, duration: 950 + k * 45 });
        x.animate([{ opacity: 0 }, { opacity: 1 }], { delay: T * .5 + k * 45, duration: 480, easing: "ease-out", fill: "backwards" });
      });
      document.querySelectorAll("#tvContent .recs, .lists").forEach(x => x.animate([{ opacity: 0 }, { opacity: 1 }], { delay: T * .75, duration: 600, fill: "backwards" }));
      const all = live;
      await roll.finished.catch(() => {});
      cancelAnimationFrame(raf);
      el.classList.remove("on"); strip.textContent = ""; ready = null;
      await Promise.all(all.map(a => a.finished.catch(() => {})));
      if (me === run) { box.classList.remove("rolling"); document.documentElement.classList.remove("rolling"); live = null; }
    }
  };
};
