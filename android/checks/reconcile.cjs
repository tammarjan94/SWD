'use strict';
const fs = require('fs'),
  assert = require('assert/strict'),
  z = require('zlib'),
  path = require('path');
const A = path.resolve(__dirname, '../app/assets') + '/',
  P = path.resolve(__dirname, '../research') + '/';
const R = require(A + 'rainfall.js'),
  O = require(A + 'outlook.js'),
  V = require(P + 'v24/outlook.js');
const sites = require(A + 'sites.json'),
  F = require(A + 'climate.json').indices,
  skill = require(A + 'skill.json'),
  old = require(P + 'v24/skill.json');
const read = (f) => z.gunzipSync(fs.readFileSync(P + f)).toString();
const rows = (src) =>
  read(src + 'hindcasts.csv.gz')
    .trim()
    .split('\n')
    .filter((l) => l.startsWith('test,') && l.includes(',p,'));
const before = rows('v24/'),
  after = rows('v27-'),
  map = new Map();
for (const l of read('nmme.csv.gz').split('\n')) {
  const [name, , target, i, lead, v] = l.split(',');
  if (name === 'NMME') map.set([target, i, lead].join(), +v);
}
const cfg = {
  basin: require('./basins.cjs').basin,
  indices: F,
  sites,
  weights: skill.weights,
  model: JSON.parse(read('forest-2019.json.gz')),
  external: (t, id, lead) => map.get([O.key(t), id, lead].join()),
};
function cmp(a, b) {
  assert(Math.abs(a - b) < 0.0000051, [a, b].join('/'));
}
function match(row, r) {
  assert.equal(O.vote(r.prob), +row[14]);
  assert.equal(O.category(+row[7], r.cuts), +row[13]);
  for (let j = 0; j < 3; j++) cmp(r.prob[j], +row[8 + j]);
  cmp(r.value, +row[11]);
  cmp(r.norm, +row[12]);
}
assert.equal(before.length, 16956);
assert.equal(after.length, before.length);
let count = 0,
  full = 0;
for (let j = 0; j < after.length; j++) {
  const a = before[j].split(','),
    b = after[j].split(',');
  assert.deepEqual(a.slice(0, 8), b.slice(0, 8));
  const site = sites.find((s) => s.site === +a[2]),
    l = +a[4],
    n = +a[5],
    i = O.index(a[1]),
    f = O.features(F, i, l, n);
  const oldResult = V.predict(site, V.features(F, i, l, n), 'p', old.gates),
    now = R.predict(site, f, skill.gates, cfg);
  match(a, oldResult);
  match(b, now);
  assert.equal(now.signal.length, n);
  assert(Math.abs(O.sum(now.curve) - 1) < 1e-9);
  if (n === 1 && now.signal[0].external != null) {
    assert(f.r === 'Monsoon' && l <= 5);
    full++;
  }
  if (n === 1 && +a[13] === 2 && +a[14] !== 2) count++;
}
assert.equal(count, 2737);
assert.equal(full, 1440);
console.log(
  'PASS',
  before.length,
  'paired rainfall forecasts match the 2.4 and 2.7 engines, including all',
  count,
  'above-normal misses and',
  full,
  'monthly NMME adjustments.',
);
const target = O.index('2023-08'),
  issue = target - 3;
const gear = (sites, indices, external, model = cfg.model) =>
  R.predict(sites[0], O.features(indices, issue, 3), skill.gates, {
    ...cfg,
    sites,
    indices,
    external,
    model,
  });
const h = gear(sites, F, cfg.external);
const tweaked = structuredClone(sites),
  drivers = structuredClone(F);
for (const x of tweaked) for (const arr of Object.values(x.history)) arr.fill(9000, issue - 1);
for (const [name, arr] of Object.entries(drivers))
  arr.fill(-99, issue - (name === 'nao' || name === 'dmi' ? 7 : 0));
assert.deepEqual(h, gear(tweaked, drivers, cfg.external));
assert(!gear(sites, F, null, require(A + 'forest.json')).enabled);
const miss = gear(sites, F, null);
assert(miss.signal[0].missing && miss.enabled);
assert(gear(sites, F, () => 100).prob[2] > miss.prob[2] && gear(sites, F, () => -100).prob[2] < miss.prob[2]);
drivers.nao[issue - 8] = null;
assert(!gear(sites, drivers, cfg.external).enabled);
console.log(
  'PASS future mutations across 18 sites and all drivers, delayed NAO and DMI, too-new model, missing grid, sign of NMME influence and missing NAO.',
);
