import test from "node:test";
import assert from "node:assert/strict";
import { diagnose, checkEligibility, KNOWN_EVENTS } from "../src/engine.js";
import { PRESETS } from "../src/data.js";

const H = 3600e3;
const NOW = Date.UTC(2026, 11, 23, 12);
const preset = (id) => diagnose(PRESETS.find((p) => p.id === id).input);
const ex = (r, id) => r.explanations.find((e) => e.id === id);

test("קלט ריק: אין די נתונים", () => {
  const r = diagnose({});
  assert.equal(r.outcome, "insufficient");
  assert.equal(r.lead, null);
  assert.ok(r.missing.length > 5);
});

test("מכסה שלא עלתה: לא נצפה איפוס", () => {
  assert.equal(diagnose({ quotaBefore: 50, quotaAfter: 48 }).outcome, "no-reset");
});

test("#36436: ההסבר המוביל הוא איפוס גלובלי, אפשרי ולא מוכח", () => {
  const r = preset("36436");
  assert.equal(r.lead, "global");
  assert.equal(ex(r, "global").status, "possible");
  assert.equal(ex(r, "scheduled").status, "ruled-out");
});

test("#68112: מימוש שמור, הגורם המפעיל לא ידוע", () => {
  const r = preset("68112");
  assert.equal(r.lead, "banked");
  assert.equal(ex(r, "banked").status, "supported");
  assert.equal(r.trigger, "unknown");
});

test("#41593 Pro: מימוש איפוס קיים בידי העוזר", () => {
  const r = preset("41593pro");
  assert.equal(r.lead, "banked");
  assert.equal(r.trigger, "assistant");
  assert.equal(ex(r, "prompt").status, "ruled-out");
});

test("דצמבר: איחוד המכסות מוביל כהסבר אפשרי", () => {
  const r = preset("merge");
  assert.equal(r.lead, "allocation");
  assert.equal(ex(r, "allocation").status, "possible");
});

test("רענון מתוזמן: לפני המועד נשלל, אחריו נתמך", () => {
  const at = NOW;
  const base = { quotaBefore: 5, quotaAfter: 100, eventAt: at };
  assert.equal(ex(diagnose({ ...base, scheduledAt: at + 24 * H }), "scheduled").status, "ruled-out");
  assert.equal(ex(diagnose({ ...base, scheduledAt: at - H }), "scheduled").status, "supported");
});

test("היעדר רישום בהיסטוריה שולל מימוש שמור ולא איפוס גלובלי", () => {
  const r = diagnose({ quotaBefore: 5, quotaAfter: 100, history: "none" });
  assert.equal(ex(r, "banked").status, "ruled-out");
  assert.equal(ex(r, "global").status, "possible");
});

test("סתירה בין מלאי אפס לבין Reset used מדווחת", () => {
  const r = diagnose({ quotaBefore: 5, quotaAfter: 100, bankedBefore: 0, history: "used" });
  assert.ok(r.conflicts.length > 0);
  assert.equal(ex(r, "banked").status, "possible");
});

test("אפס אחרי האירוע אינו ממלא את תנאי האפס לפניו", () => {
  const r = diagnose({ quotaBefore: 5, quotaAfter: 100, bankedAfter: 0 });
  assert.equal(r.conditions.find((c) => c.id === "zero").state, "u");
});

test("מקרה חריג: רק איפוס גלובלי לא נשלל", () => {
  const r = diagnose({
    plan: "pro", quotaBefore: 5, quotaAfter: 100, bankedBefore: 0, bankedAfter: 0,
    eventAt: NOW, scheduledAt: NOW + 72 * H, history: "none", purchase: "no",
    planChange: "no", merged: "no", secondView: "yes", announced: "no", chat: "explicit",
  });
  assert.equal(r.outcome, "anomalous");
  assert.equal(r.lead, null);
});

test("כלל על: אף צירוף אינו קובע שהפרומפט יצר איפוס", () => {
  const dims = {
    plan: [null, "pro", "plus"], quotaBefore: [null, 5, 100], quotaAfter: [null, 5, 100],
    bankedBefore: [null, 0, 1], bankedAfter: [null, 0, 1], history: [null, "used", "none"],
    chat: [null, "none", "generic", "explicit"], assistantAction: [null, "yes", "no"],
    merged: [null, "yes", "no"], announced: [null, "yes", "no"],
    purchase: [null, "yes", "no"], secondView: [null, "yes"],
  };
  let combos = [{}];
  for (const [k, vs] of Object.entries(dims)) combos = combos.flatMap((c) => vs.map((v) => ({ ...c, [k]: v })));
  for (const c of combos) {
    const r = diagnose(c);
    const p = ex(r, "prompt");
    if (r.lead === "prompt" || !["unproven", "ruled-out"].includes(p.status) ||
        r.conditions.find((x) => x.id === "causal").state === "y")
      assert.fail(JSON.stringify(c));
  }
  assert.ok(combos.length > 300000);
});

const el = (o) => checkEligibility({ plan: "pro", weekly: 5, banked: 1, expiresAt: NOW + 240 * H, toggle: "on", now: NOW, ...o });

test("סף העוזר: 10 כן, 11 לא", () => {
  assert.equal(el({ weekly: 10 }).assistant.status, "yes");
  assert.equal(el({ weekly: 11 }).assistant.status, "no");
});
test("סף ידני: 79 כן, 80 לא", () => {
  assert.equal(el({ weekly: 79 }).manual.status, "yes");
  assert.equal(el({ weekly: 80 }).manual.status, "no");
});
test("48 שעות אחרונות: 99 כן, 100 לא, ורגע לפני החלון לא", () => {
  assert.equal(el({ weekly: 99, expiresAt: NOW + 48 * H }).manual.status, "yes");
  assert.equal(el({ weekly: 100, expiresAt: NOW + 48 * H }).manual.status, "no");
  assert.equal(el({ weekly: 99, expiresAt: NOW + 48 * H + 1 }).manual.status, "no");
});
test("איפוס שפג או מלאי אפס: אין מימוש בשום מסלול", () => {
  for (const o of [{ expiresAt: NOW }, { banked: 0 }]) {
    assert.equal(el(o).manual.status, "no");
    assert.equal(el(o).assistant.status, "no");
  }
});
test("הרשאה כבויה חוסמת רק את מסלול העוזר", () => {
  const r = el({ toggle: "off" });
  assert.equal(r.assistant.status, "no");
  assert.equal(r.manual.status, "yes");
});
test("Plus: מכסת 5 שעות מזכה; Pro: אין מכסת 5 שעות", () => {
  assert.equal(el({ plan: "plus", weekly: 90, fiveHour: 5 }).assistant.status, "yes");
  assert.equal(el({ plan: "pro", weekly: 90, fiveHour: 5 }).assistant.status, "no");
});
test("נתון חסר נותן לא ידוע ולא ניחוש", () => {
  assert.equal(el({ weekly: null }).manual.status, "unknown");
  assert.equal(el({ banked: null }).manual.status, "unknown");
  assert.equal(el({ toggle: null }).assistant.status, "unknown");
  assert.equal(el({ weekly: 90, expiresAt: null }).manual.status, "unknown");
  assert.equal(el({ plan: "plus", weekly: 90, fiveHour: null }).assistant.status, "unknown");
});
test("אירועים ידועים: חלון תקין", () => {
  for (const e of KNOWN_EVENTS) assert.ok(e.from < e.to);
});
