const fs = require("node:fs");
const path = require("node:path");

const ROOT = process.cwd();
const SKIP_DIRS = new Set([".git", "node_modules", "dist"]);
const TEXT_EXTS = new Set([
  ".css", ".html", ".js", ".jsx", ".json", ".md", ".mjs", ".ts", ".tsx",
]);

const MOJIBAKE_PATTERNS = [
  "\u00E2\u20AC\u201D", // em dash decoded as Windows-1252 mojibake
  "\u00E2\u20AC\u201C", // en dash
  "\u00E2\u20AC\u02DC", // left single quote
  "\u00E2\u20AC\u2122", // right single quote
  "\u00E2\u20AC\u0153", // left double quote
  "\u00E2\u20AC\u009D", // right double quote
  "\u00E2\u20AC\u00A6", // ellipsis
  "\u00E2\u2030\u00A4", // less-than-or-equal
  "\u00E2\u2030\u00A5", // greater-than-or-equal
  "\u00E2\u2020\u2019", // right arrow
  "\u00E2\u0153\u201C", // check mark
  "\u00E2\u20AC\u00A2", // bullet
  "\u00E2\u20AC\u00A0", // dagger-ish artifact
  "\u00C2\u00B7",       // middle dot decoded as mojibake
  "\u00C3\u201A",       // double-decoded leading marker
  "\u00C3\u00A2\u00E2", // double-decoded punctuation marker
  "\uFEFF",             // UTF-8 BOM in source text
];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, out);
    } else if (TEXT_EXTS.has(path.extname(entry.name))) {
      out.push(fullPath);
    }
  }
  return out;
}

const hits = [];

for (const file of walk(ROOT)) {
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    const pattern = MOJIBAKE_PATTERNS.find((token) => line.includes(token));
    if (pattern) {
      hits.push(`${path.relative(ROOT, file)}:${index + 1}: ${line.trim()}`);
    }
  });
}

if (hits.length) {
  console.error("Potential mojibake / UTF-8 decode artifacts found:");
  console.error(hits.join("\n"));
  process.exit(1);
}

console.log("Encoding check passed: no mojibake patterns found.");
