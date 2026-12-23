// מנוע ההכרעה. פונקציות טהורות: אין גישה לרשת, לשעון או ל־DOM.
// null או שדה חסר = "לא ידוע". כל הזמנים במילישניות UTC, כל האחוזים = מכסה שנותרה.

const HOUR = 3600e3;
const MIN = 60e3;
const LAST_WINDOW = 48 * HOUR;

export const KNOWN_EVENTS = [
  {
    id: "aug1", explains: "global", source: "x-tibo",
    from: Date.UTC(2026, 7, 1, 3, 32, 37), to: Date.UTC(2026, 7, 2, 3, 32, 37),
    text: "נציג OpenAI הודיע על איפוס מכסות ב־1.8.2026 בשעה 03:32:37 UTC, פחות מיממה לפני האירוע שהוזן.",
  },
  {
    id: "sep9", explains: "global", source: "status",
    from: Date.UTC(2026, 8, 9, 11, 30), to: Date.UTC(2026, 8, 9, 17, 54, 12),
    text: "האירוע סמוך לתקלה הרשמית של איפוסים בלתי צפויים מ־9.9.2026 (17:29 עד 17:54 UTC).",
  },
  {
    id: "dec14", explains: "allocation", source: "release-notes",
    from: Date.UTC(2026, 11, 14), to: Date.UTC(2026, 11, 24),
    text: "האירוע חל בתקופת המעבר למכסה משותפת, שהחל ב־14.12.2026.",
  },
];

const known = (v) => v !== null && v !== undefined;

export function diagnose(raw = {}) {
  const i = { ...raw };
  const quotaKnown = known(i.quotaBefore) && known(i.quotaAfter);
  const rose = quotaKnown ? i.quotaAfter > i.quotaBefore : null;
  const dropped = known(i.bankedBefore) && known(i.bankedAfter) && i.bankedAfter < i.bankedBefore;
  const redeemed = i.history === "used" || dropped || i.assistantAction === "yes";
  const missing = missingEvidence(i);
  const conflicts = findConflicts(i, dropped);

  const match = (kind) => known(i.eventAt)
    ? KNOWN_EVENTS.find((e) => e.explains === kind && i.eventAt >= e.from && i.eventAt <= e.to)
    : undefined;

  const explanations = [
    explainBanked(i, dropped),
    explainGlobal(i, match("global")),
    explainScheduled(i),
    explainAllocation(i, match("allocation")),
    explainPaid(i),
    explainDisplay(i),
    explainPrompt(i),
  ];

  const result = {
    outcome: "explained",
    lead: null,
    trigger: triggerOf(i, redeemed),
    explanations,
    conditions: nineConditions(i, rose, match("global")),
    missing,
    conflicts,
  };

  if (!known(i.quotaBefore) && !known(i.quotaAfter) && !redeemed) return { ...result, outcome: "insufficient" };
  if (rose === false && !redeemed) return { ...result, outcome: "no-reset" };

  const best = explanations
    .filter((e) => e.id !== "prompt" && e.status !== "ruled-out" && e.weight > 1)
    .sort((a, b) => b.weight - a.weight)[0];
  if (best) return { ...result, lead: best.id };

  const alive = explanations.filter((e) => e.id !== "prompt" && e.status !== "ruled-out");
  const onlyGlobal = alive.length === 1 && alive[0].id === "global";
  const promptOpen = explanations.find((e) => e.id === "prompt").status === "unproven";
  const chatted = i.chat === "generic" || i.chat === "explicit";
  return { ...result, outcome: rose && onlyGlobal && promptOpen && chatted ? "anomalous" : "open" };
}

// weight: 3 = ראיה ישירה, 2 = ראיה נסיבתית ספציפית, 1 = אפשרי בלי ראיה, 0 = נשלל
const verdict = (id, status, weight, why, source) => ({ id, status, weight, why, source });

