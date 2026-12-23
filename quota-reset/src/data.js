// נתוני הדוח. check: "checked" = נקרא מחדש ב־23.12.2026, "report" = לפי הדוח בלבד.
const gh = (n) => `https://github.com/openai/codex/issues/${n}`;
const ld = (n) => `https://linux.do/t/topic/${n}`;

export const PRESETS = [
  {
    id: "68112", label: "GitHub #68112", note: "Pro, מ־5% ל־95%, 14.12",
    input: {
      plan: "pro", quotaBefore: 5, quotaAfter: 95, bankedAfter: 0,
      eventAt: Date.UTC(2026, 11, 14, 14, 11), scheduledAt: Date.UTC(2026, 11, 19, 7, 12, 21), history: "used",
    },
  },
  {
    id: "36436", label: "GitHub #36436", note: "מ־68% ל־100%, 1.8",
    input: {
      quotaBefore: 68, quotaAfter: 100,
      eventAt: Date.UTC(2026, 7, 1, 3, 36, 23), scheduledAt: Date.UTC(2026, 7, 5, 9, 5, 54), chat: "none",
    },
  },
  {
    id: "41593pro", label: "תגובת Pro ב־#41593", note: "מעל 90% לפני, 5.9",
    input: {
      plan: "pro", quotaBefore: 91, bankedBefore: 1,
      eventAt: Date.UTC(2026, 8, 5, 15, 34, 4), chat: "generic", assistantAction: "yes",
    },
  },
  {
    id: "merge", label: "איחוד מכסות", note: "דוגמה להמחשה, דצמבר",
    input: {
      plan: "pro", quotaBefore: 8, quotaAfter: 100,
      eventAt: Date.UTC(2026, 11, 15, 3, 29), scheduledAt: Date.UTC(2026, 11, 20, 3, 29),
      history: "none", merged: "yes", planChange: "no", purchase: "no",
    },
  },
];

// marks: Pro, אפס לפני, נוצלה, שיחה, עלייה, לא מתוזמן, לא גלובלי, לא שינוי, סיבתיות
export const CASES = [
  { id: "GitHub #33513", url: gh(33513), date: "16.7.2026", plan: "לא אומת", quota: "27% ← 100%", banked: "נטען שלא התקבלו איפוסי המבצע", alt: "איפוס אוטומטי במסגרת מבצע", type: "auto", rel: "D", cause: 4, marks: "uppupuuuu", check: "report" },
  { id: "GitHub #36436", url: gh(36436), date: "1.8.2026", plan: "לא אומת", quota: "68% ← 100%", banked: "לא ידוע", alt: "הודעה רשמית על איפוס 3 דקות ו־46 שניות קודם", type: "auto", rel: "C", cause: 5, marks: "uuynyynun", check: "report" },
  { id: "GitHub #41593", url: gh(41593), date: "30.8.2026", plan: "לא צוין", quota: "נטען שהייתה מלאה", banked: "לפחות 1 לפני", alt: "מימוש איפוס קיים אחרי ניסוח דו־משמעי", type: "banked", rel: "D", cause: 5, marks: "unnpuuuun", check: "report" },
  { id: "GitHub #41801", url: gh(41801), date: "31.8.2026", plan: "לא אומת", quota: "לא ידוע", banked: "לפחות 1, ירד ב־1", alt: "שימוש באיפוס שמור כ„פיצוי”", type: "banked", rel: "C", cause: 5, marks: "unpyuuuun", check: "report" },
  { id: "#41593, תגובת Plus", url: gh(41593), date: "6.9.2026", plan: "Plus", quota: "אחרי איפוס ידני", banked: "לפחות 1 ← 0", alt: "צריכת איפוס שני אחרי 继续", type: "banked", rel: "D", cause: 5, marks: "nnppuuuun", check: "report" },
  { id: "#41593, תגובת Pro", url: gh(41593), date: "6.9.2026", plan: "Pro", quota: "מעל 90% לפני", banked: "לפחות 1 לפני", alt: "פרשנות שגויה ומימוש שני", type: "banked", rel: "C", cause: 5, marks: "pnppuuuun", check: "report" },
  { id: "LINUX DO #2887116", url: ld(2887116), date: "10.9.2026", plan: "לא אומת", quota: "אזלה, לפי העדויות", banked: "היה איפוס, דווח שנצרך", alt: "בלבול בין מכסת גיבוי לאיפוס", type: "banked", rel: "C", cause: 5, marks: "unpyupuun", check: "checked" },
  { id: "LINUX DO #3061341", url: ld(3061341), date: "22.10.2026", plan: "לא אומת", quota: "לא ידוע", banked: "היה איפוס, נעלם", alt: "אישור בממשק בלי לשים לב, לפי המחבר", type: "banked", rel: "C", cause: 5, marks: "unupuuuun", check: "checked" },
  { id: "GitHub #68112", url: gh(68112), date: "15.12.2026", plan: "Pro 10×", quota: "5% ← 95%", banked: "לא ידוע ← 0", alt: "מימוש שמור מתועד, הגורם לא זוהה", type: "banked", rel: "C", cause: 4, marks: "puyuyyuuu", check: "report" },
  { id: "LINUX DO #3373707", url: ld(3373707), date: "16.12.2026", plan: "Pro 200", quota: "לא ידוע ← 100%", banked: "לא ידוע", alt: "איפוס אוטומטי או מעבר למכסה משותפת", type: "merge", rel: "C", cause: 4, marks: "yuuuppuuu", check: "checked" },
  { id: "#3373707, תגובת Pro 100", url: ld(3373707), date: "16.12.2026", plan: "Pro 100", quota: "דווח שהתחדשה", banked: "לא ידוע", alt: "שינוי משותף או איפוס אוטומטי", type: "merge", rel: "D", cause: 4, marks: "puuuppuuu", check: "checked" },
];

