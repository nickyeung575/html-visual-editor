const fs = require("fs");
const normalizer = fs.readFileSync("src/normalizer.js", "utf8");
const app = fs.readFileSync("src/app.js", "utf8");
const html = fs.readFileSync("index.html", "utf8");
const required = [
  [normalizer, "detectSourceKind"],
  [normalizer, "normalizeToStaticPages"],
  [app, "buildRevealFromCurrentDeck"],
  [app, "hasRevealBuild"],
  [app, "fitStaticPreviewToViewport"],
  [html, 'id="buildRevealBtn"'],
  [html, 'id="revealBuildStatus"']
];
const missing = required.filter(([text, token]) => !text.includes(token)).map(([, token]) => token);
if (missing.length) {
  console.error("Missing:", missing.join(", "));
  process.exit(1);
}
console.log("manual-reveal smoke passed");
