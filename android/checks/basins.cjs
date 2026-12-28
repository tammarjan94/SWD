'use strict';
const fs = require('fs'),
  z = require('zlib'),
  path = require('path');
const root = path.resolve(__dirname, '..') + '/',
  x = root + 'monsoon/';
const sea = new Map(),
  areas = new Map(),
  local = new Map();
for (const line of fs
  .readFileSync(x + 'ocean.csv', 'utf8')
  .trim()
  .split('\n')
  .slice(1)) {
  const [d, a, b, c, , , g] = line.split(',');
  sea.set(d.slice(0, 7), [a, b, c, g].map(Number));
}
for (const line of z
  .gunzipSync(fs.readFileSync(x + 'cpc1.csv.gz'))
  .toString()
  .trim()
  .split('\n')
  .slice(1)) {
  const [d, k, id, v, , a, b] = line.split(',');
  if (k === 'NMME') {
    areas.set(d, [+a, +b]);
    local.set(d + '-' + id, +v);
  }
}
const O = require(root + 'app/assets/outlook.js');
const basin = (t) => ({ sea: sea.get(O.key(t - 2)), areas: areas.get(O.key(t)) });
module.exports = { basin, local, sea };