function explainBanked(i, dropped) {
  if (i.history === "used" && i.bankedBefore === 0)
    return verdict("banked", "possible", 2, "ההיסטוריה מציגה Reset used, אך הוזן שהמלאי היה אפס לפני האירוע. אחד הנתונים שגוי, או שהתקבל איפוס בין שתי הבדיקות.", "resets");
  if (i.history === "used")
    return verdict("banked", "supported", 3, "הרישום Reset used פירושו שמומש איפוס שמור. הוא אינו מגלה מי או מה הפעיל את המימוש.", "resets");
  if (dropped)
    return verdict("banked", "supported", 3, "מלאי האיפוסים ירד בין שתי הבדיקות. יש לוודא שהאיפוס לא פג פשוט באותו זמן.", "resets");
  if (i.bankedBefore === 0)
    return verdict("banked", "ruled-out", 0, "לפי הנתונים שהוזנו, לא היה איפוס שמור למימוש.", "resets");
  if (i.assistantAction === "yes")
    return verdict("banked", "supported", 3, "נראתה בשיחה פעולת מימוש של העוזר. כדאי לאמת אותה מול ההיסטוריה.", "resets");
  if (i.history === "none")
    return verdict("banked", "ruled-out", 0, "מימוש של איפוס שמור מופיע בהיסטוריה במשך 30 יום, והיא נבדקה ולא נמצא בה רישום.", "resets");
  return verdict("banked", "possible", 1, "לא ידוע אם היה איפוס שמור לפני האירוע. מלאי אפס אחריו אינו מוכיח אפס לפניו.", "resets");
}

function explainGlobal(i, hit) {
  if (hit) return verdict("global", "possible", 2.5, `${hit.text} הסמיכות תומכת בהסבר ואינה מוכיחה אותו.`, hit.source);
  if (i.announced === "yes")
    return verdict("global", "possible", 2, "נמצאה הודעה על איפוס סמוך לאירוע. גם באיפוס „גלובלי” לא כל חשבון נכלל, ולכן אין בכך הוכחה.", "resets");
  return verdict("global", "possible", 1, "איפוס אוטומטי אינו נרשם בהיסטוריה ואינו משנה את המלאי, ולכן אי אפשר לשלול אותו מתוך החשבון.", "resets");
}

function explainScheduled(i) {
  if (!known(i.eventAt) || !known(i.scheduledAt))
    return verdict("scheduled", "possible", 1, "חסר מועד האירוע או מועד הרענון שהוצג לפניו.", "resets");
  if (i.eventAt >= i.scheduledAt - 10 * MIN)
    return verdict("scheduled", "supported", 2.8, "המכסה המלאה נצפתה במועד הרענון שהוצג מראש או אחריו.", "resets");
  return verdict("scheduled", "ruled-out", 0, `האירוע קדם למועד הרענון שהוצג ב־${span(i.scheduledAt - i.eventAt)}.`, "resets");
}

function explainAllocation(i, hit) {
  if (i.merged === "yes")
    return verdict("allocation", "possible", 2.4, "המכסה של ChatGPT ושל Codex אוחדה סמוך לאירוע. כמה משתמשים דיווחו על איפוס עם האיחוד. לא נמצא לכך אישור רשמי.", "ld-merge");
  if (i.planChange === "yes")
    return verdict("allocation", "possible", 2.3, "שינוי תוכנית סמוך לאירוע יכול להחליף את הקצאת השימוש.", "shared");
  if (i.merged === "no" && i.planChange === "no")
    return verdict("allocation", "ruled-out", 0, "לפי הנתונים שהוזנו, לא היה שינוי תוכנית ולא איחוד מכסות.", "shared");
  if (hit) return verdict("allocation", "possible", 1.5, `${hit.text} כדאי לבדוק אם המכסה בחשבון אוחדה.`, hit.source);
  return verdict("allocation", "possible", 1, "לא ידוע אם השתנתה התוכנית או הקצאת השימוש.", "shared");
}

function explainPaid(i) {
  if (i.purchase === "yes")
    return verdict("paid", "possible", 2.2, "בוצעה רכישה סמוך לאירוע. קבלה מאשרת רכישה, אך לא שהאיפוס הוחל.", "resets");
  if (i.purchase === "no") return verdict("paid", "ruled-out", 0, "לפי הנתונים שהוזנו, לא בוצעה רכישה.", "resets");
  return verdict("paid", "possible", 1, "איפוס בתשלום אינו מופיע בהיסטוריה. יש לבדוק קבלות.", "resets");
}

function explainDisplay(i) {
  if (i.secondView === "yes")
    return verdict("display", "ruled-out", 0, "אותו ערך הופיע גם אחרי רענון ובממשק נוסף.", "resets");
  if (i.secondView === "no")
    return verdict("display", "possible", 2.1, "הממשקים הציגו ערכים שונים. ייתכן שאחד מהם טרם התעדכן.", "resets");
  return verdict("display", "possible", 1, "התצוגה עשויה להתעדכן באיחור. יש לרענן ולבדוק בממשק נוסף.", "resets");
}

