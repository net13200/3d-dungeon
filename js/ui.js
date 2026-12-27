// Everything that is not 3D: buttons, captions, title, first set-up and the parents' area.
import * as store from "./store.js";
import * as audio from "./audio.js";
import { setLevel, playLevel } from "./match.js";
import { PRON } from "./speech.js";
import { GAME_NAME, ROOMS, CHAMBERS, MAX_LEVEL } from "./config.js";
import { PUZZLES, mistakeText } from "../puzzles/index.js";
import { PHRASES, REVIEWED } from "./phrases.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  home: svg('<path d="M4 11.5 12 4.5l8 7V20h-5.5v-5h-5v5H4z" fill="currentColor"/>'),
  replay: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'),
  hint: svg('<path d="M9 17h6M10 20h4" /><path d="M12 3.5a6 6 0 0 0-3.6 10.8c.5.4.8 1 .8 1.7h5.6c0-.7.3-1.3.8-1.7A6 6 0 0 0 12 3.5z" fill="currentColor"/>'),
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>',
  music: svg('<path d="M9 18V6l10-2v11"/><circle cx="6.5" cy="18" r="2.5" fill="currentColor"/><circle cx="16.5" cy="15" r="2.5" fill="currentColor"/>'),
  voice: svg('<path d="M5 5h14v10h-7l-4 4v-4H5z" fill="currentColor"/>'),
  lock: svg('<rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
};

const hud = $("#hud");
const box = $("#caption");
const panel = $("#panel");
let act = {}; // what the three buttons do now

export function setupHud() {
  hud.innerHTML = `<button id="b-home" aria-label="הביתה">${ICON.home}</button><button id="b-replay" aria-label="לשמוע שוב">${ICON.replay}</button><button id="b-hint" aria-label="רמז">${ICON.hint}</button>`;
  $("#b-home").onclick = () => act.home?.();
  $("#b-replay").onclick = () => act.replay?.();
  $("#b-hint").onclick = () => act.hint?.();
  window.addEventListener("keydown", (e) => {
    if (!panel.hidden || hud.hidden) return;
    if (e.key === "Escape") act.home?.();
    if (e.code === "KeyR" && !e.ctrlKey && !e.metaKey) act.replay?.();
    if (e.code === "KeyH" && !e.ctrlKey && !e.metaKey) act.hint?.();
  });
}
export function setHud(a) {
  act = a || {};
  hud.hidden = !a;
}
export const captionsOn = () => store.state.settings.captions || !audio.voiceOn() || !audio.hasHebrewVoice();
export function caption(pieces) {
  const list = pieces || [];
  const pic = list.map((p) => p.pic || "").join("").replace(/❓+/g, "❓");
  const text = list.map((p) => p.show ?? p.text).join(" ");
  $("#live").textContent = text;
  box.hidden = !list.length || !captionsOn();
  if (!box.hidden) box.innerHTML = `<span class="pic" aria-hidden="true">${[...new Intl.Segmenter("he", { granularity: "grapheme" }).segment(pic)].slice(0, 3).map((s) => s.segment).join("")}</span><span>${esc(text)}</span>`;
}
// The part of the screen that buttons and captions cover.
export function insets() {
  const s = getComputedStyle($("#safe"));
  const px = (k) => parseFloat(s[k]) || 0;
  const wide = window.innerWidth > window.innerHeight * 1.15;
  const cap = captionsOn() ? 86 : 0;
  return wide
    ? { top: px("paddingTop") + 8 + cap * 0.8, right: px("paddingRight") + 8, bottom: px("paddingBottom") + 6, left: px("paddingLeft") + 76 }
    : { top: px("paddingTop") + 74 + cap, right: px("paddingRight") + 6, bottom: px("paddingBottom") + 8, left: px("paddingLeft") + 6 };
}
export function fade(on) {
  $("#fade").classList.toggle("on", on);
  return new Promise((r) => setTimeout(r, 280));
}

function open(html, cls) {
  panel.className = cls;
  panel.innerHTML = html;
  panel.hidden = false;
  panel.scrollTop = 0;
}
export function closePanel() {
  panel.hidden = true;
  panel.innerHTML = "";
}

function longPress(btn, fn) {
  let t = null;
  const cancel = () => {
    clearTimeout(t);
    btn.classList.remove("holding");
  };
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    btn.classList.add("holding");
    t = setTimeout(() => {
      cancel();
      fn();
    }, 1200);
  });
  ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => btn.addEventListener(ev, cancel));
  btn.addEventListener("contextmenu", (e) => e.preventDefault());
}

