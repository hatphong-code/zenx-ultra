#!/usr/bin/env node
/**
 * Design-token audit for gradual migration.
 *
 * Default mode is strict: hard-coded typography/spacing patterns fail the
 * audit. Use --warn only for temporary local triage.
 */
const fs = require("fs");
const path = require("path");

const ROOT = process.cwd();
const SRC = path.join(ROOT, "src");
const warnOnly = process.argv.includes("--warn");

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
  {
    label: "hard-coded hex color",
    re: /#[0-9A-Fa-f]{3,8}\b/g,
  },
];

function isLegacyOrBackup(rel) {
  return /(?:^|\/)(?:.*(?: copy|\.fixed|_oldtheme|newcode_oldtheme|Copy)\.(?:jsx?|css))$/i.test(rel);
}

function isTokenSource(rel) {
  return [
    "src/index.css",
    "src/lib/theme/tokens.js",
    "src/pages/admin/adminTokens.js",
  ].includes(rel);
}

function shouldSkipCheck(rel, checkLabel, line) {
  if (isLegacyOrBackup(rel)) return true;
  if (checkLabel === "hard-coded font family" && line.includes("var(--z-font-")) return true;
  if (checkLabel === "inline numeric spacing" && line.trim().startsWith("--z-")) return true;
  if (checkLabel === "hard-coded hex color") {
    if (isTokenSource(rel)) return true;
    // Admin keeps a separate Topo Atlas token layer; front-end runtime pages are
    // held to the no-inline-hex gate here.
    if (rel.startsWith("src/pages/admin/")) return true;
  }
  return false;
}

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
      if (shouldSkipCheck(rel, check.label, line)) continue;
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

process.exit(warnOnly ? 0 : 1);
