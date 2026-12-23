import { diagnose, checkEligibility } from "./engine.js";
import { PRESETS, CASES, TIMELINE, RULINGS, CHANGES, OPEN_QUESTIONS, SOURCES } from "./data.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const YN = [["yes", "כן"], ["no", "לא"]];
const MARK = { y: "✓", p: "~", n: "✗", u: "?" };
const MARK_TEXT = { y: "נתמך", p: "חלקי", n: "נסתר", u: "לא ידוע" };
const NAMES = {
  banked: "מימוש איפוס שמור", global: "איפוס אוטומטי או תקלה בשירות", scheduled: "רענון שבועי מתוזמן",
  allocation: "איחוד מכסות או שינוי תוכנית", paid: "איפוס בתשלום", display: "תצוגה שלא התעדכנה",
  prompt: "הפרומפט יצר איפוס חדש",
};
const STATUS = { supported: "נתמך", possible: "אפשרי", "ruled-out": "נשלל", unproven: "לא בוסס" };

// [שם, תווית, סוג או אפשרויות, רחב]
const DX = [
  ["plan", "מנוי", [["pro", "Pro"], ["plus", "Plus"], ["business", "Business"], ["other", "אחר"]]],
  ["history", "היסטוריית האיפוסים מציגה", [["used", "Reset used סמוך לאירוע"], ["none", "אין רישום מימוש"]]],
  ["quotaBefore", "מכסה שנותרה לפני (%)", "pct"],
  ["quotaAfter", "מכסה שנותרה אחרי (%)", "pct"],
  ["bankedBefore", "איפוסים שמורים לפני", "int"],
  ["bankedAfter", "איפוסים שמורים אחרי", "int"],
  ["eventAt", "מועד האירוע, לפי השעון שלך", "time", true],
  ["scheduledAt", "מועד הרענון שהוצג לפני האירוע", "time", true],
  ["chat", "מה נכתב בשיחה סמוך לאירוע", [["none", "לא הייתה שיחה"], ["generic", "„המשך” או ניסוח כללי"], ["explicit", "בקשה מפורשת לאיפוס"]], true],
  ["assistantAction", "נראתה פעולת מימוש של העוזר", YN],
  ["toggle", "ההרשאה לעוזר בעת הבדיקה", [["on", "פעילה"], ["off", "כבויה"]]],
  ["announced", "נמצאה הודעה על איפוס באותו זמן", YN],
  ["merged", "המכסה אוחדה עם ChatGPT", YN],
  ["planChange", "התוכנית השתנתה", YN],
  ["purchase", "נרכש איפוס", YN],
  ["secondView", "אותו ערך אחרי רענון ובממשק נוסף", YN, true],
];
const EL = [
  ["plan", "מנוי", [["pro", "Pro 100, 200 או 500"], ["plus", "Plus"], ["business", "Business Standard"], ["premium", "Business Premium"], ["go", "Go"]], true],
  ["weekly", "מכסה שבועית שנותרה (%)", "pct"],
  ["fiveHour", "מכסת 5 שעות שנותרה (%)", "pct"],
  ["banked", "איפוסים שמורים זמינים", "int"],
  ["toggle", "הרשאה לעוזר", [["on", "פעילה"], ["off", "כבויה"]]],
  ["expiresAt", "תפוגת האיפוס, לפי השעון שלך", "time", true],
];

const field = (pre) => ([name, label, type, wide]) => {
  const id = `${pre}-${name}`;
  const control = Array.isArray(type)
    ? `<select id="${id}"><option value="">לא ידוע</option>${type.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join("")}</select>`
    : type === "time" ? `<input id="${id}" type="datetime-local" step="1">`
    : `<input id="${id}" type="number" inputmode="numeric" min="0" ${type === "pct" ? 'max="100"' : ""} step="1" placeholder="לא ידוע">`;
  return `<label for="${id}"${wide ? ' class="wide"' : ""}>${esc(label)}${control}</label>`;
};

const toLocal = (ms) => new Date(ms - new Date(ms).getTimezoneOffset() * 60e3).toISOString().slice(0, 19);

function read(pre, defs) {
  const out = {};
  for (const [name, , type] of defs) {
    const e = $(`${pre}-${name}`);
    const bad = !e.checkValidity();
    e.toggleAttribute("aria-invalid", bad);
    if (e.value === "" || bad) out[name] = null;
    else if (type === "time") out[name] = new Date(e.value).getTime();
    else out[name] = Array.isArray(type) ? e.value : Number(e.value);
  }
  return out;
}
function write(pre, defs, input) {
  for (const [name, , type] of defs) {
    const v = input[name];
    $(`${pre}-${name}`).value = v === null || v === undefined ? "" : type === "time" ? toLocal(v) : v;
  }
}