// ---------- Title ----------
export function title({ onPlay, onParents, onSettings }) {
  const s = store.state.settings;
  open(
    `<div class="title-card">
       <h1>${esc(GAME_NAME)}</h1>
       <button class="play" id="play" aria-label="משחקים">${ICON.play}</button>
       <div class="mutes">
         <button class="round" id="m-music" aria-label="מוזיקה וצלילים" aria-pressed="${s.music}">${ICON.music}</button>
         <button class="round" id="m-voice" aria-label="קול" aria-pressed="${s.voice}">${ICON.voice}</button>
       </div>
     </div>
     <button class="lock" id="lock" aria-label="אזור הורים (לחיצה ארוכה)">${ICON.lock}<i></i></button>`,
    "title"
  );
  $("#play").onclick = onPlay;
  for (const k of ["music", "voice"])
    $("#m-" + k).onclick = (e) => {
      audio.unlock();
      s[k] = !s[k];
      e.currentTarget.setAttribute("aria-pressed", s[k]);
      onSettings();
    };
  longPress($("#lock"), () => gate(onParents, () => title({ onPlay, onParents, onSettings })));
}

// ---------- First set-up (by a parent) ----------
export function setup(onDone) {
  const ex = [1, 2, 3].map((lv) => `<label class="pick"><input type="radio" name="lv" value="${lv}" ${lv === 2 ? "checked" : ""}/><span><b>${["קצת יותר קל", "כמו בסוף ״חשבון״", "מאתגר"][lv - 1]}</b><bdi dir="ltr">${PUZZLES.vault.LEVELS.door[lv - 1].ex}</bdi></span></label>`).join("");
  open(
    `<form class="card" id="setup">
       <h1>${esc(GAME_NAME)}</h1>
       <p>להורים: רגע לפני שמתחילים. הכול נשמר רק במכשיר הזה.</p>
       <label>שם הילד או הילדה<input id="name" maxlength="20" autocomplete="off" required /></label>
       <fieldset><legend>איך לפנות?</legend>
         <label class="pick"><input type="radio" name="g" value="m" checked /><span><b>בן</b></span></label>
         <label class="pick"><input type="radio" name="g" value="f" /><span><b>בת</b></span></label></fieldset>
       <fieldset class="col"><legend>מאיפה להתחיל?</legend>${ex}</fieldset>
       <p class="small">אחר כך המשחק מתאים את הרמה לבד. אפשר לשנות באזור ההורים.</p>
       <button class="btn">מתחילים</button>
     </form>`,
    "sheet"
  );
  $("#setup").onsubmit = (e) => {
    e.preventDefault();
    const name = $("#name").value.trim();
    if (!name) return;
    store.state.child = { name, gender: $("[name=g]:checked").value };
    const lv = Number($("[name=lv]:checked").value);
    for (const r of ROOMS) store.state.rooms[r.id].match = setLevel(store.state.rooms[r.id].match, lv);
    store.save();
    onDone();
  };
}

// ---------- Parents' area ----------
function gate(onPass, onBack) {
  const a = 12 + Math.floor(Math.random() * 8);
  const b = 3 + Math.floor(Math.random() * 7);
  let entry = "";
  open(
    `<div class="card gate"><button class="btn ghost" id="back">חזרה</button><p>להורים: כמה זה</p>
     <div class="q" dir="ltr">${a} × ${b} = <span id="entry">?</span></div>
     <div class="keypad" dir="ltr">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "⌫", 0, "✓"].map((k) => `<button data-k="${k}">${k}</button>`).join("")}</div></div>`,
    "sheet"
  );
  $("#back").onclick = onBack;
  $$("[data-k]").forEach(
    (el) =>
      (el.onclick = () => {
        const k = el.dataset.k;
        if (k === "✓") {
          if (Number(entry) === a * b) return onPass();
          entry = "";
        } else if (k === "⌫") entry = entry.slice(0, -1);
        else if (entry.length < 3) entry += k;
        $("#entry").textContent = entry || "?";
      })
  );
}

