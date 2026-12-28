'use strict';
const P = require('../app/assets/paths.js'),
  lahore = require('../app/assets/lahore.json'),
  fs = require('fs'),
  assert = require('assert');
const root = __dirname + '/../out/replays/',
  targets = P.targets({ lat: 31.5204, lon: 74.3587 }, lahore);
const stats = {},
  modes = {},
  best = [],
  rows = [
    [
      'window',
      'scan_utc',
      'issued_utc',
      'target',
      'state',
      'speed_kmh',
      'heading',
      'trend',
      'floor',
      'hit_share',
      'bypass_share',
      'other_share',
      'eta_min',
      'eta_max',
      'next_signal_min',
      'signal_at_scan',
      'signal_later',
      'same_or_higher_bin_later',
    ],
  ];
const iso = (t) => new Date(t).toISOString();
for (let n = 0; n < 24; n++) {
  const list = {};
  for (let j = 7; j < 34; j++) {
    const report = JSON.parse(fs.readFileSync(root + n + '-' + j + '.json'));
    if(!report) continue;
    assert(
      report.history.every(f=>report.at-f.at===(7-f.slot)*900000),
    );
    list[j] = { report, mask: P.unpack(report.history.at(-1)) };
  }
  for (let j = 7; j <= 23; j++) {
    if(!list[j] || [3,4,5,6,7,8,9,10].some(k=>!list[j+k]))continue;
    const { report: r, mask } = list[j],
      c = P.field(r.history.map((f) => ({ ...f, mask: P.unpack(f) }))) || r.tracks[0];
    modes[c?.state || r.state] = (modes[c?.state || r.state] || 0) + 1;
    for (const [name, target] of Object.entries(targets)) {
      const s = (stats[name] ??= {
        all: 0,
        issued: 0,
        hits: 0,
        false: 0,
        correctNegative: 0,
        miss: 0,
        eta: 0,
        inWindow: 0,
        baselineOK: 0,
        anySignal: 0,
      });
      s.all++;
      const prediction = P.estimate(c, target, r.checked);
      const nowSignal = P.covered(target, mask);
      const offsets = [3, 4, 5, 6, 7, 8, 9, 10];
      const first = offsets.find((k) => P.covered(target, list[j + k].mask)),
        event = !!first;
      const core = offsets.some((k) => P.covered(target, list[j + k].mask, c?.floor || 1));
      const when = first ? 15 * first - 40 : null;
      if (event) s.anySignal++;
      rows.push([
        n,
        iso(r.at),
        iso(r.checked),
        name,
        c?.state || r.state,
        c?.speed,
        c?.heading,
        c?.trend,
        c?.floor,
        prediction?.hit,
        prediction?.bypass,
        prediction?.other,
        prediction?.eta?.[0],
        prediction?.eta?.[1],
        when,
        +nowSignal,
        +event,
        +core,
      ]);
      if (!prediction) continue;
      const { hit, bypass, other, eta } = prediction;
      assert(Math.abs(hit + bypass + other - 1) < 1e-9);
      s.issued++;
      if (nowSignal === event) s.baselineOK++;
      if (hit >= 0.5) {
        if (event) s.hits++;
        else s.false++;
      } else if (event) s.miss++;
      else s.correctNegative++;
      if (eta) {
        s.eta++;
        if (event && eta[0] <= when && when <= eta[1]) s.inWindow++;
      }
      if (name === 'city' && (hit > 0.15 || bypass > 0.35))
        best.push([
          n + '-' + j,
          r.state,
          c.speed,
          c.heading,
          c.trend,
          Math.round(100 * hit),
          Math.round(100 * bypass),
          eta,
          when,
          c.path.length,
          c.floor,
        ]);
    }
  }
}
const report = { modes, stats };
fs.writeFileSync(__dirname + '/verification.csv', rows.map((row) => row.join(',')).join('\n') + '\n');
fs.writeFileSync(__dirname + '/metrics.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report));
