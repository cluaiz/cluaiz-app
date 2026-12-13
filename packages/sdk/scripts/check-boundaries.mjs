#!/usr/bin/env node
// SDK boundary check (plan 2026-12-11-sdk-first-ui-plan.md, sections 1-2; rule 7 for step 5).
// Report mode by default: prints findings and always exits 0.
// With --strict it exits 1 when any rule has a finding.
// Plain Node, no dependencies. Run from anywhere: paths resolve from the repo root.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const APP_SRC = join(ROOT, 'src');
const SDK_SRC = join(ROOT, 'packages', 'sdk', 'src');
const UI_SRC = join(ROOT, 'packages', 'ui', 'src');
// Package sources checked by rules 1, 8, 9 and 10: the base package plus what is still in packages/sdk.
const walkPkgs = (exts) => [...walk(UI_SRC, exts), ...walk(SDK_SRC, exts)];
const strict = process.argv.includes('--strict');

const rel = (p) => relative(ROOT, p).split(sep).join('/');

function walk(dir, exts) {
  const out = [];
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    if (name === 'node_modules' || name === 'dist') continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walk(full, exts));
    else if (exts.some((e) => name.endsWith(e))) out.push(full);
  }
  return out;
}

// Line-based scan; returns [{ file, line, text }] for each match of `re` (global regex).
function scan(files, re, filter) {
  const hits = [];
  for (const file of files) {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((text, i) => {
      for (const m of text.matchAll(re)) {
        if (filter && !filter(m, text)) continue;
        hits.push({ file: rel(file), line: i + 1, text: m[0] });
      }
    });
  }
  return hits;
}

const IMPORT_RE = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)['"]([^'"]+)['"]/g;

// Resolve an import specifier to an App `src/` sub-folder name, or null.
function appSrcTarget(file, spec) {
  let target;
  if (spec.startsWith('@/')) target = join(APP_SRC, spec.slice(2));
  else if (spec.startsWith('.')) target = resolve(dirname(file), spec);
  else return null;
  const r = relative(APP_SRC, target);
  if (r.startsWith('..') || resolve(APP_SRC, r) !== target) return null;
  return r.split(sep)[0] || '.';
}

const features = join(APP_SRC, 'features');
const components = join(APP_SRC, 'components');
const layout = join(components, 'layout');
const ui = join(components, 'ui');

const featTsx = walk(features, ['.tsx']);
const featTs = walk(features, ['.tsx', '.ts']);
const layoutTsx = walk(layout, ['.tsx']);
const compTs = walk(components, ['.tsx', '.ts']);

const rules = [];

// 1. packages/sdk/src importing from the App's src/.
{
  const files = walkPkgs(['.ts', '.tsx', '.mts', '.js', '.mjs']);
  const hits = scan(files, IMPORT_RE).filter((h) => {
    const spec = h.text.match(/['"]([^'"]+)['"]/)[1];
    const t = appSrcTarget(join(ROOT, h.file), spec);
    if (!t) return false;
    h.text = `${spec}  (src/${t})`;
    return true;
  });
  rules.push({ id: 1, name: 'packages/{ui,sdk}/src imports App src/', hits });
}

// 2. Raw HTML controls in features and components/layout.
{
  const hits = scan([...featTsx, ...layoutTsx], /<(button|input|select|textarea)\b/g);
  const byTag = {};
  for (const h of hits) {
    const tag = h.text.slice(1);
    byTag[tag] ??= { uses: 0, files: new Set() };
    byTag[tag].uses++;
    byTag[tag].files.add(h.file);
  }
  rules.push({ id: 2, name: 'raw <button|input|select|textarea> in features + layout', hits, byTag });
}

// 3. Hex colours in features (.tsx/.ts). Must be preceded by a non-word char other than & (skips &#123;).
rules.push({
  id: 3,
  name: 'hex colours in features',
  hits: scan(
    featTs,
    /(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![\w-])/g,
  ),
});

