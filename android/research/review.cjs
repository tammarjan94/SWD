// Extra historical breakdowns for the app. Run after evaluate.cjs.
const fs = require('fs'),
  z = require('zlib'),
  A = __dirname + '/../app/assets/',
  O = require(A + 'outlook.js'),
  R = require(A + 'rainfall.js');
const skill = require(A + 'skill.json');
const wetStats = {};
skill.previous=require('./v24/skill.json').score;
for (const old of [true, false]) {
  const file = __dirname + (old ? '/v24' : '') + '/hindcasts.csv.gz';
  const lines = z.gunzipSync(fs.readFileSync(file)).toString().trim().split('\n');
  for (const line of lines) {
    const [part, init, i, target, lead, len, k, actual, a, b, c, v, n, obs, pick] = line.split(',');
    if (part !== 'test' || k !== 'p') continue;
    const m = O.index(target) % 12,
      reg = Math.floor(+i / 5),
      r = O.regime(m);
    const ks = ['site' + i + '/' + r, 'stage' + R.seasons[m], 'lead' + lead + '/' + r];
    if (old) {
      for (const key of ks) {
        const id = key + '/p' + len;
        const t = skill.previous[id] ?? (skill.previous[id] = { n: 0, hit: 0, miss: 0, fa: 0, mae: 0 });
        t.n++;
        t.hit += obs === pick;
        t.miss += obs === '2' && pick !== '2';
        t.fa += obs !== '2' && pick === '2';
        t.mae += Math.abs(+actual - +v);
      }
    } else if (len === '1') {
      for (const key of [
        'all',
        reg,
        'site' + i,
        'month' + m,
        reg + '/month' + m,
        r,
        reg + '/' + r,
        'lead' + lead,
        ...ks,
      ]) {
        const rows =
          wetStats[key] ??
          (wetStats[key] = [
            ['All', 0, 0],
            ['≥5 pp', 0, 0],
            ['≥10 pp', 0, 0],
          ]);
        if (pick === '2')
          for (let j = 0; j < 3; j++)
            if (+c - Math.max(+a, +b) >= 0.05 * j - 1e-9) {
              rows[j][1]++;
              rows[j][2] += obs === '2';
            }
      }
    }
  }
}
for (const [key, o] of Object.entries(skill.previous))
  if (o.bs === undefined && !key.startsWith('vs/') && /^(site\d+\/|stage|lead\d+\/)/.test(key))
    o.mae = +(o.mae / o.n).toFixed(3);
skill.wetStats = wetStats;
fs.writeFileSync(A + 'skill.json', JSON.stringify(skill));
console.log(wetStats.all, wetStats.Monsoon);
