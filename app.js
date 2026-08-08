/* app.js — map, animation, interaction, sky view */
(() => {
  const T_START = -2.45, T_END = 2.35;          // animation window (TDT hours from t0)
  const $ = (id) => document.getElementById(id);

  /* ---------- map ---------- */
  const map = L.map('map', { worldCopyJump: true, minZoom: 2 })
    .setView([58, -25], 3);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap &copy; CARTO', subdomains: 'abcd', maxZoom: 12
  }).addTo(map);

  /* ---------- draw path of totality (built from the forward model) ---------- */
  const band = Eclipse.pathBand(1.5);
  if (band.center.length) {
    L.polygon(band.north.concat(band.south.slice().reverse()), {
      color: '#ff6b6b', weight: 1, fillColor: '#ff6b6b', fillOpacity: 0.18
    }).addTo(map).bindTooltip('Path of totality — anywhere inside sees a TOTAL eclipse', { sticky: true });
    L.polyline(band.center.map(p => [p.lat, p.lon]),
      { color: '#ffd9a0', weight: 1.5, dashArray: '4 5' }).addTo(map)
      .bindTooltip('Central line — longest totality', { sticky: true });
  }

  /* ---------- moving shadow ---------- */
  const umbra = L.circle([0, 0], { radius: 1, color: '#ff5252', weight: 2,
    fillColor: '#1a0000', fillOpacity: 0.55, interactive: false });
  const penumbra = L.circle([0, 0], { radius: 1, color: '#5b8cff', weight: 1,
    fillColor: '#5b8cff', fillOpacity: 0.07, interactive: false });

  function drawShadow(t) {
    const c = Eclipse.shadowCenterAt(t);
    if (c && c.sunAlt > -2) {
      penumbra.setLatLng([c.lat, c.lon]).setRadius(Math.min(c.penumbraRadiusKm, 4000) * 1000).addTo(map);
      umbra.setLatLng([c.lat, c.lon]).setRadius(Math.max(8, Math.min(c.umbraRadiusKm, 400)) * 1000).addTo(map);
    } else {
      map.removeLayer(umbra); map.removeLayer(penumbra);
    }
  }

  /* ---------- clock ---------- */
  function utcMsFromT(t) { return Eclipse.t0UTCms + (t * 3600 - Eclipse.DELTA_T) * 1000; }
  function tzOffset() { return parseFloat($('tz').value) || 0; }
  function tzName() { const o = $('tz').selectedOptions[0]; return o.dataset.name || 'UTC'; }
  const hhmm = (d) => d.toUTCString().slice(17, 22);
  function fmtTime(date, withSec) {
    if (!date) return '—';
    const d = new Date(date.getTime() + tzOffset() * 3600000);
    const s = d.toUTCString().slice(17, withSec ? 25 : 22);
    return s;
  }
  function updateClock(t) {
    const d = new Date(utcMsFromT(t));
    $('clockUTC').textContent = hhmm(d);
    const loc = new Date(d.getTime() + tzOffset() * 3600000);
    $('clockLocal').textContent = hhmm(loc) + ' ' + tzName();
  }

  /* ---------- animation ---------- */
  let cur = -0.215, playing = false, last = 0;
  function setT(t, fromSlider) {
    cur = Math.max(T_START, Math.min(T_END, t));
    if (!fromSlider) $('timeSlider').value = Math.round((cur - T_START) / (T_END - T_START) * 1000);
    drawShadow(cur);
    updateClock(cur);
  }
  function frame(ts) {
    if (!playing) return;
    if (!last) last = ts;
    const dtReal = (ts - last) / 1000; last = ts;
    const speed = parseFloat($('speed').value);     // eclipse-seconds per real-second
    let nt = cur + speed * dtReal / 3600;
    if (nt >= T_END) { nt = T_START; }
    setT(nt);
    requestAnimationFrame(frame);
  }
  $('playBtn').onclick = () => {
    playing = !playing;
    $('playBtn').textContent = playing ? '❚❚' : '▶';
    $('playBtn').classList.toggle('playing', playing);
    last = 0;
    if (playing) requestAnimationFrame(frame);
  };
  $('timeSlider').oninput = (e) => {
    if (playing) $('playBtn').click();
    setT(T_START + e.target.value / 1000 * (T_END - T_START), true);
  };
  $('speed').onchange = () => { last = 0; };

  /* ---------- location selection ---------- */
  let marker = null, sunArrow = null, selected = null, skyRange = null;
  const COMPASS = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  const compass16 = (deg) => COMPASS[Math.round(deg / 22.5) % 16];

  function drawSunArrow(lat, lon, c) {
    if (sunArrow) { sunArrow.remove(); sunArrow = null; }
    if (!c) return;
    const az = c.sunAzMax, faded = c.sunUp ? '' : ' faded';
    const icon = L.divIcon({
      className: '', iconSize: [0, 0], iconAnchor: [0, 0],
      html: `<div class="sunarrow${faded}" style="transform:rotate(${az}deg)">` +
            `<div class="sa-line"></div><div class="sa-head"></div>` +
            `<div class="sa-sun">☀</div></div>`
    });
    sunArrow = L.marker([lat, lon], { icon, interactive: true, keyboard: false })
      .addTo(map)
      .bindTooltip(`Sun is ${compass16(az)} (${az.toFixed(0)}°), ${c.sunAltMax.toFixed(0)}° up` +
                   (c.sunUp ? '' : ' — below horizon'), { direction: 'top', offset: [0, -10] });
  }
  function autoTz(lat, lon) {                 // pick a sensible display timezone
    let idx = 0;                              // UTC
    if (lon < -30 || (lat > 67 && lon < -15)) idx = 2;           // E. Greenland −02
    else if (lat > 62.5 && lat < 67 && lon > -25 && lon < -12) idx = 1; // Iceland GMT
    else if (lat > 49 && lat < 60 && lon > -11 && lon < 2) idx = 4;     // UK/Ireland +01
    else if (lat > 36 && lat < 42.2 && lon < -6.2) idx = 4;             // Portugal +01
    else if (lat > 35 && lat < 51 && lon > -8 && lon < 8) idx = 3;      // Spain/W-Eur +02
    else if (lat > 42 && lat < 62 && lon >= 2 && lon < 22) idx = 3;     // Central Europe +02
    $('tz').selectedIndex = idx;
  }
  function selectLocation(lat, lon, name) {
    lat = +lat; lon = +lon;
    autoTz(lat, lon);
    $('latIn').value = lat.toFixed(3); $('lonIn').value = lon.toFixed(3);
    $('loc-name').textContent = name || `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
    if (marker) marker.remove();
    marker = L.marker([lat, lon]).addTo(map);

    const c = Eclipse.localCircumstances(lat, lon);
    selected = { lat, lon, c };
    renderInfo(c);
    drawSunArrow(lat, lon, c);
    marker.bindPopup(popupHTML(name, c)).openPopup();

    // sky slider range: partial window if available
    if (c && c.c1UTC && c.c4UTC) {
      skyRange = [c.c1UTC.getTime(), c.c4UTC.getTime()];
      $('skySlider').value = 500; renderSky();
    } else { skyRange = null; drawSkyEmpty(); }
    updateClock(cur);                 // refresh master clock label for new tz
  }

  function renderInfo(c) {
    const v = $('verdict');
    if (!c) {
      v.className = 'verdict none';
      v.innerHTML = 'No eclipse is visible from this location.';
      ['obsc','mag','c1','c2','max','c3','c4','dur','alt','az'].forEach(k => $('r-' + k).textContent = '—');
      if (sunArrow) { sunArrow.remove(); sunArrow = null; }
      return;
    }
    const pct = (c.obscuration * 100);
    if (c.isTotal) {
      v.className = 'verdict total';
      v.innerHTML = `<span class="big">🌑 TOTAL eclipse</span>` +
        `The Sun is <strong>100% covered</strong> for ` +
        `<strong>${fmtDur(c.totalityDurationSec)}</strong> of totality.` +
        (c.sunUp ? '' : ' <em>(Sun below horizon — not visible here.)</em>');
    } else {
      v.className = 'verdict partial';
      v.innerHTML = `<span class="big">${pct.toFixed(1)}% partial</span>` +
        `A partial eclipse — at maximum the Moon covers <strong>${pct.toFixed(1)}%</strong> of the Sun's area.` +
        (c.sunUp ? '' : ' <em>(Sun below horizon — not visible here.)</em>');
    }
    $('r-obsc').textContent = pct.toFixed(1) + '%';
    $('r-mag').textContent = c.magnitude.toFixed(3);
    $('r-c1').textContent = fmtTime(c.c1UTC);
    $('r-c2').textContent = c.c2UTC ? fmtTime(c.c2UTC, true) : '—';
    $('r-max').textContent = fmtTime(c.tMaxUTC, true);
    $('r-c3').textContent = c.c3UTC ? fmtTime(c.c3UTC, true) : '—';
    $('r-c4').textContent = fmtTime(c.c4UTC);
    $('r-dur').textContent = c.isTotal ? fmtDur(c.totalityDurationSec) : '— (partial only)';
    $('r-alt').textContent = c.sunAltMax.toFixed(1) + '°' + (c.sunUp ? '' : ' (below horizon)');
    $('r-az').textContent = `${compass16(c.sunAzMax)} (${c.sunAzMax.toFixed(0)}°)`;
  }

  function popupHTML(name, c) {
    if (!c) return `<b>${name || 'Location'}</b><br>No eclipse visible.`;
    if (c.isTotal)
      return `<b>${name || 'Location'}</b><br>🌑 <b>Total eclipse</b><br>` +
        `Totality begins: <b>${fmtTime(c.c2UTC, true)}</b><br>` +
        `Duration: <b>${fmtDur(c.totalityDurationSec)}</b><br>` +
        `Partial starts ${fmtTime(c.c1UTC)} · ends ${fmtTime(c.c4UTC)}`;
    return `<b>${name || 'Location'}</b><br>🌒 <b>${(c.obscuration*100).toFixed(1)}% partial</b><br>` +
      `Max eclipse: <b>${fmtTime(c.tMaxUTC, true)}</b><br>` +
      `Partial starts ${fmtTime(c.c1UTC)} · ends ${fmtTime(c.c4UTC)}`;
  }

  const fmtDur = (s) => {
    s = Math.round(s); const m = Math.floor(s / 60);
    return m > 0 ? `${m}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`;
  };

  /* ---------- sky view ---------- */
  const cv = $('sky'), cx = cv.getContext('2d');
  function drawSkyEmpty() {
    cx.clearRect(0, 0, cv.width, cv.height);
    cx.font = '13px sans-serif';
    cx.fillStyle = '#8a96b4'; cx.textAlign = 'center';
    cx.fillText('Select a location', cv.width / 2, cv.height / 2);
    $('sky-time').textContent = '—'; $('sky-cov').textContent = '—';
  }
  function renderSky() {
    if (!selected || !selected.c || !skyRange) return drawSkyEmpty();
    const tms = skyRange[0] + ($('skySlider').value / 1000) * (skyRange[1] - skyRange[0]);
    const g = Eclipse.skyGeometry(selected.lat, selected.lon, tms);
    const W = cv.width, H = cv.height, cxp = W / 2, cyp = H / 2;
    cx.clearRect(0, 0, W, H);

    // darkness of sky scales with coverage
    const dark = g.obscuration;
    cx.fillStyle = `rgba(2,4,10,${0.2 + 0.8 * dark})`;
    cx.fillRect(0, 0, W, H);

    const scale = 95 / g.Rsun;          // px per Earth-radius unit
    const sunR = 95, moonR = g.Rmoon * scale;
    const mx = cxp + g.u * scale, my = cyp - g.v * scale;

    // corona hint near/at totality
    if (g.obscuration > 0.97) {
      const cr = cx.createRadialGradient(cxp, cyp, sunR * 0.9, cxp, cyp, sunR * 2.2);
      cr.addColorStop(0, 'rgba(255,250,235,0.55)'); cr.addColorStop(1, 'rgba(255,250,235,0)');
      cx.fillStyle = cr; cx.beginPath(); cx.arc(cxp, cyp, sunR * 2.2, 0, 7); cx.fill();
    }
    // Sun
    const sg = cx.createRadialGradient(cxp, cyp, 10, cxp, cyp, sunR);
    sg.addColorStop(0, '#fff7e0'); sg.addColorStop(.7, '#ffcf52'); sg.addColorStop(1, '#ff9d2e');
    cx.fillStyle = sg; cx.beginPath(); cx.arc(cxp, cyp, sunR, 0, 7); cx.fill();
    // Moon
    cx.fillStyle = '#05070f'; cx.beginPath(); cx.arc(mx, my, moonR, 0, 7); cx.fill();

    const d = new Date(tms + tzOffset() * 3600000);
    $('sky-time').textContent = d.toUTCString().slice(17, 25) + ' ' + tzName();
    $('sky-cov').textContent = g.sunAlt < 0 ? 'Sun below horizon'
      : (g.obscuration * 100).toFixed(1) + '% covered';
  }
  $('skySlider').oninput = renderSky;

  /* ---------- wire up controls ---------- */
  map.on('click', (e) => selectLocation(e.latlng.lat, e.latlng.lng));
  $('goBtn').onclick = () => selectLocation($('latIn').value, $('lonIn').value);
  document.querySelectorAll('.quick button').forEach(b =>
    b.onclick = () => { selectLocation(b.dataset.lat, b.dataset.lon, b.dataset.name);
      map.setView([+b.dataset.lat, +b.dataset.lon], 6); });
  $('tz').onchange = () => { if (selected) renderInfo(selected.c); updateClock(cur); renderSky(); };

  /* ---------- best observing sites (Spain) ---------- */
  // Curated from eclipse-meteorology rankings; durations computed live below.
  const BEST_SITES = [
    { n: 'Gormaz (Soria)',        la: 41.485, lo: -2.955, note: 'Top all-round: castle balcony, NW-facing, ~20% cloud odds' },
    { n: 'Calatañazor (Soria)',   la: 41.702, lo: -2.821, note: 'Open plateau, higher Sun than Aragón' },
    { n: 'Soria (city)',          la: 41.7636, lo: -2.4649, rec: true, note: 'Provincial capital, full services; central line just south' },
    { n: 'El Burgo de Osma (Soria)', la: 41.5875, lo: -3.0663, rec: true, note: 'Historic town, very near the central line' },
    { n: 'Vinuesa (Soria)',       la: 41.9130, lo: -2.7747, rec: true, note: 'Pinares highlands north of Soria' },
    { n: 'Medinaceli (Soria)',    la: 41.1736, lo: -2.4349, rec: true, note: 'Hilltop town with wide open western views' },
    { n: 'Monte Valonsadero (Soria)', la: 41.7950, lo: -2.5140, rec: true, note: 'Open dehesa parkland NW of Soria city' },
    { n: 'Las Bardenas Reales (Navarra)', la: 42.2096, lo: -1.5151, rec: true, recLabel: 'Our recommended place', note: 'Near Castildetierra; protected natural park — verify eclipse-day access and restrictions' },
    { n: 'Tudela (Navarra)',       la: 42.0639, lo: -1.6057, note: 'City base near Bardenas Reales; verify horizon, local access and forecast' },
    { n: 'Ariza (Zaragoza)',      la: 41.313, lo: -2.052, note: 'Official area, near centre line' },
    { n: 'Gallocanta (Zaragoza)', la: 40.983, lo: -1.503, note: 'Wide open plain, excellent clear-sky prospects' },
    { n: 'Calamocha (Teruel)',    la: 40.920, lo: -1.297, note: 'Official area, large flat old aerodrome' },
    { n: 'Monreal del Campo (Teruel)', la: 40.789, lo: -1.351, note: 'Official viewing area' },
    { n: 'Cariñena (Zaragoza)',   la: 41.337, lo: -1.226, note: 'Official area, dry, close to Zaragoza' },
    { n: 'Épila (Zaragoza)',      la: 41.601, lo: -1.281, note: 'Official area, easy access near Zaragoza' },
    { n: 'MotorLand Aragón',      la: 41.073, lo: -0.205, note: 'Official area, vast flat circuit grounds' },
    { n: 'Bujaraloz / Monegros',  la: 41.503, lo: -0.146, note: 'Driest & most open; eastern weather hedge (shorter)' }
  ];
  const bestLayer = L.layerGroup().addTo(map);
  const chipRow = $('bestChips');
  BEST_SITES.forEach(s => {
    const c = Eclipse.localCircumstances(s.la, s.lo);
    const dur = c && c.isTotal ? fmtDur(c.totalityDurationSec) : '—';
    const nameStar = s.n + (s.rec ? ' *' : '');
    const recNote = s.rec ? `${s.recLabel || 'Recommended place (newspaper pick)'} · ` : '';
    const go = () => { selectLocation(s.la, s.lo, nameStar); map.setView([s.la, s.lo], 9); };
    L.marker([s.la, s.lo], {
      icon: L.divIcon({ className: '', iconSize: [18, 18], iconAnchor: [9, 9],
        html: `<div class="site-star${s.rec ? ' rec' : ''}">★</div>` })
    }).addTo(bestLayer)
      .bindTooltip(`★ <b>${nameStar}</b> — ${dur} totality<br><span style="color:#8a96b4">${recNote}${s.note}</span>`,
                   { direction: 'top', offset: [0, -6] })
      .on('click', go);
    const b = document.createElement('button');
    b.textContent = s.n.replace(/\s*\(.*\)/, '') + (s.rec ? ' *' : '');
    if (s.rec) b.classList.add('rec');
    b.title = `${recNote}${s.note} · ${dur} totality`;
    b.onclick = go;
    chipRow.appendChild(b);
  });
  $('bestToggle').onchange = (e) => { e.target.checked ? bestLayer.addTo(map) : bestLayer.remove(); };

  /* ---------- start ---------- */
  drawSkyEmpty();
  setT(-0.215);
  selectLocation(64.146, -21.943, 'Reykjavík, Iceland');
})();
