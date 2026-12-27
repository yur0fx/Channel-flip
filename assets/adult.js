/* The 18+ check: asks for a date of birth before anything in the Adult 18+ category is shown. The date is only
   compared and then forgotten; this browser remembers just the outcome. It's self-declared, like any site's. */
window.CF_adult = (function () {
  "use strict";
  const KEY = "cf.adult", DAY = 864e5, NAME = "Adult 18+";
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const write = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} };
  let mem = read(), dlg, then;
  const ok = () => mem.ok === 1;
  const blocked = () => !ok() && mem.no && Date.now() - mem.no < DAY;
  function age(y, m, d) {
    const b = new Date(y, m - 1, d); b.setFullYear(y); const n = new Date();
    if (b.getFullYear() !== y || b.getMonth() !== m - 1 || b.getDate() !== d || b > n || y < n.getFullYear() - 120) return NaN;
    return n.getFullYear() - y - (n.getMonth() < m - 1 || (n.getMonth() === m - 1 && n.getDate() < d) ? 1 : 0);
  }
  function build() {
    const months = "January February March April May June July August September October November December".split(" ");
    dlg = document.createElement("dialog"); dlg.className = "acc"; dlg.id = "ageDlg"; dlg.setAttribute("aria-labelledby", "ageT");
    dlg.innerHTML = `<button type="button" class="gx" id="ageX" aria-label="Close">✕</button><h2 id="ageT">Confirm your age</h2>
      <div id="ageAsk"><p class="acc-p">Adult 18+ has titles with graphic violence, horror and grown-up themes. Enter your date of birth to open it.</p>
      <form id="ageForm"><div class="age-row"><div><label for="ageM">Month</label><select class="mini-in" id="ageM" required autocomplete="bday-month"><option value="">Month</option>${months.map((m, i) => `<option value="${i + 1}">${m}</option>`).join("")}</select></div>
      <div><label for="ageD">Day</label><input class="mini-in" id="ageD" inputmode="numeric" pattern="[0-9]{1,2}" maxlength="2" placeholder="DD" required autocomplete="bday-day"></div>
      <div><label for="ageY">Year</label><input class="mini-in" id="ageY" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="YYYY" required autocomplete="bday-year"></div></div>
      <p class="acc-err" id="ageErr" role="alert" hidden></p><button type="submit" class="acc-go">Continue</button></form>
      <p class="acc-fine">Your date of birth isn't saved or sent anywhere.</p></div>
      <div id="ageNo" hidden><p class="acc-p">This category is only for people aged 18 and over. Everything else on Channel Flip is still open to you.</p><button type="button" class="acc-g" id="ageBack">Back to Channel Flip</button></div>`;
    document.body.appendChild(dlg);
    const $ = id => document.getElementById(id), close = () => dlg.close();
    $("ageX").onclick = $("ageBack").onclick = close;
    dlg.addEventListener("click", e => { if (e.target === dlg) close(); });
    dlg.addEventListener("close", () => { $("ageForm").reset(); $("ageErr").hidden = true; then = null; });
    $("ageForm").onsubmit = e => {
      e.preventDefault();
      const a = age(+$("ageY").value, +$("ageM").value, +$("ageD").value);
      if (isNaN(a)) { $("ageErr").textContent = "That isn't a real date. Check the day, month and year."; $("ageErr").hidden = false; return; }
      if (a < 18) { mem = { no: Date.now() }; write(mem); show(); return; }
      mem = { ok: 1 }; write(mem); const go = then; close(); if (go) go();
    };
  }
  function show() { document.getElementById("ageAsk").hidden = blocked(); document.getElementById("ageNo").hidden = !blocked(); }
  return {
    NAME, ok,
    /* runs `go` straight away if already confirmed, otherwise asks first */
    ask(go) { mem = read(); if (ok()) { go(); return; } if (!dlg) build(); then = go; show(); if (!dlg.open) dlg.showModal(); }
  };
})();
