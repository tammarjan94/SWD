'use strict';
const fs = require('fs'),
  vm = require('vm'),
  path = require('path'),
  assert = require('node:assert/strict');
const dir = path.join(__dirname, '../app/assets/'),
  O = require(dir + 'outlook.js'),
  sites = require(dir + 'sites.json'),
  climate = require(dir + 'climate.json'),
  skill = require(dir + 'skill.json'),
  weekly = require(dir + 'weekly.json');
const Rainfall = require(dir + 'rainfall.js');
skill.runtime = {
  sites,
  indices: climate.indices,
  weights: skill.weights,
  model: require(dir + 'forest.json'),
};
const D = vm.runInNewContext(fs.readFileSync(dir + 'seasondata.js', 'utf8') + ';SeasonData', {
  Outlook: O,
  Rainfall,
  TextDecoder,
});
assert.equal(sites.length, 18);
assert.equal(weekly.length, 5);
assert.equal(D.nearest({ lat: 25.5210332, lon: 69.2308432 }, sites)[0].site, 0);
assert.equal(D.nearest({ lat: 51.5, lon: -0.1 }, sites)[0], null);
let cases = 0;
for (const s of sites) {
  for (const series of Object.values(s.history)) {
    assert.equal(series.length, 528);
    assert(series.every(Number.isFinite));
  }
  for (const i of [491, 515, 551, 555, 599])
    for (const n of [1, 3]) {
      const a = D.plan(s, i, climate, skill, n);
      assert.equal(a.length, 13 - n);
      for (const o of a) {
        assert(o.f.rows.every((x) => x.t + n <= i - 1 && x.t + n <= 528 && x.t % 12 === o.m));
        for (const z of [o.rain, o.temp]) {
          assert(z.prob.every((x) => x >= 0 && x <= 1));
          assert(Math.abs(O.sum(z.prob) - 1) < 1e-8);
          assert(Number.isFinite(z.value));
          if (!o.lead || !o.f.ready || !skill.gates[z.group].use) {
            assert.equal(z.enabled, false);
            assert.equal(z.value, z.norm);
          }
          if (i === 599) assert.equal(z.enabled, false);
          if (i === 551 && o.lead && z === o.rain) {
            assert(z.enabled && z.signal.length === n);
            assert(z.curve.every((v) => v >= 0));
            assert(Math.abs(O.sum(z.curve) - 1) < 1e-8);
          }
          cases++;
        }
      }
    }
}
for (const t of weekly) {
  assert.equal(t.length, sites.length);
  for (const x of t.flat(1)) {
    assert.equal(x[2].length, 9);
    assert(x[2].every((y) => y >= 0 && y <= 1));
  }
}
const f = O.features(climate.indices, 500, 2),
  f1 = O.predict(sites[0], f, 'p', skill.gates);
let modified = JSON.parse(JSON.stringify(sites[0]));
modified.history.p.fill(10000, 499);
let indices = JSON.parse(JSON.stringify(climate.indices));
Object.values(indices).forEach((s) => s.fill(-100, 500));
const f2 = O.predict(modified, O.features(indices, 500, 2), 'p', skill.gates);
assert.deepEqual(f1, f2);
assert.throws(() => D.readCpc(new ArrayBuffer(1234), 'CFSv2', 'prate', 551, sites));
console.log('PASS', cases, 'point / issue / lead / variable projections, probability sums and input cutoffs');
console.log(
  'PASS future input mutation, withheld signals, missing indices, malformed grids, MJO tables and distant location',
);
if (process.env.RAW) {
  const raw = process.env.RAW,
    models = require(dir + 'models.json');
  for (const v of ['prate', 'tmp2m'])
    for (const k of ['NMME', 'CFSv2']) {
      const r = D.readCpc(
        fs.readFileSync(raw + '/' + k + '.' + v + '.202612.ENSMEAN.anom.nc').buffer,
        k,
        v,
        551,
        sites,
      );
      const source = models[k + v];
      assert.equal(Object.keys(r).length, Object.keys(source).length);
      for (const month in r)
        for (const s of sites)
          assert(
            Math.abs(r[month][s.site] - source[month][s.site]) < 0.001,
            [s.site, v, k, month, r[month][s.site], source[month][s.site]].join(),
          );
    }
  for (const k of ['nino', 'dmi', 'ao', 'nao', 'rmm']) {
    const a = D.parse(fs.readFileSync(raw + '/' + (k === 'rmm' ? 'bom' : k), 'utf8'), k);
    if (k === 'rmm') assert.equal(a.at(-1)[0], climate.mjo.at(-1)[0]);
    else
      for (let j = 420; j < 552; j++)
        if (Number.isFinite(climate.indices[k][j])) assert(Math.abs(a[j] - climate.indices[k][j]) < 0.001);
  }
  console.log(
    'PASS four December 2026 NOAA CPC grids against independent netCDF4 samples and NOAA/BoM index readers',
  );
}