const HEAD = {
  insufficient: ["אין די נתונים", "הזינו לפחות את המכסה לפני האירוע ואחריו, או בדקו את היסטוריית האיפוסים."],
  "no-reset": ["לא נצפה איפוס", "לפי הנתונים שהוזנו, המכסה לא עלתה ואין סימן למימוש."],
  open: ["כמה הסברים נשארו פתוחים", "אין ראיה שמבדילה ביניהם. השלימו את הראיות החסרות, ובעיקר היסטוריה, מלאי לפני האירוע ומועד הרענון."],
  anomalous: ["מקרה חריג שמצדיק בדיקה", "ההסברים הרגילים נשללו לפי מה שהוזן, ונשאר איפוס אוטומטי שאינו נרשם בחשבון. זו אינה הוכחה שהפרומפט יצר איפוס. נדרש אישור פרטני מ־OpenAI."],
};

function headline(r) {
  if (!r.lead) return HEAD[r.outcome];
  const e = r.explanations.find((x) => x.id === r.lead);
  const strength = e.status === "supported" ? "נתמך בנתונים שהוזנו." : "אפשרי, לא מוכח.";
  const who = r.lead !== "banked" ? "" : r.trigger === "assistant" ? " לפי מה שהוזן, העוזר ביצע את המימוש." : " הגורם שהפעיל את המימוש לא ידוע.";
  return [NAMES[r.lead], `ההסבר המוביל. ${strength}${who}`];
}

let preset = null;
const source = (id) => SOURCES.find((s) => s.id === id);

function renderDx() {
  const r = diagnose(read("dx", DX));
  const [title, text] = headline(r);
  $("verdict").innerHTML = `<p class="big">${esc(title)}</p><p>${esc(text)}</p>` + r.conflicts.map((c) => `<p class="warn">${esc(c)}</p>`).join("");
  const order = [...r.explanations].sort((a, b) => (b.id === r.lead) - (a.id === r.lead) || b.weight - a.weight);
  $("explanations").innerHTML = order.map((e) => {
    const s = source(e.source);
    return `<div class="exp ${e.status}${e.status === "ruled-out" ? " off" : ""}"><b>${esc(NAMES[e.id])}</b><span class="tag">${STATUS[e.status]}</span><p>${esc(e.why)}${s ? ` <a href="${esc(s.url)}" target="_blank" rel="noopener">מקור</a>` : ""}</p></div>`;
  }).join("");
  $("conditions").innerHTML = r.conditions.map((c) => `<li><span class="m ${c.state}" aria-hidden="true">${MARK[c.state]}</span><span>${esc(c.label)}: ${MARK_TEXT[c.state]}</span></li>`).join("");
  $("missing").innerHTML = r.missing.length ? r.missing.map((m) => `<li>${esc(m.text)}</li>`).join("") : "<li>לא חסרות ראיות מהרשימה.</li>";
  $("summary").value = [
    `אבחון איפוס מכסה: ${title}`, text, ...r.conflicts.map((c) => `סתירה: ${c}`), "",
    ...order.map((e) => `${NAMES[e.id]}: ${STATUS[e.status]}. ${e.why}`), "",
    "תשעת התנאים:", ...r.conditions.map((c) => `${MARK[c.state]} ${c.label}`), "",
    "ראיות חסרות:", ...(r.missing.length ? r.missing.map((m) => `- ${m.text}`) : ["אין"]), "",
    "מבוסס על נתונים שהוזנו ידנית ולא אומתו מול OpenAI.",
  ].join("\n");
  for (const b of $("presets").children) b.setAttribute("aria-pressed", String(b.dataset.id === preset));
}

function renderEl() {
  const input = read("el", EL);
  const dual = [null, "plus", "business"].includes(input.plan);
  $("el-fiveHour").disabled = !dual;
  $("el-fiveHour").parentElement.hidden = !dual;
  $("el-weekly").parentElement.firstChild.textContent = input.plan === "go" ? "מכסה חודשית שנותרה (%)" : "מכסה שבועית שנותרה (%)";
  const r = checkEligibility({ ...input, now: Date.now() });
  const word = { yes: "אפשר", no: "אי אפשר", unknown: "חסר נתון" };
  const route = (name, v, how) => `<div class="route"><p>${name}</p><p class="big">${word[v.status]}</p><p>${esc(v.why)}</p>${v.status === "yes" ? how : ""}</div>`;
  $("el-out").innerHTML =
    route("מימוש ידני", r.manual, "<p>באתר: <bdi>Usage settings</bdi>. ביישום: <bdi>Settings &gt; Usage &amp; billing</bdi>. ב־CLI: <bdi>/usage</bdi> ואז <bdi>Redeem reset</bdi>.</p>") +
    route("בקשה מהעוזר ב־Codex", r.assistant, '<p>ניסוח מפורש לדוגמה. אין נוסח רשמי מחייב:</p><pre dir="rtl" style="text-align:right">השתמש באיפוס השמור הזמין בחשבון שלי כדי לחדש את מכסת השימוש.</pre>') +
    `<p class="note">לפי <a href="${source("resets").url}" target="_blank" rel="noopener">התיעוד של OpenAI</a>, כפי שנקרא ב־23.12.2026.</p>`;
}

