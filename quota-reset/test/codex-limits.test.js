import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("../codex-limits.mjs", import.meta.url));

// מריץ את הסקריפט מול app-server מדומה שמתעד כל הודעה שקיבל.
function run(reply) {
  const dir = mkdtempSync(join(tmpdir(), "codex-limits-"));
  const log = join(dir, "sent.log");
  const bin = join(dir, "codex");
  writeFileSync(bin, `#!${process.execPath}
const fs = require("fs");
require("readline").createInterface({ input: process.stdin }).on("line", (l) => {
  fs.appendFileSync(${JSON.stringify(log)}, l + "\\n");
  const m = JSON.parse(l);
  if (m.id === 1) console.log(JSON.stringify({ id: 1, result: {} }));
  if (m.id === 2) console.log(JSON.stringify({ id: 2, ...${JSON.stringify(reply)} }));
});
`, { mode: 0o755 });
  const r = spawnSync(process.execPath, [SCRIPT], { env: { ...process.env, CODEX_BIN: bin }, encoding: "utf8" });
  return { ...r, methods: readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l).method) };
}
const opts = { skip: process.platform === "win32" };

test("מציג מכסה ואיפוסים, ושולח רק בקשות קריאה", opts, () => {
  const r = run({ result: {
    rateLimits: { limitId: "codex", primary: { usedPercent: 95, windowDurationMins: 10080, resetsAt: 1798500000 }, secondary: null },
    rateLimitResetCredits: { availableCount: 2, credits: null },
  } });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /חלון 7 ימים: נותרו 5%/);
  assert.match(r.stdout, /איפוסים שמורים: 2/);
  assert.deepEqual(r.methods, ["initialize", "initialized", "account/rateLimits/read"]);
});

test("נתון איפוסים חסר אינו מוצג כאפס", opts, () => {
  const r = run({ result: { rateLimits: { primary: null, secondary: null }, rateLimitResetCredits: null } });
  assert.match(r.stdout, /השירות לא החזיר נתון/);
});

test("שגיאת התחברות מוצגת ומחזירה קוד 1", opts, () => {
  const r = run({ error: { message: "authentication required" } });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /authentication required/);
});
