const fs = require("fs");
const normalizer = fs.readFileSync("src/normalizer.js", "utf8");
const app = fs.readFileSync("src/app.js", "utf8");
const required = [
  "normalizeToRevealSections",
  "normalizeToStaticPages",
  "renderCurrentPreview",
  "renderStaticPreview",
  "setPreviewMode",
  "modeStatus",
  "previewModeSelect"
];
const missing = required.filter((token) => !normalizer.includes(token) && !app.includes(token));
if (missing.length) {
  console.error("Missing:", missing.join(", "));
  process.exit(1);
}
console.log("dual-mode smoke passed");
