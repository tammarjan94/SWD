'use strict';
const TrackMap = (() => {
  const P = StormPaths,
    palette = ['', '#56d1eb', '#359bff', '#5968fa', '#b05cff', '#fb6ba5', '#ffad54', '#ffe88d', '#fffadd'];
  async function layers(place) {
    const data = await Promise.all(
      ['earth', 'borders', 'terrain', 'lahore'].map(async (k) => {
        const r = await fetch(k + '.json');
        if (!r.ok) throw Error(k);
        return r.json();
      }),
    );
    const subset = (rows, unit = 1000) => {
      const range = 1.5 / Math.max(0.02, Math.cos((place.lat * Math.PI) / 180));
      const result = [];
      for (const [left, bottom, right, top, list] of rows) {
        if (bottom / unit > place.lat + 1.5 || top / unit < place.lat - 1.5) continue;
        for (const shift of [0, -360, 360]) {
          if (left / unit + shift > place.lon + range || right / unit + shift < place.lon - range) continue;
          const pts = [];
          for (let k = 0; k < list.length; k += 2)
            pts.push([
              (list[k] / unit + shift - place.lon) * 111.195 * Math.cos((place.lat * Math.PI) / 180),
              (list[k + 1] / unit - place.lat) * 111.195,
            ]);
          result.push(pts);
        }
      }
      return result;
    };
    const [earth, [countries, states, disputed], t, lahore] = data;
    const li = (key) => lahore[key].map((line) => line.map(([lon, lat]) => P.project(lon, lat, place)));
    const local = Math.abs(place.lon - 74.3) < 2.8 && Math.abs(place.lat - 31.5) < 2.4;
    return {
      land: subset(earth[0], 100),
      states: subset(states),
      countries: subset(countries),
      disputed: subset(disputed),
      urban: subset(t.urban),
      roads: subset(t.roads),
      rivers: subset(t.rivers),
      places: t.places
        .map(([n, lat, lon]) => [n, ...P.project(lon, lat, place)])
        .filter(([, x, y]) => Math.abs(x) <= 161 && Math.abs(y) <= 161),
      lahore,
      local,
      details: local
        ? Object.fromEntries(['roads', 'river', 'city', 'district', 'cantt'].map((k) => [k, li(k)]))
        : {},
    };
  }
  function rainImage(mask) {
    const c = document.createElement('canvas');
    c.width = c.height = 161;
    const g = c.getContext('2d'),
      img = g.createImageData(161, 161);
    const rgb = palette.map((h) => parseInt(h.slice(1), 16));
    for (let i = 0; i < mask.length; i++)
      if (mask[i]) {
        const w = Math.min(8, mask[i]),
          v = rgb[w],
          k = i * 4;
        img.data[k] = v >> 16;
        img.data[k + 1] = (v >> 8) & 255;
        img.data[k + 2] = v & 255;
        img.data[k + 3] = w === 1 ? 115 : w === 2 ? 152 : 195;
      }
    g.putImageData(img, 0, 0);
    return c;
  }
  function create(canvas, place) {
    const ctx = canvas.getContext('2d'),
      base = document.createElement('canvas'),
      top = document.createElement('canvas');
    let w = 0,
      h = 0,
      dpr = 0,
      view = 1,
      data = null,
      dirty = true,
      focus = '',
      dx = 0,
      dy = 0,
      hits = [];
    const scales = [322, 220, 132, 80, 50];
    const X = (x) => w / 2 + ((x - dx) * w) / scales[view],
      Y = (y) => h / 2 - ((y - dy) * w) / scales[view];
    function layout() {
      const size = Math.round(canvas.clientWidth),
        ratio = Math.min(2.6, window.devicePixelRatio || 1);
      if (!size) return;
      if (size === w && ratio === dpr) return;
      w = size;
      h = Math.round(canvas.clientHeight);
      dpr = ratio;
      for (const el of [canvas, base, top]) {
        el.width = Math.round(w * ratio);
        el.height = Math.round(h * ratio);
        el.getContext('2d').setTransform(ratio, 0, 0, ratio, 0, 0);
      }
      dirty = true;
    }
    function dot(g, x, y, r, c, outline, width = 1.5) {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fillStyle = c;
      g.fill();
      if (outline) {
        g.lineWidth = width;
        g.strokeStyle = outline;
        g.stroke();
      }
    }
    function text(g, s, x, y, sz, c, align = 'center') {
      g.textAlign = align;
      g.textBaseline = 'middle';
      g.font = '600 ' + sz + 'px Arial, sans-serif';
      g.lineJoin = 'round';
      g.lineWidth = 3.4;
      g.strokeStyle = '#071a2dee';
      g.strokeText(s, x, y);
      g.fillStyle = c;
      g.fillText(s, x, y);
    }
    function line(g, rows, c, width, dash = [], fill = null) {
      if (!rows?.length) return;
      g.beginPath();
      g.lineJoin = 'round';
      for (const row of rows)
        for (let i = 0; i < row.length; i++) {
          const a = X(row[i][0]),
            b = Y(row[i][1]);
          if (i) g.lineTo(a, b);
          else g.moveTo(a, b);
        }
      if (fill) {
        g.fillStyle = fill;
        g.fill('evenodd');
      }
      if (c) {
        g.setLineDash(dash);
        g.lineWidth = width;
        g.strokeStyle = c;
        g.stroke();
        g.setLineDash([]);
      }
    }
    function background() {
      const b = base.getContext('2d'),
        g = top.getContext('2d'),
        k = w / scales[view];
      b.fillStyle = '#09233a';
      b.fillRect(0, 0, w, h);
      g.clearRect(0, 0, w, h);
      if (!data) return;
      const d = data.details;
      line(b, data.land, '#488495', 1, [], '#1a3943');
      line(b, data.urban, '#8ca0a140', 0.7, [], '#65859870');
      line(b, data.roads, '#90aaad66', 1);
      line(b, d.roads, '#99afaf78', view > 2 ? 1.3 : 0.82);
      line(b, data.rivers, '#3782a1', 1.7);
      line(b, d.river, '#408aa9', view > 1 ? 2 : 1.3);
      line(g, data.states, '#b1d8ed85', 1, [4, 4]);
      line(g, data.countries, '#e3e4c7df', 1.3);
      line(g, data.disputed, '#ffd398', 1.4, [5, 5]);
      for (const key of ['district', 'cantt', 'city']) {
        const c = key === 'city' ? '#6fffd9' : key === 'cantt' ? '#fbd68a' : '#f4f2e6';
        if (!d[key]) continue;
        const sel = focus === key;
        line(g, d[key], '#142332ad', sel ? 4 : 2.5);
        line(g, d[key], c, sel ? 2.3 : 1.15, key === 'district' ? [4, 3] : [], sel ? c + '1e' : null);
      }
      const occupied = [
        [X(0), Y(0), 49, 24],
        [w - 18, 50, 22, 56],
        [57, 19, 55, 20],
        [50, h - 13, 49, 16],
        [w - 50, h - 14, 55, 20],
      ];
      const cities = [...data.places];
      if (data.local && view >= 2) {
        cities.unshift(
          ['Lahore City', ...P.project(74.291, 31.582, place)],
          ['Cantt', ...P.project(74.455, 31.455, place)],
        );
      }
      let count = 0;
      for (const [s, x, y] of cities) {
        if (s.toLowerCase() === place.name.toLowerCase() || s.length > 18 || Math.hypot(x, y) < 4) continue;
        const a = X(x),
          z = Y(y),
          v = s.length * 3.1 + 5;
        if (
          a < v ||
          a > w - v ||
          z < 19 ||
          z > h - 11 ||
          occupied.some(([px, py, pw, ph]) => Math.abs(px - a) < pw + v + 4 && Math.abs(py - z) < ph + 13)
        )
          continue;
        occupied.push([a, z, v, 13]);
        dot(g, a, z, 2, '#cfdfeb', '#132739', 1);
        text(g, s, a, z - 10, count < 5 ? 11.7 : 10.6, '#e0edf2');
        if (++count >= 15) break;
      }
      if (focus === 'pin') {
        dot(g, X(0), Y(0), k * 4, '#65fdd922', '#8fffe599', 1.2);
      }
      dot(g, X(0), Y(0), 7.8, '#122a3c99', '#ffffff65');
      dot(g, X(0), Y(0), 4.7, '#20dfba', '#fff', 2);
      const label = place.name.length > 21 ? place.name.slice(0, 19) + '…' : place.name;
      text(g, label, X(0), Y(0) + 17, 13, '#fff');
      const unit = scales[view] >= 200 ? 30 : scales[view] >= 80 ? 10 : 5;
      g.strokeStyle = '#e4f4fc';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(14, h - 14);
      g.lineTo(14, h - 10);
      g.lineTo(14 + k * unit, h - 10);
      g.lineTo(14 + k * unit, h - 14);
      g.stroke();
      text(g, unit + ' km', 14, h - 22, 10.5, '#fff', 'left');
      text(g, 'N', w - 17, 14, 11, '#e1f7ff');
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(w - 17, 23);
      g.lineTo(w - 12, 36);
      g.lineTo(w - 17, 33);
      g.lineTo(w - 22, 36);
      g.fill();
      dirty = false;
    }
    function arrow(a, b, x, y, col, width) {
      const ang = Math.atan2(y - b, x - a);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const [shade, l] of [
        ['#102339c9', width + 2.3],
        [col, width],
      ]) {
        ctx.strokeStyle = shade;
        ctx.lineWidth = l;
        ctx.beginPath();
        ctx.moveTo(a, b);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.beginPath();
        for (const d of [-0.57, 0.57]) {
          ctx.moveTo(x, y);
          ctx.lineTo(x - 8 * Math.cos(ang + d), y - 8 * Math.sin(ang + d));
        }
        ctx.stroke();
      }
    }
    function draw(frame, tracks, index, scope, forecast, show) {
      layout();
      if (!w) return;
      if (scope !== focus) {
        focus = scope;
        dirty = true;
      }
      if (dirty) background();
      ctx.drawImage(base, 0, 0, w, h);
      if (frame && show) {
        if (!frame.image) frame.image = rainImage(frame.mask);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(frame.image, X(-161), Y(161), (w * 322) / scales[view], (w * 322) / scales[view]);
        ctx.imageSmoothingEnabled = true;
      }
      ctx.drawImage(top, 0, 0, w, h);
      hits = [];
      if (!frame || !show) return;
      for (let i = tracks.length - 1; i >= 0; i--) {
        const c = tracks[i],
          sel = i === index;
        if (!sel && i >= 5) continue;
        const path = c.path?.filter((z) => z.at <= frame.at) || [];
        const last = c.at === frame.at;
        if (!last && (!path.length || path[path.length - 1].at !== frame.at)) continue;
        const z = last ? c : path[path.length - 1];
        const a = X(z.x),
          b = Y(z.y);
        if (c.field) {
          if (!sel || !last || !forecast || c.trend === 'Fading') continue;
          const u = c.vx / c.speed,
            v = c.vy / c.speed;
          for (const x of [0.23, 0.77])
            for (const y of [0.26, 0.74])
              arrow(w * x - 14 * u, h * y + 14 * v, w * x + 14 * u, h * y - 14 * v, '#ffdfa0', 2.4);
          continue;
        }
        if (!sel && (!c.speed || tracks[index]?.field)) continue;
        if (path.length > 1) {
          const pts = path.map((v) => [v.x, v.y]);
          line(ctx, [pts], '#102338', 4);
          line(ctx, [pts], sel ? '#fff' : '#e4f3f8b0', 2);
          for (const pt of path.slice(0, -1)) dot(ctx, X(pt.x), Y(pt.y), 2, 'white', '#132636', 0.8);
        }
        if (last && forecast && c.speed && c.trend !== 'Fading') {
          const factor = Math.max(0.25, Math.min(0.6, (36 * scales[view]) / w / c.speed));
          arrow(
            a,
            b,
            X(c.x + c.vx * factor),
            Y(c.y + c.vy * factor),
            sel ? '#ffe090' : '#ffdfa4bf',
            sel ? 2.5 : 1.7,
          );
        }
        hits.push({ i, a, b });
        if (Math.hypot(a - X(0), b - Y(0)) < 10) {
          dot(ctx, a, b, 10, 'transparent', '#ffdb88', 2);
          continue;
        }
        dot(ctx, a, b, sel ? 9 : 6, sel ? '#f7d789' : '#19364a', '#0d2337', 1.6);
        if (sel) text(ctx, String(i + 1 - (tracks[0]?.field ? 1 : 0)), a, b, 11, 'white');
      }
    }
    return {
      draw,
      setLayers(l) {
        data = l;
        dirty = true;
      },
      zoom(dir) {
        view = Math.max(0, Math.min(scales.length - 1, view + dir));
        dx = dy = 0;
        dirty = true;
        return view;
      },
      pick(x, y) {
        return hits.find((v) => Math.hypot(x - v.a, y - v.b) < 19)?.i;
      },
      get scale() {
        return scales[view];
      },
    };
  }
  return { create, layers };
})();
