'use strict';
const path = require('path'),
  fs = require('fs'),
  z = require('zlib'),
  A = path.join(__dirname, '../app/assets/');
const O = require(A + 'outlook.js'),
  sites = require(A + 'sites.json'),
  F = require(A + 'climate.json').indices;
const Rain = require(A + 'rainfall.js');
const results = [],
  acc = {},
  score = {},
  gates = {},
  lookup = new Map();
const globalModel = z
  .gunzipSync(fs.readFileSync(__dirname + '/nmme.csv.gz'))
  .toString()
  .trim()
  .split('\n')
  .slice(1);
for (const line of globalModel) {
  const [model, date, t, i, l, v] = line.split(',');
  lookup.set([model, t, i, l].join(), +v);
}
for (const line of z
  .gunzipSync(fs.readFileSync(__dirname + '/early-nmme.csv.gz'))
  .toString()
  .trim()
  .split('\n')
  .slice(1)) {
  const [model, date, t, i, l, v] = line.split(',');
  if (t < '2021-01' && !lookup.has([model, t, i, l].join())) lookup.set([model, t, i, l].join(), +v);
}
const forests = {};
for (const y of [2009, 2012, 2015, 2018, 2019])
  forests[y] = JSON.parse(z.gunzipSync(fs.readFileSync(__dirname + '/forest-' + y + '.json.gz')));
const ungated = process.argv.includes('--pooled');
const sea = new Map(),
  areas = new Map();
for (const line of fs
  .readFileSync(__dirname + '/../monsoon/ocean.csv', 'utf8')
  .trim()
  .split('\n')
  .slice(1)) {
  const [d, a, b, c, , , g] = line.split(',');
  sea.set(d.slice(0, 7), [a, b, c, g].map(Number));
}
for (const line of z
  .gunzipSync(fs.readFileSync(__dirname + '/../monsoon/cpc1.csv.gz'))
  .toString()
  .trim()
  .split('\n')
  .slice(1)) {
  const [d, k, , , , a, b] = line.split(',');
  if (k === 'NMME') areas.set(d, [+a, +b]);
}
const weights = {
  summer: require('../monsoon/fit.json'),
  ...require('./weights.json'),
  allowShift: ungated ? [true, true, true, true] : require('./gate26.json'),
};
const cfg = {
  sites,
  indices: F,
  weights,
  basin: (t) => ({ sea: sea.get(O.key(t - 2)), areas: areas.get(O.key(t)) }),
  modelFor(t) {
    const yr = 1981 + Math.floor(t / 12);
    return forests[yr <= 2013 ? 2009 : yr <= 2016 ? 2012 : yr <= 2019 ? 2015 : yr === 2020 ? 2018 : 2019];
  },
  external: (t, i, l) => lookup.get(['NMME', O.key(t), i, l].join()),
};
const add = (a, k) =>
  a[k] ??
  (a[k] = { n: 0, bs: 0, b0: 0, hit: 0, fa: 0, miss: 0, wet: 0, obs: 0, mae: 0, bmae: 0, enabled: 0 });
