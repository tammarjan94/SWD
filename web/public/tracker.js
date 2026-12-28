'use strict';
const StormView = (() => {
  const P = StormPaths,
    MIN = P.MIN;
  const icons = {
    play: '<path d="M7 4 20 12 7 20Z" fill="currentColor"/>',
    pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',
    latest: '<path d="m4 5 10 7-10 7zm15 0v14"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    minus: '<path d="M5 12h14"/>',
    arrow: '<path d="m5 11 7-7 7 7M12 4v16"/>',
    pin: '<circle cx="12" cy="12" r="7"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="2"/>',
  };
  const icon = (k, d = 19) =>
    '<svg width="' +
    d +
    '" height="' +
    d +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    icons[k] +
    '</svg>';
  const lahore = { lat: 31.5204, lon: 74.3587, name: 'Lahore', area: 'Punjab, Pakistan', tz: 'Asia/Karachi' };
  // Largest remainders keep displayed totals coherent, including very narrow path fans.
  function shares(p) {
    const values = [p.hit, p.bypass, p.other].map((x) => 100 * x);
    const ints = values.map(Math.floor);
    const order = [0, 1, 2].sort((a, b) => values[b] - ints[b] - values[a] + ints[a]);
    while (ints[0] + ints[1] + ints[2] < 100) ints[order.shift()]++;
    return ints.map((v) => (v === 0 ? '&lt;1%' : v === 100 ? '&gt;99%' : v + '%'));
  }
  function open(root, place, { escape: E, activate, zone, fmtTime, ui, motion }, initial, loading) {
    const $ = (k) => root.querySelector('[data-tv="' + k + '"]');
    const time = (t) => fmtTime(t, zone(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const date = (t) => fmtTime(t, zone(), { day: 'numeric', month: 'short' });
    const near = Math.hypot(...P.project(lahore.lon, lahore.lat, place)) < 28;
    const zoneName = () => (zone() === 'Asia/Karachi' ? 'PKT' : zone().replace(/_/g, ' '));
    const button = (key, name, d = 19) =>
      '<button type="button" data-tv="' + key + '" aria-label="' + name + '">' + icon(key, d) + '</button>';
    root.innerHTML = `<div class="title trhead"><h2>Storm tracker</h2>${near ? '<span class="trlocal">Punjab · Pakistan</span>' : '<button data-tv="lahore">' + icon('pin', 16) + ' Track Lahore</button>'}</div>
  <article class="trmap">
   <div class="trstamp"><div><b data-tv="provider">Precipitation</b><small data-tv="fresh"></small></div><span data-tv="check"></span></div>
   <div class="trsurface">
    <canvas data-tv="map" aria-label="Geographic precipitation scan with observed paths and estimated direction"></canvas>
    <div class="trtime" data-tv="stamp"></div>
    <div class="trzoom">${button('plus', 'Zoom in')}${button('minus', 'Zoom out')}</div>
    <div class="trnote" data-tv="note"></div>
    <div data-tv="corner" class="trcorner"></div>
   </div>
   <div class="trquick" data-tv="quick"></div>
   <div class="trline">
    ${button('play', 'Play scans', 22)}
    <div class="trscrub"><div class="trdots" data-tv="dots"></div><input type="range" min="0" step="1" data-tv="seek" aria-label="Choose scan time"><div class="trends"><span data-tv="first"></span><span data-tv="last"></span></div></div>
    <button data-tv="rate" aria-label="Change playback speed">1×</button>${button('latest', 'Pause on latest scan', 18)}
   </div>
   <div class="trkey"><button data-tv="rain" aria-pressed="true">Weak <i></i> Strong</button><span>— Trail</span><span>→ Motion</span></div>
   <div class="trgeo" data-tv="geo"></div>
  </article>
  <div data-tv="status" class="trstatus" role="status"></div>
  <div class="trscopes" data-tv="scopes"></div>
  <article class="card trendcard">
   <div class="trheading"><div><small data-tv="scope"></small><h2 data-tv="state"></h2></div><span data-tv="certainty"></span></div>
   <div data-tv="signal" class="trsignal"></div>
   <div class="trstats" data-tv="stats"></div>
   <div data-tv="chance"></div>
   <div class="trpick" data-tv="cells" aria-label="Choose a rain area"></div>
   <p data-tv="why"></p>
   <details class="trdetail"><summary>How to read these tracks</summary>
    <p>Playback steps through actual provider scans. An amber arrow shows a direction, not an observed future position. Speeds are estimated from consecutive images. A white trail connects matched echo centres. Motion, ETA and hit shares below the map always use the latest scan.</p>
    <p>Regional flow uses the movement of the rain pattern over a 192 km square. An individual numbered echo follows a single connected shape or an embedded stronger core. Other cells may still bring rain. Strength describes changes in the image signal and footprint. It cannot measure wind or ground rainfall.</p>
    <p>Hit and bypass are experimental estimates from 81 weighted speed and direction scenarios. Hit means the projected signal overlaps the selected area in the next two hours. A bypass is a nearby side pass without overlap. Area flow checks for a pass within 36 km of the target centre. A numbered echo checks for a centre passing within 50 km. Other paths can recede, stay distant or need more time. Shares are rounded. These figures have not been calibrated against gauges.</p>
    <p>ETA is a local time window among paths that reach the target. It accounts for scan age. A wide spread, rapid decay, poor matching or a delay over 48 minutes suppresses timing. Beyond 60 minutes only scan history remains. Missing pixels do not confirm dry weather.</p>
    <p>Lahore City and Cantonment are separate tehsils within Lahore District. The pin checks a 4 km radius anywhere. Administrative lines are approximate. Elsewhere, shaded urban areas indicate built-up land.</p>
    <p>Map data © OpenStreetMap contributors · openstreetmap.org/copyright · ODbL 1.0 via Geofabrik. Natural Earth · GeoNames (CC BY 4.0). Local boundary and road data are included in the source package.</p>
   </details>
  </article><div data-tv="extra"></div>`;
    let closed = false,
      paused = document.hidden,
      playing = motion && !matchMedia('(prefers-reduced-motion: reduce)').matches,
      rate = 1,
      timer = 0,
      at = 0,
      s = null,
      busy = false,
      frames = [],
      tracks = [],
      choice = 0,
      scope = 'pin',
      targets = P.targets(place),
      show = true,
      broken = false,
      mapFailed = false;
    const map = TrackMap.create($('map'), place);
    const newest = () => frames[frames.length - 1];
    const lag = () => (newest() ? Math.round((Date.now() - newest().at) / MIN) : null);
    const current = () =>
      !!s?.at && s.at === newest()?.at && Date.now() - s.at <= 60 * MIN && s.at <= Date.now() + MIN;
    function paint() {
      if (closed) return;
      const f = frames[at],
        count = frames.length;
      const old = f && at < count - 1;
      $('stamp').textContent = f
        ? (old ? 'History' : 'Latest') + ' · ' + time(f.at) + ' ' + zoneName()
        : 'Waiting for scans';
      $('corner').textContent = f ? date(f.at) + '  ·  ' + (at + 1) + ' / ' + count : '';
      $('seek').value = at;
      $('seek').setAttribute('aria-valuetext', f ? date(f.at) + ' ' + time(f.at) : 'No frames');
      $('play').innerHTML = icon(playing && count > 1 ? 'pause' : 'play', 19);
      $('play').setAttribute('aria-label', playing && count > 1 ? 'Pause scans' : 'Play scans');
      for (const key of ['play', 'seek', 'latest', 'rate']) $(key).disabled = count < 2;
      const msg = !f
        ? busy
          ? 'Loading recent scans…'
          : 'No recent scan sequence'
        : !show
          ? 'Precipitation hidden'
          : !old && !current()
            ? 'History only'
            : old && frames[at + 1]?.at - f.at > 1.5 * (s?.step || 15) * MIN
              ? 'Gap after this scan'
              : '';
      $('note').hidden = !msg;
      $('note').textContent = msg;
      map.draw(f, current() ? tracks : [], choice, scope, current() && !s?.retained && lag() <= 48, show);
    }
    function schedule() {
      clearTimeout(timer);
      if (!playing || paused || closed || frames.length < 2) return;
      timer = setTimeout(
        () => {
          at = (at + 1) % frames.length;
          paint();
          schedule();
        },
        (at === frames.length - 1 ? 2250 : 820) / rate,
      );
    }
    function select(k) {
      choice = k;
      info();
      at = Math.max(0, frames.length - 1);
      paint();
      schedule();
    }
    function info() {
      const age = lag(),
        n = frames.length,
        live = current();
      const lagText = n ? Math.max(0, age) + ' min old' : 'Waiting for coverage';
      $('provider').textContent = s?.provider || 'Precipitation';
      $('fresh').textContent = n ? 'Latest ' + time(newest().at) + ' · ' + lagText : lagText;
      $('check').textContent = busy ? 'Checking…' : s?.retained ? 'Retrying' : 'Auto · 5 min';
      $('check').classList.toggle('warn', !!s?.retained || age > 48);
      const gap =
        n &&
        ((s.slots || 8) > n ||
          frames.some((f, i) => i && f.at - frames[i - 1].at > (s.step || 15) * MIN * 1.5));
      const issue = broken
        ? 'Some scan data could not be read. '
        : s?.retained
          ? 'Update failed. Saved scans only. '
          : !live && n
            ? 'Old or incomplete scans. Projections paused. '
            : age > 48
              ? 'Delayed feed. Timing and path shares paused. '
              : gap
                ? n + ' of ' + (s.slots || 8) + ' scans loaded. Gaps skipped. '
                : !n && !busy
                  ? 'No coverage or data unavailable. Automatic retry is on. '
                  : '';
      $('status').textContent = issue + (mapFailed ? 'Base map unavailable.' : '');
      $('status').hidden = !$('status').textContent;
      const target = targets[scope] || targets.pin;
      $('scopes').innerHTML = Object.values(targets)
        .map(
          (t) =>
            '<button data-scope="' +
            t.key +
            '" aria-pressed="' +
            (target === t) +
            '">' +
            t.name +
            '</button>',
        )
        .join('');
      $('scopes').hidden = !targets.city;
      const c = live ? tracks[choice] : null,
        projection = live && !s?.retained ? P.estimate(c, target, Date.now()) : null;
      const signal = newest() && P.covered(target, newest().mask);
      const parts = projection ? shares(projection) : [];
      const title = !live
        ? n
          ? 'History only'
          : busy
            ? 'Checking scans'
            : 'No current track'
        : c?.field
          ? 'Regional flow'
          : c?.speed && target.key !== 'pin'
            ? 'Echo ' + (choice + (tracks[0]?.field ? 0 : 1)) + ' motion'
            : c?.state || s?.state || 'Motion uncertain';
      $('scope').textContent =
        target.name +
        (target.key === 'city'
          ? ' tehsil'
          : target.key === 'district'
            ? ' · Lahore'
            : target.key === 'cantt'
              ? ' · Lahore'
              : '') +
        ' · Next 2 h';
      $('state').textContent = title;
      $('certainty').textContent = c?.trend && c.trend !== 'Unknown' ? c.trend : '';
      $('certainty').hidden = !$('certainty').textContent;
      $('signal').textContent = n
        ? (signal ? 'Signal over target' : 'No signal over target') +
          ' at ' +
          time(newest().at) +
          ' ' +
          zoneName()
        : 'Checking for recent observations';
      let eta = 'Uncertain',
        caption = 'Arrival window';
      if (projection?.eta) {
        const [lo, hi] = projection.eta,
          t = projection.now;
        eta = hi <= 5 ? 'Now' : (lo <= 1 ? 'Now' : time(t + lo * MIN)) + '–' + time(t + hi * MIN);
        caption = 'ETA · ' + zoneName() + (date(t + hi * MIN) !== date(t) ? ' +1d' : '');
      }
      const bearing = c?.speed
        ? '<span style="transform:rotate(' +
          Math.atan2(c.vx, c.vy) +
          'rad)">' +
          icon('arrow', 15) +
          '</span> ' +
          E(c.heading)
        : '—';
      $('quick').hidden = !c?.speed || s?.retained || age > 48;
      $('quick').innerHTML = c?.speed
        ? '<b>' +
          bearing +
          ' · ' +
          c.speed +
          ' km/h</b><span>' +
          E(c.trend) +
          '</span><span>ETA ' +
          E(eta) +
          '</span>'
        : '';
      $('stats').innerHTML =
        '<div><small>Direction</small><b>' +
        bearing +
        '</b></div><div><small>Speed</small><b>' +
        (c?.speed ? c.speed + ' km/h' : '—') +
        '</b></div><div><small>' +
        E(caption) +
        '</small><b>' +
        E(eta) +
        '</b></div>';
      $('chance').innerHTML = projection
        ? `<div class="trshares"><div class="trlabel"><strong>${c.field ? 'Area paths' : 'Echo ' + (choice + (tracks[0]?.field ? 0 : 1)) + ' only'}</strong><small>Experimental</small></div>
    <div class="trstrip"><i style="width:${projection.hit * 100}%"></i><i style="width:${projection.bypass * 100}%"></i></div>
    <div class="trlabels"><span>Hit <b>${parts[0]}</b></span><span>Bypass <b>${parts[1]}</b></span><span>Other <b>${parts[2]}</b></span></div>
    <small>81 weighted paths · Uncalibrated</small></div>`
        : '';
      const base = tracks[0]?.field ? 0 : 1;
      $('cells').innerHTML =
        live && tracks.length > 1
          ? tracks
              .map(
                (t, i) =>
                  '<button data-track="' +
                  i +
                  '" aria-pressed="' +
                  (i === choice) +
                  '">' +
                  (t.field ? 'Area flow' : '#' + (i + base) + ' · ' + t.km + ' km') +
                  '</button>',
              )
              .join('')
          : '';
      const hold = !n
        ? 'Up to eight recent scans load automatically. A missing scan is not a dry report.'
        : !live
          ? 'The loop is available for reference. A new check will run automatically.'
          : s?.retained
            ? 'Waiting for a successful update before estimating paths.'
            : age > 48
              ? 'The latest image is too old for arrival estimates.'
              : !c
                ? 'No matching rain area. Blank pixels can also mean missing coverage.'
                : c.trend === 'Fading'
                  ? 'Rapid signal loss makes extrapolation unreliable.'
                  : !projection
                    ? c.why || 'Movement is not stable across three scans.'
                    : (c.field
                        ? 'Area flow moves the nearby rain pattern together.'
                        : 'Echo #' +
                          (choice + base) +
                          ' only · ' +
                          (c.floor > 1 ? 'stronger core' : 'rain edge') +
                          ' ' +
                          c.km +
                          ' km from the pin.') +
                      ' ' +
                      (projection.eta ? 'ETA assumes continued motion.' : 'Too few paths agree on arrival.');
      const caveat = projection && !c.field ? ' Other echoes can still reach the target.' : '';
      $('why').textContent =
        hold +
        caveat +
        (live && !c?.field && c && !projection && target.key !== 'pin'
          ? ' Track labels refer to the pin.'
          : '');
      $('extra').innerHTML = ui.storms(s);
    }
    function setScan(scan, isBusy) {
      if (closed) return;
      const same = s === scan,
        previous = frames[at]?.at,
        latest = at === frames.length - 1,
        before = tracks[choice],
        oldAt = s?.at;
      s = scan;
      busy = isBusy;
      if (!same) {
        broken = false;
        const hist = [];
        for (const f of s?.history || []) {
          try {
            if (!Number.isFinite(f.at) || (hist.length && hist[hist.length - 1].at >= f.at))
              throw Error('Invalid scan order');
            hist.push({ at: f.at, mask: P.unpack(f) });
          } catch (_) {
            broken = true;
          }
        }
        frames = hist;
        const index = frames.findIndex((f) => f.at === previous);
        at = !playing && !latest && index >= 0 ? index : Math.max(0, frames.length - 1);
        const area = current() ? P.field(frames) : null;
        tracks = current() ? [...(area ? [area] : []), ...(s?.tracks || [])] : [];
        choice =
          before && !before.field && oldAt
            ? Math.max(
                0,
                tracks.findIndex(
                  (c) =>
                    !c.field &&
                    c.floor === before.floor &&
                    ((c.at === oldAt && c.x === before.x && c.y === before.y) ||
                      c.path?.some((z) => z.at === oldAt && z.x === before.x && z.y === before.y)),
                ),
              )
            : 0;
        $('first').textContent = frames.length ? time(frames[0].at) : '—';
        $('last').textContent = frames.length ? time(newest().at) : '—';
        $('seek').max = Math.max(1, frames.length - 1);
        $('dots').innerHTML = frames
          .map(
            (f, i) =>
              '<i class="' +
              (i && f.at - frames[i - 1].at > 1.5 * (s.step || 15) * MIN ? 'skip' : '') +
              '"></i>',
          )
          .join('');
        schedule();
      }
      info();
      paint();
    }
    $('seek').oninput = (e) => {
      playing = false;
      at = Number(e.target.value);
      paint();
      schedule();
    };
    $('play').onclick = () => {
      playing = !playing;
      if (playing && at === frames.length - 1) at = 0;
      paint();
      schedule();
    };
    $('latest').onclick = () => {
      playing = false;
      at = Math.max(0, frames.length - 1);
      paint();
      schedule();
    };
    $('rate').onclick = () => {
      rate = rate === 1 ? 2 : rate === 2 ? 0.5 : 1;
      $('rate').textContent = rate + '×';
      schedule();
    };
    $('rain').onclick = () => {
      show = !show;
      $('rain').setAttribute('aria-pressed', String(show));
      paint();
    };
    function zoom(d) {
      const i = map.zoom(d);
      $('plus').disabled = i === 4;
      $('minus').disabled = i === 0;
      paint();
    }
    $('plus').onclick = () => zoom(1);
    $('minus').onclick = () => zoom(-1);
    $('cells').onclick = (e) => {
      const b = e.target.closest('[data-track]');
      if (b) select(+b.dataset.track);
    };
    $('scopes').onclick = (e) => {
      const b = e.target.closest('[data-scope]');
      if (b) {
        scope = b.dataset.scope;
        select(choice);
      }
    };
    $('map').onclick = (e) => {
      const b = e.target.getBoundingClientRect(),
        n = map.pick(e.clientX - b.left, e.clientY - b.top);
      if (n != null) select(n);
    };
    if ($('lahore')) $('lahore').onclick = () => activate({ ...lahore });
    TrackMap.layers(place)
      .then((l) => {
        if (closed) return;
        map.setLayers(l);
        targets = P.targets(place, l.lahore);
        if (near && targets.city) scope = 'city';
        $('geo').innerHTML =
          (l.local ? '<span>City</span><span>Cantt</span><span>District</span>' : '') +
          '<small>© OSM · Natural Earth · GeoNames</small>';
        info();
        paint();
      })
      .catch(() => {
        if (!closed) {
          mapFailed = true;
          info();
        }
      });
    window.addEventListener('resize', paint);
    setScan(initial, loading);
    return {
      setScan,
      wake() {
        paused = false;
        info();
        paint();
        schedule();
      },
      pause() {
        paused = true;
        clearTimeout(timer);
      },
      close() {
        closed = true;
        clearTimeout(timer);
        window.removeEventListener('resize', paint);
        root.innerHTML = '';
      },
    };
  }
  return { open };
})();