export const TIMELINE = [
  ["17.5", "דיון קוריאני ב־DCInside על איפוס בלתי צפוי", "user"],
  ["11.6", "יומן השינויים של Codex: נוספה שמירת איפוסים ל־Plus ול־Pro, עם איפוס חינם אחד", "official"],
  ["14.7 עד 21.7", "ארבעה שינויי חלון לפי #36436, בלי הסבר מאומת", "user"],
  ["16.7", "#33513: איפוס מיידי במקום איפוסים לצבירה", "user"],
  ["28.7", "PC Watch מדווח על איפוסים שיזמה OpenAI", "press"],
  ["1.8, 03:32:37", "נציג OpenAI: „I have reset usage limits for Codex and ChatGPT Work.”", "official"],
  ["1.8, 03:36:23", "#36436: המכסה עולה מ־68% ל־100%", "user"],
  ["30.8, 01:43", "#41593: „usage reset. Resume the Goal” מתפרש כבקשת איפוס", "user"],
  ["31.8, 02:30", "LINUX DO #2834154: משתמשי Pro ו־Plus מדווחים על איפוס רחב", "user"],
  ["31.8, 06:00 בקירוב", "#41801: מימוש איפוס שמור אחרי בקשת פיצוי", "user"],
  ["5.9, 15:34", "#41593: מימוש שני בחשבון Pro", "user"],
  ["9.9, 17:29 עד 17:54", "OpenAI Status: תקלה של איפוסים בלתי צפויים", "official"],
  ["10.9", "LINUX DO #2887116: שימוש לא מכוון באיפוסים", "user"],
  ["22.10", "LINUX DO #3061341: צילום של הגדרת ההרשאה לעוזר", "user"],
  ["14.12", "OpenAI: המכסה של ChatGPT ושל Codex משותפת, בפריסה הדרגתית", "official"],
  ["14.12, 14:11", "#68112: נרשם Reset used", "user"],
  ["15.12 עד 16.12", "LINUX DO: כמה משתמשים מדווחים שהאיפוס הגיע עם איחוד המכסה", "user"],
];

export const RULINGS = [
  ["פרומפט יכול לגרום למימוש של איפוס שמור זמין", "מאומת", "VERIFIED", "y"],
  ["מכסה יכולה להתחדש בלי איפוס שמור, בפעולה אוטומטית של השירות", "מאומת", "VERIFIED", "y"],
  ["העוזר מימש לכאורה איפוס בלי כוונה ברורה של המשתמש", "מאומת חלקית", "PARTIALLY VERIFIED", "p"],
  ["איפוסים גלובליים שיוחסו לפרומפט", "ייחוס שגוי", "MISATTRIBUTED", "n"],
  ["פרומפט יכול ליצור איפוס שבועי חדש כשהמלאי אפס", "לא בוסס", "UNSUBSTANTIATED", "n"],
];