function explainPrompt(i) {
  if (known(i.bankedBefore) && i.bankedBefore > 0)
    return verdict("prompt", "ruled-out", 0, "הטענה מניחה מלאי אפס, וכאן היה איפוס שמור זמין.", "report");
  if (i.chat === "none") return verdict("prompt", "ruled-out", 0, "לא הייתה שיחה סמוך לאירוע.", "report");
  return verdict("prompt", "unproven", 0, "לא נמצא תיעוד שפרומפט יוצר איפוס כשהמלאי אפס. סמיכות זמנים בין הודעה לאיפוס אינה מוכיחה זאת.", "report");
}

function triggerOf(i, redeemed) {
  if (!redeemed) return null;
  return i.assistantAction === "yes" ? "assistant" : "unknown";
}

function nineConditions(i, rose, globalHit) {
  const yn = (v, yes, no) => (!known(v) ? "u" : yes(v) ? "y" : no ? "n" : "p");
  const scheduled = explainScheduled(i).status;
  const noChange = i.purchase === "no" && i.planChange === "no" && i.merged === "no";
  const change = [i.purchase, i.planChange, i.merged].includes("yes");
  const anyChange = [i.purchase, i.planChange, i.merged].some((v) => v === "no");
  const causalNo = (known(i.bankedBefore) && i.bankedBefore > 0) || i.chat === "none" || Boolean(globalHit);
  return [
    { id: "pro", label: "מנוי Pro", state: yn(i.plan, (p) => p === "pro", true) },
    { id: "zero", label: "אפס איפוסים לפני האירוע", state: yn(i.bankedBefore, (b) => b === 0, true) },
    { id: "used", label: "המכסה נוצלה", state: yn(i.quotaBefore, (q) => q < 100, true) },
    { id: "chat", label: "הייתה פעולה בשיחה", state: yn(i.chat, (c) => c !== "none", true) },
    { id: "rise", label: "המכסה עלתה", state: rose === null ? "u" : rose ? "y" : "n" },
    { id: "notScheduled", label: "נשלל רענון מתוזמן", state: { "ruled-out": "y", supported: "n", possible: "u" }[scheduled] },
    { id: "notGlobal", label: "נשלל איפוס גלובלי", state: globalHit || i.announced === "yes" ? "n" : i.announced === "no" ? "p" : "u" },
    { id: "noChange", label: "נשללו רכישה ושינוי תוכנית", state: change ? "n" : noChange ? "y" : anyChange ? "p" : "u" },
    { id: "causal", label: "קשר סיבתי לפרומפט", state: causalNo ? "n" : "u" },
  ];
}

function findConflicts(i, dropped) {
  const out = [];
  if (i.bankedBefore === 0 && i.history === "used") out.push("הוזן מלאי אפס לפני האירוע, אך ההיסטוריה מציגה מימוש של איפוס שמור.");
  if (dropped && i.history === "none") out.push("המלאי ירד, אך אין רישום מימוש בהיסטוריה. ייתכן שהאיפוס פג.");
  if (i.bankedBefore === 0 && i.assistantAction === "yes") out.push("הוזן מלאי אפס, אך נראתה פעולת מימוש של העוזר. הודעה של העוזר לבדה אינה ראיה חשבונאית.");
  if (i.toggle === "off" && i.assistantAction === "yes") out.push("ההרשאה לעוזר כבויה, אך נראתה פעולת מימוש שלו. ייתכן שההגדרה שונתה אחרי האירוע.");
  return out;
}

