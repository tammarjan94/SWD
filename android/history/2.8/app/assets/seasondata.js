'use strict';
const SeasonData = (() => {
  const O = Outlook,
    ok = Number.isFinite,
    hour = 3600000;
  const fmt = (x) => x.toISOString().slice(0, 10);
  const at = (p) => (p.site >= 0 ? String(p.site) : p.lat.toFixed(4) + ',' + p.lon.toFixed(4));
  const db = () =>
    new Promise((resolve, reject) => {
      const r = indexedDB.open('TMDSeasonal', 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('runs', { keyPath: 'id' }).createIndex('site', 'site');
        r.result.createObjectStore('cache');
      };
      r.onsuccess = () => {
        const c = r.result;
        c.onversionchange = () => c.close();
        resolve(c);
      };
      r.onerror = () => reject(r.error);
    });
  async function tx(store, write, action) {
    const c = await db();
    try {
      return await new Promise((accept, fail) => {
        const t = c.transaction(store, write ? 'readwrite' : 'readonly'),
          r = action(t.objectStore(store));
        t.oncomplete = () => accept(r?.result);
        t.onabort = () => fail(t.error);
        t.onerror = () => fail(t.error);
      });
    } finally {
      c.close();
    }
  }
  const list = (p) => tx('runs', false, (s) => s.index('site').getAll(at(p))).catch(() => []);
  const save = (rows) =>
    tx('runs', true, (s) => {
      for (const x of rows) s.put(x);
    });
  function clear() {
    try {
      indexedDB.deleteDatabase('TMDSeasonal');
    } catch (e) {}
  }
  async function cache(k, age, load, force) {
    const prev = await tx('cache', false, (s) => s.get(k)).catch(() => null);
    if (!force && prev && prev.time <= Date.now() && Date.now() - prev.time < age) return prev;
    try {
      const row = { time: Date.now(), data: await load() };
      await tx('cache', true, (s) => s.put(row, k)).catch(() => {});
      return row;
    } catch (e) {
      if (prev) return { ...prev, stale: true };
      throw e;
    }
  }
  function parse(s, k) {
    let a = [];
    for (const line of s.split('\n')) {
      let vals = line.trim().split(/\s+/).slice(0, 13).map(Number),
        year = vals[0];
      if (!Number.isInteger(year) || year < 1981 || year > 2100) continue;
      if (k === 'rmm') {
        let [, m, d, x, y, p, v] = vals;
        if (
          v >= 0 &&
          v < 10 &&
          Math.abs(x) < 10 &&
          Math.abs(y) < 10 &&
          p >= 1 &&
          p <= 8 &&
          d >= 1 &&
          d <= 31 &&
          m >= 1 &&
          m <= 12
        )
          a.push([fmt(new Date(Date.UTC(year, m - 1, d))), x, y, v < 1 ? 0 : p, v]);
      } else if (vals.length === 13)
        vals.slice(1).forEach((v, i) => {
          if (ok(v) && Math.abs(v) < 12) a[(year - 1981) * 12 + i] = v;
        });
    }
    if (a.length < 200) throw Error('Index unavailable');
    return k === 'rmm' ? a.slice(-60) : a;
  }
  async function indices(climate, signal, force) {
    const state = JSON.parse(JSON.stringify(climate));
    await Promise.all(
      ['nino', 'dmi', 'ao', 'nao', 'rmm'].map(async (k) => {
        try {
          const rec = await cache(
            k,
            k === 'rmm' ? 12 * hour : 36 * hour,
            async () => parse(await Weather.net(k, {}, signal, 'xml'), k),
            force,
          );
          if (k === 'rmm') {
            if (rec.data.at(-1)[0] >= state.mjo.at(-1)[0]) state.mjo = rec.data;
          } else
            rec.data.forEach((v, i) => {
              if (i >= 528 && ok(v)) state.indices[k][i] = v;
            });
        } catch (e) {}
      }),
    );
    return state;
  }
  function point(p, atlas) {
    let j = Math.round(((p.lon + 360) % 360) / 2.5) % 144;
    return {
      ...p,
      site: -1,
      world: true,
      history: {
        p: atlas.p.map(
          (a) =>
            a[Math.min(71, Math.max(0, Math.floor((p.lat + 90) / 2.5)))][
              Math.floor(((p.lon + 360) % 360) / 2.5)
            ],
        ),
        t: atlas.t.map((a) => a[Math.round((90 - p.lat) / 2.5)][j] / 10),
      },
    };
  }
  function nearest(p, sites) {
    const all = sites
      .map((s) => [s, 111 * Math.hypot(s.lat - p.lat, (s.lon - p.lon) * Math.cos((p.lat * Math.PI) / 180))])
      .sort((a, b) => a[1] - b[1]);
    return all[0][1] <= 85 ? all[0] : [null, null];
  }
  function plan(p, issue, climate, skill, len = 1) {
    return Array.from({ length: 13 - len }, (_, lead) => {
      const t = issue + lead,
        m = t % 12;
      const f = O.features(climate.indices, issue, lead, len);
      const variable = (k) => {
        if (p.world) {
          const a = Array.from({ length: len }, (_, j) => p.history[k][(m + j) % 12]);
          const norm = k === 'p' ? O.sum(a) : O.avg(a);
          return { norm, value: norm, enabled: false };
        }
        if (k === 'p' && lead) {
          if (!skill.runtime) throw Error('Rainfall ensemble unavailable');
          return Rainfall.predict(p, f, skill.gates, skill.runtime);
        }
        return O.predict(p, f, k, lead ? skill.gates : null);
      };
      return { lead, t, m, f, len, date: O.key(t), rain: variable('p'), temp: variable('t') };
    });
  }
  // NOAA ERSST v5 ASCII. Complete months in longitude-major order, centidegrees Celsius.
  // Cache only the four requested lagged means. A truncated response is never a zero anomaly.
  function readSea(text, m) {
    const block = 180 * 89;
    if (!Number.isInteger(m) || m < 0 || m > 11 || text.length > 1500000)
      throw Error('Unexpected ERSST layout');
    const seq = text.trim().split(/\s+/);
    if (seq.length % block || seq.length > 12 * block || seq.length < (m + 1) * block)
      throw Error('ERSST month unavailable');
    function mean(s, n, w, e, min) {
      let sum = 0,
        count = 0;
      for (let x = w; x <= e; x += 2)
        for (let y = Math.ceil(s / 2) * 2; y <= n; y += 2) {
          const field = seq[m * block + 89 * (x / 2) + (y + 88) / 2],
            v = Number(field);
          if (v === -9999) continue;
          if (!/^-?\d+$/.test(field) || v < -300 || v > 4200) throw Error('Invalid SST');
          sum += v;
          count++;
        }
      if (count < min || sum / count < 1000) throw Error('Insufficient sea coverage');
      return sum / count / 100;
    }
    return [
      mean(15, 24, 58, 72, 24),
      mean(10, 20, 82, 94, 32),
      mean(-20, 20, 40, 110, 490),
      mean(-10, 10, 50, 70, 100) - mean(-10, 0, 90, 110, 40),
    ];
  }
  async function ocean(i, signal, force) {
    const key = O.key(i);
    return (
      await cache(
        'sea-v5-' + key,
        7 * 24 * hour,
        async () => {
          const r = await fetch('/net/ersst?year=' + key.slice(0, 4), { signal });
          if (!r.ok) throw Error('ERSST unavailable');
          return readSea(await r.text(), i % 12);
        },
        force,
      )
    ).data;
  }
  function readCpc(buf, model, variable, i, places) {
    // NOAA CPC classic fixed 1-degree format. Refuse unfamiliar coordinate order or axes.
    const a = new DataView(buf),
      n = model === 'NMME' ? 12 : 9,
      b = buf.byteLength - 4 * 360 * 181 * n,
      F = (x) => a.getFloat32(x, false);
    if (b < 2300 || b > 16000 || a.getUint32(0) !== 0x43444601) throw Error('Unknown grid');
    const header = new TextDecoder().decode(new Uint8Array(buf, 0, b - 4 * (542 + n)));
    if (
      !header.includes(model + ' ' + variable + ' ' + O.key(i).replace('-', '')) ||
      !header.includes(variable === 'prate' ? 'mm/s' : 'K')
    )
      throw Error('Source mismatch');
    const lat = b - 4 * (182 + n),
      lon = lat - 1440;
    if (
      F(lon) !== 0 ||
      F(lon + 1436) !== 359 ||
      F(lat) !== 90 ||
      F(lat + 720) !== -90 ||
      F(b - 4) !== i + 252
    )
      throw Error('Coordinate mismatch');
    const out = {};
    for (let j = 0; j < n; j++) {
      if (F(b - 4 * (n + 1 - j)) !== i + 252 + j) throw Error('Target month mismatch');
      const start = b + 4 * j * 360 * 181;
      let valid = false;
      for (let k = 0; k < 360 * 181; k += 107) {
        const q = F(start + k * 4);
        if (ok(q) && q !== 0 && Math.abs(q) < 100) {
          valid = true;
          break;
        }
      }
      if (!valid) continue;
      const factor = variable === 'prate' ? 86400 * new Date(Date.UTC(1981, i + j + 1, 0)).getUTCDate() : 1;
      const data = [];
      for (const p of places) {
        const x = Math.ceil(((p.lon + 360) % 360) - 0.5) % 360,
          y = Math.ceil(90 - p.lat - 0.5);
        const value = F(start + 4 * (y * 360 + x)) * factor;
        data[p.world ? 0 : p.site] =
          ok(value) && Math.abs(value) < (variable === 'prate' ? 5000 : 50) ? value : null;
      }
      if (
        j === 1 &&
        (model === 'NMME' || model === 'CFSv2') &&
        variable === 'prate' &&
        !places[0]?.world &&
        [5, 6, 7, 8].includes((i + j) % 12)
      ) {
        // Point IDs are 0–19. These two entries are basin anomalies in mm per target month.
        function area(s, n, w, e, offset = start, units = factor) {
          let count = 0,
            total = 0;
          for (let y = s; y <= n; y++)
            for (let x = w; x <= e; x++) {
              const q = F(offset + 4 * ((90 - y) * 360 + x)) * units;
              if (!ok(q) || Math.abs(q) >= 5000) return null;
              total += q;
              count++;
            }
          return total / count;
        }
        if (model === 'NMME') {
          data[20] = area(14, 23, 57, 71);
          data[21] = area(10, 21, 83, 93);
          // Forecast for the issue month from the SAME vintage. Never measured rainfall.
          const days = new Date(Date.UTC(1981, i + 1, 0)).getUTCDate();
          data[22] = out[O.key(i)] ? area(29, 33, 71, 75, b, 86400 * days) : null;
        } else {
          data[22] = area(20, 24, 61, 67);
        }
        data[23] = i;
      }
      out[O.key(i + j)] = data;
    }
    if (!Object.keys(out).length) throw Error('Empty model');
    return out;
  }
  async function cpc(p, sites, i, model, variable, signal, force) {
    const id = O.key(i).replace('-', ''),
      tag = (variable === 'prate' && !p.world && [4,5,6,7].includes(i%12) ? 'lab.' : '') + model + variable + id + (p.world ? at(p) : '');
    return (
      await cache(
        tag,
        24 * hour * 30,
        async () => {
          const r = await fetch('/net/nmme?' + new URLSearchParams({ issue: id, model, variable }), {
            signal,
          });
          if (!r.ok) throw Error('CPC unavailable');
          return readCpc(await r.arrayBuffer(), model, variable, i, p.world ? [p] : sites);
        },
        force,
      )
    ).data;
  }
  async function ecmwf(p, signal, force) {
    const keys = 'precipitation_anomaly,temperature_2m_anomaly,precipitation_mean';
    const data = await cache(
      'ec.' + at(p),
      12 * hour,
      async () => {
        const r = await Weather.net(
          'season',
          { latitude: p.lat, longitude: p.lon, monthly: keys, weekly: keys },
          signal,
        );
        if (!r.monthly?.time?.length || r.monthly_units?.precipitation_anomaly !== 'mm')
          throw Error('Unavailable');
        return r;
      },
      force,
    );
    if (Date.now() - data.time > 3 * 24 * hour) throw Error('Expired');
    return data;
  }
  const monthModel = (ec, when, k) => {
    const v = ec?.data.monthly;
    return v?.[k]?.[v?.time.indexOf(when + '-01')];
  };
  async function verify(p, rows, signal) {
    if (p.world) return;
    const today = fmt(new Date(Date.now() + 5 * hour)),
      m = O.index(today);
    const old = rows
      .flatMap((r) => r.items)
      .filter(
        (x) =>
          x.lead > 0 &&
          O.index(x.date) < m &&
          x.date < fmt(new Date(Date.now() - 10 * 24 * hour)).slice(0, 7) &&
          !x.actual,
      );
    if (!old.length) return;
    const from = Math.min(...old.map((x) => O.index(x.date))),
      end = Math.min(m - 1, from + 11, Math.max(...old.map((x) => O.index(x.date))));
    const a = (
      await Weather.net(
        'archive',
        {
          latitude: p.lat,
          longitude: p.lon,
          start_date: O.key(from) + '-01',
          end_date: fmt(new Date(Date.UTC(1981, end + 1, 0))),
          daily: 'precipitation_sum,temperature_2m_mean',
          models: 'era5',
          timezone: 'Asia/Karachi',
        },
        signal,
      )
    ).daily;
    for (const x of old) {
      const n = O.index(x.date),
        ix = a.time.map((s, i) => (s.startsWith(x.date + '-') ? i : -1)).filter((i) => i >= 0);
      if (
        ix.length !== new Date(Date.UTC(1981, n + 1, 0)).getUTCDate() ||
        !ix.every((i) => ok(a.precipitation_sum[i]) && ok(a.temperature_2m_mean[i]))
      )
        continue;
      x.actual = [
        O.sum(ix.map((i) => a.precipitation_sum[i])),
        O.avg(ix.map((i) => a.temperature_2m_mean[i])),
      ];
    }
    await save(rows);
  }
  function savedCpc(p, i, k, v) {
    return tx('cache', false, (s) => s.get((v === 'prate' && !p.world && [4,5,6,7].includes(i%12) ? 'lab.' : '') + k + v + O.key(i).replace('-', '') + (p.world ? at(p) : '')))
      .then((r) => r?.data)
      .catch(() => null);
  }
  return {
    tx,
    savedCpc,
    at,
    clear,
    plan,
    nearest,
    point,
    indices,
    ecmwf,
    readSea,
    ocean,
    readCpc,
    monthModel,
    cpc,
    verify,
    list,
    save,
    parse,
  };
})();
