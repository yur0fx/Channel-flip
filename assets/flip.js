/* The flip: a vertical channel roll. Posters whip past like a TV hunting for a station, slow down on the pick,
   then the pick's poster flies from the middle of the screen into its place on the page.
   Everything moves with transforms and opacity only, so it stays smooth on phones. */
window.CF_initFlip = function (cx) {
  "use strict";
  const { esc, posterUrl, chLabel } = cx;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = document.createElement("div");
  el.className = "reel"; el.hidden = true; el.setAttribute("aria-hidden", "true");
  el.innerHTML = '<div class="reel-strip"></div><canvas class="reel-noise" width="480" height="300"></canvas>';
  document.body.appendChild(el);
  const strip = el.firstChild, cv = el.lastChild, g = cv.getContext("2d");
  let skip = null, raf = 0;

  /* a few pre-made static frames, shuffled: cheaper than new noise every frame */
  const snow = [0, 1, 2, 3].map(() => {
    const im = g.createImageData(480, 300), d = im.data;
    for (let y = 0, i = 0; y < 300; y++) { const band = Math.random() < .06 ? 80 : 0; for (let x = 0; x < 480; x++, i += 4) { const v = Math.random() * 200 + band; d[i] = d[i + 1] = v; d[i + 2] = v + 14; d[i + 3] = 255; } }
    return im;
  });
  const hiss = () => { g.putImageData(snow[Math.random() * 4 | 0], 0, 0); raf = requestAnimationFrame(hiss); };

  const frame = a => {
    const u = posterUrl(a);
    return `<div class="rf">${u ? `<i style="background-image:url('${u}')"></i><img src="${u}" alt="" onerror="this.remove()">` : ""}<div class="rf-t"><span>${esc(chLabel(a))}</span><b>${esc(a.t)}</b></div></div>`;
  };
  const done = an => an.finished.catch(() => {});

  return {
    get busy() { return !!skip; },
    /* a second press while rolling jumps straight to the pick */
    skip() { if (skip) skip(); },
    preload(list) { list.forEach(a => { const u = posterUrl(a); if (u) { const i = new Image(); i.decoding = "async"; i.src = u; } }); },
    async run(list, land) {
      if (reduce) { skip = () => {}; land(); skip = null; return; }
      strip.innerHTML = list.map(frame).join("");
      el.hidden = false; el.style.opacity = 1;
      const n = list.length - 1, H = -100, anims = [];
      hiss();
      anims.push(el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90, fill: "both" }));
      anims.push(cv.animate([{ opacity: .85 }, { opacity: .26, offset: .14 }, { opacity: .16, offset: .7 }, { opacity: 0 }], { duration: 1250, fill: "both" }));
      const roll = strip.animate([
        { transform: "translate3d(0,0,0)", easing: "cubic-bezier(.45,.02,.2,1)" },
        { transform: `translate3d(0,${H * n - 3.2}%,0)`, offset: .86, easing: "cubic-bezier(.3,0,.3,1)" },
        { transform: `translate3d(0,${H * n}%,0)` }], { duration: 1250, fill: "both" });
      anims.push(roll);
      skip = () => anims.forEach(x => x.finish());
      await done(roll);
      cancelAnimationFrame(raf);

      const from = strip.lastElementChild.querySelector("img"), a = from && from.getBoundingClientRect();
      scrollTo(0, 0);
      land();
      const to = document.querySelector("#tvContent .poster"), b = to && to.getBoundingClientRect(), out = { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" };
      const fades = [el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: "both" })];
      if (a && b && a.width && b.width) {
        from.style.visibility = "hidden";
        strip.lastElementChild.lastElementChild.style.visibility = "hidden";
        to.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width},${a.height / b.height})` }, { transform: "none" }], { duration: 560, easing: "cubic-bezier(.2,.85,.2,1)" });
      }
      document.querySelectorAll("#tvContent [data-in]").forEach((x, k) => x.animate(
        [{ opacity: 0, transform: "translate3d(-22px,0,0)" }, { opacity: 1, transform: "none" }], { ...out, fill: "backwards", delay: 90 + k * 45 }));
      const h = document.querySelector("#titleLink");
      if (h) h.animate([{ textShadow: "-14px 0 0 #ff2d55aa, 14px 0 0 #19e3ffaa" }, { textShadow: "4px 0 0 #ff2d5588, -4px 0 0 #19e3ff88", offset: .45 }, { textShadow: "0 0 0 #ff2d5500, 0 0 0 #19e3ff00" }], { duration: 480, delay: 80, fill: "backwards" });
      skip = null;
      await done(fades[0]);
      if (!skip) { el.hidden = true; strip.innerHTML = ""; }
    }
  };
};