export const CHANGES = [
  "ב־LINUX DO #3373707, ההודעה שהמכסות אוחדו (悲报，今天早上发现被合并了) היא של משתתף אחר, Riajyuu, מ־17.12. הדוח ייחס אותה למחבר הדיון, easejun.",
  "ב־15.12 וב־16.12 כתבו כמה משתמשים, בשלושה דיונים, שחשבונות שאוחדו קיבלו גם איפוס. אחרים דיווחו על איפוס בלי איחוד. ההסבר התחזק ואין לו אישור רשמי.",
  "ב־31.8 בשעה 02:30 UTC דיווחו משתמשי Pro ו־Plus על איפוס רחב, כשלוש שעות וחצי לפני האירוע ב־#41801. לא נמצא קשר מוכח ביניהם.",
];

export const OPEN_QUESTIONS = [
  "האם הייתה תקופה שבה המימוש פעל גם במלאי אפס?",
  "מתי הוחלו בכל החשבונות סף ה־10% והרשאת העוזר?",
  "האם המימושים מאוגוסט במכסה כמעט מלאה נבעו מתקלה שתוקנה?",
  "האם כל שינויי החלון בדצמבר נבעו מאיחוד המכסות?",
  "מה היה המלאי בחשבון #68112 מיד לפני 14:11 UTC, ומה הפעיל את המימוש?",
  "האם יש דיווחים מלאים בקהילות שלא היו נגישות?",
];

export const SOURCES = [
  { id: "resets", title: "OpenAI: How resets work in Codex", url: "https://help.openai.com/en/articles/20001498-how-resets-work-in-codex", kind: "official", check: "checked" },
  { id: "shared", title: "OpenAI: Understanding ChatGPT and Codex shared usage limits", url: "https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-shared-usage-limits", kind: "official", check: "checked" },
  { id: "release-notes", title: "OpenAI: ChatGPT release notes", url: "https://help.openai.com/en/articles/6825453-chatgpt-release-notes", kind: "official", check: "checked" },
  { id: "changelog", title: "OpenAI: ChatGPT & Codex changelog", url: "https://developers.openai.com/codex/changelog", kind: "official", check: "checked" },
  { id: "status", title: "OpenAI Status: Investigating unexpected usage limit resets", url: "https://status.openai.com/incidents/01M23KG62KKK448RN434CQ64Z8", kind: "official", check: "checked" },
  { id: "x-tibo", title: "Thibault Sottiaux ב־X, 1.8.2026", url: "https://x.com/thsottiaux/status/2083395449814229287", kind: "official", check: "report" },
  { id: "gh-33513", title: "GitHub #33513", url: gh(33513), kind: "user", check: "report" },
  { id: "gh-36436", title: "GitHub #36436", url: gh(36436), kind: "user", check: "report" },
  { id: "gh-41593", title: "GitHub #41593", url: gh(41593), kind: "user", check: "report" },
  { id: "gh-41801", title: "GitHub #41801", url: gh(41801), kind: "user", check: "report" },
  { id: "gh-68112", title: "GitHub #68112", url: gh(68112), kind: "user", check: "report" },
  { id: "gh-zip", title: "חבילת הראיות של #68112", url: "https://github.com/user-attachments/files/36361937/Codex-68112-evidence-full.zip", kind: "user", check: "report" },
  { id: "ld-2887116", title: "LINUX DO #2887116", url: ld(2887116), kind: "user", check: "checked" },
  { id: "ld-3061341", title: "LINUX DO #3061341", url: ld(3061341), kind: "user", check: "checked" },
  { id: "ld-3373707", title: "LINUX DO #3373707", url: ld(3373707), kind: "user", check: "checked" },
  { id: "ld-merge", title: "LINUX DO #3363914: איפוס עם איחוד המכסות", url: ld(3363914), kind: "user", check: "checked", added: true },
  { id: "ld-3365137", title: "LINUX DO #3365137: דיווחים מ־15.12", url: ld(3365137), kind: "user", check: "checked", added: true },
  { id: "ld-3371486", title: "LINUX DO #3371486: דיווחי Plus מ־16.12", url: ld(3371486), kind: "user", check: "checked", added: true },
  { id: "ld-2834154", title: "LINUX DO #2834154: איפוס רחב ב־31.8", url: ld(2834154), kind: "user", check: "checked", added: true },
  { id: "pcwatch", title: "PC Watch, 28.7.2026", url: "https://pc.watch.impress.co.jp/docs/news/2128476.html", kind: "press", check: "report" },
  { id: "dcinside", title: "DCInside, 17.5.2026", url: "https://gall.dcinside.com/mgallery/board/view/?id=thesingularity&no=1187837", kind: "user", check: "report" },
];