// 4. Inline style objects in features.
rules.push({ id: 4, name: 'style={{ in features', hits: scan(featTsx, /style=\{\{/g) });

// 5. Arbitrary Tailwind values with px or colour in features and components.
{
  // A trailing ":" or "/name" means a variant (max-[600px]:, @max-[300px]/chat:), not a value; skipped.
  // An opacity suffix such as bg-[#fff]/50 is still a value.
  const re = /\b[\w:-]*-\[([^\]\s]+)\](?!:|\/[A-Za-z])/g;
  const filter = (m) => {
    const v = m[1];
    if (m[0].startsWith('[')) return false;
    return /\d(?:px)\b/.test(v) || /#[0-9a-fA-F]{3,8}\b/.test(v) || /^(?:rgba?|hsla?|color-mix)\(/.test(v) ||
      /^(?:shadow|drop-shadow)/.test(m[0].split(':').pop());
  };
  rules.push({
    id: 5,
    name: 'arbitrary Tailwind px/colour/shadow values in features + components',
    hits: scan([...featTs, ...compTs], re, filter),
  });
}

// 6. components/ui importing App store/features/services/api.
{
  const files = walk(ui, ['.tsx', '.ts']);
  const coupled = new Set(['store', 'stores', 'features', 'services', 'api']);
  const hits = scan(files, IMPORT_RE).filter((h) => {
    const spec = h.text.match(/['"]([^'"]+)['"]/)[1];
    const t = appSrcTarget(join(ROOT, h.file), spec);
    if (!t || !coupled.has(t)) return false;
    h.text = `${spec}  (src/${t})`;
    return true;
  });
  rules.push({ id: 6, name: 'components/ui imports App store/features/services/api', hits });
}

// 7. Direct lucide-react imports in features and components (plan step 5: icons come from packages/sdk/src/icons).
// Counted so the icon migration can be measured; report only, like every rule here.
{
  const hits = scan([...featTs, ...compTs], IMPORT_RE).filter((h) => {
    const spec = h.text.match(/['"]([^'"]+)['"]/)[1];
    return spec === 'lucide-react' || spec.startsWith('lucide-react/');
  });
  const inFeatures = hits.filter((h) => h.file.startsWith('src/features/'));
  const inComponents = hits.filter((h) => h.file.startsWith('src/components/'));
  rules.push({ id: 7, name: 'direct lucide-react imports in features + components', hits, inFeatures, inComponents });
}

// 8. Hardcoded Tailwind radius in packages/sdk/src. Allowed: rounded-[var(--radius-*)] (any side), rounded-[inherit],
// rounded-none and the nest-outer / nest-inner classes (tokens.css). Everything else (rounded, rounded-lg,
// rounded-[5px]) skips the radius scale. Baseline 0 (DESIGN.md, Radius rules).
const sdkTsx = walkPkgs(['.ts', '.tsx']);
rules.push({
  id: 8,
  name: 'hardcoded rounded-* in packages/{ui,sdk}/src',
  hits: scan(sdkTsx, /(?<![\w\[-])rounded(?:-[\w.\[\]()%-]+)?/g,
    (m) => !/^rounded(?:-[a-z]{1,2})?-(?:\[var\(--radius-(?:none|sm|md|lg|xl|full)\)\]|\[inherit\]|none)$/.test(m[0])),
});

// 9. Old component radius token names, removed when the radius scale came in (no aliases). Baseline 0.
rules.push({
  id: 9,
  name: 'old radius tokens (--radius-btn|badge|card|modal|pill)',
  hits: scan([...sdkTsx, ...walkPkgs(['.css']), ...walk(APP_SRC, ['.ts', '.tsx', '.css'])], /--radius-(?:btn|badge|card|modal|pill)\b/g),
});

// 10. Hardcoded Tailwind durations in packages/sdk/src (duration-150, duration-[200ms]). Transitions read the
// motion tokens (--motion-fast, --motion-normal, --motion-slow; packages/ui/FOUNDATION.md). Baseline 0.
rules.push({
  id: 10,
  name: 'hardcoded duration-NNN in packages/{ui,sdk}/src',
  hits: scan(sdkTsx, /(?<![\w-])duration-(?:\d+|\[\d+m?s\])(?![\w-])/g),
});

// 11. The base package @cluaiz/ui must stand alone (npm i @cluaiz/ui pulls no other @cluaiz package):
// no import from another @cluaiz package and no relative path out of packages/ui.
{
  const hits = scan(walk(UI_SRC, ['.ts', '.tsx']), IMPORT_RE).filter((h) => {
    const spec = h.text.match(/['"]([^'"]+)['"]/)[1];
    if (spec.startsWith('@cluaiz/')) return !spec.startsWith('@cluaiz/ui/');
    if (!spec.startsWith('.')) return false;
    return relative(UI_SRC, resolve(dirname(join(ROOT, h.file)), spec)).startsWith('..');
  });
  rules.push({ id: 11, name: 'packages/ui/src imports outside @cluaiz/ui', hits });
}

// Output.
const fileCount = (hits) => new Set(hits.map((h) => h.file)).size;

for (const r of rules) {
  console.log(`\n== Rule ${r.id}: ${r.name} -- ${r.hits.length} finding(s) in ${fileCount(r.hits)} file(s)`);
  if (r.id === 6) {
    const files = [...new Set(r.hits.map((h) => h.file))].sort();
    for (const f of files) console.log(`  [file] ${f}`);
  }
  for (const h of r.hits) console.log(`  ${h.file}:${h.line}  ${h.text}`);
}

console.log('\n== Summary');
console.log('| Rule | What | Findings | Files |');
console.log('|---|---|---|---|');
for (const r of rules) console.log(`| ${r.id} | ${r.name} | ${r.hits.length} | ${fileCount(r.hits)} |`);
const r2 = rules.find((r) => r.id === 2);
for (const tag of ['button', 'input', 'textarea', 'select']) {
  const t = r2.byTag[tag];
  console.log(`| 2.${tag} | <${tag}> | ${t ? t.uses : 0} | ${t ? t.files.size : 0} |`);
}
const r7 = rules.find((r) => r.id === 7);
console.log(`| 7.features | src/features | ${r7.inFeatures.length} | ${fileCount(r7.inFeatures)} |`);
console.log(`| 7.components | src/components | ${r7.inComponents.length} | ${fileCount(r7.inComponents)} |`);

const total = rules.reduce((n, r) => n + r.hits.length, 0);
// Rules 8-10 have a baseline of 0, so any finding there is new: strict mode fails on it (like on every rule).
console.log(`\nTotal findings: ${total}. Mode: ${strict ? 'strict' : 'report (exit 0)'}.`);
process.exit(strict && total > 0 ? 1 : 0);