function renderCases() {
  const list = CASES.filter((c) => (!$("f-type").value || c.type === $("f-type").value) && (!$("f-check").value || c.check === $("f-check").value));
  $("f-count").textContent = `${list.length} מתוך ${CASES.length}`;
  const L = ["מקור", "תאריך", "מנוי", "מכסה", "איפוסים", "הסבר חלופי", "דירוג"];
  $("cases").innerHTML = list.map((c) => {
    const link = `<span><a href="${esc(c.url)}" target="_blank" rel="noopener"><bdi>${esc(c.id)}</bdi></a><small>${c.check === "checked" ? "נקרא מחדש" : "לפי הדוח בלבד"}</small></span>`;
    return `<tr>${[link, c.date, c.plan, c.quota, c.banked, c.alt, `<span><bdi>${c.rel}/${c.cause}</bdi></span>`].map((v, n) => `<td data-l="${L[n]}">${n === 0 || n === 6 ? v : `<span><bdi>${esc(v)}</bdi></span>`}</td>`).join("")}</tr>`;
  }).join("") || '<tr><td colspan="7">אין מקרים שמתאימים לסינון.</td></tr>';
}

function copy(id, text, area) {
  const msg = $(`${id}-msg`);
  const fail = () => { if (area) { area.hidden = false; area.focus(); area.select(); } msg.textContent = "ההעתקה נחסמה. סמנו את הטקסט והעתיקו ידנית."; };
  try { navigator.clipboard.writeText(text).then(() => { msg.textContent = "הועתק"; setTimeout(() => { msg.textContent = ""; }, 2500); }, fail); } catch { fail(); }
}

function start(saved) {
  $("dx").innerHTML = DX.map(field("dx")).join("");
  $("el").innerHTML = EL.map(field("el")).join("");
  $("presets").innerHTML = PRESETS.map((p) => `<button type="button" data-id="${p.id}">${esc(p.label)}<small>${esc(p.note)}</small></button>`).join("") + '<button type="button" data-id="">מקרה חדש<small>טופס ריק</small></button>';
  $("rulings").innerHTML = RULINGS.map(([c, v, en, s]) => `<tr><td data-l="טענה"><span>${esc(c)}</span></td><td data-l="הכרעה" class="${s}"><span>${v}<small>${en}</small></span></td></tr>`).join("");
  $("mx-head").innerHTML = `<tr><th>מקרה</th>${diagnose({}).conditions.map((c) => `<th>${esc(c.label)}</th>`).join("")}</tr>`;
  $("mx-body").innerHTML = CASES.map((c) => `<tr><td><bdi>${esc(c.id)}</bdi></td>${[...c.marks].map((m) => `<td><span class="m ${m}" role="img" aria-label="${MARK_TEXT[m]}">${MARK[m]}</span></td>`).join("")}</tr>`).join("");
  const kinds = { official: "רשמי", user: "משתמשים", press: "עיתונות" };
  $("timeline").innerHTML = TIMELINE.map(([t, x, k]) => `<li class="${k}"><time>${esc(t)}</time><span>${esc(x)}</span><span>${kinds[k]}</span></li>`).join("");
  $("changes").innerHTML = CHANGES.map((c) => `<li>${esc(c)}</li>`).join("");
  $("open").innerHTML = OPEN_QUESTIONS.map((c) => `<li>${esc(c)}</li>`).join("");
  $("source-list").innerHTML = SOURCES.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener"><bdi>${esc(s.title)}</bdi></a><small>${kinds[s.kind]}, ${s.check === "checked" ? "נקרא מחדש" : "לפי הדוח בלבד"}${s.added ? ", נוסף אחרי הדוח" : ""}</small></li>`).join("");

  preset = saved.dx ? saved.preset : "68112";
  write("dx", DX, saved.dx || PRESETS[0].input);
  write("el", EL, saved.el || { plan: "pro" });

  $("presets").addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    preset = b.dataset.id;
    write("dx", DX, (PRESETS.find((p) => p.id === preset) || { input: {} }).input);
    changed();
  });
  $("dx").addEventListener("input", () => { preset = null; changed(); });
  $("el").addEventListener("input", changed);
  for (const id of ["dx", "el"]) $(id).addEventListener("submit", (ev) => ev.preventDefault());
  for (const id of ["f-type", "f-check"]) $(id).addEventListener("input", renderCases);
  $("copy-summary").addEventListener("click", () => copy("copy-summary", $("summary").value, $("summary")));
  $("copy-guard").addEventListener("click", () => copy("copy-guard", $("guard").textContent));
  renderDx(); renderEl(); renderCases();
}

const hot = window.claude?.hot;
function changed() {
  renderDx(); renderEl();
  hot?.snapshot?.(() => ({ preset, dx: read("dx", DX), el: read("el", EL) }));
}
if (hot?.ready) hot.ready((d) => start(d || {})); else start(hot?.data ?? {});
