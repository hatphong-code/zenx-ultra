#!/usr/bin/env node
/**
 * Design-token audit for gradual migration.
 *
 * Default mode reports hard-coded typography/spacing patterns and exits 0 so
 * existing pages can be migrated incrementally. Use --strict once the app is
 * clean to fail on new violations.
 */
const fs = require("fs");
const path = require("path");

const ROOT = process.cwd();
const SRC = path.join(ROOT, "src");
const strict = process.argv.includes("--strict");

const ignoredDirs = new Set(["node_modules", "dist", ".git"]);
const fileRe = /\.(jsx?|css)$/;
const checks = [
  {
    label: "mono font",
    re: /DM Mono|ui-monospace|fontFamily:\s*["']monospace["']|font-family:\s*monospace/g,
  },
  {
    label: "hard-coded font family",
    re: /fontFamily:\s*["'][^"']*(Noto Serif Display|Hanken Grotesk|Georgia|system-ui|sans-serif|serif)[^"']*["']/g,
  },
  {
    label: "inline numeric spacing",
    re: /\b(padding|margin|gap|borderRadius):\s*["']?(?!0(?:px)?(?:["']|,|;|\s|$))\d+(px)?(?:\s+\d+(px)?){0,3}(?=["']|,|;|\s|$)/g,
  },
];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignoredDirs.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (fileRe.test(entry.name)) out.push(full);
  }
  return out;
}

const findings = [];
for (const file of walk(SRC)) {
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    for (const check of checks) {
      check.re.lastIndex = 0;
      if (check.label === "hard-coded font family" && line.includes("var(--z-font-")) continue;
      if (check.label === "inline numeric spacing" && line.trim().startsWith("--z-")) continue;
      if (check.re.test(line)) {
        findings.push({ rel, line: i + 1, label: check.label, text: line.trim() });
      }
    }
  }
}

if (!findings.length) {
  console.log("Design token audit passed: no hard-coded font/spacing patterns found.");
  process.exit(0);
}

console.log(`Design token audit found ${findings.length} item(s):`);
for (const item of findings.slice(0, 160)) {
  console.log(`${item.rel}:${item.line} [${item.label}] ${item.text}`);
}
if (findings.length > 160) {
  console.log(`...and ${findings.length - 160} more.`);
}

process.exit(strict ? 1 : 0);
