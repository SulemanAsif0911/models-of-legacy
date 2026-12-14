// test/all.mjs — run every test. `node test/all.mjs`
import { spawnSync } from 'node:child_process';
let fail = 0;
for (const t of ['sim.mjs', 'dom.mjs']) {
  const r = spawnSync(process.execPath, [new URL(t, import.meta.url).pathname], { stdio: 'inherit' });
  if (r.status !== 0) fail++;
}
if (fail) { console.error(`\n${fail} suite(s) failed`); process.exit(1); }
console.log('all suites passed');
