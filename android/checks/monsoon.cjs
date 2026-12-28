'use strict';
const fs = require('fs'),
  z = require('zlib'),
  path = require('path'),
  vm = require('vm'),
  assert = require('assert/strict');
const r = path.resolve(__dirname, '..') + '/',
  d = r + 'app/assets/';
const sites = require(d + 'sites.json'),
  skill = require(d + 'skill.json'),
  F = require(d + 'climate.json').indices;
const Rain = require(d + 'rainfall.js'),
  O = require(d + 'outlook.js'),
  { basin, local, sea } = require('./basins.cjs');
const D = vm.runInNewContext(fs.readFileSync(d + 'seasondata.js', 'utf8') + ';SeasonData', {
  Outlook: O,
  Rainfall: Rain,
  TextDecoder,
});
const read = (k) =>
  z
    .gunzipSync(fs.readFileSync(r + 'research/v' + k + '-hindcasts.csv.gz'))
    .toString()
    .trim()
    .split('\n');
const old = read(26),
  newer = read(27);
assert.equal(newer.length, old.length);
let count = 0,
  test = 0,
  gain = 0,
  loss = 0,
  ok = 0,
  diff = 0,
  same = 0;
const cfg = {
  model: JSON.parse(z.gunzipSync(fs.readFileSync(r + 'research/forest-2019.json.gz'))),
  sites,
  indices: F,
  weights: skill.weights,
  basin,
};
const records = [];
const tol = (v, g, t = 0.0000051) => assert(Math.abs(v - g) < t, [v, g].join('/'));
for (let i = 1; i < old.length; i++) {
  const a = old[i].split(','),
    b = newer[i].split(',');
  const [period, init, id, date, l, n, k, y] = a;
  assert.deepEqual(a.slice(0, 8), b.slice(0, 8));
  assert.equal(a[13], b[13]);
  if (l !== '1' || n !== '1' || k !== 'p' || ![6, 7, 8, 9].includes(+date.slice(-2))) {
    assert.equal(old[i], newer[i]);
    same++;
    continue;
  }
  count++;
  if (period !== 'test') continue;
  test++;
  const hit = a[13] === a[14],
    now = b[13] === b[14];
  ok += now;
  gain += !hit && now;
  loss += hit && !now;
  diff += b[14] !== a[14];
  const site = sites.find((q) => q.site === +id),
    t = O.index(date);
  const f = O.features(F, t - 1, 1, 1);
  assert.equal(O.key(t - 1), init);
  const ext = () => +a[17];
  const run = (params = {}, p = site) =>
    Rain.predict(p, f, skill.gates, { ...cfg, external: ext, ...params });
  const base = run({ basin: null }),
    v = run(),
    empty = run({ basin: () => ({ areas: [null, null], sea: [NaN, 29, 29, 0] }) });
  assert.deepEqual(base.prob, empty.prob);
  const dropped = run({ external: () => null });
  assert(!dropped.signal[0].summer.areas && dropped.signal[0].summer.sea);
  assert.equal(O.vote(base.prob), +a[14]);
  assert.equal(O.vote(v.prob), +b[14]);
  tol(O.sum(v.curve), 1, 1e-10);
  tol(v.value, +b[11]);
  for (const j of [0, 1, 2]) {
    tol(v.prob[j], +b[8 + j]);
    tol(base.prob[j], +a[8 + j]);
  }
  if (!+id) {
    const pts = structuredClone(sites),
      drivers = structuredClone(F);
    for (const q of pts) for (const arr of Object.values(q.history)) arr.fill(1000, t - 2);
    for (const [k, arr] of Object.entries(drivers)) arr.fill(7000, t - (k === 'nao' || k === 'dmi' ? 8 : 1));
    const mutated = Rain.predict(pts[0], O.features(drivers, t - 1, 1, 1), skill.gates, {
      ...cfg,
      sites: pts,
      indices: drivers,
      external: ext,
    });
    assert.deepEqual(mutated.prob, v.prob);
  }
  const summer = v.signal[0].summer;
  assert(summer.sea && summer.areas);
  records.push([id, date, ...summer.sea, ...summer.areas, summer.adjust, ...summer.seaEffect]);
}
assert.deepEqual([count, test, gain, loss, ok], [1008, 288, 28, 19, 129]);
console.log(
  'PASS TMD 2.6 vs 2.7.',
  same,
  'unchanged outside eligible group.',
  test,
  'reviewed.',
  gain,
  'recoveries.',
  loss,
  'regressions.',
  ok,
  'correct.',
  diff,
  'changed categories.',
);
console.log('PASS late data mutations, missing basin temperatures, missing rainfall grid and point labels.');
if (process.env.SST && process.env.RAW) {
  let grids = 0;
  for (const year of [2014, 2020, 2021, 2022, 2023, 2024, 2025, 2026]) {
    const txt = fs.readFileSync(process.env.SST + '/' + year + '.asc', 'utf8');
    assert.throws(() => D.readSea(txt.slice(10), 5));
    assert.throws(() => D.readSea(txt, 12));
    if (year === 2026) assert.throws(() => D.readSea(txt, 11));
    for (let m = 0; m < (year === 2026 ? 11 : 12); m++) {
      const i = 12 * (year - 1981) + m,
        ref = sea.get(O.key(i)),
        q = D.readSea(txt, m);
      if (ref) for (let j = 0; j < 4; j++) tol(q[j], ref[j], 0.000001);
      if (year >= 2021 && year <= 2024 && m >= 3 && m <= 6) {
        const stamp = O.key(i + 1).replace('-', ''),
          target = O.key(i + 2);
        const buf = fs.readFileSync(process.env.RAW + '/NMME.prate.' + stamp + '.ENSMEAN.anom.nc');
        const out = D.readCpc(buf.buffer, 'NMME', 'prate', i + 1, sites)[target];
        for (let j = 0; j < 2; j++) tol(out[20 + j], basin(i + 2).areas[j], 1e-5);
        for (const site of sites) tol(out[site.site], local.get(target + '-' + site.site), 1e-5);
        grids++;
      }
    }
  }
  assert.equal(grids, 16);
  console.log(
    'PASS 8 annual ERSST feeds including incomplete 2026, 72 numerical month matches and 16 NMME fields checked against independent sampling.',
  );
}
if (process.argv.includes('--export'))
  fs.writeFileSync(
    r + 'monsoon/effects.csv',
    'site,target,arabian_sst,bay_sst,indian_sst,gradient,arabian_anom,bay_anom,grid_tilt,sea_below,sea_near,sea_above\n' +
      records.map((x) => x.join(',')).join('\n') +
      '\n',
  );
