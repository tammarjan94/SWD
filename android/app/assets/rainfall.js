'use strict';
// Monthly and seasonal inference only. Static trees come from research/export.py.
// The short-range engine shares no inputs, state or scoring functions with this module.
const Rainfall = (() => {
  const O = typeof module === 'undefined' ? Outlook : require('./outlook.js');
  const seasons = [
    'WD',
    'WD',
    'WD',
    'Pre',
    'Pre',
    'Monsoon',
    'Monsoon',
    'Monsoon',
    'Monsoon',
    'Post',
    'Post',
    'WD',
  ];
  const normalise = (p) => {
    const total = O.sum(p);
    if (!Number.isFinite(total) || total <= 0) throw Error('Invalid seasonal probabilities');
    return p.map((v) => v / total);
  };
  const softmax = (x, k) => normalise(x.map((v, i) => (k[i] ? Math.exp(v - Math.max(...x)) : 0)));
  function inference(x, model, prior) {
    const std = x.map((u, j) => (u - model.mean[j]) / model.std[j]);
    const b = model.coef.map((row, i) => model.bias[i] + O.sum(row.map((w, j) => w * std[j])));
    const logits = [0, 0, 0];
    for (const [splits, values] of model.trees) {
      let leaf = 0;
      for (let j = 0; j < splits.length; j++) {
        const [k, cut] = splits[j];
        if (Math.fround(x[k]) > cut) leaf |= 1 << j;
      }
      for (let i = 0; i < 3; i++) logits[i] += values[3 * leaf + i];
    }
    const lr = softmax(b, prior),
      cb = softmax(logits, prior);
    return lr.map((x, j) => (x + cb[j]) / 2);
  }
  function vector(F, i) {
    const n = F.nino[i - 1],
      d = F.dmi[i - 8],
      a = F.ao[i - 1];
    const inputs = [
      n,
      F.nino[i - 2],
      F.nino[i - 3],
      F.nino[i - 4],
      F.nino[i - 13],
      a,
      F.nao[i - 8],
      d,
      F.dmi[i - 11],
    ];
    if (!inputs.every(Number.isFinite)) return null;
    return [
      n,
      n - F.nino[i - 4],
      (n + F.nino[i - 2] + F.nino[i - 3]) / 3,
      a,
      F.nao[i - 8],
      d,
      n - F.nino[i - 13],
      n * d,
      n * a,
      d - F.dmi[i - 11],
    ];
  }
  function design(site, f, ref, F) {
    const z = vector(F, f.issue);
    if (!z) return null;
    const season = seasons[f.m];
    return [
      site.lat,
      site.lon,
      f.m,
      ['WD', 'Pre', 'Monsoon', 'Post'].indexOf(season),
      f.lead,
      Math.log1p(ref.norm),
      ...ref.prior,
      z[0],
      z[1],
      z[2],
      z[6],
      z[3],
      z[4],
      z[5],
      z[9],
      season === 'WD' ? z[8] : z[7],
    ];
  }
  // Only fixed 1981–2010 distributions are cached. Observations after the issue
  // are never enumerated. A zero lower boundary makes the dry class impossible.
  const references = new WeakMap();
  function reference(site, m) {
    if (!references.has(site)) references.set(site, []);
    const a = references.get(site);
    if (!a[m]) {
      const base = Array.from({ length: 30 }, (_, i) => site.history.p[i * 12 + m]);
      const cuts = [O.quant(base, 1 / 3), O.quant(base, 2 / 3)];
      const cat = base.map((v) => O.category(v, cuts));
      a[m] = { cuts, cat, k: [0, 1, 2].map((y) => cat.filter((i) => i === y).length / 30) };
    }
    return a[m];
  }
  function residual(site, season, start, stop, month) {
    const d = [0, 0, 0];
    let count = 0;
    for (let t = start; t < stop; t++) {
      const m = t % 12;
      if (seasons[m] !== season || (month != null && m !== month)) continue;
      const { cuts, k } = reference(site, m);
      const y = O.category(site.history.p[t], cuts);
      for (let c = 0; c < 3; c++) d[c] += Number(c === y) - k[c];
      count++;
    }
    return d.map((delta) => delta / (count + (month == null ? 31 : 12)));
  }
  const adjust = (k, d) => normalise(k.map((v, i) => (v ? Math.max(0, v + d[i]) : 0)));
  function neighbourhood(site, season, stop, sites, k) {
    const d = [0, 0, 0];
    let norm = 0;
    for (const peer of sites) {
      const w = Math.exp((-111 * Math.hypot(site.lat - peer.lat, 0.86 * (site.lon - peer.lon))) / 340);
      const shift = residual(peer, season, stop - 120, stop);
      for (let j = 0; j < 3; j++) d[j] += w * shift[j];
      norm += w;
    }
    return adjust(
      k,
      d.map((v) => v / norm),
    );
  }
  function history(site, f, F, stop, ref) {
    const rows = [];
    for (let t = f.m; t < stop; t += 12) {
      if (t - f.lead < 13) continue;
      const x = vector(F, t - f.lead);
      if (x) rows.push({ x, t, y: O.category(site.history.p[t], ref.cuts) });
    }
    if (rows.length < 20) return null;
    const w = vector(F, f.issue);
    const dif = w.map((v, j) => {
      const a = rows.map((z) => z.x[j]),
        mu = O.avg(a),
        sd = Math.sqrt(O.avg(a.map((n) => (n - mu) ** 2)));
      const std = (u) => (sd > 1e-8 ? Math.min(2.5, Math.max(-2.5, (u - mu) / sd)) : 0);
      return a.map((u) => (std(u) - std(v)) ** 2);
    });
    function dist(weight) {
      const p = [0, 0, 0];
      rows.forEach((z, i) => {
        p[z.y] += weight(z, i);
      });
      return normalise(p);
    }
    const analog = (axes) => dist((z, i) => Math.exp(-1.45 * O.avg(axes.map((j) => dif[j][i]))));
    return {
      recent10: dist((z) => Math.exp((z.t - f.issue) / 120)),
      recent30: dist((z, i) => Number(i >= rows.length - 30)),
      enso: analog([0, 1]),
      air: analog([0, 1, 3, 4]),
      ocean: analog([0, 1, 5, 7]),
      persistence: analog([2, 6]),
    };
  }
  // Preserve the physical distribution of historical days and spells inside a class.
  // A dry class with no examples gets zero mass.
  function monthly(site, f, ref, cfg) {
    const { issue, m, lead, target } = f,
      prior = ref.prior,
      season = seasons[m];
    const F = cfg.indices;
    const model = cfg.modelFor ? cfg.modelFor(target) : cfg.model;
    const stop = Math.min(528, issue - 1);
    const x = design(site, f, ref, F);
    if (!x || !model || (model.year - 1980) * 12 > stop) return null;
    const past = history(site, f, F, stop, ref);
    if (!past) return null;
    const a = adjust(prior, residual(site, season, 360, stop));
    const local = adjust(prior, residual(site, season, 360, stop, m));
    const machine = inference(x, model, prior);
    const pieces = { prior, shift: a, local, ...past, machine };
    const mix = cfg.weights.mix[season][lead <= 2 ? 0 : lead <= 5 ? 1 : 2];
    let prob = prior.map((v, i) => O.sum(cfg.weights.features.map((key, j) => mix[j] * pieces[key][i])));
    let region = null;
    if (season === 'Monsoon' || season === 'WD') {
      region = neighbourhood(site, season, stop, cfg.sites, prior);
      prob = prob.map((v, i) => 0.75 * v + 0.25 * region[i]);
    }
    const core = normalise(prob);
    const ext = season === 'Monsoon' && lead <= 5 ? cfg.external?.(target, site.site, lead) : null;
    const used = Number.isFinite(ext) && Math.abs(ext) < 5000;
    const tilt = used ? 0.5 * Math.max(-1, Math.min(1, ext / (20 + ref.norm))) : 0;
    prob = normalise(core.map((v, j) => v * Math.exp((j - 1) * tilt)));
    const labels = reference(site, m).cat;
    const curve = labels.map((c) => prob[c] / (30 * prior[c]));
    return {
      prob,
      curve,
      core,
      season,
      region,
      shift: a,
      machine,
      mlShare: mix[5] * (region ? 0.75 : 1),
      year: model.year,
      external: used ? ext : null,
      missing: season === 'Monsoon' && lead <= 5 && !used,
    };
  }
  // A recent five-year regional shift, excluding the issue and preceding month.
  // Only single-month Pakistan forecasts outside June–September use this adjustment.
  function regionalShift(site, f, sites) {
    const stop = Math.min(528, f.issue - 1);
    const d = [0, 0, 0];
    let total = 0;
    for (const peer of sites) {
      const weight = Math.exp((-111 * Math.hypot(site.lat - peer.lat, 0.86 * (site.lon - peer.lon))) / 240);
      let n = 0;
      const sums = [0, 0, 0];
      for (let t = stop - 60; t < stop; t++) {
        const m = t % 12,
          r = Math.abs(m - f.m);
        if (Math.min(r, 12 - r) > 2) continue;
        const { cuts, k } = reference(peer, m);
        const y = O.category(peer.history.p[t], cuts);
        n++;
        for (let j = 0; j < 3; j++) sums[j] += Number(j === y) - k[j];
      }
      for (let j = 0; j < 3; j++) d[j] += (weight * sums[j]) / (n + 18);
      total += weight;
    }
    return d.map((v) => v / total);
  }
  // One calendar month ahead, JJAS only. Fixed pre-2011 coefficients and an
  // issue-specific ensemble field. Missing inputs never stand for dry conditions.
  function summer(site, f, base, z, cfg) {
    const h = cfg.weights?.summer,
      t = f.target,
      m = f.m - 5;
    if (!h || h.key !== 'seas_shared' || !cfg.basin || m < 0 || m > 3) return;
    const j = h.sites.indexOf(site.site);
    if (j < 0) return;
    const { sea, areas } = cfg.basin(t) || {};
    const cap = (v, c) => Math.max(-c, Math.min(c, v));
    const valid = Array.isArray(sea) && sea.length === 4 && sea.every(Number.isFinite);
    const x = valid ? sea.map((v, i) => cap((v - h.mu[m][i]) / h.sd[m][i], 2.5)) : null;
    const seaEffect = [0, 1, 2].map((k) =>
      valid ? cap(h.gain * O.sum(x.map((v, i) => v * h.co[0][i][j][k])), 0.25) : 0,
    );
    const a = z.external;
    const hasGrid =
      Number.isFinite(a) &&
      areas?.length === 2 &&
      areas.every((v) => Number.isFinite(v) && Math.abs(v) < 5000);
    const mix = hasGrid ? h.weight * areas[0] + (1 - h.weight) * areas[1] : null;
    const adjust = hasGrid
      ? cap((h.scale * ((1 - h.share) * a + h.share * mix)) / 65 - 0.5 * cap(a / (20 + base.norm), 1), 0.16)
      : 0;
    z.summer = { sea: valid ? sea : null, areas: hasGrid ? areas : null, seaEffect, adjust, prior: z.prob };
    if (!hasGrid && !valid) return;
    z.prob = normalise(z.prob.map((v, k) => v * Math.exp((k - 1) * adjust + seaEffect[k])));
    z.curve = reference(site, f.m).cat.map((c) => z.prob[c] / (30 * base.prior[c]));
  }
  function predict(site, f, gates, cfg) {
    const ref = O.predict(site, f, 'p', gates);
    if (!cfg || !gates || !f.lead || !f.ready || f.issue < 361 || site.world) return ref;
    const fallback = () => ({ ...ref, enabled: false, value: ref.norm, prob: ref.prior, unavailable: true });
    const signal = [];
    for (let j = 0; j < f.len; j++) {
      const one = f.len === 1 ? f : O.features(cfg.indices, f.issue, f.lead + j, 1);
      const base = f.len === 1 ? ref : O.predict(site, one, 'p', gates);
      const z = monthly(site, one, base, cfg);
      if (!z) return fallback();
      if (
        f.len === 1 &&
        z.season !== 'Monsoon' &&
        cfg.sites?.length &&
        cfg.weights?.allowShift?.[Math.floor(site.site / 5)] === true
      ) {
        z.regionalShift = regionalShift(site, f, cfg.sites);
        z.prob = normalise(z.prob.map((p, j) => p * Math.exp(z.regionalShift[j])));
        z.curve = reference(site, f.m).cat.map((c) => z.prob[c] / (30 * base.prior[c]));
      }
      if (f.len === 1 && f.lead === 1 && z.season === 'Monsoon') summer(site, f, base, z, cfg);
      signal.push(z);
    }
    let prob = signal[0].prob,
      curve = signal[0].curve;
    if (f.len === 3) {
      // Reweight actual 3-month sequences together to preserve month-to-month dependence.
      curve = normalise(
        ref.base.map((_, i) =>
          signal.reduce((w, z, j) => {
            const t = f.m + j + 12 * i;
            const { cuts, k } = reference(site, t % 12),
              c = O.category(site.history.p[t], cuts);
            return w * Math.max(0.01, z.prob[c] / k[c]);
          }, 1),
        ),
      );
      prob = [0, 1, 2].map((c) =>
        O.sum(ref.base.map((v, i) => (O.category(v, ref.cuts) === c ? curve[i] : 0))),
      );
    }
    const value = O.sum(curve.map((w, i) => w * ref.base[i]));
    return { ...ref, raw: prob, prob, value, expected: value, enabled: true, signal, curve };
  }
  return { predict, seasons, design, inference };
})();
if (typeof module !== 'undefined') module.exports = Rainfall;
