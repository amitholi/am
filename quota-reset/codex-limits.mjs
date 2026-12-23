// קריאה בלבד: שולח ל־Codex רק initialize ו־account/rateLimits/read. אינו מממש איפוס.
import { spawn } from "node:child_process";
const p = spawn(process.env.CODEX_BIN || "codex", ["app-server"], { stdio: ["pipe", "pipe", "ignore"], shell: process.platform === "win32" });
const send = (m) => p.stdin.write(JSON.stringify(m) + "\n");
const end = (code) => { clearTimeout(timer); p.kill(); process.exitCode = code; };
const timer = setTimeout(() => { console.error("אין תשובה אחרי 90 שניות. כדאי לנסות שוב"); end(1); }, 90000);
p.on("error", (e) => { console.error("Codex CLI לא נמצא:", e.message); end(1); });
const date = (s) => (s ? new Date(s * 1000).toLocaleString("he-IL") : "לא ידוע");
let buf = "";
p.stdout.on("data", (d) => {
  buf += d;
  const lines = buf.split("\n");
  buf = lines.pop();
  for (const line of lines) {
    let m;
    try { m = JSON.parse(line); } catch { continue; }
    if (m.id === 1) {
      if (m.error) { console.error("שגיאה:", m.error.message); return end(1); }
      send({ method: "initialized", params: {} });
      send({ method: "account/rateLimits/read", id: 2 });
    }
    if (m.id === 2) {
      if (m.error) { console.error("שגיאה:", m.error.message); return end(1); }
      const r = m.result;
      const all = r.rateLimitsByLimitId ? Object.values(r.rateLimitsByLimitId) : [r.rateLimits];
      for (const l of all) for (const w of [l?.primary, l?.secondary]) {
        if (!w) continue;
        const days = w.windowDurationMins / 1440;
        console.log(`${l.limitName || l.limitId || "Codex"}, חלון ${days >= 1 ? `${days} ימים` : `${w.windowDurationMins / 60} שעות`}: נותרו ${100 - w.usedPercent}%, איפוס הבא ${date(w.resetsAt)}`);
      }
      const c = r.rateLimitResetCredits;
      console.log("איפוסים שמורים:", c ? c.availableCount : "השירות לא החזיר נתון");
      for (const x of c?.credits || []) console.log(`- ${x.title || x.resetType}, ${x.status}, תפוגה ${date(x.expiresAt)}`);
      end(0);
    }
  }
});
send({ method: "initialize", id: 1, params: { clientInfo: { name: "limits_reader", title: "Limits reader", version: "1.0.0" } } });
