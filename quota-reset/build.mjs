// מאחד את src/ לקובץ עצמאי אחד: node quota-reset/build.mjs
import { readFileSync, writeFileSync } from "node:fs";
const src = (f) => readFileSync(new URL(`./src/${f}`, import.meta.url), "utf8");
const script = ["engine.js", "data.js", "ui.js"].map(src).join("\n")
  .replace(/^import .*;$/gm, "").replace(/^export /gm, "");
const html = src("template.html")
  .replace("/*STYLE*/", () => src("style.css").trim())
  .replace("/*SCRIPT*/", () => script.trim());
writeFileSync(new URL("./index.html", import.meta.url), html);
console.log(`quota-reset/index.html: ${Buffer.byteLength(html)} bytes`);
