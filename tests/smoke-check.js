const fs = require("fs");

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

const normalizer = fs.readFileSync("src/normalizer.js", "utf8");
const app = fs.readFileSync("src/app.js", "utf8");

assert(normalizer.includes("normalizeToRevealSections"), "normalizer must expose normalizeToRevealSections");
assert(!normalizer.includes("window.deckReveal = new Reveal"), "normalizer must not self-initialize reveal");
assert(app.includes("buildRevealDocument"), "app must build a fixed reveal frame shell");
assert(app.includes("initializeRevealInFrame"), "app must explicitly initialize reveal");
assert(!app.includes("refs.rawInput.value = state.currentRevealHtml"), "app must not overwrite raw input with reveal output");

console.log("smoke-check passed");
