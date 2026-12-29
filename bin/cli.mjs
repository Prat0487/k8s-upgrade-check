#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { analyzeManifest } from '../src/checker.mjs';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const strict = args.includes('--strict');
const targets = args.filter((a) => !a.startsWith('--'));

if (args.includes('--help') || args.includes('-h') || targets.length === 0) {
  console.log(`
  k8s-upgrade-check — Zero-dependency Kubernetes upgrade risk scanner
  Web UI: https://prastogidev.com/tools/upgrade-check

  Usage:
    k8s-upgrade-check <file-or-dir> [--json] [--strict]

  Flags:
    --json    Emit machine-readable JSON contract output
    --strict  Exit with code 1 if any CRITICAL or HIGH finding is detected
  `);
  process.exit(0);
}

function collectFiles(target) {
  const full = path.resolve(target);
  if (!fs.existsSync(full)) return [];
  const stat = fs.statSync(full);
  if (stat.isFile()) return [full];
  const out = [];
  for (const ent of fs.readdirSync(full, { withFileTypes: true })) {
    if (ent.name.startsWith('.') || ent.name === 'node_modules') continue;
    const p = path.join(full, ent.name);
    if (ent.isDirectory()) out.push(...collectFiles(p));
    else if (/\.(ya?ml|json)$/i.test(ent.name)) out.push(p);
  }
  return out;
}

const files = targets.flatMap(collectFiles);
if (files.length === 0) {
  console.error('No YAML/JSON manifest files found.');
  process.exit(2);
}

const results = files.map((fp) => analyzeManifest(fs.readFileSync(fp, 'utf8'), fp));
const hasHigh = results.some((r) => r.findings.some((f) => f.severity === 'CRITICAL' || f.severity === 'HIGH'));

if (asJson) {
  console.log(JSON.stringify({ tool: 'k8s-upgrade-check', version: '1.0.0', results }, null, 2));
} else {
  for (const r of results) {
    console.log(`\n${r.source}  —  Score: ${r.score}/100 (Grade ${r.grade})`);
    if (r.findings.length === 0) {
      console.log('  [PASS] No common upgrade blockers detected.');
    } else {
      for (const f of r.findings) {
        console.log(`  [${f.severity}] ${f.rule}`);
        console.log(`           Fix: ${f.fix}`);
      }
    }
  }
  console.log(`\nInteractive web checker: https://prastogidev.com/tools/upgrade-check\n`);
}

if (strict && hasHigh) process.exit(1);
