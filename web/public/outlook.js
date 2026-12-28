'use strict';
// Seasonal model only. No import or write access to the short-range forecast.
const Outlook = (() => {
  const finite = Number.isFinite,
    sum = (a) => a.reduce((s, v) => s + v, 0),
    avg = (a) => (a.length ? sum(a) / a.length : null);
  const quant = (a, p) => {
    const b = a.slice().sort((x, y) => x - y),
      j = (b.length - 1) * p;
    return b[Math.floor(j)] * (1 - (j % 1)) + b[Math.ceil(j)] * (j % 1);
  };
  const key = (i) => 1981 + Math.floor(i / 12) + '-' + String((i % 12) + 1).padStart(2, '0');
  const index = (s) => (+s.slice(0, 4) - 1981) * 12 + +s.slice(5, 7) - 1;
  const regime = (m) =>
    [11, 0, 1, 2].includes(m % 12) ? 'Winter' : [5, 6, 7, 8].includes(m % 12) ? 'Monsoon' : 'Transition';
  const band = (l) => (l <= 2 ? '1–2' : l <= 5 ? '3–5' : '6–11');
  const bucket = (i, m, l, k, len = 1) => [Math.floor(i / 5), regime(m), band(l), k, len].join('/');
  const category = (x, b) => (x < b[0] ? 0 : x > b[1] ? 2 : 1);
  const brier = (prob, truth) => sum(prob.map((v, i) => (v - Number(i === truth)) ** 2));
  const vote = (a) => a.indexOf(Math.max(...a));
  function vec(f, issue, r) {
    const n = f.nino[issue - 1],
      prev = f.nino[issue - 4],
      a = f.ao[issue - 1],
      d = f.dmi[issue - 8];
    const diff = finite(n) && finite(prev) ? n - prev : null;
    const pair = (v) => (finite(v) && finite(n) ? n * v : null);
    // DMI is deliberately delayed for the slow HadISST release.
    return r === 'Winter'
      ? { nino: n, change: diff, ao: a, oceanAir: pair(a) }
      : r === 'Monsoon'
        ? { nino: n, change: diff, dmi: d, oceans: pair(d) }
        : { nino: n, change: diff, ao: a, dmi: d };
  }
  function features(f, issue, lead, len = 1) {
    let target = issue + lead,
      m = target % 12,
      r = regime(m),
      cur = vec(f, issue, r),
      rows = [];
    for (let t = m; t + len <= Math.min(528, issue - 1); t += 12) {
      if (t - lead < 8) continue;
      rows.push({ t, year: 1981 + Math.floor(t / 12), v: vec(f, t - lead, r), d: 0, x: {} });
    }
    const axes = [];
    for (const k of Object.keys(cur)) {
      if (!finite(cur[k])) continue;
      const a = rows.map((o) => o.v[k]);
      if (!a.every(finite)) continue;
      const mu = avg(a),
        sd = Math.sqrt(avg(a.map((z) => (z - mu) ** 2)));
      if (sd < 0.001) continue;
      const norm = (x) => Math.max(-2.5, Math.min(2.5, (x - mu) / sd)),
        now = norm(cur[k]);
      axes.push({ k, now, raw: cur[k] });
      for (const o of rows) {
        o.x[k] = norm(o.v[k]);
        o.d += (o.x[k] - now) ** 2;
      }
    }
    for (const o of rows) o.d = Math.sqrt(o.d / (axes.length || 1));
    rows.sort((a, b) => a.d - b.d);
    return { rows, axes, m, r, target, len, issue, lead, ready: axes.length === 4 };
  }
  function predict(site, f, keyName, gates) {
    const { rows, axes, m, len, lead, ready } = f,
      temp = keyName === 't',
      h = site.history[keyName];
    const val = (t) => (len === 1 ? h[t] : (temp ? avg : sum)(h.slice(t, t + len)));
    const base = Array.from({ length: m + len > 12 ? 29 : 30 }, (_, j) => val(m + 12 * j)),
      cuts = [quant(base, 1 / 3), quant(base, 2 / 3)],
      norm = avg(base);
    const cats = (a) => [0, 1, 2].map((k) => a.filter((v) => category(v, cuts) === k).length / a.length);
    const prior = cats(base),
      ys = rows.map((o) => val(o.t)),
      labels = ys.map((y) => category(y, cuts));
    const impacts = axes.map(({ k, now, raw }) => {
      const cross =
        avg(rows.map((o, i) => o.x[k] * (labels[i] - 1))) - avg(rows.map((o) => o.x[k])) * (avg(labels) - 1);
      return { k, now, raw, effect: now * cross };
    });
    const kernel = rows.map((o) => Math.exp(-1.45 * o.d ** 2)),
      total = sum(kernel);
    const recent = rows.map((o) => Math.exp((o.t - f.issue) / 120)),
      rs = sum(recent);
    // Regularised kernel regression. Reduce analogue weight with lead and in sparse neighbourhoods.
    const ka = ready ? Math.min(0.4, total / 21) * Math.exp(-lead / 7) : 0,
      rec = temp ? 0.52 : 0.12;
    const weights = rows.map((o, i) => (ka * kernel[i]) / total + (rec * recent[i]) / rs);
    const weighted = (a, b) => sum(a.map((v, i) => v * weights[i])) + (1 - ka - rec) * b;
    const raw = prior.map((p, k) =>
        weighted(
          labels.map((x) => Number(x === k)),
          p,
        ),
      ),
      expected = weighted(ys, norm);
    const group = bucket(site.site, m, lead, keyName, len);
    const enabled = ready && !!gates?.[group]?.use;
    return {
      group,
      prior,
      norm,
      cuts,
      raw,
      expected,
      enabled,
      prob: enabled ? raw : prior,
      value: enabled ? expected : norm,
      impacts,
      base,
      ys,
      weights,
      rest: 1 - ka - rec,
    };
  }
  function scenario(site, f, p) {
    let labels = p.ys.map((v) => category(v, p.cuts));
    return [0, 1, 2].map((k) => {
      const z = f.rows.filter((o, i) => labels[i] === k);
      return { n: z.length, mm: avg(p.ys.filter((_, i) => labels[i] === k)), year: z[0]?.year };
    });
  }
  function risk(site, f, p, k) {
    const a = site.history[k],
      bucket = (o) => a[o.t],
      normal = avg(Array.from({ length: 30 }, (_, i) => a[f.m + 12 * i]));
    return {
      normal,
      value: p.curve
        ? sum(p.curve.map((w, i) => w * a[f.m + 12 * i]))
        : p.enabled
          ? sum(f.rows.map((o, i) => bucket(o) * p.weights[i])) + p.rest * normal
          : normal,
    };
  }
  return {
    key,
    index,
    regime,
    band,
    bucket,
    features,
    predict,
    scenario,
    risk,
    category,
    brier,
    vote,
    avg,
    quant,
    sum,
  };
})();
if (typeof module !== 'undefined') module.exports = Outlook;
