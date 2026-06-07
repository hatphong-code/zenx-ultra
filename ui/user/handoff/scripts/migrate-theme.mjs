#!/usr/bin/env node
/* ZenX Ultra — theme migration codemod.
 *
 * Rewrites hardcoded brand hex colors → CSS custom properties (var(--z-*)) across
 * the USER front-end (src/pages + src/components), so every screen obeys the
 * ThemeProvider and flips dark/light correctly.
 *
 *   node scripts/migrate-theme.mjs            # dry run — report only, no writes
 *   node scripts/migrate-theme.mjs --write    # apply, writing <file>.bak backups
 *
 * SCOPE: skips src/pages/admin/** on purpose — Admin keeps the "Topo Atlas" palette.
 *
 * Two phases:
 *   1) SAFE auto-replace  — standalone hex literals + rgba(r,g,b,a) literals whose
 *      colour matches a known brand token.
 *   2) REPORT only        — template-literal alpha concatenations like `${col}30`
 *      or `${accent}12`. These reference a variable whose value we just tokenised,
 *      so the codemod lists them (file:line) for manual conversion to
 *      rgba(var(--z-<tok>-rgb), <a>) — it never silently breaks them.
 */

import { promises as fs } from "node:fs";
import path from "node:path";
import process from "node:process";

const WRITE = process.argv.includes("--write");
const ROOT = process.cwd();
const TARGET_DIRS = ["src/pages", "src/components"];
const SKIP = [/[\\/]admin[\\/]/i, /\.bak$/i, /\.test\./i];

// hex (lowercase, no #) → token base name (matches applyThemeVars VAR_NAME)
const HEX = {
  // surfaces
  "080c14": "bg", "0d1622": "bg", "0d1117": "bg", "070a0d": "bg",
  "1a2335": "card", "161e28": "card",
  "1e2535": "panel",
  "1e2d42": "border",
  "2d3a4f": "border-muted",
  // text
  "e8f2ee": "t1", "e8eef4": "t1", "e8f0f8": "t1",
  "c8ded8": "t2", "cfe3dc": "t2", "c9d4d2": "t2",
  "a0beb6": "label", "aecec4": "label",
  "7fa898": "muted", "90b5aa": "muted", "a0bEb6": "muted",
  "4a5e72": "dim", "728e84": "dim", "5a7a72": "dim", "3a5a52": "dim",
  // status / brand
  "00c896": "accent",
  "6c7ef0": "indigo", "6c8eef": "indigo",
  "8b6fd4": "purple", "9b6fd4": "purple",
  "ef9f27": "amber", "f5a623": "amber", "f4a340": "amber", "d4a000": "amber",
  "f7c940": "yellow",
  "e05555": "red", "e05252": "red",
};

// triplet "r,g,b" → token, derived from HEX for rgba() literal matching
const TRIPLET = {};
for (const [hex, tok] of Object.entries(HEX)) {
  const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
  TRIPLET[`${r},${g},${b}`] = tok;
}

async function walk(dir, out = []) {
  let entries;
  try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const full = path.join(dir, e.full ?? e.name);
    if (SKIP.some((re) => re.test(full))) continue;
    if (e.isDirectory()) await walk(full, out);
    else if (/\.(jsx?|tsx?)$/.test(e.name)) out.push(full);
  }
  return out;
}

const a8 = (hh) => (parseInt(hh, 16) / 255).toFixed(2).replace(/0+$/, "").replace(/\.$/, "");

function migrate(src) {
  let out = src;
  const changes = [];

  // 1a) 8-digit hex  #RRGGBBAA  → rgba(var(--z-tok-rgb), a)
  out = out.replace(/#([0-9a-fA-F]{6})([0-9a-fA-F]{2})\b/g, (m, hex6, aa) => {
    const tok = HEX[hex6.toLowerCase()];
    if (!tok) return m;
    changes.push([m, `rgba(var(--z-${tok}-rgb), ${a8(aa)})`]);
    return `rgba(var(--z-${tok}-rgb), ${a8(aa)})`;
  });

  // 1b) rgba(r, g, b, a) literal whose colour is a known token
  out = out.replace(/rgba\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*([\d.]+)\s*\)/g,
    (m, r, g, b, a) => {
      const tok = TRIPLET[`${+r},${+g},${+b}`];
      if (!tok) return m;
      const rep = `rgba(var(--z-${tok}-rgb), ${a})`;
      changes.push([m, rep]);
      return rep;
    });

  // 1c) plain 6-digit hex literal → var(--z-tok)
  out = out.replace(/#([0-9a-fA-F]{6})\b/g, (m, hex6) => {
    const tok = HEX[hex6.toLowerCase()];
    if (!tok) return m;
    const rep = `var(--z-${tok})`;
    changes.push([m, rep]);
    return rep;
  });

  return { out, changes };
}

// report risky template-literal alpha concatenations: `${expr}AB`
function findConcatRisks(src, file) {
  const risks = [];
  const re = /\$\{[^}]+\}([0-9a-fA-F]{2})\b/g;
  const lines = src.split("\n");
  lines.forEach((line, i) => {
    let m;
    re.lastIndex = 0;
    while ((m = re.exec(line))) risks.push(`${file}:${i + 1}  …${m[0]}`);
  });
  return risks;
}

// report leftover brand-ish hex we did NOT map (so nothing slips through silently)
function findUnmapped(src, file) {
  const left = [];
  const lines = src.split("\n");
  lines.forEach((line, i) => {
    const m = line.match(/#[0-9a-fA-F]{6}\b/g);
    if (m) for (const h of m) left.push(`${file}:${i + 1}  ${h}`);
  });
  return left;
}

(async () => {
  const files = [];
  for (const d of TARGET_DIRS) await walk(path.join(ROOT, d), files);

  let totalChanges = 0, touched = 0;
  const allRisks = [], allLeft = [];

  for (const file of files) {
    const src = await fs.readFile(file, "utf8");
    const { out, changes } = migrate(src);
    const rel = path.relative(ROOT, file);

    if (changes.length) {
      touched++; totalChanges += changes.length;
      if (WRITE) {
        await fs.writeFile(file + ".bak", src);
        await fs.writeFile(file, out);
      }
      console.log(`${WRITE ? "✓" : "•"} ${rel} — ${changes.length} replacement(s)`);
    }
    allRisks.push(...findConcatRisks(out, rel));
    allLeft.push(...findUnmapped(out, rel));
  }

  console.log(`\n${WRITE ? "APPLIED" : "DRY RUN"}: ${totalChanges} replacements across ${touched}/${files.length} files.`);

  if (allRisks.length) {
    console.log(`\n⚠  ${allRisks.length} template-alpha site(s) need MANUAL conversion`);
    console.log(`   (\`\${col}30\` → rgba(var(--z-<tok>-rgb), 0.19) — pick the token the variable holds):`);
    allRisks.slice(0, 60).forEach((r) => console.log("   " + r));
    if (allRisks.length > 60) console.log(`   …and ${allRisks.length - 60} more`);
  }
  if (allLeft.length) {
    console.log(`\n•  ${allLeft.length} remaining hex literal(s) (unmapped — review; many are admin-ish or one-offs):`);
    allLeft.slice(0, 40).forEach((r) => console.log("   " + r));
    if (allLeft.length > 40) console.log(`   …and ${allLeft.length - 40} more`);
  }
  if (!WRITE) console.log("\nRe-run with --write to apply (creates .bak backups).");
})();
