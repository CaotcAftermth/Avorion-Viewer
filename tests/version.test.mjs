import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP_VERSION, FEATURE_AREAS, RELEASE_NOTES } from '../src/version.js';

test('app version is stable semver and the pre-1.0 feature history stays in order', () => {
  assert.match(APP_VERSION, /^[1-9]\d*\.\d+\.\d+$/);
  FEATURE_AREAS.forEach(([version], i) => assert.equal(version, `0.${i + 1}`));
});
test('package.json matches the app version and the status bar uses it at runtime', () => {
  assert.equal(JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version, APP_VERSION);
  assert.ok(readFileSync(new URL('../src/app.js', import.meta.url), 'utf8').includes("querySelector('b').textContent=APP_VERSION"));
});

test('patch history starts at the running version and contains unique descending releases',()=>{
 assert.equal(RELEASE_NOTES[0].version,APP_VERSION);
 const versions=RELEASE_NOTES.map(r=>r.version);assert.equal(new Set(versions).size,versions.length);
 assert.deepEqual(versions,[...versions].sort((a,b)=>b.localeCompare(a,undefined,{numeric:true})));
});
