'use strict';
const { strict: assert } = require('assert'),
  P = require('../app/assets/paths.js'),
  G = require('../app/assets/lahore.json');
const sites = P.targets({ lat: 31.5204, lon: 74.3587 }, G),
  pin = sites.pin,
  t = 1e12;
const point = new Uint8Array(161 * 161);
point[80 * 161 + 80] = 2;
assert(
  P.covered(pin, point) &&
    P.covered(sites.cantt, point) &&
    P.covered(sites.district, point) &&
    !P.covered(sites.city, point),
);
assert.deepEqual(Object.keys(P.targets({ lat: 25.5210332, lon: 69.2308432 }, G)), ['pin']);
console.log('PASS Lahore tehsils, district and pin are distinct, distant site gets its own pin');
function mock(x, y) {
  const runs = [];
  for (let j = -2; j <= 2; j++) runs.push((80 - y / 2 + j) * 161 + 80 + x / 2 - 2, 5);
  return { x, y, at: t, speed: 40, vx: 40, vy: 0, trend: 'Steady', runs, path: [{}, {}, {}], error: 3 };
}
let c = mock(-24, 0);
const hit = P.estimate(c, pin, t),
  pass = P.estimate(mock(-24, 30), pin, t),
  away = P.estimate(mock(30, 0), pin, t);
assert(hit.hit > 0.9 && hit.eta[0] <= 24 && hit.eta[1] >= 24);
assert(pass.bypass > 0.95 && !pass.eta && pass.hit < 0.05);
assert(away.other > 0.99 && !away.eta);
assert.equal(P.estimate(c, pin, t + 49 * 60000), null);
assert.equal(P.estimate({ ...c, trend: 'Fading' }, pin, t), null);
assert.equal(P.estimate({ ...c, path: [] }, pin, t), null);
assert(P.estimate(c, pin, t + 10 * 60000).eta[2] < hit.eta[2]);
assert.equal(P.estimate(mock(-140, 0), pin, t).eta, null);
const touch = P.overlap(c, pin);
assert(touch(24, 0) && !touch(0, 0) && !touch(24, 22) && !touch(710, 0));
console.log(
  'PASS hit, bypass, receding, old scan, age-adjusted ETA, rapid decay, incomplete and out-of-range estimates',
);
function image(n) {
  const a = new Uint8Array(161 * 161);
  for (let j = 0; j < 161; j++)
    for (let i = 0; i < 161; i++)
      if (Math.hypot(j - 80, i - 55 - 5 * n) < 17)
        a[j * 161 + i] = Math.hypot(j - 78, i - 63 - 5 * n) < 7 ? 4 : 2;
  return { at: t + n * 900000, mask: a };
}
const field = P.field([0, 1, 2].map(image));
assert(field && field.heading === 'E' && Math.abs(field.speed - 40) <= 2);
assert(!P.field([0, 1, 3].map(image)));
assert(!P.field([0, 1, 2].map((i) => ({ ...image(i), mask: new Uint8Array(161 * 161) }))));
assert(!P.field([0, 1, 2].map((i) => ({ ...image(i), mask: image(0).mask }))));
assert.throws(() => P.unpack({ data: 'QQ==' }));
console.log(
  'PASS regional eastward 40 km/h, missing interval, transparent field, stationary field and malformed raster',
);