function record(s, obs, p, prior, val, y, base, enabled) {
  const d = O.vote(p);
  s.n++;
  s.bs += O.brier(p, obs);
  s.b0 += O.brier(prior, obs);
  s.hit += d === obs;
  s.fa += d === 2 && obs !== 2;
  s.miss += d !== 2 && obs === 2;
  s.wet += d === 2;
  s.obs += obs === 2;
  s.mae += Math.abs(val - y);
  s.bmae += Math.abs(base - y);
  s.enabled += enabled;
}
function run(test) {
  const agg = test ? score : acc;
  for (const len of [1, 3])
    for (let t = test ? 480 : 360; t + len <= (test ? 528 : 480); t++)
      for (let l = 1; l <= 11; l++) {
        const issue = t - l;
        if (issue < 361 || (len === 3 && l + len > 12)) continue;
        const f = O.features(F, issue, l, len);
        if (!f.ready) throw Error('Incomplete predictors ' + issue);
        for (const site of sites)
          for (const k of ['p', 't']) {
            const o = k === 'p' ? Rain.predict(site, f, gates, cfg) : O.predict(site, f, k, gates),
              y = (k === 'p' ? O.sum : O.avg)(site.history[k].slice(t, t + len)),
              obs = O.category(y, o.cuts);
            const prob = test || k === 'p' ? o.prob : o.raw,
              v = test || k === 'p' ? o.value : o.expected;
            const region = Math.floor(site.site / 5),
              r = f.r;
            const keys = test
              ? [
                  o.group,
                  'all/' + k + len,
                  region + '/' + k + len,
                  r + '/' + k + len,
                  'site' + site.site + '/' + k + len,
                  'lead' + l + '/' + k + len,
                  'month' + f.m + '/' + k + len,
                  'year' + Math.floor(1981 + t / 12) + '/' + k + len,
                  region + '/month' + f.m + '/' + k + len,
                  region + '/lead' + l + '/' + k + len,
                  region + '/' + r + '/' + k + len,
                  'site' + site.site + '/' + r + '/' + k + len,
                  'stage' + Rain.seasons[f.m] + '/' + k + len,
                  'lead' + l + '/' + r + '/' + k + len,
                  'bin' + Math.min(4, Math.floor(prob[2] * 5)) + '/' + k + len,
                ]
              : [o.group, o.group + '-' + Math.floor(t / 12)];
            for (const key of keys)
              record(add(agg, key), obs, prob, o.prior, v, y, o.norm, Number(o.enabled));
            if (test && k === 'p' && len === 1) {
              const c = o.signal[0];
              const val = O.sum(
                o.base.map((u) => {
                  const j = O.category(u, o.cuts);
                  return (u * c.core[j]) / (30 * o.prior[j]);
                }),
              );
              for (const name of ['localOnly', 'localOnly/' + r])
                record(add(agg, name + '/p1'), obs, c.core, o.prior, val, y, o.norm, 1);
            }
            if (test) record(add(agg, 'candidate/' + k + len), obs, o.raw, o.prior, o.expected, y, o.norm, 1);
            const row = [
              test ? 'test' : 'validation',
              O.key(issue),
              site.site,
              O.key(t),
              l,
              len,
              k,
              y,
              ...prob,
              v,
              o.norm,
              obs,
              O.vote(prob),
              o.enabled ? 1 : 0,
            ];
            if (test && len === 1 && k === 'p' && l <= 8) {
              const a = lookup.get(['CFSv2', O.key(t), site.site, l].join()),
                b = lookup.get(['NMME', O.key(t), site.site, l].join());
              if ([a, b].every(Number.isFinite)) {
                row.push(a, b);
                for (const [name, x] of [
                  ['CFSv2', a],
                  ['NMME', b],
                  ['TMD', v - o.norm],
                  ['Normal', 0],
                ]) {
                  const abs = Math.max(0, o.norm + x),
                    d = O.category(abs, o.cuts);
                  for (const key of ['all', region, r, 'lead' + l]) {
                    const s = add(agg, 'vs/' + name + '/' + key);
                    s.n++;
                    s.hit += d === obs;
                    s.mae += Math.abs(y - abs);
                    s.fa += d === 2 && obs !== 2;
                    s.miss += d !== 2 && obs === 2;
                  }
                }
              }
            }
            results.push(
              row
                .concat(Array(18 - row.length).fill(''))
                .map((x) => (typeof x === 'number' ? +x.toFixed(5) : x))
                .join(','),
            );
          }
      }
}
run(false);
for (const [key, v] of Object.entries(acc)) {
  if (key.includes('-')) continue;
  const years = Array.from({ length: 10 }, (_, j) => acc[key + '-' + (30 + j)]).filter(Boolean);
  const wins = years.filter((x) => x.bs < x.b0).length;
  gates[key] = {
    n: v.n,
    bss: +(1 - v.bs / v.b0).toFixed(4),
    wins,
    years: years.length,
    use: v.n >= 60 && v.bs < v.b0 && wins > years.length / 2,
  };
}
// Rain uses the new seasonal stack. The older validation gates still apply to temperature.
for (const [key, info] of Object.entries(gates))
  if (key.includes('/p/')) {
    info.use = true;
    info.method = 'rainfall';
  }
run(true);
for (const [key, v] of Object.entries(score)) {
  v.mae = +(v.mae / v.n).toFixed(3);
  if (key.startsWith('vs/')) {
    for (const k of ['bs', 'b0', 'bmae', 'enabled', 'obs', 'wet']) delete v[k];
  } else {
    v.bss = v.b0 ? +(1 - v.bs / v.b0).toFixed(4) : null;
    v.bs = +(v.bs / v.n).toFixed(4);
    v.b0 = +(v.b0 / v.n).toFixed(4);
    v.bmae = +(v.bmae / v.n).toFixed(3);
  }
  if (key.startsWith('all') || key.startsWith('candidate') || key.endsWith('/all'))
    console.log(key, JSON.stringify(v));
}
console.log('Allowed groups', Object.values(gates).filter((o) => o.use).length, Object.keys(gates).length);
fs.writeFileSync(
  ungated ? __dirname + '/../out/ungated.json' : A + 'skill.json',
  JSON.stringify({ gates, score, weights, previous: require('./v26/skill.json').score }),
);
fs.writeFileSync(
  __dirname + (ungated ? '/../out/ungated.gz' : '/v27-hindcasts.csv.gz'),
  z.gzipSync(
    'period,init,site,target,lead,months,variable,actual,below,near,above,estimate,normal,class,pick,gate,cfs_mm_delta,nmme_mm_delta\n' +
      results.join('\n'),
  ),
);