const CH_NAME = { door: "דלת", twist: "תפנית", treasure: "אוצר" };
const opened = new Set(); // rooms whose levels are unfolded
export function parents({ onClose, onChange }) {
  const st = store.state;
  const again = () => {
    const y = panel.scrollTop;
    parents({ onClose, onChange });
    panel.scrollTop = y;
  };
  const rooms = ROOMS.map((r) => {
    const { LEVELS } = PUZZLES[r.id];
    const { match: m, fixed } = st.rooms[r.id];
    const s = store.summary(r.id);
    const lv = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);
    return `<section><h3>${esc(r.name)}</h3>
      <p>${s.total ? `נפתרו ${s.solved} חידות. בניסיון הראשון: <b>${s.first}%</b> (מתוך ${s.window} האחרונות).` : "עוד לא שיחקו כאן."}</p>
      ${s.total ? `<p class="small">המטרה היא 60–80%. ${s.first > 80 ? "כרגע זה קל." : s.first < 50 ? "כרגע זה קשה." : ""}</p>` : ""}
      ${s.kinds.length ? `<p>טעויות נפוצות:</p><ul>${s.kinds.map(([k, n]) => `<li>${esc(mistakeText(r.id, k))} (${n})</li>`).join("")}</ul>` : ""}
      <details data-room="${r.id}" ${opened.has(r.id) ? "open" : ""}><summary>רמת הקושי: ${CHAMBERS.map((c) => `${CH_NAME[c]} ${store.levelOf(r.id, c)}${fixed[c] ? "" : " (אוטומטי)"}`).join(" · ")}</summary>
        <p>לכל החדר:</p><div class="seg" role="group">${[0, ...lv].map((n) => `<button data-all="${n}" data-r="${r.id}" aria-pressed="${CHAMBERS.every((c) => fixed[c] === n)}">${n || "אוטומטי"}</button>`).join("")}</div>
        ${CHAMBERS.map(
          (c) => `<h4>${CH_NAME[c]}</h4><div class="levels" role="group">
          <button data-fix="0" data-c="${c}" data-r="${r.id}" aria-pressed="${!fixed[c]}"><b>★</b><span>אוטומטי, לפי ההצלחה. עכשיו רמה ${playLevel(m)}</span></button>
          ${lv.map((n) => `<button data-fix="${n}" data-c="${c}" data-r="${r.id}" aria-pressed="${fixed[c] === n}"><b>${n}</b><span>${LEVELS[c][n - 1].d}</span><bdi dir="${/[א-ת]/.test(LEVELS[c][n - 1].ex) ? "rtl" : "ltr"}">${LEVELS[c][n - 1].ex}</bdi></button>`).join("")}</div>`
        ).join("")}</details></section>`;
  }).join("");
  const sg = store.summary("sign");
  const signs = `<section><h3>קריאת השלט</h3>
      <p>בכניסה לכל תא קוראים שלט ומוצאים את הדלת הנכונה. ${sg.total ? `בניסיון הראשון: <b>${sg.first}%</b> (מתוך ${sg.window} האחרונים).` : ""}</p>
      <div class="levels" role="group">
        <button data-sign="0" aria-pressed="${st.sign.auto}"><b>★</b><span>אוטומטי, לפי ההצלחה. עכשיו רמה ${playLevel(st.sign)}</span></button>
        ${["משפטים פשוטים, עם ניקוד", "בלי ניקוד, עם ״לא״", "משפט אחד שמשווה בין דלתות", "שני משפטים שמשווים"].map((d, i) => `<button data-sign="${i + 1}" aria-pressed="${!st.sign.auto && i + 1 === st.sign.level}"><b>${i + 1}</b><span>${d}</span></button>`).join("")}</div></section>`;
  const voice = audio.hasHebrewVoice()
    ? `<p>קול עברי: <bdi>${esc(audio.voiceName())}</bdi></p>`
    : `<p class="warn">לא נמצא קול עברי במכשיר, ולכן ההנחיות מופיעות ככתוב עם ניקוד ותמונה.<br>באייפון: הגדרות ← נגישות ← תוכן מוקרא ← קולות ← עברית. באנדרואיד: הגדרות ← המרת טקסט לדיבור ← עברית. אחר כך פותחים את המשחק מחדש.</p>`;
  const left = Object.keys(PHRASES).filter((k) => !PHRASES[k].src && !REVIEWED.has(k)).length;
  open(
    `<div class="card wide"><div class="bar"><h2>אזור הורים</h2><button class="btn" id="close">חזרה למשחק</button></div>
     ${store.saveWorks ? "" : `<p class="warn">המכשיר לא מאפשר לשמור. ההתקדמות תימחק כשסוגרים את הדף (אולי זו גלישה פרטית).</p>`}
     <section><h3>הילד או הילדה</h3>
       <label>שם<input id="name" maxlength="20" value="${esc(st.child?.name || "")}"/></label>
       <div class="seg"><button data-g="m" aria-pressed="${st.child?.gender !== "f"}">בן</button><button data-g="f" aria-pressed="${st.child?.gender === "f"}">בת</button></div></section>
     ${rooms}
     ${signs}
     <section><h3>קול</h3>${voice}
       <label>מהירות<input id="rate" type="range" min="0.6" max="1.1" step="0.05" value="${st.settings.rate}"/></label>
       <button class="btn ghost" id="try">להשמיע דוגמה</button>
       <details data-room="pron" ${opened.has("pron") ? "open" : ""}><summary>מילים שהקול טועה בהן</summary>
         <p class="small">אם מילה לא נשמעת נכון, ״אחרת״ משמיע אפשרות נוספת ושומר אותה.</p>
         ${PRON.map((p) => `<div class="hear"><b>${p.sample}</b><small data-way="${p.id}">${(st.settings.pron[p.id] || 0) + 1}/${p.ways.length}</small><button class="btn ghost" data-hear="${p.id}">להשמיע</button><button class="btn ghost" data-hear="${p.id}" data-next="1">אחרת</button></div>`).join("")}</details>
       <label class="switch"><input type="checkbox" id="caps" ${st.settings.captions ? "checked" : ""}/> להציג תמיד גם כתוביות</label>
       ${left ? `<p class="small">${left} משפטים חדשים עוד לא נבדקו (CONTENT-REVIEW.md).</p>` : ""}</section>
     <section><h3>פתיחה וגיבוי</h3>
       <label class="switch"><input type="checkbox" id="openall" ${st.settings.openAll ? "checked" : ""}/> לבחור תא חופשי בחדרים (בלי שלט)</label>
       <div class="row"><button class="btn ghost" id="export">שמירת גיבוי</button><label class="btn ghost">טעינת גיבוי<input id="import" type="file" accept="application/json,.json" hidden/></label></div>
       <p id="note" role="status"></p>
       <button class="btn danger" id="reset">מחיקת כל ההתקדמות</button></section></div>`,
    "sheet"
  );
  const saved = () => {
    store.save();
    onChange();
  };
  $("#close").onclick = onClose;
  $("#name").onchange = (e) => {
    const n = e.target.value.trim();
    if (n) st.child = { gender: "m", ...st.child, name: n };
    saved();
  };
  $$("[data-g]").forEach((b) => (b.onclick = () => ((st.child = { name: "", ...st.child, gender: b.dataset.g }), saved(), again())));
  $$("details[data-room]").forEach((d) => (d.ontoggle = () => (d.open ? opened.add(d.dataset.room) : opened.delete(d.dataset.room))));
  $$("[data-fix]").forEach((b) => (b.onclick = () => (store.fixLevel(b.dataset.r, b.dataset.c, Number(b.dataset.fix)), saved(), again())));
  $$("[data-all]").forEach((b) => (b.onclick = () => (CHAMBERS.forEach((c) => store.fixLevel(b.dataset.r, c, Number(b.dataset.all))), saved(), again())));
  $$("[data-sign]").forEach(
    (b) =>
      (b.onclick = () => {
        const n = Number(b.dataset.sign);
        st.sign = { ...setLevel(st.sign, n || st.sign.level), auto: !n };
        saved();
        again();
      })
  );
  $$("[data-hear]").forEach(
    (b) =>
      (b.onclick = () => {
        const p = PRON.find((x) => x.id === b.dataset.hear);
        if (b.dataset.next) {
          st.settings.pron[p.id] = ((st.settings.pron[p.id] || 0) + 1) % p.ways.length;
          saved();
          $(`[data-way="${p.id}"]`).textContent = `${st.settings.pron[p.id] + 1}/${p.ways.length}`;
        }
        audio.unlock();
        audio.say([{ key: "try." + p.id, text: p.sample }]);
      })
  );
  $("#rate").onchange = (e) => ((st.settings.rate = Number(e.target.value)), saved());
  $("#try").onclick = () => {
    audio.unlock();
    audio.say([{ key: "p.praise3", text: PHRASES.praise3.t }, { key: "p.howManyLeft", text: PHRASES.howManyLeft.t }]);
  };
  $("#caps").onchange = (e) => ((st.settings.captions = e.target.checked), saved());
  $("#openall").onchange = (e) => ((st.settings.openAll = e.target.checked), saved());
  $("#export").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([store.exportData()], { type: "application/json" }));
    a.download = "dragon-dungeon-backup.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  $("#import").onchange = async (e) => {
    try {
      store.importData(await e.target.files[0].text());
      onChange();
      again();
      $("#note").textContent = "הגיבוי נטען.";
    } catch (_) {
      $("#note").textContent = "הקובץ הזה אינו גיבוי של המשחק. שום דבר לא השתנה.";
    }
  };
  let sure = false;
  $("#reset").onclick = (e) => {
    if (!sure) {
      sure = true;
      e.target.textContent = "בטוח? נגיעה נוספת תמחק הכול";
      return;
    }
    store.resetAll();
    onChange();
    onClose();
  };
}