function missingEvidence(i) {
  const need = [
    ["plan", "צילום של סוג המנוי"],
    ["quotaBefore", "אחוז המכסה לפני האירוע"],
    ["quotaAfter", "אחוז המכסה אחרי האירוע"],
    ["bankedBefore", "צילום של מלאי האיפוסים לפני האירוע"],
    ["bankedAfter", "צילום של מלאי האיפוסים אחרי האירוע"],
    ["eventAt", "מועד האירוע המדויק"],
    ["scheduledAt", "מועד הרענון שהוצג לפני האירוע"],
    ["history", "בדיקת היסטוריית האיפוסים ביישום למחשב, בתוך 30 יום"],
    ["chat", "תיעוד השיחה סמוך לאירוע"],
    ["assistantAction", "בדיקה אם העוזר ביצע פעולת מימוש"],
    ["announced", "חיפוש הודעה על איפוס או תקלה באותו זמן"],
    ["merged", "בדיקה אם המכסה אוחדה עם ChatGPT"],
    ["planChange", "בדיקה אם התוכנית השתנתה"],
    ["purchase", "בדיקת קבלות על רכישת איפוס"],
    ["secondView", "אותו נתון אחרי רענון ובממשק נוסף"],
  ];
  return need.filter(([k]) => !known(i[k])).map(([id, text]) => ({ id, text }));
}

export function span(ms) {
  const min = Math.round(Math.abs(ms) / MIN);
  if (min < 60) return `${min} דקות`;
  const h = Math.floor(min / 60);
  if (h < 48) return min % 60 ? `${h} שעות ו־${min % 60} דקות` : `${h} שעות`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d} ימים ו־${h % 24} שעות` : `${d} ימים`;
}

// ---- זכאות למימוש ----

const DUAL = ["plus", "business"];

export function checkEligibility({ plan, weekly, fiveHour, banked, expiresAt, toggle, now }) {
  const allowances = DUAL.includes(plan) || !known(plan) ? [weekly, fiveHour] : [weekly];

  if (banked === 0) return both("no", "אין איפוס שמור, ולכן אין מה לממש. ניסוח הבקשה לא משנה זאת.");
  if (known(expiresAt) && expiresAt <= now) return both("no", "תוקף האיפוס פג.");

  const below = (test) => {
    if (allowances.some((a) => known(a) && test(a))) return "yes";
    return allowances.some((a) => !known(a)) ? "unknown" : "no";
  };

  return { manual: manual(), assistant: assistant() };

  function manual() {
    if (!known(banked)) return say("unknown", "חסר מספר האיפוסים הזמינים.");
    if (below((a) => a < 80) === "yes")
      return say("yes", known(expiresAt) ? "יש איפוס בתוקף, ומכסה אחת לפחות מתחת ל־80%." : "מכסה אחת לפחות מתחת ל־80%. יש לוודא שהאיפוס עדיין בתוקף.");
    const under100 = below((a) => a < 100);
    if (known(expiresAt) && expiresAt - now <= LAST_WINDOW) {
      if (under100 === "yes") return say("yes", "האיפוס פג בתוך 48 שעות, ולכן די במכסה אחת מתחת ל־100%.");
      return under100 === "no" ? say("no", "כל המכסות מלאות. מימוש לא ישחזר דבר.") : say("unknown", "חסר אחוז המכסה שנותרה.");
    }
    if (below((a) => a < 80) === "unknown") return say("unknown", "חסר אחוז המכסה שנותרה.");
    if (under100 === "no") return say("no", "כל המכסות מלאות. מימוש לא ישחזר דבר.");
    if (!known(expiresAt)) return say("unknown", "המכסה 80% או יותר. אפשר לממש רק ב־48 השעות שלפני הפקיעה, ומועד הפקיעה חסר.");
    return say("no", "נדרשת מכסה מתחת ל־80%. ב־48 השעות שלפני הפקיעה די בפחות מ־100%.");
  }

  function assistant() {
    if (toggle === "off") return say("no", "ההרשאה Allow your assistant to use resets כבויה.");
    const low = below((a) => a <= 10);
    if (low === "no") return say("no", "העוזר יכול לממש רק כשנותרו 10% או פחות באחת המכסות.");
    if (!known(banked)) return say("unknown", "חסר מספר האיפוסים הזמינים.");
    if (!known(toggle)) return say("unknown", "יש לבדוק ביישום למחשב אם ההרשאה Allow your assistant to use resets פעילה.");
    if (low === "unknown") return say("unknown", "חסר אחוז המכסה שנותרה.");
    return say("yes", known(expiresAt) ? "ההרשאה פעילה, יש איפוס בתוקף ונותרו 10% או פחות." : "ההרשאה פעילה ונותרו 10% או פחות. יש לוודא שהאיפוס עדיין בתוקף.");
  }
}

const say = (status, why) => ({ status, why });
const both = (status, why) => ({ manual: say(status, why), assistant: say(status, why) });
