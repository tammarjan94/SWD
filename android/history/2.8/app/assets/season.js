'use strict';
const Seasons = (() => {
  const O = Outlook,
    D = SeasonData,
    ok = Number.isFinite,
    mo = 'January February March April May June July August September October November December'.split(' ');
  const fmt = (x, n = 1) => (ok(x) ? Number(x.toFixed(n)).toLocaleString('en-US') : '—'),
    sg = (x, n = 1) => (ok(x) ? (x >= 0 ? '+' : '') + fmt(x, n) : '—'),
    pct = (x) => (ok(x) ? fmt(x * 100, 1) + '%' : '—');
  const date = (i, full = false) =>
    (full ? mo[i % 12] : mo[i % 12].slice(0, 3)) + ' ' + (1981 + Math.floor(i / 12));
  const label = (x) => date(x.t, true) + (x.len > 1 ? ' – ' + date(x.t + 2) : '');
  const val = (v, u = '', n = 1) => (ok(v) ? fmt(v, n) + u : '—'),
    bar = (x, y) => '<div class="lr"><span>' + x + '</span><b>' + y + '</b></div>';
  const card = (title, body, extra = '') =>
    '<article class="sc ' + extra + '">' + (title ? '<h3>' + title + '</h3>' : '') + body + '</article>';
  const hint = (s) => '<small class="caption">' + s + '</small>',
    tag = (s) => '<div class="ey">' + s + '</div>';
  const btn = (k, s, cl = '') => '<button class="btn ' + cl + '" data-s="' + k + '">' + s + '</button>';
  const line = (...cols) =>
    '<div class="mini">' + cols.map((v) => '<span>' + v + '</span>').join('') + '</div>';
  const short = (v) => (v === 'p' ? 'Precipitation' : 'Mean temperature'),
    col = ['#e4ad64', '#7f9dad', '#4ba8ef'];
  const names = {
    nino: 'Niño 3.4',
    change: '3-month Niño change',
    ao: 'Arctic Oscillation',
    nao: 'North Atlantic Oscillation',
    dmi: 'Indian Ocean Dipole',
    oceanAir: 'Niño × AO',
    oceans: 'Niño × IOD',
    pdo: 'Pacific Decadal Oscillation',
    amo: 'Atlantic index',
    qbo: 'QBO',
    Arabian: 'Arabian Sea SST',
    BaySST: 'Bay of Bengal SST',
    Oman: 'Gulf of Oman SST',
    Red: 'Red Sea SST',
    Med: 'Mediterranean SST',
    IO: 'Indian Ocean SST',
    Gulf: 'Persian Gulf SST',
    HeatLow: 'Pakistan pressure',
    Mascarene: 'Mascarene pressure',
    Siberia: 'Siberian pressure',
    Trough: 'Monsoon corridor pressure',
    Iran: 'Iran 500 hPa height',
    PK: 'Pakistan 500 hPa height',
    Ural: 'Ural 500 hPa height',
    Tibet: 'Tibetan 200 hPa height',
    Europe: 'Europe 500 hPa height',
    ME: 'Middle East 500 hPa height',
    wave: 'Iran trough contrast',
    JetLat: 'Jet latitude',
    Westerly: 'Subtropical jet wind',
    Easterly: 'Tropical upper wind',
    Somali: 'Somali jet zonal wind',
    EQUINOOproxy: 'Equatorial wind proxy',
    Polar: 'Polar vortex wind',
    Moisture: 'Column moisture',
    NorthFlow: 'Arabian Sea inflow',
    OLR: 'Equatorial OLR',
    Soil: 'Soil moisture',
    Snow: 'Snow water',
    NorthOLR: 'Summer OLR proxy',
    HeatContent: 'North Indian Ocean heat',
  };
  const unit = (k) =>
    ['nino', 'dmi', 'change', 'Arabian', 'BaySST', 'Oman', 'Red', 'Med', 'IO', 'Gulf'].includes(k)
      ? ' °C'
      : ['HeatLow', 'Siberia', 'Mascarene', 'Trough'].includes(k)
        ? ' hPa'
        : ['Iran', 'PK', 'Ural', 'Tibet', 'Europe', 'ME', 'wave'].includes(k)
          ? ' m'
          : k === 'JetLat'
            ? '° N'
            : ['Somali', 'Westerly', 'Polar', 'Easterly', 'EQUINOOproxy', 'NorthFlow', 'qbo'].includes(k)
              ? ' m/s'
              : k === 'Moisture' || k === 'Snow'
                ? ' kg/m²'
                : k.includes('OLR')
                  ? ' W/m²'
                  : k === 'HeatContent'
                    ? ' ×10²² J'
                    : '';
  const colors = ['#67e1c8', '#75bfff', '#ffcb79'];
  const menu = (id, options, active, caption) =>
    '<select aria-label="' +
    caption +
    '" id="' +
    id +
    '">' +
    options
      .map(
        ([v, t]) =>
          '<option value="' +
          v +
          '" ' +
          (String(v) === String(active) ? 'selected' : '') +
          '>' +
          t +
          '</option>',
      )
      .join('') +
    '</select>';
  const strip = (id, labels, current) =>
    '<div class="strip ' +
    id +
    '">' +
    labels
      .map(
        (s, i) =>
          '<button data-' + id + '="' + i + '" aria-pressed="' + (current === i) + '">' + s + '</button>',
      )
      .join('') +
    '</div>';
  const request = (name) =>
    fetch(name + '.json').then((r) => {
      if (!r.ok) throw Error(name);
      return r.json();
    });
  const pointText = (p) =>
    Math.abs(p.lat).toFixed(2) +
    '°' +
    (p.lat < 0 ? 'S' : 'N') +
    ' · ' +
    Math.abs(p.lon).toFixed(2) +
    '°' +
    (p.lon < 0 ? 'W' : 'E');
  const stat = (p, k) =>
    !p.enabled
      ? 'Reference'
      : (
            k === 'p'
              ? [...p.prob].sort((a, b) => b - a)[0] - [...p.prob].sort((a, b) => b - a)[1] < 0.05
              : Math.max(...p.prob) - Math.min(...p.prob) < 0.075
          )
        ? 'No clear tilt'
        : (k === 'p' ? ['Drier', 'Near normal', 'Wetter'] : ['Cooler', 'Near normal', 'Warmer'])[
            O.vote(p.prob)
          ];
  const bins = (p) => {
    const a = p.map((x) => Math.floor(x * 100));
    for (let n = 100 - O.sum(a); n > 0; n--) {
      let x = p.map((v, i) => v * 100 - a[i]);
      a[O.vote(x)]++;
    }
    return a;
  };
  const prob = (o, txt) =>
    !o.prob
      ? ''
      : '<div class="lr"><b>' +
        txt +
        '</b><small>' +
        (o.enabled ? 'TMD probabilities' : 'Baseline frequencies') +
        '</small></div><div class="track">' +
        o.prob.map((x, i) => '<i style="flex:' + x + ';background:' + col[i] + '"></i>').join('') +
        '</div><div class="cap">' +
        bins(o.prob)
          .map((v, i) => '<span>' + ['Below', 'Near', 'Above'][i] + ' <b>' + v + '%</b></span>')
          .join('') +
        '</div>';
  function open(root, selected, { escape: E, go }) {
    let weekly,
      forest,
      audit,
      p,
      home,
      dist,
      all,
      points,
      climate,
      skill,
      atlas,
      outline,
      oceans,
      models,
      seaData = null,
      summerAudit,
      trials,
      labBatches = [],
      labBusy = false,
      labNote = '',
      issue,
      plan = [],
      focus = 1,
      len = 1,
      page = 0,
      chart = 'p',
      layer = 'p',
      lag = 1,
      phase = 0,
      history = [],
      ec = null,
      answer = '',
      message = '',
      sync = '',
      loaded = false,
      closed = false,
      now = Date.now(),
      pick = -1,
      inspect = 'all',
      reviewFilter = 'all',
      cycles = 0;
    let abort = new AbortController();
    const pages = ['Outlook', 'Charts', 'Drivers', 'Maps', 'Systems', 'Models', 'Review', 'Analyst'];
    const el = (s) => root.querySelector(s),
      title = () => E(p.name),
      active = () => plan[focus];
    const period = () => Weather.isoIn(Date.now(), 'Asia/Karachi').slice(0, 10);
    const region = () => Math.floor(p.site / 5);
    const anchor = () => [...climate.mjo].reverse().find((r) => r[0] <= period());
    const synoptic = () =>
      p.world
        ? 'Global reference'
        : active().f.r === 'Winter'
          ? 'Western disturbances'
          : active().f.r === 'Monsoon'
            ? 'Summer monsoon'
            : active().m < 5
              ? 'Pre-monsoon'
              : 'Post-monsoon';
    const dataFor = (k, o, variable = 'prate') => {
      if (o.len !== 1) return null;
      if (k === 'ECMWF')
        return D.monthModel(
          ec,
          o.date,
          variable === 'prate' ? 'precipitation_anomaly' : 'temperature_2m_anomaly',
        );
      const row = models[k + variable]?.[o.date];
      return row?.[p.world ? 0 : p.site];
    };
    function reason(o) {
      const { rain: r, temp: t } = o;
      const modelsText = ['ECMWF', 'CFSv2', 'NMME'].map((k) => [k, dataFor(k, o)]).filter((v) => ok(v[1]));
      let yes = [],
        no = [];
      for (const [k, x] of modelsText) {
        if (Math.abs(x) >= Math.max(0.5, r.norm * 0.05)) (x > 0 ? yes : no).push(k + ' ' + sg(x) + ' mm');
      }
      if (r.signal && len === 1) {
        const row = r.signal[0];
        for (const [name, values] of [
          ['Local seasonal record', row.shift],
          ['Regional decade', row.region],
          ['Climate classifiers', row.mlShare > 0.01 ? row.machine : null],
        ]) {
          if (!values) continue;
          const change = values[2] - r.prior[2];
          if (Math.abs(change) >= 0.035)
            (change > 0 ? yes : no).push(name + ' (' + sg(100 * change, 0) + ' pp above-normal chance)');
        }
      } else if (r.enabled)
        for (const x of r.impacts
          .filter((q) => Math.abs(q.effect) > 0.065)
          .sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect))
          .slice(0, 2)) {
          (x.effect > 0 ? yes : no).push(names[x.k] + ' analogue pattern');
        }
      const wet = yes.join(', ') || 'No clear wet signal',
        dry = no.join(', ') || 'No clear dry signal';
      const lead = p.world
        ? 'The coarse grid provides a climate reference for this location.'
        : !o.lead
          ? 'The current month is already under way. Figures show the full-period climate reference.'
          : !o.f.ready || r.unavailable
            ? 'Recent indices are incomplete. Historical frequencies apply.'
            : !r.enabled
              ? 'Historical tests did not support a rainfall adjustment at this lead.'
              : stat(r, 'p') === 'No clear tilt'
                ? 'The rainfall probabilities are too close to favour one outcome.'
                : stat(r, 'p') === 'Near normal'
                  ? 'Rainfall is most likely to stay in the middle of its historical range.'
                  : 'The seasonal ensemble leans ' + stat(r, 'p').toLowerCase() + ' than usual.';
      const outlook =
        (r.enabled ? ' Estimated precipitation is ' : ' Typical precipitation is ') +
        fmt(r.value) +
        ' mm' +
        (r.enabled ? ', against a ' + fmt(r.norm) + ' mm reference' : '') +
        '. ' +
        (t.enabled ? 'Mean temperature is projected at ' : 'Typical mean temperature is ') +
        fmt(t.value) +
        '°C' +
        (t.enabled ? ' (' + sg(t.value - t.norm) + '°C from normal)' : '') +
        '.';
      const extra = r.enabled ? ' The model combines local history with climate signals.' : '';
      const caution =
        yes.length && no.length
          ? ' Wet and dry signals conflict.'
          : !yes.length && !no.length
            ? ' There is no clear directional signal.'
            : '';
      const confidence = p.world || !r.enabled ? 'Reference only' : o.lead > 5 ? 'Very low' : 'Low';
      const effect =
        r.enabled && r.ys.length >= 5
          ? ' The five closest years averaged ' + fmt(O.avg(r.ys.slice(0, 5))) + ' mm.'
          : '';
      const text = lead + outlook + extra + effect + caution;
      return {
        text,
        confidence,
        wet,
        dry,
        post:
          'TMD  •  ' +
          label(o) +
          '\n' +
          p.name +
          '\n\n' +
          text +
          '\n\nFavourable for rain — ' +
          wet +
          '.\nUnfavourable for rain — ' +
          dry +
          '.\nRain confidence — ' +
          confidence +
          '.\nIssued ' +
          period() +
          ' PKT  •  Experimental outlook\nERA5 via Open-Meteo · NOAA CPC/PSL · ECMWF where available',
      };
    }
    function overview(o) {
      const { rain: r, temp: t } = o,
        z = reason(o);
      let h = card(
        '',
        tag(synoptic()) +
          '<div class="sh"><h2>' +
          label(o) +
          '</h2></div><div class="sub">' +
          title() +
          ' · ' +
          (o.lead ? 'Lead ' + o.lead + ' mo' : 'Current month') +
          '</div>' +
          '<div class="smeter"><div><small>Precipitation</small><b class="blue">' +
          fmt(r.value) +
          ' mm</b><small>' +
          stat(r, 'p') +
          ' · ' +
          sg(r.value - r.norm) +
          ' mm</small></div><div><small>Mean temperature</small><b class="gold">' +
          fmt(t.value) +
          '°C</b><small>' +
          stat(t, 't') +
          ' · ' +
          sg(t.value - t.norm) +
          '°C</small></div></div>' +
          prob(r, 'Precipitation') +
          prob(t, 'Temperature') +
          hint(
            '1981–2010 baseline · ' +
              (p.world ? 'Global 2.5° grid' : 'ERA5 point estimates, including snow water') +
              '.',
          ) +
          '<div class="sactions">' +
          btn('charts', 'View charts', 'strong') +
          btn('map', 'View map') +
          '</div>',
        'heroS',
      );
      h += card(
        'Monthly briefing'.replace('Monthly', len === 3 ? 'Seasonal' : 'Monthly'),
        '<p class="story">' +
          z.text +
          '</p><small class="green">Favourable for rain</small><p>' +
          z.wet +
          '</p><small class="gold">Unfavourable for rain</small><p>' +
          z.dry +
          '</p><span class="pill">Rain confidence · ' +
          z.confidence +
          '</span>' +
          hint(
            'Departures use each provider’s own normal. NMME can influence June–September at leads of 1–5 months. Other models provide context. A percentage point is shown as pp.',
          ) +
          '<div class="sactions">' +
          btn('copy', 'Copy text') +
          btn('png', 'PNG') +
          btn('pdf', 'PDF') +
          '</div><div class="reportnote" role="status"></div>',
      );
      if (!p.world) h += labForecast(o);
      if (!p.world && r.signal) h += evidence(o);
      if (!p.world) {
        const sc = O.scenario(p, o.f, r);
        h += card(
          'Possible outcomes',
          line('Range', 'Chance', 'Mean mm', 'Example') +
            sc
              .map((s, i) =>
                line(['Drier', 'Typical', 'Wetter'][i], bins(r.prob)[i] + '%', fmt(s.mm), s.year ?? '—'),
              )
              .join('') +
            hint(
              'Middle range ' +
                fmt(r.cuts[0]) +
                ' to ' +
                fmt(r.cuts[1]) +
                ' mm. Examples are past years, including ties in the middle class. ' +
                (r.enabled ? '' : 'Chances reflect baseline frequencies.'),
            ) +
            '<details><summary>What could change?</summary><p>' +
            scenarioText(o) +
            '</p></details>',
        );
        h += twins(o);
      }
      if (p.world && o.len === 1) {
        const rows = modelsAt(o);
        h += card(
          'External guidance',
          rows
            .map(([k, a, b]) => bar(k, ok(a) || ok(b) ? sg(a) + ' mm · ' + sg(b) + '°C' : 'Unavailable'))
            .join('') +
            hint(
              'Departures from each provider’s own baseline. TMD uses the 2.5° global reference outside its Pakistan points.',
            ) +
            '<div class="sactions">' +
            btn('cpc', 'Load NOAA grids') +
            '</div>',
        );
      }
      return (
        h +
        card(
          len === 3 ? 'Rolling seasons' : '12-month outlook',
          line('Start', 'Total mm', 'Mean °C', 'Rain tilt') +
            plan
              .map(
                (v, i) =>
                  '<button class="mini" data-months="' +
                  i +
                  '" aria-pressed="' +
                  (i === focus) +
                  '"><span>' +
                  mo[v.m].slice(0, 3) +
                  ' ' +
                  date(v.t).slice(-2) +
                  '</span><span class="blue">' +
                  fmt(v.rain.value) +
                  '</span><span class="gold">' +
                  fmt(v.temp.value) +
                  '</span><span>' +
                  stat(v.rain, 'p') +
                  '</span></button>',
              )
              .join('') +
            hint(
              'Reference means that no validated adjustment was applied. Select a row to change the period.',
            ),
        )
      );
    }
    function evidence(o) {
      const r = o.rain,
        row = r.signal[0];
      const sorted = [...r.prob].sort((a, b) => b - a),
        gap = sorted[0] - sorted[1];
      const inc = r.signal.filter((u) => ok(u.external)).length;
      const order = r.base.map((v, i) => [v, r.curve[i]]).sort((a, b) => a[0] - b[0]);
      const quantile = (p) => {
        let cum = 0;
        for (const [v, w] of order) {
          cum += w;
          if (cum >= p - 1e-10) return v;
        }
        return order.at(-1)[0];
      };
      let head =
        bar('Median precipitation', fmt(quantile(0.5)) + ' mm') +
        bar('20th–80th percentiles', fmt(quantile(0.2)) + ' – ' + fmt(quantile(0.8)) + ' mm') +
        hint(
          'The headline is a weighted mean. A few very wet years can pull it above the median. Rain can fall outside this historical range.',
        ) +
        bar('Top two outcomes', fmt(gap * 100, 1) + ' pp apart');
      if (gap < 0.05)
        head += hint('A gap under 5 points indicates a close call. Small updates could reverse the ranking.');
      if (len === 1) {
        const historical = Array.from({ length: 30 }, (_, j) => p.history.p[(10 + j) * 12 + o.m]);
        head +=
          bar('1981–2010 mean', fmt(r.norm) + ' mm') + bar('1991–2020 mean', fmt(O.avg(historical)) + ' mm');
        head += bar('Above normal · local ensemble', pct(row.core[2]));
        if (inc) head += bar('After local NMME guidance', pct((row.summer?.prior || r.prob)[2]));
        else if (row.missing) head += hint('NMME unavailable. The regional grid adjustment is off.');
        if (row.summer) {
          const { sea, areas, prior } = row.summer;
          const labels = ['Below', 'Near', 'Above'];
          head +=
            tag('Next month · Monsoon') +
            bar('Above normal · final', pct(r.prob[2])) +
            bar('Change from 2.6', sg(100 * (r.prob[2] - prior[2])) + ' pp') +
            (O.vote(prior) !== O.vote(r.prob)
              ? hint(
                  'Sensitive forecast. The leading category changes from ' +
                    labels[O.vote(prior)] +
                    ' to ' +
                    labels[O.vote(r.prob)] +
                    '.',
                )
              : '') +
            (sea
              ? bar('Sea temperatures · ' + date(issue - 1), 'ERSST v5') +
                bar('Arabian Sea / Bay of Bengal', fmt(sea[0]) + ' / ' + fmt(sea[1]) + ' °C') +
                bar('Indian Ocean mean', fmt(sea[2]) + ' °C') +
                bar('West minus east', sg(sea[3], 2) + ' °C')
              : hint('Monthly ERSST unavailable. No sea-temperature correction.')) +
            (areas
              ? bar('NMME · Arabian Sea', sg(areas[0]) + ' mm') +
                bar('NMME · Bay of Bengal', sg(areas[1]) + ' mm')
              : hint('Regional NMME fields unavailable. No basin correction.')) +
            hint(
              'The two rainfall departures describe the wider region. They do not locate an individual low. Satellite checks appear only in Review.',
            );
        }
        head +=
          '<details><summary>What shapes this outlook?</summary>' +
          bar('Seasonal history · above', pct(row.shift[2])) +
          (row.region ? bar('Regional decade · above', pct(row.region[2])) : '') +
          (row.mlShare > 0.001
            ? bar('CatBoost + logistic · above', pct(row.machine[2])) +
              bar('Classifier share before NOAA', pct(row.mlShare))
            : '') +
          hint(
            'Each line is a separate estimate of the chance of above-normal precipitation. They share inputs. Seasonal weights vary with forecast lead. Reference thresholds stay fixed.',
          ) +
          '</details>';
      } else {
        head += hint(
          'TMD combines the three monthly outlooks by reweighting complete three-month sequences from earlier years. ' +
            inc +
            ' of 3 months use NOAA guidance.',
        );
      }
      return card(
        'Rainfall evidence',
        tag(len === 1 ? 'Monthly probabilities' : 'Three-month probabilities') + head,
      );
    }
    function scenarioText(o) {
      if (p.world)
        return 'Check ensemble departures for this location. The Pakistan point model is unavailable here.';
      return o.f.r === 'Winter'
        ? 'A trough extending far enough south to tap Arabian Sea moisture could raise rainfall. A northern track or dry low levels could reduce it. Local mountain exposure matters.'
        : o.f.r === 'Monsoon'
          ? 'A westward-moving low and sustained moisture convergence could raise rainfall. A displaced monsoon trough or a prolonged break could reduce it.'
          : 'A moist lower atmosphere and a passing trough could increase rain. Stable air or a weak moisture supply could limit showers.';
    }
    function twins(o) {
      if (!o.f.ready)
        return card('Historical analogues', hint('Missing climate inputs prevent a reliable comparison.'));
      return card(
        'Historical analogues',
        line('Year', 'Similarity', 'Total mm', 'Mean °C') +
          o.f.rows
            .slice(0, 5)
            .map((q, j) => line(q.year, pct(Math.exp(-q.d)), fmt(o.rain.ys[j]), fmt(o.temp.ys[j])))
            .join('') +
          hint(
            'Similarity falls with the standardised distance between four historical drivers. It is not a probability of the same outcome.',
          ) +
          '<details><summary>How those years unfolded</summary>' +
          o.f.rows
            .slice(0, 5)
            .map((q) =>
              bar(
                String(q.year),
                'Wet week ' +
                  windowDate(p.onset[q.year - 1981]?.[0]) +
                  ' · ' +
                  climate.tracks.WD[q.t] +
                  ' WD tracks',
              ),
            )
            .join('') +
          hint('First qualifying summer wet week at this point and WD corridor counts for the start month.') +
          '</details>',
      );
    }
    const windowDate = (n) =>
      ok(n)
        ? new Date(Date.UTC(2001, 5, 1 + n)).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            timeZone: 'UTC',
          })
        : '—';
    function charts(o) {
      const opts = [
        ['p', 'Precipitation · monthly totals'],
        ['t', 'Mean temperature'],
        ['pa', 'Precipitation departures'],
        ['ta', 'Temperature departures'],
        ['model', 'Model comparison · rain'],
        ['mjo', 'MJO trajectory'],
        ['sst', 'Sea surface temperature map'],
      ];
      if (!p.world)
        opts.push(
          ['history', 'Historical precipitation'],
          ['temp', 'Historical temperature'],
          ['sat', 'ERA5 and satellite blend'],
          ['wd', 'WD track days'],
          ['low', 'Monsoon low days'],
          ['wet', 'Wet days'],
          ['snow', 'Snowfall'],
          ['wind', 'Maximum daily wind'],
        );
      for (const k of Object.keys(climate.indices)) opts.push(['i' + k, names[k]]);
      let a = plan.map((z) => mo[z.m].slice(0, 3)),
        b = [],
        u = '',
        note = '',
        xTitle = '',
        lines = false;
      const pickMenu = menu('sChart', opts, chart, 'Choose a chart');
      if (chart === 'mjo') return card('', pickMenu + mjoDiagram());
      if (chart === 'sst') return card('', pickMenu + seaMap());
      const series = (name, v, c) => b.push({ name, v, c });
      if (['p', 't', 'pa', 'ta'].includes(chart)) {
        const rain = chart[0] === 'p',
          k = rain ? 'rain' : 'temp';
        u = rain ? ' mm' : '°C';
        series(
          chart.length === 1 ? 'Estimate or reference' : 'Departure',
          plan.map((z) => z[k].value - (chart.length > 1 ? z[k].norm : 0)),
          rain ? colors[1] : colors[2],
        );
        if (chart.length === 1)
          series(
            'Normal',
            plan.map((z) => z[k].norm),
            colors[0],
          );
        note = 'Each column starts in the month shown. Tap a column to inspect the values.';
        xTitle = 'Period starting ';
        lines = !rain;
      } else if (chart === 'model') {
        if (len === 3)
          return card('', pickMenu + hint('Select monthly mode to compare same-month departures.'));
        series(
          'TMD',
          plan.map((x) => (x.rain.enabled ? x.rain.value - x.rain.norm : null)),
          colors[0],
        );
        for (const [i, k] of ['ECMWF', 'CFSv2', 'NMME'].entries())
          series(
            k,
            plan.map((x) => dataFor(k, x)),
            [colors[1], colors[2], '#df8cdc'][i],
          );
        note = 'Monthly departures from each system’s own climate. Empty space means no estimate.';
        u = ' mm';
        xTitle = 'Period starting ';
        lines = true;
      } else if (chart.startsWith('i')) {
        const k = chart.slice(1),
          v = climate.indices[k];
        let end = Math.min(issue - 1, v.length - 1);
        while (end >= 0 && !ok(v[end])) end--;
        a = Array.from({ length: 12 }, (_, i) => date(end - 11 + i));
        u = unit(k);
        series(names[k], v.slice(end - 11, end + 1), colors[0]);
        lines = true;
        note =
          'Observed or reanalysed series through ' +
          date(end) +
          '. No future index values are inferred. ' +
          (k === 'HeatContent'
            ? 'Quarterly 0–700 m content carried forward for two months.'
            : k === 'NorthOLR'
              ? 'Filtered convection proxy, not an official BSISO index.'
              : '');
      } else {
        const temp = chart === 'temp',
          k = temp ? 't' : ['sat', 'history'].includes(chart) ? 'p' : chart;
        const arr = (k) => p.history[k].filter((v, i) => i % 12 === o.m);
        a = arr(k).map((_, i) => String(1981 + i));
        u = temp ? '°C' : k === 'p' ? ' mm' : k === 'wind' ? ' km/h' : k === 'snow' ? ' cm' : ' days';
        series('ERA5' + (k === 'wd' || k === 'low' ? ' tracks' : ''), arr(k), colors[1]);
        lines = true;
        if (chart === 'sat') {
          series('GPCP', arr('gpcp'), colors[2]);
          if (p.site === 0) series('CHIRPS', arr('chirps'), colors[0]);
        }
        note =
          mo[o.m] +
          ' only · 1981–2024. ' +
          (chart === 'sat'
            ? 'GPCP combines satellite and gauge data over a 2.5° cell. The series sample different areas.'
            : 'Past values, not predictions.');
      }
      const j = pick < 0 || pick >= a.length ? (xTitle ? focus : a.length - 1) : pick;
      let g = card(
        '',
        pickMenu +
          plot(a, b, j, lines) +
          '<div class="legend">' +
          b
            .map((v) => '<span><i class="key" style="background:' + v.c + '"></i>' + v.name + '</span>')
            .join('') +
          '<h3>' +
          xTitle +
          (xTitle ? date(plan[j].t) : a[j]) +
          '</h3>' +
          b.map((s) => bar(s.name, val(s.v[j], u, 2))).join('') +
          hint(note),
      );
      if (o.len === 1) g += weeks();
      return g;
    }
    function plot(a, b, j, lines) {
      const values = b.flatMap((x) => x.v).filter(ok);
      if (!values.length) return hint('No chart values available yet.');
      let low = Math.min(...values, 0),
        hi = Math.max(...values, 0);
      if (low === hi) hi++;
      if (lines && Math.min(...values) > 0)
        low = Math.max(0, Math.min(...values) - Math.max((hi - Math.min(...values)) * 0.1, 0.1));
      const y = (v) => 16 + (162 * (hi - v)) / (hi - low),
        w = 300 / a.length,
        x = (i) => 46 + (i + 0.5) * w;
      let g =
        '<svg class="plot" viewBox="0 0 352 208" role="img" aria-label="Interactive series"><rect x="' +
        (x(j) - w / 2) +
        '" width="' +
        w +
        '" y="7" height="181" rx="3" fill="var(--accent)" opacity=".12"/>';
      for (let i = 0; i < 5; i++) {
        let v = low + ((hi - low) * i) / 4;
        g +=
          '<path d="M46 ' +
          y(v) +
          'H346" stroke="var(--line)"/><text x="41" y="' +
          (y(v) + 4) +
          '" text-anchor="end" font-size="10" fill="var(--muted)">' +
          fmt(v, hi - low < 3 ? 2 : 1) +
          '</text>';
      }
      for (const [n, s] of b.entries()) {
        s.v.forEach((v, i) => {
          if (!ok(v)) return;
          if (lines) {
            if (i > 0 && ok(s.v[i - 1]))
              g +=
                '<path d="M' +
                x(i - 1) +
                ' ' +
                y(s.v[i - 1]) +
                'L' +
                x(i) +
                ' ' +
                y(v) +
                '" fill="none" stroke="' +
                s.c +
                '" stroke-width="1.9"/>';
            g +=
              '<circle cx="' +
              x(i) +
              '" cy="' +
              y(v) +
              '" r="' +
              (j === i ? 4 : 2.2) +
              '" fill="' +
              s.c +
              '"/>';
          } else
            g +=
              '<rect x="' +
              (x(i) - w * 0.36 + (n * w * 0.72) / b.length) +
              '" y="' +
              Math.min(y(v), y(0)) +
              '" width="' +
              (w * 0.67) / b.length +
              '" height="' +
              Math.max(1, Math.abs(y(v) - y(0))) +
              '" fill="' +
              s.c +
              '" rx="2"/>';
        });
      }
      a.forEach((v, i) => {
        if (i % Math.ceil(a.length / 6) === 0)
          g +=
            '<text x="' +
            x(i) +
            '" y="201" text-anchor="middle" fill="var(--muted)" font-size="10">' +
            v.slice(0, 4) +
            '</text>';
        g +=
          '<rect x="' +
          (x(i) - w / 2) +
          '" y="0" height="208" width="' +
          w +
          '" fill="transparent" data-pick="' +
          i +
          '"/>';
      });
      return (
        g +
        '</svg><input type="range" min="0" max="' +
        (a.length - 1) +
        '" step="1" value="' +
        j +
        '" aria-label="Inspect value" id="sPick" style="height:20px;accent-color:var(--accent);margin:0;padding:0">'
      );
    }
    function nextMonth() {
      if (p.world) return '';
      const observed = new Date(Date.parse(period()) - 3 * 86400000).toISOString().slice(0, 10);
      const phase = climate.mjo.find((x) => x[0] === observed)?.[3];
      const i = points.indexOf(p);
      const estimates = weekly.map((q) => {
        const [base, allowed, probs, score] = q[i][issue % 12],
          use = ok(phase) && allowed;
        return { base, score, use, prob: use ? probs[phase] : base };
      });
      const d = estimates[4];
      return card(
        'Next 30 days',
        tag('TMD · ' + period() + ' PKT') +
          '<div class="metric30"><small>At least 10 mm in the next 30 days</small><h2 class="blue">' +
          pct(d.prob) +
          '</h2></div>' +
          bar('Method', d.use ? 'RMM analogue' : 'Historical rate') +
          bar('Observed phase · ' + observed, ok(phase) ? phase || 'Weak' : 'Missing') +
          bar('1981–2010 frequency', pct(d.base)) +
          bar('2021–24 Brier skill', fmt(d.score, 3)) +
          '<h3>At least 1 mm in a week</h3>' +
          line('Days', 'Chance', 'Base', 'Method') +
          estimates
            .slice(0, 4)
            .map((x, j) =>
              line(j * 7 + 1 + '–' + (j * 7 + 7), pct(x.prob), pct(x.base), x.use ? 'RMM' : 'Base'),
            )
            .join('') +
          hint(
            'Uses the phase three days before issue. TMD adjusts the local frequency only where validation supports it. Days overlap across past issues, so these are experimental odds. One wet week does not guarantee another.',
          ),
      );
    }
    function weeks() {
      const w = ec?.data.weekly;
      if (!w) return card('Weekly comparison', hint('ECMWF weekly guidance unavailable. Refresh to retry.'));
      let rows = '';
      w.time.forEach((day, i) => {
        const delta = (Date.parse(day) - Date.parse(period())) / 86400000;
        if (delta >= 30 || delta < -6 || !ok(w.precipitation_anomaly[i])) return;
        rows += line(
          new Date(day).toLocaleDateString('en-GB', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
          sg(w.precipitation_anomaly[i]),
          sg(w.temperature_2m_anomaly[i]),
          w.precipitation_anomaly[i] > 0 ? 'Wetter' : w.precipitation_anomaly[i] < 0 ? 'Drier' : 'Neutral',
        );
      });
      return card(
        'Weekly comparison',
        line('From', 'Δ mm', 'Δ °C', 'Signal') +
          rows +
          hint(
            'ECMWF EC46 · calendar weeks intersecting the next 30 days. Values are anomalies from the model climate. First and last weeks can extend outside the window.',
          ),
      );
    }
    function mjoDiagram() {
      const m = anchor(),
        a = climate.mjo.filter((x) => x[0] <= period()).slice(-30),
        scale = 121 / Math.max(3, ...a.flatMap((r) => [Math.abs(r[1]), Math.abs(r[2])]));
      let g = '<svg class="plot bigmap" viewBox="-156 -152 312 304">';
      for (let i = 0; i < 8; i++) {
        const w = (Math.PI * i) / 4,
          b = w + Math.PI / 8;
        g +=
          '<path d="M0 0L' +
          132 * Math.cos(w) +
          ' ' +
          132 * Math.sin(w) +
          '" stroke="var(--line)"/><text x="' +
          137 * Math.cos(b) +
          '" y="' +
          (137 * Math.sin(b) + 5) +
          '" font-size="14" text-anchor="middle" fill="var(--muted)">' +
          [5, 4, 3, 2, 1, 8, 7, 6][i] +
          '</text>';
      }
      const pt = (v) => [scale * v[1], -scale * v[2]];
      g += '<circle r="' + scale + '" fill="var(--solid)" stroke="var(--muted)" stroke-dasharray="3 3"/>';
      a.forEach((v, i) => {
        const [x, y] = pt(v),
          c = i === a.length - 1 ? 'var(--sand)' : 'var(--accent)';
        if (i && Date.parse(v[0]) - Date.parse(a[i - 1][0]) === 86400000)
          g +=
            '<path d="M' +
            pt(a[i - 1]).join(' ') +
            'L' +
            x +
            ' ' +
            y +
            '" stroke="' +
            c +
            '" opacity="' +
            (0.18 + i / 36) +
            '" stroke-width="2"/>';
        g +=
          '<circle cx="' + x + '" cy="' + y + '" fill="' + c + '" r="' + (i === a.length - 1 ? 5 : 2) + '"/>';
      });
      return (
        g +
        '</svg>' +
        bar('Latest observation', m?.[0] || 'Missing') +
        bar('RMM phase', !m ? '—' : m[3] ? 'Phase ' + m[3] : 'Weak') +
        bar('Amplitude', fmt(m?.[4], 2)) +
        hint(
          'Bureau of Meteorology · last 30 observations. Gold marks the latest point. Within the unit circle the phase is weak. Horizontal RMM1, vertical RMM2. No projected phase.',
        )
      );
    }
    let sea = -1;
    function seaMap() {
      const n = sea < 0 ? oceans.length - 1 : sea,
        tile = oceans[n];
      let g = '<svg class="plot bigmap" viewBox="0 0 342 252">';
      tile.v.forEach((row, i) =>
        row.forEach((v, j) => {
          if (ok(v))
            g +=
              '<rect x="' +
              j * 9 +
              '" y="' +
              i * 9 +
              '" width="9.2" height="9.2" fill="' +
              (v >= 0 ? '#ff994c' : '#369eff') +
              '" opacity="' +
              (0.12 + 0.86 * Math.min(1, Math.abs(v) / 2)) +
              '"/>';
        }),
      );
      for (const [x, y, text] of [
        [75, 45, 'Iran'],
        [144, 67, 'Pakistan'],
        [196, 104, 'India'],
        [81, 137, 'Arabian Sea'],
        [251, 123, 'Bay of Bengal'],
        [139, 216, 'Indian Ocean'],
      ])
        g +=
          '<text text-anchor="middle" font-size="10" x="' +
          x +
          '" y="' +
          y +
          '" fill="var(--ink)">' +
          text +
          '</text>';
      return (
        '<h3>Sea surface temperature</h3>' +
        g +
        '</svg><div class="cap"><b class="blue">−2°C or less</b><span>0</span><b class="gold">+2°C or more</b></div><input aria-label="SST month" id="sea" type="range" value="' +
        n +
        '" min="0" max="' +
        (oceans.length - 1) +
        '">' +
        bar('Observation', date(O.index(tile.date))) +
        hint(
          'NOAA ERSST v5 · 2° monthly departures from 1981–2010. Blank cells are land or missing. This is a dated archive, not a future SST simulation.',
        )
      );
    }
    function factors(o) {
      let body = '';
      if (!p.world) {
        const impact = o.rain.impacts;
        body = card(
          'Climate drivers',
          impact
            .map((v) =>
              bar(
                names[v.k],
                fmt(v.raw, 2) +
                  unit(v.k) +
                  ' · ' +
                  (Math.abs(v.effect) < 0.065 ? 'Mixed' : v.effect > 0 ? 'Wet link' : 'Dry link'),
              ),
            )
            .join('') +
            hint(
              'Links compare the current driver with historical precipitation classes at this point, month and lead. Factors overlap and do not establish cause. ' +
                (o.rain.enabled
                  ? 'Seasonal ensemble active. These historical links are context only.'
                  : 'Diagnostic only. No adjustment.'),
            ) +
            hint(
              'Niño and AO use ' +
                date(issue - 1) +
                '. The rainfall model uses delayed IOD and North Atlantic indices from ' +
                date(issue - 8) +
                ' to allow for reporting lag. Only the rows above were available.',
            ),
        );
      }
      body += card('Madden–Julian Oscillation', mjoDiagram());
      if (!p.world) {
        const v = p.phases[lag][o.m][phase],
          ch = phase ? 'Phase ' + phase : 'Weak RMM';
        body += card(
          'Phase research · ' + mo[o.m],
          '<p>Compare historical days that began in this phase. The next week may fall in a different month.</p>' +
            menu(
              'phase',
              Array.from({ length: 9 }, (_, i) => [i, i ? 'Phase ' + i : 'Weak RMM']),
              phase,
              'RMM phase',
            ) +
            strip('lag', ['Same day', 'Days 1–7', '8–14', '15–21', '22–28'], lag) +
            tag(ch + ' · ' + v[0] + ' dates in ' + v[1] + ' years') +
            bar('Wet-day share', pct(v[2])) +
            bar('All starting phases', pct(v[3])) +
            bar('WD within 650 km', pct(v[4])) +
            bar('Monsoon low within 400 km', pct(v[5])) +
            bar('Wet · 1981–2010', pct(v[6])) +
            bar('Wet · 2011–24', pct(v[7])) +
            hint(
              'ERA5 ≥1 mm per day. Windows overlap and years can be sparse. These frequencies never set the monthly forecast. A track nearby does not confirm local rain.',
            ),
        );
      }
      return (
        body +
        card(
          'Index archive',
          Object.entries(climate.indices)
            .map(([k, a]) => {
              let j = Math.min(issue - 1, a.length - 1);
              while (j >= 0 && !ok(a[j])) j--;
              return (
                '<button class="lr" style="width:100%;text-align:left" data-index="' +
                k +
                '"><span>' +
                names[k] +
                '<small>' +
                date(j) +
                '</small></span><b>' +
                fmt(a[j], 2) +
                unit(k) +
                ' ›</b></button>'
              );
            })
            .join('') +
            hint(
              'Tap a series for its history. Pressure and circulation sectors are regional averages or proxies. Older observations are retained with dates.',
            ),
        )
      );
    }
    const layers = [
      ['p', 'Rainfall departure · mm'],
      ['t', 'Temperature departure · °C'],
      ['wet', 'Wet days'],
      ['wd', 'Nearby WD days'],
      ['low', 'Nearby monsoon low days'],
      ['floodrain', 'Heavy precipitation frequency'],
      ['sst', 'Sea surface anomalies'],
    ];
    function pakistan(o) {
      const m = o.m,
        scale = layer === 'p' ? 20 : layer === 't' ? 1 : layer === 'floodrain' ? 1 : 10;
      const x = (v) => (v - 60) * 18,
        y = (v) => (38 - v) * 21;
      let g =
        '<svg class="plot bigmap" viewBox="0 0 336 320" xmlns="http://www.w3.org/2000/svg"><rect width="336" height="320" fill="#0b2132"/>';
      for (let a = 62; a <= 78; a += 4) g += '<path d="M' + x(a) + ' 0v320" stroke="#183447"/>';
      for (let a = 24; a <= 38; a += 4) g += '<path d="M0 ' + y(a) + 'h336" stroke="#183447"/>';
      for (const [j, lines] of outline.entries()) {
        if (j === 3) continue;
        for (const coords of lines)
          g +=
            '<polyline fill="none" stroke="' +
            ['#a6bfd1', '#426877', '#eebb71'][j] +
            '" stroke-width="' +
            (j === 1 ? 0.7 : 1.1) +
            '" ' +
            (j === 2 ? 'stroke-dasharray="3 3"' : '') +
            ' points="' +
            coords.map((v, i) => (i % 2 ? y(v) : x(v)).toFixed(1)).join(' ') +
            '"/>';
      }
      for (const [a, b, txt] of [
        [62, 36, 'AFGHANISTAN'],
        [61, 30.4, 'IRAN'],
        [62, 27.4, 'Balochistan'],
        [73, 28, 'INDIA'],
        [64, 23.7, 'ARABIAN SEA'],
        [70, 36.8, 'KP'],
        [72.2, 30, 'Punjab'],
        [67.2, 26.9, 'Sindh'],
      ])
        g += '<text x="' + x(a) + '" y="' + y(b) + '" font-size="9" fill="#a3bccb">' + txt + '</text>';
      for (const site of points) {
        const a = x(site.lon),
          b = y(site.lat);
        const r = Rainfall.predict(site, o.f, o.lead ? skill.gates : null, skill.runtime),
          u = layer === 't' ? O.predict(site, o.f, 't', o.lead ? skill.gates : null) : r;
        const basic = ['p', 't'].includes(layer),
          v = basic ? u.value - u.norm : O.risk(site, o.f, r, layer).value;
        const c =
          basic && !u.enabled
            ? '#647c8a'
            : v <= -scale * 0.5
              ? '#bd7438'
              : v < -0.05
                ? '#f6cf95'
                : v < 0.05
                  ? '#89a4ad'
                  : v < scale * 0.5
                    ? '#6ac7ce'
                    : '#339efa';
        g +=
          '<g data-site="' +
          site.site +
          '"><circle cx="' +
          a +
          '" cy="' +
          b +
          '" r="' +
          (p === site ? 8 : 5.8) +
          '" stroke="' +
          (p === site ? '#ffffff' : '#081821') +
          '" stroke-width="2" fill="' +
          c +
          '"/><circle cx="' +
          a +
          '" cy="' +
          b +
          '" r="9" fill="transparent"/></g>';
        if (site === p)
          g +=
            '<text x="' +
            (a > 178 ? a - 11 : a + 11) +
            '" y="' +
            (b - 6) +
            '" text-anchor="' +
            (a > 178 ? 'end' : 'start') +
            '" fill="white" font-size="11" stroke="#07131f" stroke-width="3" paint-order="stroke">' +
            E(site.name.split(' ·')[0]) +
            '</text>';
      }
      return g + '</svg>';
    }
    function maps(o) {
      const choice = menu('sLayer', layers, layer, 'Map layer');
      if (layer === 'sst') return card('', choice + seaMap());
      const basic = ['p', 't'].includes(layer),
        show = basic || o.len === 1;
      let v = layer === 't' ? o.temp : o.rain;
      const detail = p.world
        ? 'Select a point to inspect its outlook.'
        : basic
          ? v.enabled
            ? sg(v.value - v.norm, 2) + (layer === 'p' ? ' mm' : '°C')
            : 'Reference only'
          : layer === 'floodrain'
            ? pct(O.risk(p, o.f, o.rain, layer).value)
            : fmt(O.risk(p, o.f, o.rain, layer).value) + ' days';
      return (
        card(
          '',
          choice +
            (show
              ? pakistan(o) +
                '<div class="mapscale"></div><div class="cap">' +
                (basic
                  ? '<span>Lower</span><span>Reference</span><span>Higher</span>'
                  : '<span>0</span><span>Low</span><span>' +
                    (layer === 'floodrain' ? '≥50%' : '≥5 days') +
                    '</span>') +
                '</div>' +
                bar(p.world ? 'Pakistan' : title(), detail) +
                hint(
                  'Tap a marker. Only the seasonal point changes. Grey markers show little change or a reference. No spatial interpolation. Dashed borders are disputed or approximate. Natural Earth.',
                )
              : hint('Select monthly mode for activity layers.')),
        ) +
        (!basic
          ? hint(
              'Experimental activity estimates use the outlook’s rainfall classes or historical rates and have no separate forecast skill test.',
            )
          : '')
      );
    }
    function systems(o) {
      if (p.world)
        return card(
          'Weather systems',
          hint(
            'WD, monsoon and hazard history cover Pakistan research points. Select one above or open the live regional tracker.',
          ) + btn('systems', 'Live weather systems'),
        );
      const { rain: r, m, f } = o;
      const w = (k) => O.risk(p, f, r, k).value;
      const count = (k) => O.avg(climate.tracks[k].filter((v, i) => i % 12 === m));
      const windows = (i) => {
        const arr = p.onset.map((o) => o[i]).filter(ok);
        return arr.length < 8
          ? 'Sparse record'
          : windowDate(Math.round(O.quant(arr, 0.25))) + ' – ' + windowDate(Math.round(O.quant(arr, 0.75)));
      };
      const frequency = (key, count) => {
        const series = p.history[key];
        const weights = r.curve || Array.from({ length: 30 }, () => 1 / 30);
        return pct(O.sum(weights.map((w, i) => (series[m + 12 * i] >= count ? w : 0))));
      };
      const row = (t, k, days = true) => bar(t, days ? fmt(w(k)) + ' days' : pct(w(k)));
      return (
        (len === 3
          ? '<div class="notice">Activity and hazard details refer to the first month. Switch to monthly mode.</div>'
          : '') +
        (len === 1
          ? card(
              'Rainfall pattern',
              tag(mo[m] + ' · ' + (r.enabled ? 'Weighted history' : 'Climate reference')) +
                bar('At least one wet day', frequency('wet', 1)) +
                bar('Two or more wet days in a row', frequency('spell', 2)) +
                bar('At least one 25 mm day', frequency('peak', 25)) +
                bar('At least one 50 mm day', frequency('peak', 50)) +
                hint(
                  'These frequencies use the same historical months as the rainfall estimate. A wet day means 1 mm or more. Timing within the month remains uncertain.',
                ),
            )
          : '') +
        card(
          'Western disturbances',
          tag(mo[m] + ' · ' + (r.enabled && len === 1 ? 'Weighted history' : 'Climate context')) +
            (len === 1 ? row('WD within 650 km', 'wd') : '') +
            bar('Tracks in corridor', fmt(count('WD'))) +
            bar('Northern / southern', fmt(count('North')) + ' / ' + fmt(count('South'))) +
            bar(
              'Weak / moderate / strong',
              fmt(count('Weak')) + ' / ' + fmt(count('Medium')) + ' / ' + fmt(count('Strong')),
            ) +
            (len === 1 ? bar('Local snowfall', val(w('snow'), ' cm')) : '') +
            hint(
              'Corridor means for 1981–2024. Tracks can cross 30°N and count on both sides. Strength uses thirds of track peak vorticity, not local storm severity.',
            ),
        ) +
        card(
          'Monsoon',
          bar('First wet week', windows(0)) +
            bar('Last wet week', windows(1)) +
            hint(
              'Middle half of ' +
                p.onset.filter((v) => ok(v[0])).length +
                ' summers with ≥10 mm on ≥2 wet days in a seven-day window during June–September. Dates mark week ends, not official onset or withdrawal.',
            ) +
            (len === 1
              ? row('Monsoon low within 400 km', 'low') +
                row('WD and low together', 'dual') +
                row('Longest wet spell', 'spell') +
                row('Longest dry spell', 'dry') +
                row('Total wet days', 'wet')
              : '') +
            bar('Bay / Arabian sector tracks', fmt(count('Bay')) + ' / ' + fmt(count('Arabia'))) +
            hint(
              'Basin counts are historical monthly means from the low-pressure catalogue. A wet day has at least 1 mm.',
            ),
        ) +
        (len === 1
          ? card(
              'Extreme weather context',
              tag(r.enabled ? 'Class-weighted frequencies' : '1981–2010 frequencies') +
                row('Hot spell · 3 days', 'hot', false) +
                row('Cold spell · 3 days', 'cold', false) +
                row('Under half normal rain', 'deficit', false) +
                row('Wind ≥40 km/h', 'gusty', false) +
                row('Tropical track within 400 km', 'tc') +
                hint(
                  'Temperature spells exceed local daily 90th or fall below 10th percentiles for this month. Strong winds can raise dust on dry surfaces. These proxies cannot confirm dust storms, floods, drought, landfall or official heatwave criteria. The archive checks selected rain and track indicators. These are not official hazard probabilities.',
                ),
            )
          : '') +
        '<div class="sactions">' +
        btn('systems', 'Live system tracks') +
        btn('storm', 'Storm tracker') +
        '</div>'
      );
    }
    const modelsAt = (o) => ['ECMWF', 'CFSv2', 'NMME'].map((k) => [k, dataFor(k, o), dataFor(k, o, 'tmp2m')]);
    function comparison(o) {
      if (chart === 'weekly')
        return (
          nextMonth() +
          weeks() +
          card(
            'Other horizons',
            '<div class="sactions">' +
              btn('short', '24 hours') +
              btn('daily', '14 days') +
              btn('monthly', '12 months') +
              '</div>',
          )
        );
      const values = modelsAt(o);
      let txt = card(
        'Model comparison',
        tag(label(o)) +
          (len === 1
            ? line('Source', 'Δ mm', 'Δ °C', 'Signal') +
              [
                [
                  'TMD',
                  o.rain.enabled ? o.rain.value - o.rain.norm : null,
                  o.temp.enabled ? o.temp.value - o.temp.norm : null,
                ],
                ...values,
              ]
                .map(([k, w, t]) =>
                  line(
                    k,
                    sg(w),
                    sg(t),
                    !ok(w) ? '—' : Math.abs(w) < 0.5 ? 'Small' : w > 0 ? 'Wetter' : 'Drier',
                  ),
                )
                .join('') +
              hint(
                'Monthly departures from each model’s own baseline. Small means under 0.5 mm. NMME includes CFSv2. These are not independent votes. The UK Met Office series is unavailable.',
              ) +
              hint(
                'CPC issue ' +
                  date(issue) +
                  ' · ' +
                  (ec
                    ? 'ECMWF via Open-Meteo retrieved ' +
                      new Date(ec.time).toISOString().slice(0, 10) +
                      (ec.stale ? ' (cached)' : '')
                    : 'No current ECMWF data.'),
              ) +
              '<div class="sactions">' +
              btn('cpc', 'Load NOAA grids') +
              btn('update', 'Refresh indices') +
              '</div>' +
              hint(
                'NMME rain can load from day 8. The monsoon trial also requests CFSv2 rain for the next month. All four NOAA grids use about 11 MB. Dashes indicate unavailable or withheld data.',
              )
            : 'External comparisons are monthly. Select monthly mode.'),
      );
      if (!p.world) {
        const compare = (k) => skill.score['vs/' + k + '/' + region()];
        txt += card(
          'Archived model comparison',
          tag('2021–24 · ' + ['Sindh', 'Punjab', 'KP', 'Balochistan'][region()]) +
            line('Method', 'Cases', 'MAE mm', 'Hits') +
            ['TMD', 'CFSv2', 'NMME', 'Normal']
              .map((k) => {
                const v = compare(k);
                return v ? line(k, v.n, fmt(v.mae), pct(v.hit / v.n)) : '';
              })
              .join('') +
            hint(
              'Lead 1–8 months. Same target months and points. CFSv2 and NMME monthly anomalies are added to the ERA5 normal, floored at zero. Hits use amount categories for all four methods. Initialisation days differ. Lower mean absolute error is better. Repeated leads share outcomes.',
            ),
        );
      }
      return (
        txt +
        weeks() +
        card(
          'Forecast modes',
          bar('Nowcast · 0–2 h', btn('storm', 'Tracker')) +
            bar('Short range · 24 h', btn('short', 'TJ Rain 5.6')) +
            bar('Daily · 7–14 days', btn('daily', 'Daily')) +
            bar('Extended · 30 days', btn('week', 'Weeks')) +
            bar('Monthly · 12 months', btn('monthly', 'Months')) +
            bar('Seasonal · 3-month totals', btn('quarter', 'Seasons')) +
            hint(
              'The original tracker stops at two hours. Weather systems show model guidance through 72 hours.',
            ),
        )
      );
    }
    function logView(o) {
      const rows = history
        .slice()
        .reverse()
        .map((r) => ({ ...r, z: r.items.find((x) => x.date === o.date) }))
        .filter((r) => r.z);
      const previous = rows.find((r) => r.z.lead !== o.lead || Math.abs(r.z.p - o.rain.value) > 0.05);
      let changes = previous
        ? 'Compared with ' +
          previous.day +
          ', the precipitation estimate changed by ' +
          sg(o.rain.value - previous.z.p) +
          ' mm. ' +
          (previous.z.lead !== o.lead
            ? 'Lead and predictor month changed.'
            : 'Updated driver data or availability changed the estimate.')
        : 'No earlier change recorded for this target.';
      if (previous && history.length) {
        const latest = history.at(-1),
          diff = Object.keys(latest.drivers).filter((k) => latest.drivers[k] !== previous.drivers[k]);
        if (diff.length)
          changes +=
            ' ' +
            diff
              .map((k) => names[k] + ' ' + fmt(previous.drivers[k], 2) + ' → ' + fmt(latest.drivers[k], 2))
              .join(' · ') +
            '.';
        if (previous.z.active !== o.rain.enabled)
          changes +=
            ' The validation rule switched to ' +
            (o.rain.enabled ? 'an adjusted estimate.' : 'historical rates.');
      }
      if (len !== 1)
        changes = 'The log stores individual months. Switch to monthly mode to compare revisions.';
      const records = history.flatMap((r) => r.items.filter((x) => x.actual && x.lead > 0));
      return card(
        'Forecast change tracker',
        tag(label(o)) +
          '<p>' +
          changes +
          '</p>' +
          line('Issued', 'Total mm', 'Mean °C', 'Verified') +
          rows
            .slice(0, 10)
            .map((r) =>
              line(
                r.day.slice(2),
                fmt(r.z.p),
                fmt(r.z.t),
                r.z.actual ? val(r.z.actual[0], ' mm') : 'Pending',
              ),
            )
            .join('') +
          hint(
            'On this device · forecasts issued while the tab is open. The archive uses complete ERA5 months after a ten-day delay. It is checked when you return.',
          ) +
          '<details><summary>Verified monthly forecasts · ' +
          records.length +
          '</summary>' +
          ['TMD', 'ECMWF', 'CFSv2', 'NMME']
            .map((k) => {
              const used = records.filter((x) => ok(x.forecasts[k]));
              return bar(
                k + ' · ' + used.length + ' cases',
                val(O.avg(used.map((x) => Math.abs(x.actual[0] - x.forecasts[k]))), ' mm MAE'),
              );
            })
            .join('') +
          hint(
            'Model counts can differ. Revisions share outcomes. ERA5 is a grid estimate. No local rain gauge is inferred.',
          ) +
          '</details>',
      );
    }
    function wetSignal(inspect) {
      const z = skill.wetStats?.[inspect];
      if (!z) return '';
      const ratio = (a, b) => (b ? pct(a / b) : '—');
      return (
        '<details><summary>How often was a wet call right?</summary>' +
        line('Gap', 'Calls', 'Correct', 'Precision') +
        z.map(([gap, n, h]) => line(gap, n, h, ratio(h, n))).join('') +
        hint(
          'The gap is the difference between the highest and next probability in percentage points. All wet calls count in the main score, including close calls. Smaller samples can be unstable.',
        ) +
        '</details>'
      );
    }
    function casePanel(o) {
      const rows = audit[p.site][o.m];
      return card(
        'Month by month',
        tag(E(p.name.split(' ·')[0]) + ' · ' + mo[o.m]) +
          line('Year', 'Grid mm', '2.6 hits', '2.7 hits') +
          rows.map(([year, total, old, now]) => line(year, fmt(total), old + '/11', now + '/11')).join('') +
          hint(
            'Each year shares one ERA5 grid outcome across eleven lead times. Open a year for wet days, peak rainfall and a wider satellite check.',
          ) +
          rows
            .map(
              ([year, total, old, now, wet, peak, associated, upper, wide, h1, h2]) =>
                '<details><summary>' +
                year +
                ' · ' +
                (upper ? 'Above normal' : 'Other category') +
                '</summary>' +
                bar('Wet days · ≥1 mm', wet) +
                bar('Largest day', fmt(peak) + ' mm') +
                bar('Main rain context', E(associated)) +
                bar('GPCP 2.5° class', ['Below', 'Near', 'Above'][wide]) +
                bar('Above-normal calls', h1 + ' → ' + h2) +
                hint(
                  'A nearby system on a rain day does not prove cause. The broad satellite and gauge blend can disagree with the local grid.',
                ) +
                '</details>',
            )
            .join(''),
      );
    }
    function labForecast(o) {
      if (p.world || len!==1 || o.lead!==1 || o.f.r!=='Monsoon') return '';
      const candidate=Monsoon28.predict(p,o.f,skill.gates,skill.runtime), c=candidate.comparison;
      if (!c || !candidate.signal[0].summer.sea) return card('Monsoon trial',
        hint('The main outlook is unchanged. The trial waits for the monthly ocean data and both NOAA rainfall grids. Try Models after the eighth of the issue month.'));
      const row=(name,prob,mm)=>line(name,categories[O.vote(prob)],pct(Math.max(...prob)),fmt(mm));
      return card('Monsoon trial',tag('One month ahead · '+label(o))+
        line('Model','Top class','Chance','mm')+row('Main',c.prob27,c.mm27)+row('Trial',candidate.prob,candidate.value)+
        hint('The main forecast keeps the 2.7 rule. The trial had lower category accuracy in 2025–26. The highest probability counts even for close calls.')+
        '<details><summary>What changed the trial?</summary>'+
        bar('CFSv2 · coastal waters',sg(c.coast)+' mm')+
        bar('NMME · Arabian Sea',sg(c.arabian)+' mm')+
        bar('NMME · plains, issue month',sg(c.plains)+' mm')+
        hint(c.blocked?'The three forecasts disagreed. No extra wet adjustment was applied.':
          'A capped adjustment changes the weight of wet and dry months. Each input is a forecast departure from the same issue. NMME includes CFSv2.')+
        line('Class','Below','Near','Above')+line('Main',...c.prob27.map(pct))+line('Trial',...candidate.prob.map(pct))+'</details>');
    }
    const categories=['Below','Near','Above'];
    function trialReview() {
      if (!trials?.length) return card('Monsoon comparison',hint('The local comparison file could not be read.'));
      const fresh=trials.filter(x=>x.set==='Held out'), dev=trials.filter(x=>x.set==='Development');
      const hits=(a,k,ref='obs')=>a.filter(x=>x['call'+k]===x[ref]).length;
      const row=(name,a,ref)=>line(name,hits(a,'27',ref),hits(a,'28',ref),a.length);
      const pairs=(rows,fn)=>['27','28'].map(k=>fn(rows,k)).join(' · ');
      const local=fresh.filter(r=>r.site===p.site), place=E(local[0].place);
      const tile=(k,title)=>'<div><small>'+title+'</small><b class="'+(k==='27'?'green':'blue')+'">'+
         pct(hits(fresh,k)/fresh.length)+'</b><small>'+hits(fresh,k)+' / '+fresh.length+' correct</small></div>';
      const eligible=(k)=>Math.ceil(fresh.length*.9)-hits(fresh,k);
      const details=a=>a.map(r=>'<details><summary>'+date(O.index(r.target))+' · '+E(r.result)+'</summary>'+
        bar('Main · 2.7',categories[r.call27]+' · '+fmt(r.mm27)+' mm')+
        bar('Trial · 2.8',categories[r.call28]+' · '+fmt(r.mm28)+' mm')+
        bar('ERA5 · scored',categories[r.obs]+' · '+fmt(r.observed_mm)+' mm')+
        bar('Near range',fmt(r.low,2)+' – '+fmt(r.high,2)+' mm')+
        bar('CHIRPS v3',categories[r.ch]+' · '+fmt(r.ch_mm)+' mm')+
        bar('GPCP',categories[r.gpcp]+' · '+fmt(r.gpcp_mm)+' mm')+
        bar('CFSv2 · coast',sg(r.coast)+' mm')+
        bar('NMME · sea / plains',sg(r.arabian)+' / '+sg(r.plains)+' mm')+'</details>').join('');
      return card('Next-month rainfall',tag('Held out · Jun–Sep 2025–26')+
        '<div class="smeter">'+tile('27','Main · 2.7')+tile('28','Trial · 2.8')+'</div>'+
        '<div class="labmeter" aria-hidden="true"><i style="width:'+100*hits(fresh,'27')/fresh.length+'%"></i><b></b></div>'+
        bar('90% target',Math.ceil(fresh.length*.9)+' hits needed')+hint('Main is '+eligible('27')+' hits short. The trial gained 9 and lost 16. TMD keeps the main forecast for outlooks, maps and exports.')+
        line('Correct','Main','Trial','Cases')+row(place,local)+row(E(local[0].region),fresh.filter(r=>r.region===local[0].region))+
        '<details><summary>Regions, years and rain categories</summary>'+
        line('Correct','Main','Trial','Cases')+
        ['Sindh','Punjab','KP','Balochistan'].map(k=>row(k,fresh.filter(x=>x.region===k))).join('')+
        [2025,2026].map(k=>row(k,fresh.filter(x=>x.target.startsWith(String(k))))).join('')+
        categories.map((k,i)=>row(k,fresh.filter(x=>x.obs===i))).join('')+
        bar('Mean error · mm',pairs(fresh,(a,k)=>fmt(O.avg(a.map(r=>Math.abs(r.observed_mm-r['mm'+k]))),2)))+
        bar('Brier score',pairs(fresh,(a,k)=>fmt(O.avg(a.map(r=>r['brier'+k])),4)))+
        bar('Opposite extremes',pairs(fresh,(a,k)=>a.filter(r=>Math.abs(r.obs-r['call'+k])===2).length))+
        hint('Main first, then trial. Lower is better for absolute error, Brier score and opposite extremes.')+'</details>'+
        '<details><summary>Satellite checks and development years</summary>'+line('Grid','Main','Trial','Cases')+
        row('ERA5',fresh)+row('CHIRPS',fresh,'ch')+row('GPCP',fresh,'gpcp')+
        hint('CHIRPS and GPCP combine satellite and station information. Each uses its own 1981–2010 thresholds. Neither selects the winning model.')+
        line('Earlier','Main','Trial','Cases')+row('2021–24',dev)+
        hint('The earlier years helped shape the trial. Held-out months used frozen predictions before scoring. Only eight target months cover the 144 newer cases. Nearby points can share storms. Inputs may have been revised.')+'</details>'+
        hint('Each location and month counts once. The highest probability wins among below, near and above normal. The issue is the preceding calendar month. These are retrospective tests.'),
        'heroS')+
        card(place+' · monthly results',tag('Main compared with trial')+details(local)+
        '<details><summary>2021–24 development cases</summary>'+details(dev.filter(r=>r.site===p.site))+'</details>');
    }
    function labLog() {
      const checked=labBatches.flatMap(b=>b.rows.filter(r=>ok(r.actual)));
      const score=(k,a)=>a.filter(x=>O.vote(x['prob'+k])===O.category(x.actual,x.cuts)).length;
      const h=(name,a)=>line(name,score('27',a),score('28',a),a.length);
      const due=labBatches.some(Lab.due);
      return card('Paired forecasts on this device',tag('Prospective · separate from replays')+
        (checked.length?line('Verified','Main','Trial','Cases')+h('All points',checked)+
          h(E(p.name.split(' ·')[0]),checked.filter(r=>r.site===p.site)):'')+
        (labBatches.length?labBatches.slice().reverse().map(b=>{
          const a=b.rows.filter(r=>ok(r.actual)), r=b.rows.find(x=>x.site===p.site);
          return '<details><summary>'+date(O.index(b.target))+' · '+a.length+' / 18 verified</summary>'+
            bar('First complete pair',b.day+' PKT')+h('Correct',a)+
            bar('Main at this point',categories[O.vote(r.prob27)]+' · '+fmt(r.mm27)+' mm')+
            bar('Trial at this point',categories[O.vote(r.prob28)]+' · '+fmt(r.mm28)+' mm')+
            bar('ERA5',val(r.actual,' mm'))+btn('pair-'+b.target,'Copy 18 rows as CSV')+'</details>';
        }).join(''):hint('No complete pairs saved yet. Open Seasonal in May–August when the NOAA grids are available, usually after the eighth.'))+
        hint('The first complete run for all 18 points is locked together. Revisions never replace it. Months without a full run are absent. Check a finished month after ten days. This requests ERA5 data for the fixed points from Open-Meteo.')+
        (due?btn('verifyLab',labBusy?'Checking…':'Check saved month','strong'):'')+
        '<small class="caption" id="labStatus" role="status">'+E(labNote)+'</small>');
    }
    function labStatus(v) {
      labNote=v;
      if (el('#labStatus')) el('#labStatus').textContent=v;
    }
    async function labCheck() {
      if (labBusy) return;
      labBusy=true;
      const cancel=abort.signal;
      try {
        const note=await Lab.verify(points,cancel,labStatus);
        labBatches=await Lab.history();
        labStatus(note);
      } catch(e) {labStatus('Could not check this month. Saved forecasts are unchanged.');}
      finally {labBusy=false; if(!closed && !cancel.aborted) render();}
    }
    async function copyLab(target) {
      try {
        const data=Lab.csv(labBatches.find(b=>b.target===target));
        if (window.Device?.copySeason && data.length<12000) window.Device.copySeason(data);
        else await navigator.clipboard.writeText(data);
        labStatus('Copied 18 pairs for '+target+'.');
      } catch(e) {labStatus('Clipboard is unavailable.');}
    }
    function summerReview() {
      if (!summerAudit?.length) return hint('Offline case data unavailable.');
      const entries = summerAudit,
        regionRows = entries.filter((x) => Math.floor(x.site / 5) === region());
      const count = (rows, ver) => rows.reduce((n, r) => n + Number(r[ver] === r.observed), 0);
      const score = (rows) => count(rows, 'new_pick') + ' / ' + rows.length;
      const row = (s, rows) => line(s, count(rows, 'old_pick'), count(rows, 'new_pick'), rows.length);
      const local = entries.filter((x) => x.site === p.site);
      const area = local[0].region;
      const title = E(local[0].place);
      const r = skill.score['lead1/p1'],
        prev = skill.previous['lead1/p1'];
      const m = skill.score['lead1/Monsoon/p1'],
        before = skill.previous['lead1/Monsoon/p1'];
      let part =
        tag('June to September · 2021–24') +
        '<div class="smeter"><div><small>TMD 2.6</small><b>' +
        pct(before.hit / before.n) +
        '</b><small>' +
        before.hit +
        ' / ' +
        before.n +
        '</small></div><div><small>TMD 2.7</small><b class="blue">' +
        pct(m.hit / m.n) +
        '</b><small>' +
        score(entries) +
        '</small></div></div>' +
        hint(
          'One forecast for each point and target month. The previous calendar month is the issue period. Actual lead in days varies.',
        ) +
        bar(
          'Recovered / lost',
          entries.filter((x) => x.result === 'Recovered').length +
            ' / ' +
            entries.filter((x) => x.result === 'Regression').length,
        ) +
        bar('Above-normal misses', before.miss + ' → ' + m.miss) +
        bar('Wet false alarms', before.fa + ' → ' + m.fa) +
        bar('All months · same lead', pct(prev.hit / prev.n) + ' → ' + pct(r.hit / r.n)) +
        hint(
          'These four monsoons have been reviewed before. The gain is uncertain. Dry months and Punjab lost accuracy. None of these scores include 2025 or later.',
        ) +
        line('Correct', '2.6', '2.7', 'Total') +
        row(area, regionRows) +
        row(title, local) +
        '<details><summary>All regions, months and rainfall classes</summary>' +
        line('Group', '2.6', '2.7', 'Total') +
        ['Sindh', 'Punjab', 'KP', 'Balochistan']
          .map((k) =>
            row(
              k,
              entries.filter((x) => x.region === k),
            ),
          )
          .join('') +
        [6, 7, 8, 9]
          .map((k) =>
            row(
              mo[k - 1],
              entries.filter((x) => +x.target.slice(5) === k),
            ),
          )
          .join('') +
        ['Below', 'Near', 'Above']
          .map((k, j) =>
            row(
              k,
              entries.filter((x) => x.observed === j),
            ),
          )
          .join('') +
        hint(
          'Regions combine only the sampled points. Scores use the highest probability on every case, including close calls.',
        ) +
        '</details>';
      const cat = ['Below', 'Near', 'Above'];
      let detail =
        tag(title + ' · 16 months') +
        menu(
          'sReviewFilter',
          [
            ['all', 'All forecasts'],
            ['miss', '2.6 misses'],
            ['hit', '2.6 correct'],
            ['Recovered', 'Recovered'],
            ['Regression', 'Regressions'],
          ],
          reviewFilter,
          'Review results',
        );
      const chosen = local.filter(
        (x) =>
          reviewFilter === 'all' ||
          (reviewFilter === 'miss'
            ? x.old_pick !== x.observed
            : reviewFilter === 'hit'
              ? x.old_pick === x.observed
              : reviewFilter === x.result),
      );
      detail +=
        hint(chosen.length + ' of 16 cases · Change the point above to see another location.') +
        chosen
          .map(
            (x) =>
              '<details><summary>' +
              date(O.index(x.target)) +
              ' · ' +
              E(x.result) +
              '</summary>' +
              bar('TMD 2.6 → 2.7', cat[x.old_pick] + ' → ' + cat[x.new_pick]) +
              bar('ERA5 · scored', cat[x.observed] + ' · ' + val(x.actual, ' mm')) +
              bar('CHIRPS v3', cat[x.ch_class] + ' · ' + val(x.chirps3_mm, ' mm')) +
              bar('GPCP · wide grid', cat[x.gpcp_class]) +
              bar('CMORPH · UTC month', val(x.cmorph_mm, ' mm')) +
              bar('IMERG · point / nearby days', x.im_here + ' / ' + x.im_around_only) +
              (x.peak_day ? bar('Wettest ERA5 day · ' + x.peak_day, val(x.peak_mm, ' mm')) : '') +
              hint(E(x.assessment)) +
              '</details>',
          )
          .join('') +
        hint(
          'CHIRPS and GPCP use their own thresholds. IMERG counts days with visible shading at the point, then days with shading only in the surrounding 20 km. Blank pixels do not confirm dry weather. These are grid estimates.',
        );
      return card('One month ahead', part) + card('Monsoon casebook', detail);
    }
    function firstIssued() {
      // Only the earliest saved 2.8 run per target is eligible here. A later revision
      // can neither replace a first forecast nor add a second success.
      const rows = new Map();
      for (const r of [...history].sort((a, b) => a.stamp - b.stamp)) {
        if (r.version !== '2.8' || r.site !== D.at(p)) continue;
        for (const v of r.items) {
          if (
            v.lead !== 1 ||
            !v.date ||
            v.date < '2025-01' ||
            rows.has(v.date) ||
            O.index(v.date) !== O.index(r.day) + 1
          )
            continue;
          rows.set(v.date, v);
        }
      }
      let body = tag('This device · ' + E(p.name.split(' ·')[0]));
      const score = (name, values) => {
        const checked = values.filter(
          (v) => ok(v.actual?.[0]) && v.cuts?.length === 2 && v.prob?.length === 3,
        );
        const hits = checked.filter((v) => O.category(v.actual[0], v.cuts) === O.vote(v.prob)).length;
        return (
          bar(
            name,
            checked.length
              ? hits + ' of ' + checked.length + ' · ' + pct(hits / checked.length)
              : 'Awaiting results',
          ) + (values.length > checked.length ? hint(values.length - checked.length + ' pending') : '')
        );
      };
      const all = [...rows.values()];
      return card(
        'New forecasts · one month ahead',
        body +
          score('All months', all) +
          score(
            'June to September',
            all.filter((v) => [6, 7, 8, 9].includes(+v.date.slice(5))),
          ) +
          hint(
            'Only the first main forecast in 2.8 saved here per target counts, including reference forecasts. Later revisions stay in the log. These scores are separate from the historical study.',
          ),
      );
    }
    function review(o) {
      if (p.world)
        return card(
          'Accuracy centre',
          '<p>Choose a Pakistan research point for verified historical scores. The global reference is not a trained forecast.</p>',
        );
      const regionName = ['Sindh', 'Punjab', 'Khyber Pakhtunkhwa', 'Balochistan'][region()];
      const opts = [
        ['all', 'All points'],
        [region(), regionName],
        ['site' + p.site, p.name.split(' ·')[0]],
        ['month' + o.m, mo[o.m] + ' · all points'],
        [region() + '/month' + o.m, mo[o.m] + ' · ' + regionName],
        ['Winter', 'Winter'],
        ['Monsoon', 'Monsoon · Jun–Sep'],
        ...(len === 1 ? [['lead1/Monsoon', 'Next month · Monsoon']] : []),
        [region() + '/Monsoon', 'Monsoon · ' + regionName],
        ['site' + p.site + '/Monsoon', 'Monsoon · ' + p.name.split(' ·')[0]],
        ['stagePre', 'Pre-monsoon · Apr–May'],
        ['stagePost', 'Post-monsoon · Oct–Nov'],
        ['Transition', 'Transition'],
        ...Array.from({ length: 11 }, (_, i) => ['lead' + (i + 1), 'Lead ' + (i + 1) + ' months']),
      ];
      if (!opts.some((q) => String(q[0]) === inspect)) inspect = 'all';
      const scores = (k) => skill.score[inspect + '/' + k + len],
        r = scores('p'),
        t = scores('t');
      const prev = skill.previous[inspect + '/p' + len];
      const change =
        r && prev && r.n === prev.n
          ? '<div class="smeter"><div><small>2.6 accuracy</small><b>' +
            pct(prev.hit / prev.n) +
            '</b><small>' +
            prev.hit +
            ' correct</small></div><div><small>2.7 accuracy</small><b class="blue">' +
            pct(r.hit / r.n) +
            '</b><small>' +
            r.hit +
            ' correct</small></div></div>' +
            bar('Above-normal misses', prev.miss + ' → ' + r.miss) +
            bar('False alarms', prev.fa + ' → ' + r.fa) +
            bar('Error in mm', fmt(prev.mae, 2) + ' → ' + fmt(r.mae, 2))
          : '';
      const rows = (z, n) =>
        !z
          ? hint('No matched cases.')
          : bar('Highest probability correct', pct(z.hit / z.n)) +
            bar('Brier skill vs baseline', fmt(z.bss, 4)) +
            (z.bss < 0 ? hint('The probability score was worse than climatology for this group.') : '') +
            bar('Mean absolute error', fmt(z.mae, 2) + n) +
            bar('Baseline error', fmt(z.bmae, 2) + n) +
            bar('Above-normal false alarms', z.fa + ' of ' + z.wet + ' calls') +
            bar('Above-normal misses', z.miss + ' of ' + z.obs + ' events') +
            bar('Above-normal detection', z.obs ? pct((z.obs - z.miss) / z.obs) : '—') +
            bar('Adjusted / total cases', z.enabled + ' / ' + z.n);
      return (
        (len === 1 ? trialReview() + labLog() + firstIssued() +
          '<details><summary>Previous 2.6 and 2.7 study</summary>' + summerReview() + '</details>' : '') +
        card(
          'Accuracy centre',
          tag('Retrospective · 2021–24') +
            menu('sInspect', opts, inspect, 'Score group') +
            '<h3>Precipitation</h3>' +
            change +
            rows(r, ' mm') +
            (len === 1 ? wetSignal(inspect) : '') +
            '<details><summary>Temperature scores</summary>' +
            rows(t, '°C') +
            '</details>' +
            hint(
              'Brier skill above zero beats the fixed 1981–2010 reference. A negative score is worse. Hits use the highest probability even when the screen shows no clear tilt. Ties use the first maximum. Repeated leads, overlapping seasons and nearby points are correlated. These are historical simulations, not live forecast results.',
            ),
        ) +
        (len === 1 ? casePanel(o) : '') +
        card(
          'Probability reliability',
          tag('Above-normal rain · all points') +
            line('Band', 'Cases', 'Observed', 'Called') +
            [0, 1, 2, 3, 4]
              .map((i) => {
                let s = skill.score['bin' + i + '/p' + len];
                return s ? line(i * 20 + '–' + (i + 1) * 20 + '%', s.n, pct(s.obs / s.n), s.wet) : '';
              })
              .join('') +
            hint(
              'Observed is the share of outcomes above the upper threshold. Called counts highest-class forecasts within the band.',
            ),
        ) +
        logView(o) +
        card(
          'How TMD makes a forecast',
          '<p>Monthly rain combines seasonal history, earlier climate patterns and local CatBoost and logistic models. Weights vary across winter, pre-monsoon, monsoon, post-monsoon and lead time. NMME can adjust monsoon months at leads 1–5. The 30-day and temperature models remain separate.</p>' +
            hint(
              '1981–2010 reference · 2011–20 calibration and checks · 2021–24 retrospective review. The 2.7 change covers next-month June–September rain at 18 Pakistan points. It combines earlier ERSST v5 temperatures with local and two-basin NMME guidance. Missing inputs skip their respective corrections. The separate Balochistan adjustment outside the monsoon is unchanged. These four years were examined during development. The earlier model scores below exclude 2025 and later. The separate Lab comparison covers 2025–26. Historical observations may have been revised after their original release.',
            ) +
            hint(
              'Monthly data from ERA5 via Open-Meteo, GPCP, NOAA PSL, NOAA CPC, ERSST v5, NCEI, BoM RMM, CHIRPS v3, CMORPH, NASA GIBS IMERG, EUMETSAT and ERA5 tracks by Kieran Hunt. See source package for methods and limitations.',
            ),
        )
      );
    }
    function respond(q, o) {
      const r = reason(o),
        m = anchor(),
        intent = Analyst.classify(q);
      if (intent === 'temperature')
        return (
          label(o) +
          ' · ' +
          fmt(o.temp.value) +
          '°C mean, compared with a ' +
          fmt(o.temp.norm) +
          '°C historical mean. ' +
          (o.temp.enabled
            ? 'The estimate reflects recent temperatures and past climate patterns.'
            : 'No temperature adjustment is supported in this view.')
        );
      if (intent === 'extreme') {
        if (p.world || len !== 1) return 'Choose a Pakistan point and monthly view for local hazard context.';
        const rate = (k) => pct(O.risk(p, o.f, o.rain, k).value);
        return (
          'For ' +
          label(o) +
          ', the frequency of at least one 50 mm day is ' +
          rate('floodrain') +
          '. The hot-spell frequency is ' +
          rate('hot') +
          ' and cold-spell frequency is ' +
          rate('cold') +
          '. These are ' +
          (o.rain.enabled ? 'class-weighted' : 'baseline') +
          ' historical proxies. Check PMD warnings for current hazards.'
        );
      }
      if (intent === 'phase')
        return m
          ? 'On ' +
              m[0] +
              ', RMM amplitude was ' +
              fmt(m[4], 2) +
              (m[3] ? ' in phase ' + m[3] : ', within the weak circle') +
              '. Months ahead, phase is unknown. Select Drivers to compare phases.'
          : 'No dated RMM observation is available.';
      if (intent === 'skill') {
        if (!p.world && len===1 && o.lead===1 && o.f.r==='Monsoon')
          return 'In June through September 2025–26, the main forecast got 76 of 144 categories right across 18 points. The trial got 69. Open Review for this point and the satellite checks.';
        const v = skill.score[o.rain.group];
        return !v || !o.lead
          ? 'No validated local skill for this view.'
          : 'In this region, regime and lead band the historical rain Brier skill was ' +
              fmt(v.bss, 4) +
              ' over ' +
              v.n +
              ' repeated cases. ' +
              (v.bss > 0
                ? 'That exceeds the baseline on this sample.'
                : 'It did not beat the baseline on this sample.') +
              ' The test covers four years.';
      }
      if (intent === 'models')
        return (
          'External rain departures for ' +
          label(o) +
          ' — ' +
          modelsAt(o)
            .map(([k, v]) => k + ' ' + (ok(v) ? sg(v) + ' mm' : 'unavailable'))
            .join(', ') +
          '. TMD uses historical patterns. The models simulate future circulation and have their own baselines.'
        );
      if (intent === 'analogues')
        return p.world || !o.f.ready
          ? 'There are no matching local analogues with complete drivers.'
          : 'Closest pattern matches for ' +
              label(o) +
              ' — ' +
              o.f.rows
                .slice(0, 3)
                .map((x, i) => x.year + ' (' + fmt(o.rain.ys[i]) + ' mm)')
                .join(', ') +
              '. Similar inputs can lead to very different outcomes.';
      if (intent === 'mechanism') return scenarioText(o);
      if (intent === 'wet') return r.text + ' Wet signals — ' + r.wet + '. Dry signals — ' + r.dry + '.';
      return 'I can explain this period’s rainfall, temperature, model differences, historical matches, MJO and skill. Choose a question below.';
    }
    function analyst(o) {
      return (
        card(
          'Weather analyst',
          tag('On-device · ' + label(o)) +
            '<p>Ask about this outlook. Answers use saved data, the seasonal ensemble and a fixed set of questions.</p><input id="sAsk" aria-label="Weather question" maxlength="220" placeholder="Why is the rain signal weak?"><div class="sactions">' +
            btn('ask', 'Ask', 'strong') +
            '</div><div id="sAnswer" role="status">' +
            (answer ? '<p class="story">' + E(answer) + '</p>' : '') +
            '</div>' +
            [
              'Why this outlook?',
              'What could change it?',
              'Which years are similar?',
              'Do other models agree?',
              'What does MJO show?',
              'How reliable is it?',
            ]
              .map(
                (q) =>
                  '<button class="lr" style="width:100%" data-question="' +
                  q +
                  '">' +
                  q +
                  '<span>›</span></button>',
              )
              .join('') +
            hint(
              'Local question classifier and seasonal ensemble with data-based explanations. No external AI service receives your questions.',
            ),
        ) + hint('Follow the Pakistan Meteorological Department for official forecasts and warnings.')
      );
    }
    function render(reset = false) {
      if (!loaded || closed) return;
      const o = active(),
        y = window.scrollY,
        old = el('#sAsk')?.value,
        h = el('.months')?.scrollLeft || 0,
        v = el('.panes')?.scrollLeft || 0;
      const options = [
        [home.site === -1 ? -1 : home.site, E(home.name) + (home.world ? ' · Global' : ' · Nearest')],
        ...points.filter((u) => u !== home).map((u) => [u.site, E(u.name)]),
      ];
      const where = p.world
        ? 'Global climate reference · no Pakistan model at this location'
        : p === home && dist > 1
          ? Math.round(dist) + ' km from ' + E(selected.name) + ' · research point'
          : pointText(p) + ' · Pakistan research point';
      root.innerHTML =
        '<div class="sh"><div>' +
        tag('TMD · Experimental') +
        '<h1>Seasonal forecast</h1></div><button class="tool" data-s="review">Skill ' +
        Art.icon('right', 16) +
        '</button></div>' +
        menu('sPoint', options, p.site, 'Seasonal research point') +
        '<div class="sub" style="margin-top:6px">' +
        where +
        '</div>' +
        strip(
          'mode',
          ['12 months', '3-month seasons', '30 days'],
          page === 5 && len === 1 && chart === 'weekly' ? 2 : len === 1 ? 0 : 1,
        ) +
        strip(
          'months',
          plan.map((x) => mo[x.m].slice(0, 3) + '<span>' + date(x.t).slice(-4) + '</span>'),
          focus,
        ) +
        strip('panes', pages, page) +
        '<div class="sub" id="sStatus">' +
        (message || sync || 'Issued ' + period() + ' PKT') +
        '</div>' +
        [overview, charts, factors, maps, systems, comparison, review, analyst][page](o) +
        '<div class="foot">TMD 2.8 Lab · Seasonal research<br>Independent of TJ Rain 5.6 · ' +
        period() +
        ' PKT</div>';
      if (el('#sAsk') && old) el('#sAsk').value = old;
      for (const [selector, offset] of [
        ['.months', h],
        ['.panes', v],
      ]) {
        const row = el(selector),
          b = row.querySelector('[aria-pressed=true]');
        row.scrollLeft = offset;
        if (b) {
          const x = b.getBoundingClientRect(),
            z = row.getBoundingClientRect();
          if (x.left < z.left || x.right > z.right)
            row.scrollLeft += x.left - z.left - z.width / 2 + x.width / 2;
        }
      }
      window.scrollTo(0, reset ? 0 : y);
    }
    function rebuild() {
      skill.runtime = {
        model: forest,
        weights: skill.weights,
        sites: points,
        indices: climate.indices,
        basin: (target) => ({
          sea: seaData?.index === target - 2 ? seaData.values : null,
          areas: models.NMMEprate?.[O.key(target)]?.slice(20, 22),
        }),
        guidance: (target) => Lab.fields(models, issue, target),
        external: (target, id) => models.NMMEprate?.[O.key(target)]?.[id],
      };
      plan = D.plan(p, issue, climate, skill, len);
      focus = Math.min(plan.length - 1, focus);
    }
    async function record() {
      if (p.world || closed) return;
      const day = period();
      const trial=Lab.generate(points,issue,skill,day);
      if (trial) await Lab.store(trial);
      labBatches=await Lab.history();
      if(closed || p.world || day!==period()) return;
      const site = D.at(p),
        items = D.plan(p, issue, climate, skill).map((o) => {
          let forecasts = { TMD: o.rain.value };
          for (const [k, w] of modelsAt(o)) if (ok(w)) forecasts[k] = Math.max(0, o.rain.norm + w);
          return {
            date: o.date,
            lead: o.lead,
            p: o.rain.value,
            t: o.temp.value,
            prob: o.rain.prob,
            active: o.rain.enabled,
            forecasts,
            cuts: o.rain.cuts,
            inputs: o.rain.signal?.[0]?.summer || null,
          };
        });
      const drivers = {};
      for (const k of ['nino', 'ao', 'dmi'])
        drivers[k] = climate.indices[k][issue - (k === 'dmi' ? 8 : 1)] ?? null;
      const last = history.at(-1),
        same = last?.items?.[0].date === items[0].date;
      if (
        same &&
        last.version === '2.8' &&
        items.every((x, i) => JSON.stringify(x.prob) === JSON.stringify(last.items[i].prob)) &&
        JSON.stringify(last.drivers) === JSON.stringify(drivers) &&
        items.every((x, i) => JSON.stringify(x.forecasts) === JSON.stringify(last.items[i].forecasts))
      )
        return;
      const timestamp = Date.now(),
        entry = { version: '2.8', id: site + '@' + timestamp, site, day, drivers, items, stamp: timestamp };
      const bag = history;
      await D.save([entry]);
      bag.push(entry);
    }
    function status(s) {
      message = s;
      if (!closed && el('#sStatus')) el('#sStatus').textContent = s;
    }
    async function update(force = false) {
      abort.abort();
      abort = new AbortController();
      const token = ++cycles,
        signal = abort.signal;
      const fresh = () => token === cycles && !closed;
      sync = 'Refreshing climate data…';
      message = '';
      render();
      const needSST = !p.world && Rainfall.seasons[(issue + 1) % 12] === 'Monsoon';
      const water = needSST ? D.ocean(issue - 1, signal, force).catch(() => null) : null;
      const next = D.indices(climate, signal, force),
        wx = D.ecmwf(p, signal, force).catch(() => null);
      const rows = await D.list(p);
      if (!fresh()) return;
      history = rows;
      try {
        await D.verify(p, history, signal);
      } catch (e) {}
      if (!fresh()) return;
      const [base, live, seaValues] = await Promise.all([next, wx, water]);
      if (!fresh()) return;
      seaData = seaValues ? { index: issue - 1, values: seaValues } : null;
      ec = live;
      climate = base;
      if (p.site >= 0) models = issue === 551 ? { ...all } : {};
      else models = {};
      for (const k of ['NMME', 'CFSv2'])
        for (const variable of ['prate', 'tmp2m']) {
          const cached = await D.savedCpc(p, issue, k, variable);
          if (!fresh()) return;
          if (cached) models[k + variable] = cached;
        }
      if (
        !p.world &&
        (!models.NMMEprate || (needSST && models.NMMEprate?.[O.key(issue + 1)]?.[23] !== issue)) &&
        +period().slice(8) >= 8 &&
        [1, 2, 3, 4, 5].some((l) => Rainfall.seasons[(issue + l) % 12] === 'Monsoon')
      ) {
        // Fixed source, no device coordinates. Cache one precipitation field per issue.
        try {
          const grid = await D.cpc(p, points, issue, 'NMME', 'prate', signal, Boolean(models.NMMEprate));
          if (!fresh()) return;
          models.NMMEprate = grid;
        } catch (e) {}
        if (!fresh()) return;
      }
      if (needSST && +period().slice(8) >= 8 &&
          models.NMMEprate?.[O.key(issue+1)]?.[23] === issue &&
          models.CFSv2prate?.[O.key(issue+1)]?.[23] !== issue) {
        try {
          const grid=await D.cpc(p,points,issue,'CFSv2','prate',signal,Boolean(models.CFSv2prate));
          if (!fresh()) return;
          models.CFSv2prate=grid;
        } catch(e) {}
        if (!fresh()) return;
      }
      rebuild();
      sync = '';
      message =
        (ec ? (ec.stale ? 'Cached ECMWF' : 'ECMWF loaded') : 'ECMWF unavailable') +
        ' · ' +
        (p.world
          ? 'Global reference'
          : plan[1].rain.enabled
            ? 'Climate inputs through ' + date(issue - 1)
            : 'Incomplete inputs · reference mode');
      try {
        await record();
      } catch (e) {
        message += ' · Device log unavailable';
      }
      if (fresh()) render();
    }
    async function grids() {
      const token = cycles;
      let n = 0;
      for (const k of ['CFSv2', 'NMME'])
        for (const v of ['prate', 'tmp2m']) {
          status('Reading ' + k + ' ' + (v === 'prate' ? 'precipitation' : 'temperature') + '…');
          try {
            let values = await D.cpc(p, points, issue, k, v, abort.signal, false);
            if (token !== cycles || closed) return;
            models[k + v] = values;
            n++;
          } catch (e) {
            if (token !== cycles || closed) return;
          }
        }
      if (token !== cycles || closed) return;
      rebuild();
      status(n + ' of 4 NOAA grids available for ' + date(issue) + '.');
      await record().catch(() => {});
      render();
    }
    function switchPoint(q) {
      p = q;
      inspect = 'all';
      reviewFilter = 'all';
      history = [];
      ec = null;
      seaData = null;
      models = issue === 551 && !q.world ? { ...all } : {};
      answer = '';
      pick = -1;
      chart = 'p';
      if (q.world && page === 4) page = 0;
      rebuild();
      update();
    }
    function selectPage(i) {
      page = i;
      answer = '';
      pick = -1;
      render(true);
    }
    function ask(q) {
      answer = respond(q, active());
      el('#sAnswer').innerHTML = '<p class="story">' + E(answer) + '</p>';
    }
    function setMode(i) {
      len = i === 1 ? 3 : 1;
      chart = i === 2 ? 'weekly' : 'p';
      focus = i === 2 ? 0 : Math.min(focus, 12 - len);
      rebuild();
      selectPage(i === 2 ? 5 : 0);
      if (i === 2) el('.weeks')?.scrollIntoView();
    }
    async function output(k) {
      const doc = reason(active()),
        info = (s) => {
          const r = el('.reportnote');
          if (r) r.textContent = s;
        };
      if (k === 'copy') {
        if (window.Device?.copySeason) window.Device.copySeason(doc.post);
        else if (navigator.clipboard) await navigator.clipboard.writeText(doc.post);
        else throw Error('No clipboard');
        info('Copied to clipboard.');
        return;
      }
      const o = active(),
        site = p,
        canvas = document.createElement('canvas'),
        ctx = canvas.getContext('2d');
      canvas.width = 1080;
      canvas.height = 1920;
      ctx.fillStyle = '#091c2c';
      ctx.fillRect(0, 0, 1080, 1920);
      const text = (x, y, s, font = 32, fill = '#f1f7fd', weight = 500, width = 940) => {
        ctx.fillStyle = fill;
        ctx.font = weight + ' ' + font + 'px sans-serif';
        ctx.fillText(s, x, y, width);
      };
      const wrap = (value, y, max = 940, size = 32) => {
        let line = '';
        ctx.font = '500 ' + size + 'px sans-serif';
        for (const word of value.split(' ')) {
          if (ctx.measureText(line + ' ' + word).width > max && line) {
            text(70, y, line, size);
            y += size + 13;
            line = '';
          }
          line += word + ' ';
        }
        text(70, y, line, size);
        return y + size + 25;
      };
      ctx.fillStyle = '#53e2ca';
      ctx.fillRect(70, 65, 56, 8);
      text(70, 128, 'TMD   /   SEASONAL FORECAST', 30, '#53e2ca', 700);
      text(70, 222, label(o), 69, '#f4f8fc', 700);
      text(70, 279, site.name, 35, '#bed7e7');
      text(70, 385, fmt(o.rain.value) + ' mm', 66, '#82c6ff', 700, 470);
      text(570, 385, fmt(o.temp.value) + '°C', 66, '#ffd186', 700, 420);
      text(70, 430, 'Precipitation · ' + stat(o.rain, 'p'), 27, '#c4deed');
      text(570, 430, 'Mean · ' + stat(o.temp, 't'), 27, '#c4deed');
      const fig = plan.map((x) => x.rain.value),
        hi = Math.max(1, ...fig);
      text(
        70,
        515,
        len === 1 ? 'Monthly precipitation  /  mm' : 'Rolling three-month precipitation  /  mm',
        28,
        '#c4deed',
      );
      const dx = 932 / fig.length;
      fig.forEach((q, i) => {
        const x = 70 + i * dx,
          h = (180 * q) / hi;
        ctx.fillStyle = focus === i ? '#53e2ca' : '#497aaa';
        ctx.fillRect(x, 758 - h, dx * 0.75, Math.max(1, h));
        text(x, 790, mo[plan[i].m].slice(0, 3), 21);
        text(x, 745 - h, fmt(q, 0), 20, '#c4deed', 500, dx - 3);
      });
      let y = wrap(doc.text, 854, 940, 29);
      text(70, y + 10, 'FAVOURABLE FOR RAIN', 24, '#53e2ca', 700);
      y = wrap(doc.wet, y + 58, 940, 29);
      text(70, y + 12, 'UNFAVOURABLE FOR RAIN', 24, '#ffd186', 700);
      y = wrap(doc.dry, y + 56, 940, 29);
      if (!site.world) {
        const prev = layer;
        layer = 'p';
        const svg = pakistan(o).replace('<svg ', '<svg width="672" height="640" ');
        layer = prev;
        const img = new Image();
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        try {
          await img.decode();
          ctx.drawImage(img, 70, 1370, 385, 367);
        } catch (e) {}
        text(485, 1450, 'Pakistan · rain departure', 28, '#bcd4e6', 600);
        ['Drier', 'Baseline / little change', 'Wetter'].forEach((v, i) => {
          ctx.fillStyle = ['#e8b475', '#8099a5', '#56beea'][i];
          ctx.fillRect(490, 1490 + i * 60, 24, 24);
          text(535, 1512 + i * 60, v, 26);
        });
        text(485, 1690, 'Research points  /  Natural Earth', 24, '#adc5d3');
      }
      text(
        70,
        1800,
        'Rain confidence · ' + doc.confidence + '   /   ' + period() + ' PKT',
        30,
        '#53e2ca',
        600,
      );
      text(
        70,
        1851,
        'Experimental   •   1981–2010 reference   •   ERA5 via Open-Meteo, NOAA & ECMWF',
        24,
        '#b5ccdd',
      );
      const uri = canvas.toDataURL('image/png');
      if (window.Device?.exportSeason) window.Device.exportSeason(uri.split(',')[1], k === 'pdf', o.date);
      else if (k === 'png') {
        let a = document.createElement('a');
        a.href = uri;
        a.download = 'TMD-' + o.date + '.png';
        a.click();
      } else info('Use the Android app for PDF export.');
    }
    root.onclick = (e) => {
      let b = e.target.closest('button,[data-site],[data-pick]');
      if (!b) return;
      const d = b.dataset;
      if (d.months !== undefined) {
        focus = +d.months;
        answer = '';
        pick = -1;
        if (chart === 'weekly') {
          chart = 'p';
          page = 0;
        }
        render(true);
        return;
      }
      if (d.mode !== undefined) return setMode(+d.mode);
      if (d.panes !== undefined) {
        if (chart === 'weekly') chart = 'p';
        return selectPage(+d.panes);
      }
      if (d.site !== undefined) return switchPoint(points.find((v) => v.site === +d.site));
      if (d.pick !== undefined) {
        pick = +d.pick;
        render();
        return;
      }
      if (d.lag !== undefined) {
        lag = +d.lag;
        render();
        return;
      }
      if (d.index) {
        chart = 'i' + d.index;
        return selectPage(1);
      }
      if (d.question) return ask(d.question);
      if (d.s?.startsWith('pair-')) return copyLab(d.s.slice(5));
      if (d.s === 'verifyLab') return labCheck();
      switch (d.s) {
        case 'update':
          update(true);
          break;
        case 'cpc':
          grids();
          break;
        case 'charts':
          chart = 'p';
          selectPage(1);
          break;
        case 'map':
          layer = 'p';
          selectPage(3);
          break;
        case 'review':
          selectPage(6);
          break;
        case 'copy':
        case 'png':
        case 'pdf':
          output(d.s).catch(() => {
            if (el('.reportnote')) el('.reportnote').textContent = 'Export unavailable. Please retry.';
          });
          break;
        case 'ask':
          ask(el('#sAsk').value);
          break;
        case 'systems':
        case 'storm':
          go(d.s);
          break;
        case 'daily':
        case 'short':
          go('hours');
          if (d.s === 'daily') document.querySelector('[data-period="14"]')?.click();
          break;
        case 'week':
          setMode(2);
          break;
        case 'monthly':
          setMode(0);
          break;
        case 'quarter':
          setMode(1);
          break;
      }
    };
    root.onchange = (e) => {
      const v = e.target.value;
      switch (e.target.id) {
        case 'sPoint':
          return switchPoint(+v === -1 ? home : points.find((q) => q.site === +v));
        case 'sLayer':
          layer = v;
          break;
        case 'sReviewFilter':
          reviewFilter = v;
          break;
        case 'sInspect':
          inspect = v;
          break;
        case 'sChart':
          chart = v;
          pick = -1;
          break;
        case 'sPick':
          pick = +v;
          break;
        case 'phase':
          phase = +v;
          break;
        case 'sea':
          sea = +v;
          break;
        default:
          return;
      }
      render();
    };
    root.onkeydown = (e) => {
      if (e.key === 'Enter' && e.target.id === 'sAsk') ask(e.target.value);
    };
    async function start() {
      issue = O.index(period());
      root.innerHTML = card('Seasonal forecast', '<p>Reading the local climate archive…</p>');
      try {
        [points, climate, skill, outline, oceans, all, weekly, forest, audit, summerAudit, trials] =
          await Promise.all(
            [
              'sites',
              'climate',
              'skill',
              'outline',
              'oceans',
              'models',
              'weekly',
              'forest',
              'rainaudit',
              'monsoon',
              'trials',
            ].map((k) => (['monsoon','trials'].includes(k) ? request(k).catch(() => null) : request(k))),
          );
        [home, dist] = D.nearest(selected, points);
        if (!home) home = D.point(selected, await request('atlas'));
        if (closed) return;
        phase = anchor()?.[3] || 0;
        loaded = true;
        switchPoint(home);
      } catch (e) {
        if (!closed)
          root.innerHTML = card(
            'Seasonal data unavailable',
            '<p>Tap Refresh to reload the local archive.</p>',
          );
      }
    }
    start();
    return {
      pause() {},
      close() {
        closed = true;
        cycles++;
        abort.abort();
        root.onclick = null;
        root.onchange = null;
        root.onkeydown = null;
        root.innerHTML = '';
      },
      wake() {
        if (!loaded) return;
        if (issue !== O.index(period())) {
          issue = O.index(period());
          switchPoint(p);
        } else if (Date.now() - now > 3600000) {
          now = Date.now();
          update();
        }
      },
      refresh() {
        if (loaded) update(true);
        else start();
      },
      exitFull() {
        if (page) {
          selectPage(0);
          return true;
        }
        return false;
      },
    };
  }
  return { open };
})();
