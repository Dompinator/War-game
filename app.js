/* Atlas of War — nations, factories, cities, armies */
(() => {
  'use strict';

  const CONFIG = {
    cityCost: 100,
    factoryCost: 50,
    infCost: 5,
    infBatch: 10,
    warPP: 15,
    allyPP: 40,
    peacePP: 10,
    passagePP: 5,
    startRes: 200,
    startPP: 10,
    maxZoom: 45,
    levelCost: 40,
    levelMax: 5,
    rate: [2, 3, 4, 5, 10, 16], // resources per 10 seconds, by factory level - 1
    upCost: { 2: 8, 3: 16, 4: 32, 5: 64, 6: 128 },
    lvl6RP: 38,
    ppEvery: 10, // seconds per political power
    rpEvery: 20, // seconds per research point
    marchSpeed: 0.8, // degrees of map distance per second — constant, never scaled by trip length
    battleDmg: 0.1, // share of strength traded per second of battle
    recruit: 10,
    recruitCost: 50,
  };

  const $ = (s, r = document) => r.querySelector(s);
  const SVGNS = 'http://www.w3.org/2000/svg';
  const el = (tag, cls, txt) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  };
  const sEl = (tag, attrs = {}) => {
    const n = document.createElementNS(SVGNS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dist = (a, b, c, d) => Math.hypot((a - c) * Math.cos((((b + d) / 2) * Math.PI) / 180), b - d);

  const S = {
    phase: 'setup',
    nations: new Map(),
    provs: [],
    byId: new Map(),
    player: null,
    pick: null,
    startedAt: 0,
    ppAcc: 0,
    rpAcc: 0,
    res: 0,
    rp: 0,
    pp: 0,
    research6: false,
    rel: new Map(),
    passage: new Set(),
    cities: [],
    factories: [],
    armies: [],
    selArmy: null,
    selProv: null,
    selNation: null,
    giveTo: null, // country id we are currently handing a territory to
    railMode: 'home', // 'home' | 'army' | 'nation' | 'self'
    buildKind: null,
    log: [],
    projection: null,
    pathGen: null,
    zoom: null,
    k: 1,
    neighbours: new Set(),
    seq: 1,
  };

  const mapSvg = $('#map');
  const baseG = $('#countryBase');
  const provG = $('#provinces');
  const cityG = $('#cityLayer');
  const factG = $('#factoryLayer');
  const armyG = $('#armyLayer');
  const ghostG = $('#ghostLayer');
  const provHover = $('#provHover');
  const provSel = $('#provSel');

  const flagUrl = (cca2, w = 40) => (cca2 ? `https://flagcdn.com/w${w}/${cca2.toLowerCase()}.png` : '');

  /* ---------------- ideologies ---------------- */
  // four governments. each one draws its own flag and repaints the country in its own palette
  const ideoSvg = {
    communist: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect width="60" height="40" fill="#b1221c"/><path d="M30 7.6 33 15l8 0.6-6.1 5.2 1.9 7.9-6.8-4.1-6.8 4.1 1.9-7.9L19 15.6l8-.6z" fill="#f2c64f"/><path d="M21.5 31.4q4.2-4.6 8.5-4.6t8.5 4.6" fill="none" stroke="#f2c64f" stroke-width="1.8"/><path d="M30 26v6.4" stroke="#f2c64f" stroke-width="1.4"/></svg>`,
    nationalist: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect width="60" height="40" fill="#191d22"/><rect x="25" y="0" width="10" height="40" fill="#c2882f"/><path d="M30 11.5 37 20l-7 8.5L23 20z" fill="#191d22"/><rect y="0" width="60" height="2.6" fill="#c2882f"/><rect y="37.4" width="60" height="2.6" fill="#c2882f"/></svg>`,
    democratic: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect width="60" height="40" fill="#2b6ba6"/><rect y="15" width="60" height="10" fill="#f2f5f7"/><circle cx="30" cy="20" r="6.2" fill="none" stroke="#2b6ba6" stroke-width="2.2"/><circle cx="30" cy="8.4" r="1.5" fill="#f2f5f7"/><circle cx="30" cy="31.6" r="1.5" fill="#f2f5f7"/></svg>`,
    nonaligned: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect width="60" height="40" fill="#3d7d63"/><path d="M-6 46 66 -6" stroke="#f2f5f7" stroke-width="8"/><circle cx="30" cy="20" r="7.6" fill="none" stroke="#f2f5f7" stroke-width="2.6"/><circle cx="30" cy="20" r="2.4" fill="#f2f5f7"/></svg>`,
  };
  const ideoCache = new Map();
  const ideoFlag = (ideo) => {
    if (!ideoCache.has(ideo)) ideoCache.set(ideo, `data:image/svg+xml,${encodeURIComponent(ideoSvg[ideo] || ideoSvg.nonaligned)}`);
    return ideoCache.get(ideo);
  };

  const IDEOLOGIES = {
    democratic: {
      label: 'Democratic', blurb: 'elected rule',
      hue: 212, sat: 56, light: 46,
      note: 'Treaties come easily, wars are expensive to sell at home.',
      war: 20, ally: 35,
    },
    communist: {
      label: 'Communist', blurb: 'one-party rule',
      hue: 0, sat: 66, light: 42,
      note: 'Fellow socialist states are quick to sign. Old rivals will not.',
      war: 15, ally: 30,
    },
    nationalist: {
      label: 'Nationalist', blurb: 'strongman rule',
      hue: 22, sat: 58, light: 38,
      note: 'War is easy to declare. Alliances are harder to sell.',
      war: 10, ally: 45,
    },
    nonaligned: {
      label: 'Non-aligned', blurb: 'neutral course',
      hue: 158, sat: 26, light: 44,
      note: 'Nobody loves you, nobody hates you. Borders open a little easier.',
      war: 15, ally: 40,
    },
  };
  const IDEO_ORDER = ['democratic', 'communist', 'nationalist', 'nonaligned'];

  // what every country actually is right now — the map starts true to life
  const IDEO_START = (() => {
    const m = new Map();
    const put = (ideo, list) => { for (const c of list.trim().split(/\s+/)) m.set(c, ideo); };
    put('democratic', `ZM UY FM MH MP VI GU AS PR JE GG IM GB UA TN TT TL TZ SE SR SK SI SL SC SN ST SM WS VC LC KN
      RO PT PE PY PG PA PW NO NG NZ NU CK NL NP NA ME MN MD MX MU MT MW MG MK LU LT LR LS LV KI KE JP JM IT IE ID IS
      HN GY GT GD GR GH DE GE GM FR AX FI FJ EE EC DO DM GL FO DK CZ CY HR CI CR CO CL CV CA BG BR BW BA BO BT BJ BZ BE
      BB BS AU AR AG AD AL KR TW VU US ES ZA SB AT`);
    put('nationalist', `ZW YE VE UZ AE UG TR TH TJ SY SS SD LK RS SA RW QA PL PH PK OM NE NI MZ MA ML LY KG KW KZ JO IL PS IR
      HU GN GA ET ER GQ SV EG DJ CG CM KH MM BI BF BD BH AZ AM AO DZ AF RU BY IN`);
    put('communist', 'CN CU LA VN KP');
    put('nonaligned', 'CH TM MY SG');
    return m;
  })();
  // nations carry ISO numeric ids, the table above is keyed by country code
  const IDEO_BY_ID = new Map(window.NATIONS.map((n) => [n.id, IDEO_START.get(n.cca2) || 'nonaligned']));
  const ideoOf = (cid) => IDEO_BY_ID.get(cid) || 'nonaligned';

  /** each ideology recolours the country into its own palette, keeping a little of the original hue */
  function ideologyColor(n, ideo) {
    if (ideo === n.ideoStart) return n.baseColor;
    const I = IDEOLOGIES[ideo] || IDEOLOGIES.nonaligned;
    const m = /^hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*\)$/i.exec(n.baseColor || '');
    const baseHue = m ? +m[1] : 200;
    const hue = Math.round((I.hue * 0.88 + baseHue * 0.12 + 360) % 360);
    return `hsl(${hue} ${I.sat}% ${I.light}%)`;
  }

  /** how two governments feel about each other */
  function ideoAffinity(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 0.3;
    const pair = [a, b].sort().join('|');
    if (pair === 'communist|nationalist') return -0.26;
    if (pair === 'communist|democratic') return -0.18;
    if (pair === 'democratic|nationalist') return -0.1;
    if (a === 'nonaligned' || b === 'nonaligned') return 0.06;
    return 0;
  }
  const odds = (base, aff) => clamp(base + aff, 0.05, 0.95);
  const pct = (v) => `${Math.round(v * 100)}%`;
  const nation = (cid) => S.nations.get(cid);
  const myCities = () => S.cities.filter((c) => c.cid === S.player);
  const myFacts = () => S.factories.filter((f) => f.cid === S.player);
  const rateOf = (f) => CONFIG.rate[clamp(f.level, 1, 6) - 1];
  const totalRate = () => myFacts().filter((f) => f.active).reduce((s, f) => s + rateOf(f), 0);

  /* packed province rings: base36 zig-zag deltas at 0.001° */
  const zdec = (t) => { const v = parseInt(t, 36); return (v >> 1) ^ -(v & 1); };
  function decodeRing(str) {
    const parts = str.split(',');
    let i = 0;
    let x = zdec(parts[i++]), y = zdec(parts[i++]);
    const ring = [[x / 1000, y / 1000]];
    while (i < parts.length) {
      x += zdec(parts[i++]); y += zdec(parts[i++]);
      ring.push([x / 1000, y / 1000]);
    }
    return ring;
  }

  /* ---------------- land & country lookups ---------------- */
  const BUCKET = 2;
  const index = new Map();
  const bkey = (lon, lat) => `${Math.floor(lon / BUCKET)}:${Math.floor(lat / BUCKET)}`;

  function ringHit(x, y, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }


  function spanAt(p, y) {
    const xs = [];
    for (const poly of p.rings) for (const ring of poly) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const yi = ring[i][1], yj = ring[j][1];
        if ((yi > y) === (yj > y)) continue;
        const t = (y - yi) / (yj - yi);
        xs.push(ring[i][0] + (ring[j][0] - ring[i][0]) * t);
      }
    }
    xs.sort((a, b) => a - b);
    let best = null;
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const w = xs[i + 1] - xs[i];
      if (!best || w > best[0]) best = [w, (xs[i] + xs[i + 1]) / 2];
    }
    return best;
  }

  /** a point that is guaranteed to sit inside the province outline */
  function interiorPoint(p, guess) {
    if (provHit(p, guess[0], guess[1])) return guess;
    const b = p.bbox;
    let best = null;
    for (let i = 1; i < 40; i++) {
      const y = b[1] + ((b[3] - b[1]) * i) / 40;
      const s = spanAt(p, y);
      if (s && (!best || s[0] > best[0])) best = [s[0], s[1], y];
    }
    if (best) return [best[1], best[2]];
    return guess;
  }

  function provHit(p, lon, lat) {
    let count = 0;
    for (const poly of p.rings) for (const r of poly) if (ringHit(lon, lat, r)) count++;
    return count % 2 === 1;
  }

  function landAt(lon, lat) {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const arr = index.get(bkey(lon + dx * 0.001, lat + dy * 0.001));
        if (!arr) continue;
        for (const p of arr) {
          const b = p.bbox;
          if (lon < b[0] - 0.02 || lon > b[2] + 0.02 || lat < b[1] - 0.02 || lat > b[3] + 0.02) continue;
          if (provHit(p, lon, lat)) return p;
        }
      }
    }
    return null;
  }

  /* ---------------- data ---------------- */
  function initData() {
    for (const n of window.NATIONS) {
      const ideoStart = ideoOf(n.id);
      S.nations.set(n.id, {
        id: n.id, name: n.name, cca2: n.cca2 || '', color: n.color,
        baseColor: n.color, ideoStart, ideo: ideoStart,
        capital: n.capital, area: n.area,
      });
    }
    for (const f of window.PROVINCES) {
      const rings = f.g.map((poly) => {
        const rs = poly.map(decodeRing);
        // a ring wound the wrong way is read as "the whole globe minus this shape",
        // which paints the entire map — normalise the winding before drawing
        if (rs.length && d3.geoArea({ type: 'Polygon', coordinates: [rs[0]] }) > 2 * Math.PI) {
          for (const r of rs) r.reverse();
        }
        return rs;
      });
      const geom = { type: 'MultiPolygon', coordinates: rings };
      let biggest = rings[0][0];
      for (const poly of rings) for (const r of poly) if (r.length > biggest.length) biggest = r;
      let sx = 0, sy = 0;
      for (const pt of biggest) { sx += pt[0]; sy += pt[1]; }
      const bbox = [Infinity, Infinity, -Infinity, -Infinity];
      for (const poly of rings) for (const r of poly) for (const pt of r) {
        if (pt[0] < bbox[0]) bbox[0] = pt[0];
        if (pt[1] < bbox[1]) bbox[1] = pt[1];
        if (pt[0] > bbox[2]) bbox[2] = pt[0];
        if (pt[1] > bbox[3]) bbox[3] = pt[1];
      }
      const p = {
        pid: f.p, name: f.n, cid: f.c, country: f.y, cca2: f.f, capital: !!f.k,
        owner: f.c, annexed: false,
        geom, rings, bbox, center: [sx / biggest.length, sy / biggest.length],
      };
      p.center = interiorPoint(p, p.center);
      S.provs.push(p);
      S.byId.set(p.pid, p);
      const k0 = bkey(bbox[0], bbox[1]), k1 = bkey(bbox[2], bbox[3]);
      const [x0, y0] = k0.split(':').map(Number), [x1, y1] = k1.split(':').map(Number);
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          const k = `${x}:${y}`;
          let arr = index.get(k);
          if (!arr) { arr = []; index.set(k, arr); }
          arr.push(p);
        }
      }
    }
  }

  /* ---------------- map ---------------- */
  function initMap() {
    const topo = window.WORLD_TOPO;
    S.projection = d3.geoNaturalEarth1().fitExtent([[8, 8], [992, 544]], { type: 'Sphere' });
    S.pathGen = d3.geoPath(S.projection);

    $('#graticule').setAttribute('d', S.pathGen(d3.geoGraticule10()));
    $('#sphere').setAttribute('d', S.pathGen({ type: 'Sphere' }));

    const countries = topojson.feature(topo, topo.objects.countries);

    // solid country base — nothing can ever show a hole through it
    const bfrag = document.createDocumentFragment();
    for (const f of countries.features) {
      const cid = String(f.id).padStart(3, '0');
      const n = S.nations.get(cid);
      if (!n) continue;
      const path = sEl('path', {
        d: S.pathGen(f) || '',
        fill: n.color,
        'fill-opacity': '0.62',
        'data-cid': cid,
        stroke: n.color,
        'stroke-width': '0.4',
        'stroke-linejoin': 'round',
      });
      n.baseEl = path;
      bfrag.appendChild(path);
    }
    baseG.appendChild(bfrag);

    const mesh = topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b);
    $('#borders').setAttribute('d', S.pathGen(mesh));

    // province outlines: click targets + faint internal borders
    const pfrag = document.createDocumentFragment();
    for (const p of S.provs) {
      p.d = S.pathGen(p.geom) || '';
      const path = sEl('path', { d: p.d, 'data-pid': p.pid, class: 'prov' });
      p.el = path;
      pfrag.appendChild(path);
    }
    provG.appendChild(pfrag);

    // one shared highlight layer — hover + selection, drawn above every province
    let hoverPid = null;
    const hover = (pid) => {
      if (pid === hoverPid) return;
      hoverPid = pid;
      const p = pid != null ? S.byId.get(pid) : null;
      provHover.setAttribute('d', p ? p.d : '');
    };
    provG.addEventListener('pointerover', (e) => {
      const t = e.target.closest ? e.target.closest('.prov') : null;
      if (t) hover(t.dataset.pid);
    });
    provG.addEventListener('pointerout', (e) => {
      const t = e.target.closest ? e.target.closest('.prov') : null;
      if (t && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.prov'))) hover(null);
    });
    mapSvg.addEventListener('pointerleave', () => hover(null));

    // country adjacency
    const geoms = topo.objects.countries.geometries;
    const nb = topojson.neighbors(geoms);
    S.countryNb = new Map();
    geoms.forEach((g, i) => {
      const cid = String(g.id).padStart(3, '0');
      S.countryNb.set(cid, new Set((nb[i] || []).map((j) => String(geoms[j].id).padStart(3, '0'))));
    });

    S.zoom = d3.zoom()
      .scaleExtent([1, CONFIG.maxZoom])
      .on('zoom', (e) => {
        d3.select('#viewport').attr('transform', e.transform);
        S.k = e.transform.k;
        mapSvg.style.setProperty('--k', S.k.toFixed(3));
        updateMarkerScale();
      });
    d3.select(mapSvg).call(S.zoom).on('dblclick.zoom', null);
  }

  let markerFrame = 0;
  function updateMarkerScale() {
    if (markerFrame) return;
    markerFrame = requestAnimationFrame(() => {
      markerFrame = 0;
      const s = (1 / S.k).toFixed(3);
      for (const g of [...cityG.children, ...factG.children, ...armyG.children]) {
        if (!g.dataset.x) continue;
        g.setAttribute('transform', `translate(${g.dataset.x},${g.dataset.y}) scale(${s})`);
      }
    });
  }

  const llXY = (lon, lat) => S.projection([lon, lat]) || [0, 0];

  function screenLL(evt) {
    const rect = mapSvg.getBoundingClientRect();
    const vb = mapSvg.viewBox.baseVal;
    const scale = Math.min(rect.width / vb.width, rect.height / vb.height);
    const ox = rect.left + (rect.width - vb.width * scale) / 2;
    const oy = rect.top + (rect.height - vb.height * scale) / 2;
    let x = (evt.clientX - ox) / scale;
    let y = (evt.clientY - oy) / scale;
    const t = d3.zoomTransform(mapSvg);
    x = (x - t.x) / t.k;
    y = (y - t.y) / t.k;
    return S.projection.invert([x, y]);
  }

  /* ---------------- markers ---------------- */
  function markerAt(x, y, cls, data) {
    const g = sEl('g', { class: cls });
    g.dataset.x = x.toFixed(2);
    g.dataset.y = y.toFixed(2);
    g.setAttribute('transform', `translate(${x.toFixed(2)},${y.toFixed(2)}) scale(${(1 / S.k).toFixed(3)})`);
    Object.assign(g.dataset, data);
    return g;
  }

  function renderCities() {
    cityG.textContent = '';
    for (const c of S.cities) {
      const [x, y] = llXY(c.lon, c.lat);
      const g = markerAt(x, y, 'city-mark', { id: c.id });
      g.append(sEl('circle', { class: 'halo', r: '9.5' }));
      g.append(sEl('circle', { class: 'dot', r: '4.4' }));
      g.append(sEl('path', { class: 'cap', d: 'M-7 -11 h6.4 l-2 3.2 2 3.2 h-6.4 z' }));
      g.addEventListener('click', (e) => { e.stopPropagation(); openCity(c); });
      cityG.appendChild(g);
    }
  }

  function renderFactories() {
    factG.textContent = '';
    for (const f of S.factories) {
      const [x, y] = llXY(f.lon, f.lat);
      const g = markerAt(x, y, `factory-mark${f.active ? ' live' : ''}${f.cid === S.player ? ' own' : ''}`, { id: f.id });
      g.append(sEl('rect', { class: 'plate', x: '-7.6', y: '-7.6', width: '15.2', height: '15.2', rx: '3.2' }));
      g.append(sEl('path', { class: 'cog', d: 'M-3.6 3.4 v-4.2 l2.2-3 2.2 3 v4.2 z M-4.6 3.4 h9.2 v1.2 h-9.2 z M-0.9 -1.2 h1.8 v2 h-1.8 z' }));
      const lvl = sEl('text', { class: 'lvl', x: '0', y: '-11.6' });
      lvl.textContent = `L${f.level}`;
      g.append(lvl);
      g.addEventListener('click', (e) => { e.stopPropagation(); openFactory(f); });
      factG.appendChild(g);
    }
  }

  function visibleArmies() {
    return S.armies.filter((a) => a.cid === S.player || S.neighbours.has(a.cid) || S.rel.get(a.cid) === 'war');
  }

  function renderArmies() {
    armyG.textContent = '';
    if (S.phase !== 'play') return;
    for (const a of visibleArmies()) {
      const [x, y] = llXY(a.lon, a.lat);
      const g = markerAt(x, y, `army-mark${a.cid === S.player ? ' own' : ''}${S.selArmy === a.id ? ' sel' : ''}`, { id: a.id });
      const n = nation(a.cid);
      const img = sEl('image', {
        href: nationFlagUrl(n, 40), x: '-9.5', y: '-6', width: '19', height: '12.5',
        preserveAspectRatio: 'xMidYMid slice', class: 'flag',
      });
      const back = sEl('rect', { class: 'flagback', x: '-10.2', y: '-6.7', width: '20.4', height: '13.9', rx: '1.8' });
      const lvl = sEl('text', { class: 'lvl', x: '0', y: '-9.6' });
      lvl.textContent = `L${a.lvl}`;
      const cnt = sEl('text', { class: 'cnt', x: '0', y: '14.6' });
      cnt.textContent = fmt(a.inf);
      g.append(back, img, lvl, cnt);
      g.addEventListener('click', (e) => { e.stopPropagation(); selectArmy(a); });
      armyG.appendChild(g);
    }
  }

  /* ---------------- paint ---------------- */
  function lighten(color, t) {
    const h = /^hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*\)$/i.exec(color || '');
    if (h) {
      const sat = Math.max(26, +h[2] * (1 - t * 0.4));
      const li = Math.min(84, +h[3] + t * 46);
      return `hsl(${h[1]} ${sat.toFixed(0)}% ${li.toFixed(0)}%)`;
    }
    const m = /^#?([0-9a-f]{6})$/i.exec(color || '');
    if (!m) return color;
    const v = parseInt(m[1], 16);
    const c = [v >> 16 & 255, v >> 8 & 255, v & 255].map((x) => Math.round(x + (255 - x) * t));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }

  function paintOwner(p) {
    if (!p.el) return;
    if (p.owner !== p.cid) {
      const n = nation(p.owner);
      if (n) {
        // held territory reads as a washed-out version of the holder's colour until peace
        p.el.style.fill = p.annexed ? n.color : lighten(n.color, 0.45);
        p.el.style.fillOpacity = '0.9';
        p.el.classList.toggle('occ', !p.annexed);
        return;
      }
    }
    p.el.style.fill = '';
    p.el.style.fillOpacity = '';
    p.el.classList.remove('occ');
  }

  function paint() {
    for (const p of S.provs) paintOwner(p);
    for (const [cid, n] of S.nations) {
      if (n.baseEl) n.baseEl.setAttribute('fill-opacity', S.phase === 'setup' ? '0.42' : cid === S.player ? '0.8' : '0.62');
    }
    provSel.setAttribute('d', S.selProv ? S.selProv.d : '');
    if (S.phase === 'setup' && S.pick) {
      for (const [cid, n] of S.nations) if (n.baseEl) n.baseEl.setAttribute('fill-opacity', cid === S.pick ? '0.85' : '0.28');
    }
    mapSvg.classList.toggle('build-mode', !!S.buildKind);
    renderCities();
    renderFactories();
    renderArmies();
  }

  /* ---------------- HUD ---------------- */
  /** the flag a nation flies right now — its own, or the banner of the government it has chosen */
  const nationFlagUrl = (n, w = 80) => (!n ? '' : n.ideo && n.ideo !== n.ideoStart ? ideoFlag(n.ideo) : flagUrl(n.cca2, w));

  function setFlag(imgEl, fbEl, cca2, name, src) {
    const url = src || flagUrl(cca2, 80);
    if (url) {
      imgEl.src = url;
      imgEl.hidden = false;
      if (fbEl) fbEl.hidden = true;
      imgEl.onerror = () => { imgEl.hidden = true; if (fbEl) { fbEl.hidden = false; fbEl.textContent = (cca2 || name || '??').slice(0, 2).toUpperCase(); } };
    } else {
      imgEl.hidden = true;
      if (fbEl) { fbEl.hidden = false; fbEl.textContent = (name || '??').slice(0, 2).toUpperCase(); }
    }
  }

  function renderHUD() {
    if (!S.player) {
      for (const id of ['sRes', 'sRP', 'sPP', 'sCities', 'sFact', 'sArmies']) $('#' + id).textContent = '—';
      $('#sResRate').textContent = '';
      return;
    }
    const n = nation(S.player);
    setFlag($('#flagImg'), $('#flagFallback'), n.cca2, n.name, nationFlagUrl(n, 80));
    $('#nationLine').textContent = `${n.name} · ${(IDEOLOGIES[n.ideo] || IDEOLOGIES.nonaligned).label}`;
    $('#flagWrap').title = `${n.name} — open your country menu`;
    $('#sRes').textContent = fmt(S.res);
    $('#sRP').textContent = fmt(S.rp);
    $('#sPP').textContent = fmt(S.pp);
    $('#sCities').textContent = myCities().length;
    $('#sFact').textContent = myFacts().length;
    $('#sArmies').textContent = S.armies.filter((a) => a.cid === S.player).length;
    const r = totalRate();
    $('#sResRate').textContent = r ? `+${r}/10s` : 'idle';
    $('#sResRate').classList.toggle('idle', !r);
    $('#sRPRate').textContent = `+1/${CONFIG.rpEvery}s`;
    $('#sPPRate').textContent = `+1/${CONFIG.ppEvery}s`;
    $('#buildBtn').disabled = S.phase !== 'play';
  }

  /* ---------------- selection ---------------- */
  /** clicking a territory highlights it and puts its country in the right bar */
  function selectProvince(p) {
    S.selProv = p;
    S.selArmy = null;
    provSel.setAttribute('d', p ? p.d : '');
    if (p) openNationRail(p.owner, p);
    else homeRail();
    renderArmies();
  }

  function clearProvince() {
    S.selProv = null;
    provSel.setAttribute('d', '');
  }

  /* ---------------- map interaction ---------------- */
  function onMapClick(e) {
    if (e.target.closest('.army-mark, .city-mark, .factory-mark')) return;
    const ll = screenLL(e);
    const p = landAt(ll[0], ll[1]);
    if (S.phase === 'setup') {
      if (p) selectNation(p.cid);
      return;
    }
    if (S.giveTo) { giveProvince(p, S.giveTo); return; }
    if (S.buildKind) { placeBuild(ll, p); return; }
    selectProvince(p);
  }

  function onMapContext(e) {
    e.preventDefault();
    if (S.phase !== 'play') return;
    // right-click only ever moves the troop whose menu is open in the right bar
    if (S.railMode !== 'army' || !S.selArmy) {
      if (S.selArmy) toast('Open the troop menu to march', 'warn');
      return;
    }
    const a = S.armies.find((x) => x.id === S.selArmy);
    if (!a || a.cid !== S.player) return;
    if (a.moving) { toast('That army is already marching', 'warn'); return; }
    const ll = screenLL(e);
    orderMove(a, ll[0], ll[1]);
  }

  /* ---------------- build ---------------- */
  function openBuild() {
    if (S.phase !== 'play') return;
    const card = el('div', 'modal-inner build-card');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Construction</p><h3>What are we building?</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <div class="build-grid">
        <button class="build-opt" data-kind="city">
          <span class="bo-icon city"></span>
          <span class="bo-name">City</span>
          <span class="bo-cost">${CONFIG.cityCost} resources</span>
          <span class="bo-note">A settlement on the map. Recruit infantry there and rename it.</span>
        </button>
        <button class="build-opt" data-kind="factory">
          <span class="bo-icon factory"></span>
          <span class="bo-name">Factory</span>
          <span class="bo-cost">${CONFIG.factoryCost} resources</span>
          <span class="bo-note">Generates resources once activated. Upgrade it up to level 6.</span>
        </button>
      </div>
      <p class="modal-foot">Pick a type, then click an exact spot inside your own country. Water is not allowed.</p>`;
    openModal(card);
    card.querySelectorAll('[data-kind]').forEach((b) => b.addEventListener('click', () => {
      const kind = b.dataset.kind;
      const cost = kind === 'city' ? CONFIG.cityCost : CONFIG.factoryCost;
      if (S.res < cost) { toast(`You need ${cost} resources`, 'warn'); return; }
      closeModal();
      S.buildKind = kind;
      paint();
      setHint(`Click a spot inside ${nation(S.player).name} to place the ${kind}`, true);
    }));
  }

  function placeBuild(ll, prov) {
    const n = nation(S.player);
    if (!prov) { toast('You cannot build on water', 'warn'); return; }
    if (prov.owner !== S.player) {
      toast(`You can only build on land you hold`, 'warn');
      return;
    }
    const cost = S.buildKind === 'city' ? CONFIG.cityCost : CONFIG.factoryCost;
    if (S.res < cost) { toast(`You need ${cost} resources`, 'warn'); cancelBuild(); return; }
    const near = [...S.cities, ...S.factories].some((o) => dist(o.lon, o.lat, ll[0], ll[1]) < 0.6);
    if (near) { toast('Too close to another build', 'warn'); return; }
    const kind = S.buildKind;
    S.res -= cost;
    if (kind === 'city') {
      const c = { id: `c${S.seq++}`, cid: S.player, name: defaultCityName(prov), lon: ll[0], lat: ll[1] };
      S.cities.push(c);
      pushLog(`City founded: ${c.name}`, 'gain');
      cancelBuild();
      paint(); renderHUD(); renderRail();
      openCity(c, true);
      return;
    }
    const f = { id: `f${S.seq++}`, cid: S.player, name: `Factory ${myFacts().length + 1}`, lon: ll[0], lat: ll[1], level: 1, active: false };
    S.factories.push(f);
    pushLog('Factory built — activate it to start production', 'gain');
    cancelBuild();
    paint(); renderHUD(); renderRail();
    openFactory(f, true);
  }

  function cancelBuild() {
    S.buildKind = null;
    paint();
    setHint('', false);
  }

  function defaultCityName(p) {
    let i = 1;
    let base = p.name.replace(/\s+/g, ' ');
    let name = base;
    const taken = new Set(S.cities.map((c) => c.name));
    while (taken.has(name)) name = `${base} ${++i}`;
    return name;
  }

  const provCache = new WeakMap();
  function armyProv(a) {
    const c = provCache.get(a);
    if (c && c.lon === a.lon && c.lat === a.lat) return c.p;
    const p = landAt(a.lon, a.lat) || null;
    provCache.set(a, { lon: a.lon, lat: a.lat, p });
    return p;
  }

  /** a random spot inside a territory, so new troops stand somewhere in it rather than on the city */
  function spawnPointInProvince(p, near) {
    if (!p) return near;
    for (let i = 0; i < 80; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = 0.16 + Math.random() * 0.42;
      const lon = near[0] + Math.cos(ang) * r;
      const lat = near[1] + Math.sin(ang) * r * 0.72;
      if (provHit(p, lon, lat)) return [lon, lat];
    }
    return interiorPoint(p, near);
  }

  function spawnInfantry(lon, lat, amount, prov) {
    const p = prov || landAt(lon, lat);
    const mate = p && S.armies.find((x) => x.cid === S.player && !x.moving && armyProv(x) === p);
    if (mate) { mate.inf += amount; return { army: mate, created: false }; }
    const [x, y] = spawnPointInProvince(p, [lon, lat]);
    const army = { id: `a${S.seq++}`, cid: S.player, lon: x, lat: y, inf: amount, lvl: 1 };
    S.armies.push(army);
    return { army, created: true };
  }

  function fxGain(lon, lat, text) {
    const [x, y] = llXY(lon, lat);
    const g = sEl('g', { transform: `translate(${x.toFixed(2)},${(y - 4).toFixed(2)}) scale(${(1 / S.k).toFixed(3)})` });
    const t = sEl('text', { class: 'fx-gain', x: '0', y: '0' });
    t.textContent = text;
    g.appendChild(t);
    ghostG.appendChild(g);
    setTimeout(() => g.remove(), 1800);
  }

  /* ---------------- city & factory modals ---------------- */
  function openCity(c, fresh) {
    const card = el('div', 'modal-inner city-card');
    const prov = landAt(c.lon, c.lat);
    const nearby = S.armies.find((a) => a.cid === c.cid && !a.moving && armyProv(a) === prov);
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">City</p><h3>${esc(c.name)}</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <p class="modal-sub">${esc(nation(c.cid).name)}</p>
      <label class="field"><span>Name</span><input id="cityName" value="${esc(c.name)}" maxlength="28" /></label>
      <dl class="fact-stats">
        <div><dt>Nearby army</dt><dd>${nearby ? `${fmt(nearby.inf)} infantry · L${nearby.lvl}` : 'none'}</dd></div>
        <div><dt>Province</dt><dd>${esc(prov ? prov.name : '—')}</dd></div>
      </dl>
      <div class="modal-actions">
        <button class="btn btn-primary" id="cityRecruit">Recruit ${CONFIG.recruit} · ${CONFIG.recruitCost} res</button>
        <button class="btn btn-ghost" id="citySave">Save name</button>
        <button class="btn btn-ghost" data-close>${fresh ? 'Close' : 'Done'}</button>
      </div>
      <p class="modal-foot">New infantry join the army standing at this city, or form a new one here.</p>`;
    openModal(card);
    const save = () => {
      const v = $('#cityName').value.trim();
      if (!v) return;
      c.name = v;
      pushLog(`City renamed to ${v}`, 'turn');
      paint(); renderRail();
      toast('City renamed', 'ok');
    };
    $('#cityRecruit').addEventListener('click', () => {
      if (S.res < CONFIG.recruitCost) { toast(`Recruiting needs ${CONFIG.recruitCost} resources`, 'warn'); return; }
      S.res -= CONFIG.recruitCost;
      const { army, created } = spawnInfantry(c.lon, c.lat, CONFIG.recruit, prov);
      pushLog(created ? `${CONFIG.recruit} infantry raised in ${prov ? prov.name : c.name}` : `${CONFIG.recruit} infantry join the army in ${prov ? prov.name : c.name}`, 'gain');
      if (created) fxGain(army.lon, army.lat, `+${CONFIG.recruit}`);
      renderHUD(); renderArmies(); renderRail();
      openCity(c, fresh);
    });
    $('#citySave').addEventListener('click', save);
    $('#cityName').addEventListener('keydown', (e) => { if (e.key === 'Enter') { save(); closeModal(); } });
  }

  function factRateLine(f) {
    return `${rateOf(f)} resources / 10s`;
  }

  function openFactory(f, fresh) {
    const next = f.level + 1;
    const cost = CONFIG.upCost[next];
    const locked6 = next === 6 && !S.research6;
    const card = el('div', 'modal-inner fact-card');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Factory · level ${f.level}</p><h3>${esc(f.name)}</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <p class="modal-sub">${esc(nation(f.cid).name)}</p>
      <div class="fact-state ${f.active ? 'on' : 'off'}">
        <span class="dot"></span>
        <div>
          <strong>${f.active ? 'Active' : 'Inactive'}</strong>
          <span>${f.active ? `Producing ${factRateLine(f)}` : 'Not producing anything'}</span>
        </div>
      </div>
      <dl class="fact-stats">
        <div><dt>Level</dt><dd>${f.level} / 6</dd></div>
        <div><dt>Output</dt><dd>${rateOf(f)} per 10s</dd></div>
        <div><dt>Next level</dt><dd>${f.level >= 6 ? 'maxed' : `${CONFIG.rate[next - 1]} per 10s`}</dd></div>
      </dl>
      <div class="modal-actions">
        <button class="btn ${f.active ? 'btn-warn' : 'btn-primary'}" id="factToggle">${f.active ? 'Deactivate' : 'Activate'}</button>
        ${f.level >= 6 ? '<button class="btn btn-ghost" disabled>Max level</button>'
    : locked6 && !S.research6
      ? `<button class="btn btn-primary" id="factRes">Research level 6 · ${CONFIG.lvl6RP} RP</button>`
      : `<button class="btn btn-ghost" id="factUp">Upgrade · ${cost} resources</button>`}
        <button class="btn btn-ghost" data-close>Close</button>
      </div>
      <p class="modal-foot">${locked6 && !S.research6 ? 'Level 6 needs the factory research first.' : `Upgrading to level ${next} gives ${CONFIG.rate[next - 1]} resources every 10 seconds.`}</p>`;
    openModal(card);

    $('#factToggle').addEventListener('click', () => {
      f.active = !f.active;
      pushLog(`${f.name} ${f.active ? 'activated' : 'deactivated'}`, f.active ? 'gain' : 'turn');
      paint(); renderHUD(); renderRail();
      openFactory(f, fresh);
    });

    const up = $('#factUp');
    if (up) up.addEventListener('click', () => {
      if (f.cid !== S.player) return;
      if (S.res < cost) { toast(`Upgrading needs ${cost} resources`, 'warn'); return; }
      S.res -= cost;
      f.level = next;
      pushLog(`${f.name} upgraded to level ${f.level}`, 'gain');
      renderHUD(); paint(); renderRail();
      toast(`Factory level ${f.level}`, 'ok');
      openFactory(f, fresh);
    });

    const res = $('#factRes');
    if (res) res.addEventListener('click', () => {
      if (S.rp < CONFIG.lvl6RP) { toast(`Research needs ${CONFIG.lvl6RP} research points`, 'warn'); return; }
      S.rp -= CONFIG.lvl6RP;
      S.research6 = true;
      pushLog('Factory automation researched — level 6 unlocked', 'gain');
      renderHUD(); renderRail(); openFactory(f, fresh);
    });
  }

  /* ---------------- armies ---------------- */
  function selectArmy(a) {
    if (a.cid !== S.player) {
      clearProvince();
      openNationRail(a.cid, armyProv(a), a);
      return;
    }
    S.selArmy = a.id;
    S.selNation = S.player;
    S.railMode = 'army';
    clearProvince();
    renderArmies();
    renderRail();
    revealRail();
  }

  function armyAt(lon, lat, exclude) {
    return S.armies.find((a) => a !== exclude && dist(a.lon, a.lat, lon, lat) < 1.2);
  }

  /* movement -------------------------------------------------- */
  const GRID = 0.5;
  const cellX = (lon) => Math.floor((lon + 180) / GRID);
  const cellY = (lat) => Math.floor((90 - lat) / GRID);
  const cellLon = (x) => -180 + (x + 0.5) * GRID;
  const cellLat = (y) => 90 - (y + 0.5) * GRID;
  const landCache = new Map();
  function cellLand(x, y) {
    const k = `${x}:${y}`;
    let v = landCache.get(k);
    if (v === undefined) {
      v = !!landAt(cellLon(x), cellLat(y));
      landCache.set(k, v);
    }
    return v;
  }

  function lineOfSight(a, b) {
    const steps = Math.ceil(dist(a[0], a[1], b[0], b[1]) / 0.25) || 1;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!landAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false;
    }
    return true;
  }

  function findPath(from, to) {
    if (lineOfSight(from, to)) return [from, to];
    const sx = cellX(from[0]), sy = cellY(from[1]);
    const gx = cellX(to[0]), gy = cellY(to[1]);
    const start = `${sx}:${sy}`;
    const goal = `${gx}:${gy}`;
    const open = [{ k: start, x: sx, y: sy, g: 0, f: 0 }];
    const came = new Map();
    const cost = new Map([[start, 0]]);
    const closed = new Set();
    const h = (x, y) => Math.max(Math.abs(x - gx), Math.abs(y - gy)) * 1.414;
    let guard = 0;
    while (open.length && guard++ < 60000) {
      open.sort((a, b) => a.f - b.f);
      const cur = open.shift();
      if (cur.k === goal) {
        const path = [];
        let k = goal;
        while (k) {
          const [x, y] = k.split(':').map(Number);
          path.push([cellLon(x), cellLat(y)]);
          const prev = came.get(k);
          if (!prev) break;
          k = prev;
        }
        path.reverse();
        path[path.length - 1] = to;
        return smooth([from, ...path]);
      }
      if (closed.has(cur.k)) continue;
      closed.add(cur.k);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (!dx && !dy) continue;
          const nx = cur.x + dx, ny = cur.y + dy;
          if (nx < 0 || ny < 0 || nx > 720 || ny > 360) continue;
          if (!cellLand(nx, ny)) continue;
          if (dx && dy && (!cellLand(cur.x + dx, cur.y) || !cellLand(cur.x, cur.y + dy))) continue;
          const nk = `${nx}:${ny}`;
          if (closed.has(nk)) continue;
          const g = cur.g + (dx && dy ? 1.414 : 1);
          if (cost.has(nk) && cost.get(nk) <= g) continue;
          cost.set(nk, g);
          came.set(nk, cur.k);
          open.push({ k: nk, x: nx, y: ny, g, f: g + h(nx, ny) });
        }
      }
    }
    return null;
  }

  function smooth(path) {
    if (path.length < 3) return path;
    const out = [path[0]];
    let i = 0;
    while (i < path.length - 1) {
      let j = path.length - 1;
      while (j > i + 1 && !lineOfSight(path[i], path[j])) j--;
      out.push(path[j]);
      i = j;
    }
    return out;
  }

  function orderMove(a, lon, lat) {
    const dest = landAt(lon, lat);
    if (!dest) { toast('That is water — armies march on land', 'warn'); return; }
    const cid = dest.cid;
    const rel = cid === S.player ? 'own' : S.rel.get(cid) || 'neutral';
    if (rel === 'neutral') { askPassage(a, lon, lat, cid); return; }
    march(a, lon, lat);
  }

  function askPassage(a, lon, lat, cid) {
    const n = nation(cid);
    const aff = ideoAffinity(playerIdeo(), n.ideo);
    const chance = odds(0.55, aff);
    const cost = polCost('passage');
    const card = el('div', 'modal-inner pass-card');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Border request</p><h3>March into ${esc(n.name)}?</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <p class="modal-sub">Your army would cross into ${esc(n.name)}. Ask for permission — they may refuse.</p>
      <p class="modal-sub">They are ${(IDEOLOGIES[n.ideo] || IDEOLOGIES.nonaligned).label.toLowerCase()}, you are ${(IDEOLOGIES[playerIdeo()] || IDEOLOGIES.nonaligned).label.toLowerCase()} — passage odds ${pct(chance)}.</p>
      <div class="modal-actions">
        <button class="btn btn-primary" id="passAsk">Send request · ${cost} PP</button>
        <button class="btn btn-ghost" data-close>Cancel</button>
      </div>`;
    openModal(card);
    $('#passAsk').addEventListener('click', () => {
      if (S.pp < cost) { toast(`That request costs ${cost} political power`, 'warn'); return; }
      S.pp -= cost;
      const accept = Math.random() < chance;
      if (accept) {
        toast(`${n.name} grants passage`, 'ok');
        pushLog(`${n.name} grants your army passage`, 'gain');
        S.passage.add(cid);
        closeModal(); renderHUD();
        march(a, lon, lat);
      } else {
        toast(`${n.name} refused your army`, 'warn');
        pushLog(`${n.name} refuses passage`, 'war');
        renderHUD(); closeModal();
      }
    });
  }

  function pathLength(path) {
    let len = 0;
    for (let i = 1; i < path.length; i++) {
      len += dist(path[i - 1][0], path[i - 1][1], path[i][0], path[i][1]);
    }
    return len;
  }

  /** travel time is distance / a fixed speed — a long march takes long, a short one stays slow too */
  function march(a, lon, lat) {
    if (a.moving) return;
    const path = findPath([a.lon, a.lat], [lon, lat]);
    if (!path || path.length < 2) { toast('No land route to that spot', 'warn'); return; }
    const dur = Math.max(260, (pathLength(path) / CONFIG.marchSpeed) * 1000);
    const start = performance.now();
    a.from = [a.lon, a.lat];
    a.moving = true;
    provCache.delete(a);
    const step = (now) => {
      const t = clamp((now - start) / dur, 0, 1);
      const idx = t * (path.length - 1);
      const i = Math.floor(idx), f = idx - i;
      const p0 = path[i], p1 = path[Math.min(i + 1, path.length - 1)];
      a.lon = p0[0] + (p1[0] - p0[0]) * f;
      a.lat = p0[1] + (p1[1] - p0[1]) * f;
      renderArmies();
      if (t < 1) requestAnimationFrame(step);
      else {
        a.moving = false;
        provCache.delete(a);
        onArmyArrive(a);
        renderRail();
      }
    };
    requestAnimationFrame(step);
    if (S.railMode === 'army') renderRail();
  }

  function onArmyArrive(a) {
    const p = armyProv(a);
    if (!p) return;
    if (p.owner === a.cid) {
      pushLog(`${fmt(a.inf)} infantry reach ${p.name}`, 'turn');
      return;
    }
    const rel = S.rel.get(p.owner) || 'neutral';
    const defenders = S.armies.filter((x) => x !== a && !x.moving && x.cid === p.owner && armyProv(x) === p);
    if (rel === 'war') {
      if (defenders.length) pushLog(`Battle begins in ${p.name}`, 'war');
      else claimProvince(p, a.cid);
      return;
    }
    if (rel === 'ally') { pushLog(`${p.name}: allied territory`, 'turn'); return; }
    if (S.passage.has(p.owner)) { pushLog(`Your army crosses ${p.name} with permission`, 'turn'); return; }
    // neutral ground and no permission: they turn the column around
    const ownerName = nation(p.owner) ? nation(p.owner).name : 'The owner';
    pushLog(`${ownerName} turns your army back at ${p.name}`, 'war');
    toast('That border is closed — declare war or ask for passage', 'warn');
    if (a.from) { a.lon = a.from[0]; a.lat = a.from[1]; }
    provCache.delete(a);
    renderArmies();
  }

  /** a territory changes hands while the war is still on, so it shows in a lighter shade */
  function claimProvince(p, cid) {
    if (p.owner === cid) return;
    const from = nation(p.owner);
    p.owner = cid;
    p.annexed = false;
    paintOwner(p);
    pushLog(`${p.name} taken from ${from ? from.name : 'its owner'}`, 'war');
    if (cid === S.player) {
      toast(`${p.name} captured`, 'ok');
      fxGain(p.center[0], p.center[1], 'Captured');
    } else if (from && from.id === S.player) {
      toast(`${p.name} lost`, 'warn');
    }
    renderHUD();
    // no land left anywhere — they are out of the war for good
    if (from && ownedBy(from.id) === 0) { capitulate(from.id, cid); return; }
    if (S.railMode === 'nation') renderRail();
  }

  /** losing your last territory ends the war: the winner keeps everything */
  function capitulate(loserId, winnerId) {
    const loser = nation(loserId);
    const winner = nation(winnerId);
    if (!loser || !winner || loserId === winnerId) return;
    if (loserId === S.player) {
      // you are out of land, but not out of the game — the war ends and you watch
      S.rel.set(winnerId, 'neutral');
      pushLog(`Your last territory has fallen to ${winner.name}`, 'war');
      toast('Your nation has been conquered — you can still watch the world burn', 'warn');
      renderHUD(); paint(); renderRail();
      return;
    }
    if (S.rel.get(loserId) === 'war') S.rel.set(loserId, 'neutral');
    // every scrap of their land — and everything already captured from them — becomes permanent
    let taken = 0;
    for (const p of S.provs) {
      const stillTheirs = p.owner === loserId;
      const takenFromThem = p.cid === loserId && p.owner === winnerId;
      if (!stillTheirs && !takenFromThem) continue;
      if (p.owner !== winnerId) taken++;
      p.owner = winnerId;
      p.annexed = true;
      paintOwner(p);
    }
    pushLog(`${loser.name} capitulates — ${taken ? `${taken} territories and ` : ''}all its land is yours`, 'gain');
    if (winnerId === S.player) toast(`${loser.name} capitulates — every territory is yours`, 'ok');
    paint(); renderHUD(); renderRail();
  }

  /* ---------------- battles ---------------- */
  const battleFx = new Map();
  const atWar = (a, b) => a !== b
    && ((a === S.player && S.rel.get(b) === 'war') || (b === S.player && S.rel.get(a) === 'war'));

  function resolveBattles() {
    if (S.phase !== 'play') return;
    const groups = new Map();
    for (const a of S.armies) {
      if (a.moving) continue;
      const p = armyProv(a);
      if (!p) continue;
      let g = groups.get(p.pid);
      if (!g) { g = { p, by: new Map() }; groups.set(p.pid, g); }
      let arr = g.by.get(a.cid);
      if (!arr) { arr = []; g.by.set(a.cid, arr); }
      arr.push(a);
    }
    for (const { p, by } of groups.values()) {
      if (by.size < 2) continue;
      const ids = [...by.keys()];
      const hits = [];
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const x = ids[i], y = ids[j];
          if (!atWar(x, y)) continue;
          hits.push([x, y]);
        }
      }
      for (const [x, y] of hits) {
        const sx = by.get(x).reduce((s, a) => s + a.inf * (1 + 0.2 * (a.lvl - 1)), 0);
        const sy = by.get(y).reduce((s, a) => s + a.inf * (1 + 0.2 * (a.lvl - 1)), 0);
        hitSide(by.get(x), sy * CONFIG.battleDmg);
        hitSide(by.get(y), sx * CONFIG.battleDmg);
      }
      // whoever still stands and is at war claims ground the owner no longer holds
      for (const [cid, arr] of by) {
        if (!arr.some((a) => a.inf > 0)) continue;
        if (p.owner === cid) continue;
        const defenderLeft = (by.get(p.owner) || []).some((a) => a.inf > 0);
        if (!defenderLeft && atWar(cid, p.owner)) claimProvince(p, cid);
      }
      if (by.has(S.player) || by.has(p.owner)) renderArmies();
    }
    // clean up dead armies
    if (S.armies.some((a) => a.inf <= 0)) {
      const dead = S.armies.filter((a) => a.inf <= 0);
      for (const a of dead) {
        if (a.id === S.selArmy) { S.selArmy = null; S.railMode = 'home'; }
        pushLog(`${nation(a.cid).name} army destroyed`, a.cid === S.player ? 'war' : 'gain');
        if (a.cid === S.player) toast('An army was wiped out', 'warn');
      }
      S.armies = S.armies.filter((a) => a.inf > 0);
      renderArmies(); renderHUD(); renderRail();
    }
  }

  function hitSide(arr, dmg) {
    const total = arr.reduce((s, a) => s + a.inf, 0);
    if (!total) return;
    for (const a of arr) {
      const share = Math.max(1, Math.round((a.inf / total) * dmg));
      a.inf = Math.max(0, a.inf - share);
      if (a.cid === S.player) {
        const key = a.id;
        if (battleFx.get(key) !== Math.round(a.inf)) {
          battleFx.set(key, Math.round(a.inf));
          fxGain(a.lon, a.lat, `-${share}`);
        }
      }
    }
  }

  /* ---------------- diplomacy & rail ---------------- */
  const relOf = (cid) => (cid === S.player ? 'own' : S.rel.get(cid) || 'neutral');
  const playerIdeo = () => { const n = S.player && nation(S.player); return n ? n.ideo : 'nonaligned'; };
  /** what a diplomatic move costs this government */
  const polCost = (kind) => {
    const I = IDEOLOGIES[playerIdeo()] || IDEOLOGIES.nonaligned;
    if (kind === 'war') return I.war;
    if (kind === 'ally') return I.ally;
    return CONFIG[kind === 'peace' ? 'peacePP' : 'passagePP'];
  };
  const relWord = (rel) => (rel === 'war' ? 'At war' : rel === 'ally' ? 'Allied' : rel === 'own' ? 'Your nation' : 'Neutral');
  const ownedBy = (cid) => S.provs.filter((p) => p.owner === cid).length;
  /** how much of its own homeland a nation still holds */
  const homeLeft = (cid) => {
    let total = 0, held = 0;
    for (const p of S.provs) {
      if (p.cid !== cid) continue;
      total++;
      if (p.owner === cid) held++;
    }
    return { total, held, share: total ? held / total : 0 };
  };
  const infOf = (cid) => S.armies.filter((a) => a.cid === cid).reduce((s, a) => s + a.inf, 0);

  /** on narrow screens the rail sits below the map, so bring it into view when it fills */
  function revealRail() {
    if (window.innerWidth > 900) return;
    const r = $('#rail');
    if (r && r.scrollIntoView) r.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function openNationRail(cid, prov, army) {
    if (!nation(cid)) return false;
    S.railMode = 'nation';
    S.selNation = cid;
    S.selArmy = null;
    if (prov) { S.selProv = prov; provSel.setAttribute('d', prov.d); }
    renderArmies();
    renderRail();
    revealRail();
    return true;
  }

  function homeRail() {
    S.railMode = 'home';
    S.selArmy = null;
    S.selNation = null;
    clearProvince();
    renderArmies();
    renderRail();
  }

  /** your own country's panel — opened from the flag in the top-left corner */
  function selfRail() {
    if (!S.player) return;
    S.railMode = 'self';
    S.selArmy = null;
    S.selNation = S.player;
    renderArmies();
    renderRail();
    revealRail();
  }

  /** a change of government repaints the country, swaps its flag and shifts how treaties go */
  function setIdeology(cid, ideo) {
    const n = nation(cid);
    if (!n || !IDEOLOGIES[ideo] || n.ideo === ideo) return;
    n.ideo = ideo;
    n.color = ideologyColor(n, ideo);
    if (n.baseEl) {
      n.baseEl.setAttribute('fill', n.color);
      n.baseEl.setAttribute('stroke', n.color);
    }
    for (const p of S.provs) if (p.cid === cid || p.owner === cid) paintOwner(p);
    const mine = cid === S.player;
    if (mine) {
      pushLog(`A ${IDEOLOGIES[ideo].label.toLowerCase()} government takes power in ${n.name}`, 'turn');
      toast(`${IDEOLOGIES[ideo].label} government installed`, 'ok');
      // allies who cannot stomach the new government walk away
      const walkouts = [...S.rel.entries()]
        .filter(([id, r]) => r === 'ally' && id !== S.player && ideoAffinity(ideo, (nation(id) || {}).ideo) < 0)
        .map(([id]) => id)
        .filter(() => Math.random() < 0.5);
      for (const id of walkouts) S.rel.set(id, 'neutral');
      if (walkouts.length) {
        const names = walkouts.map((id) => nation(id).name);
        pushLog(`${names.join(', ')} ${names.length > 1 ? 'end' : 'ends'} the alliance`, 'war');
        toast(`Alliance ended: ${names.join(', ')}`, 'warn');
      }
    }
    paint();
    renderHUD();
    renderRail();
  }

  function renderRail() {
    const body = $('#railBody');
    body.textContent = '';
    if (S.phase !== 'play') return;
    if (S.railMode === 'army') {
      const a = S.armies.find((x) => x.id === S.selArmy);
      if (a) { renderArmyRail(body, a); return; }
      S.railMode = 'home';
    }
    if (S.railMode === 'self' && S.player) {
      renderSelfRail(body);
      return;
    }
    if (S.railMode === 'nation' && S.selNation && nation(S.selNation)) {
      renderNationRail(body, S.selNation);
      return;
    }
    renderHomeRail(body);
  }

  /* ---------------- treaties & land grants ---------------- */
  function endWar(cid, keepClaims) {
    const n = nation(cid);
    S.rel.set(cid, 'neutral');
    if (keepClaims) {
      for (const p of S.provs) {
        if (p.owner === p.cid) continue;
        if ((p.owner === S.player && p.cid === cid) || (p.owner === cid && p.cid === S.player)) {
          p.annexed = true;
          paintOwner(p);
        }
      }
    }
    pushLog(`Treaty signed with ${n.name}`, 'gain');
    toast(`Treaty signed with ${n.name}`, 'ok');
    paint(); renderHUD(); renderRail();
  }

  function returnLand(cid) {
    const n = nation(cid);
    let back = 0;
    for (const p of S.provs) {
      if (p.cid !== cid || p.owner !== S.player) continue;
      p.owner = cid;
      p.annexed = false;
      paintOwner(p);
      back++;
    }
    if (back) pushLog(`${back} ${back === 1 ? 'territory' : 'territories'} handed back to ${n.name}`, 'turn');
  }

  function disarmNation(cid) {
    const n = nation(cid);
    let lost = 0;
    for (const a of S.armies) {
      if (a.cid !== cid) continue;
      const before = a.inf;
      a.inf = Math.floor(a.inf / 2);
      lost += before - a.inf;
    }
    S.armies = S.armies.filter((a) => a.inf > 0);
    if (S.selArmy && !S.armies.some((a) => a.id === S.selArmy)) { S.selArmy = null; S.railMode = 'home'; }
    pushLog(`${n.name} disarms — ${fmt(lost)} infantry stood down`, 'gain');
    toast(`${n.name} disarmed`, 'ok');
  }

  const TREATIES = [
    {
      id: 'white', name: 'White peace', cost: CONFIG.peacePP,
      note: 'The fighting stops and the land you have taken stays yours.',
      odds: (sh) => clamp(0.5 + 0.35 * sh, 0.1, 0.95),
      apply: (cid) => endWar(cid, true),
    },
    {
      id: 'tribute', name: 'Tribute', cost: 20,
      note: 'They pay 200 resources, and their homeland goes back to them.',
      odds: (sh) => clamp(0.4 + 0.3 * sh, 0.05, 0.9),
      apply: (cid) => { S.res += 200; returnLand(cid); endWar(cid, false); },
    },
    {
      id: 'disarm', name: 'Disarmament', cost: 30,
      note: 'Their armies lose half their infantry. You keep what you hold.',
      odds: (sh) => clamp(0.4 + 0.35 * sh, 0.05, 0.9),
      apply: (cid) => { disarmNation(cid); endWar(cid, true); },
    },
    {
      id: 'annex', name: 'Annex everything', cost: 60,
      note: 'Every territory they own becomes yours — even ones you never marched into.',
      odds: (sh) => clamp(0.04 + 0.96 * sh, 0.02, 0.97),
      apply: (cid) => capitulate(cid, S.player),
    },
  ];

  function openTreaty(cid) {
    const n = nation(cid);
    if (!n || cid === S.player) return;
    const atWar = relOf(cid) === 'war';
    const { share } = homeLeft(cid);
    const card = el('div', 'modal-inner treaty-card');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Treaty with ${esc(n.name)}</p><h3>What do you demand?</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <p class="modal-sub">You hold ${Math.round(share * 100)}% of ${esc(n.name)}'s homeland. The more of it you hold, the more they sign.</p>
      <div class="build-grid treaty-grid">
        ${TREATIES.map((t) => `<button class="build-opt treaty-opt" data-treaty="${t.id}"${atWar ? '' : ' disabled'}>
          <span class="bo-name">${t.name}</span>
          <span class="bo-cost">${t.cost} PP · ${pct(t.odds(share))} acceptance</span>
          <span class="bo-note">${t.note}</span>
        </button>`).join('')}
      </div>
      <p class="modal-foot">${atWar ? 'A rejected treaty still costs the political power.' : 'Treaties can only be forced while you are at war.'}</p>`;
    openModal(card);
    card.querySelectorAll('[data-treaty]').forEach((b) => b.addEventListener('click', () => {
      if (!atWar) return;
      const t = TREATIES.find((x) => x.id === b.dataset.treaty);
      if (!t) return;
      if (S.pp < t.cost) { toast(`That treaty costs ${t.cost} political power`, 'warn'); return; }
      S.pp -= t.cost;
      if (Math.random() < t.odds(share)) {
        closeModal();
        t.apply(cid);
      } else {
        pushLog(`${n.name} rejects your ${t.name.toLowerCase()}`, 'war');
        toast(`${n.name} rejects the treaty`, 'warn');
        renderHUD();
        closeModal();
      }
    }));
  }

  function startGive(cid) {
    if (cid === S.player || !nation(cid)) return;
    if (ownedBy(S.player) <= 1) { toast('You cannot give away your last territory', 'warn'); return; }
    closeModal();
    S.giveTo = cid;
    document.body.classList.add('giving');
    if (S.railMode === 'nation') renderRail();
    setHint(`Click one of your territories to give it to ${nation(cid).name} — Esc cancels`, true);
  }

  function cancelGive() {
    if (!S.giveTo) return;
    S.giveTo = null;
    document.body.classList.remove('giving');
    clearHint();
    if (S.railMode === 'nation') renderRail();
  }

  function giveProvince(p, cid) {
    if (!p) { toast('Pick a territory on land', 'warn'); return; }
    if (p.owner !== S.player) { toast('You can only give land you hold', 'warn'); return; }
    if (ownedBy(S.player) <= 1) { toast('You cannot give away your last territory', 'warn'); cancelGive(); return; }
    const n = nation(cid);
    p.owner = cid;
    p.annexed = true;
    paintOwner(p);
    pushLog(`${p.name} handed over to ${n.name}`, 'turn');
    toast(`${p.name} is now ${n.name}'s`, 'ok');
    S.giveTo = null;
    document.body.classList.remove('giving');
    clearHint();
    paint(); renderHUD(); renderRail();
  }

  function renderNationRail(body, cid) {
    const n = nation(cid);
    const rel = relOf(cid);
    const prov = S.selProv;
    const held = S.provs.filter((p) => p.owner === cid && p.cid !== cid).length;
    const here = S.armies.filter((a) => a.cid === cid && prov && !a.moving && armyProv(a) === prov);
    const box = el('section', 'rail-block nation-hero');
    const aff = ideoAffinity(playerIdeo(), n.ideo);
    const allyChance = odds(0.5, aff);
    const conquered = cid !== S.player && ownedBy(cid) === 0;
    let actions = '';
    let oddsNote = '';
    if (conquered) {
      actions = '';
      oddsNote = '<p class="rail-note">Conquered — no territory left. They keep watching, but they have nothing to bargain with.</p>';
    } else if (cid !== S.player) {
      if (rel === 'war') {
        oddsNote = '<p class="rail-note">At war. Open Treaty to end it on your terms — or keep marching.</p>';
      } else {
        actions = `<button class="btn btn-warn" id="declWar">Declare war · ${polCost('war')} PP</button>
          <button class="btn btn-primary" id="reqAlly" ${rel === 'ally' ? 'disabled' : ''}>${rel === 'ally' ? 'Allied' : `Alliance · ${polCost('ally')} PP`}</button>`;
        if (rel !== 'ally') {
          const lean = n.ideo === playerIdeo() ? 'same government' : aff > 0 ? 'a little goodwill' : aff < 0 ? 'opposing governments' : 'no lean either way';
          oddsNote = `<p class="rail-note">Acceptance ${pct(allyChance)} — ${lean} (you are ${(IDEOLOGIES[playerIdeo()] || IDEOLOGIES.nonaligned).label.toLowerCase()}, they are ${(IDEOLOGIES[n.ideo] || IDEOLOGIES.nonaligned).label.toLowerCase()})</p>`;
        }
      }
    }
    box.innerHTML = `
      <div class="rail-mode-bar">
        <p class="eyebrow">${prov ? 'Territory' : 'Country dossier'}</p>
        <button class="btn btn-mini btn-ghost" id="railBack">Command</button>
      </div>
      ${prov ? `<p class="terr-name">${esc(prov.name)}</p>` : ''}
      <div class="rail-hero">
        <div class="flag-wrap"><img src="${nationFlagUrl(n, 80)}" alt="" data-flag /></div>
        <div><h2>${esc(n.name)}</h2><p class="rel-${rel}">${relWord(rel)}</p></div>
      </div>
      ${prov && prov.owner !== prov.cid ? `<p class="rail-note">Held by ${esc((nation(prov.owner) || {}).name || '—')}${prov.annexed ? '' : ' · war claim'}</p>` : ''}
      ${here.length ? `<p class="rail-note">${fmt(here.reduce((s, a) => s + a.inf, 0))} infantry standing here</p>` : ''}
      <dl class="rail-stats">
        <div><dt>Government</dt><dd>${(IDEOLOGIES[n.ideo] || IDEOLOGIES.nonaligned).label}</dd></div>
        <div><dt>Capital</dt><dd>${esc(n.capital || '—')}</dd></div>
        <div><dt>Territories</dt><dd>${ownedBy(cid)}</dd></div>
        <div><dt>Infantry</dt><dd>${fmt(infOf(cid))}</dd></div>
        <div><dt>Held abroad</dt><dd>${held}</dd></div>
        <div><dt>Cities</dt><dd>${S.cities.filter((c) => c.cid === cid).length}</dd></div>
      </dl>
      ${actions ? `<div class="rail-actions">${actions}</div>` : ''}
      ${oddsNote}
      ${cid === S.player
        ? '<div class="rail-actions"><button class="btn btn-primary" id="openSelf">Your country menu</button></div>'
        : `<div class="rail-actions rail-actions-2">
             <button class="btn btn-sm btn-ghost" id="openTreaty">Treaty</button>
             <button class="btn btn-sm btn-ghost" id="giveTerr">Give territory</button>
           </div>${S.giveTo === cid ? '<p class="rail-note give-live">Pick one of your territories on the map — Esc cancels.</p>' : ''}`}`;
    body.appendChild(box);
    box.querySelector('img[data-flag]')?.addEventListener('error', (e) => { e.target.style.visibility = 'hidden'; });
    $('#railBack').addEventListener('click', homeRail);
    $('#openSelf')?.addEventListener('click', selfRail);
    $('#openTreaty')?.addEventListener('click', () => openTreaty(cid));
    $('#giveTerr')?.addEventListener('click', () => (S.giveTo === cid ? cancelGive() : startGive(cid)));
    const war = $('#declWar');
    if (war) war.addEventListener('click', () => {
      const cost = polCost('war');
      if (S.pp < cost) { toast(`War costs ${cost} political power`, 'warn'); return; }
      S.pp -= cost;
      S.rel.set(cid, 'war');
      pushLog(`${n.name}: war declared`, 'war');
      toast(`You are at war with ${n.name}`, 'warn');
      renderHUD(); renderArmies(); renderRail();
    });
    const ally = $('#reqAlly');
    if (ally && !ally.disabled) ally.addEventListener('click', () => {
      const cost = polCost('ally');
      if (S.pp < cost) { toast(`An alliance costs ${cost} political power`, 'warn'); return; }
      S.pp -= cost;
      if (Math.random() < allyChance) {
        S.rel.set(cid, 'ally');
        pushLog(`${n.name} accepts your alliance`, 'gain');
        toast(`${n.name} is now your ally`, 'ok');
      } else {
        pushLog(`${n.name} declines your alliance`, 'war');
        toast(`${n.name} declined`, 'warn');
      }
      renderHUD(); renderArmies(); renderRail();
    });
  }

  function renderArmyRail(body, a) {
    const n = nation(a.cid);
    const p = armyProv(a);
    const nextCost = CONFIG.levelCost * a.lvl;
    const box = el('section', 'rail-block sel-army');
    box.innerHTML = `
      <div class="rail-mode-bar">
        <p class="eyebrow">Troop menu</p>
        <button class="btn btn-mini btn-ghost" id="railBack">Command</button>
      </div>
      <div class="rail-hero army-hero">
        <div class="flag-wrap"><img src="${flagUrl(n.cca2, 80)}" alt="" data-flag /></div>
        <div><h2>${esc(n.name)} infantry</h2><p>Level ${a.lvl} · ${esc(p ? p.name : 'on the march')}</p></div>
      </div>
      <dl class="rail-stats">
        <div><dt>Infantry</dt><dd>${fmt(a.inf)}</dd></div>
        <div><dt>Strength</dt><dd>${Math.round(a.inf * (1 + 0.2 * (a.lvl - 1)))}</dd></div>
        <div><dt>Status</dt><dd>${a.moving ? 'Marching' : 'Holding'}</dd></div>
        <div><dt>Territory</dt><dd>${esc(p ? p.name : '—')}</dd></div>
      </dl>
      <div class="rail-actions">
        <button class="btn btn-mini btn-primary" id="armyTrain">Train ${CONFIG.infBatch} · ${CONFIG.infBatch * CONFIG.infCost} res</button>
        <button class="btn btn-mini btn-ghost" id="armyLevel" ${a.lvl >= CONFIG.levelMax ? 'disabled' : ''}>${a.lvl >= CONFIG.levelMax ? 'Max level' : `Level up · ${nextCost} res`}</button>
      </div>
      <div class="rail-actions" style="margin-top:6px">
        <button class="btn btn-mini btn-ghost" id="railDeselect">Deselect</button>
      </div>
      <p class="rail-note">Right-click anywhere on land to march. Speed is fixed — distance only adds time.</p>`;
    body.appendChild(box);
    box.querySelector('img[data-flag]')?.addEventListener('error', (e) => { e.target.style.visibility = 'hidden'; });
    $('#railBack').addEventListener('click', homeRail);
    $('#railDeselect').addEventListener('click', homeRail);
    $('#armyTrain').addEventListener('click', () => {
      const cost = CONFIG.infBatch * CONFIG.infCost;
      if (S.res < cost) { toast(`Training needs ${cost} resources`, 'warn'); return; }
      S.res -= cost;
      a.inf += CONFIG.infBatch;
      pushLog(`${CONFIG.infBatch} infantry join the army in ${p ? p.name : 'the field'} (${fmt(a.inf)})`, 'gain');
      renderHUD(); renderArmies(); renderRail();
    });
    const upBtn = $('#armyLevel');
    if (upBtn && !upBtn.disabled) upBtn.addEventListener('click', () => {
      const cost = CONFIG.levelCost * a.lvl;
      if (S.res < cost) { toast(`Training needs ${cost} resources`, 'warn'); return; }
      S.res -= cost;
      a.lvl += 1;
      pushLog(`Army raised to level ${a.lvl}`, 'gain');
      renderHUD(); renderArmies(); renderRail();
    });
  }

  function renderSelfRail(body) {
    const n = nation(S.player);
    if (!n) return;
    const I = IDEOLOGIES[n.ideo] || IDEOLOGIES.nonaligned;
    const allies = [...S.rel.entries()].filter(([id, r]) => r === 'ally' && id !== S.player).length;
    const wars = [...S.rel.values()].filter((r) => r === 'war').length;
    const box = el('section', 'rail-block self-hero');
    box.innerHTML = `
      <div class="rail-mode-bar">
        <p class="eyebrow">Your country</p>
        <button class="btn btn-mini btn-ghost" id="railBack">Command</button>
      </div>
      <div class="rail-hero">
        <div class="flag-wrap"><img src="${nationFlagUrl(n, 80)}" alt="" data-flag /></div>
        <div><h2>${esc(n.name)}</h2><p class="ideo-line">${I.label} · ${esc(n.capital || 'no capital')}</p></div>
      </div>
      <dl class="rail-stats">
        <div><dt>Territories</dt><dd>${ownedBy(S.player)}</dd></div>
        <div><dt>Cities</dt><dd>${myCities().length}</dd></div>
        <div><dt>Factories</dt><dd>${myFacts().length}</dd></div>
        <div><dt>Infantry</dt><dd>${fmt(infOf(S.player))}</dd></div>
        <div><dt>Allies</dt><dd>${allies}</dd></div>
        <div><dt>At war</dt><dd>${wars}</dd></div>
      </dl>`;
    body.appendChild(box);
    box.querySelector('img[data-flag]')?.addEventListener('error', (e) => { e.target.style.visibility = 'hidden'; });
    $('#railBack').addEventListener('click', homeRail);

    const gov = el('section', 'rail-block');
    gov.appendChild(el('p', 'eyebrow', 'Government'));
    const grid = el('div', 'ideo-grid');
    for (const key of IDEO_ORDER) {
      const ideo = IDEOLOGIES[key];
      const b = el('button', `ideo-opt${n.ideo === key ? ' on' : ''}`);
      b.type = 'button';
      b.innerHTML = `<span class="if" style="background-image:url('${ideoFlag(key)}')"></span>
        <span class="in"><b>${ideo.label}</b><span>${ideo.blurb}</span></span>`;
      b.addEventListener('click', () => setIdeology(S.player, key));
      grid.appendChild(b);
    }
    gov.appendChild(grid);
    const hint = el('p', 'ideo-hint');
    hint.innerHTML = `${I.note} War ${I.war} PP · alliance ${I.ally} PP. Nations that share your government sign far more readily — rivals far less.`;
    gov.appendChild(hint);
    body.appendChild(gov);

    const dip = el('section', 'rail-block');
    dip.appendChild(el('p', 'eyebrow', 'World by government'));
    const tally = el('div', 'ideo-tally');
    for (const key of IDEO_ORDER) {
      const count = [...S.nations.values()].filter((x) => x.ideo === key).length;
      const row = el('div', `ideo-tally-row${n.ideo === key ? ' on' : ''}`);
      row.innerHTML = `<span class="if" style="background-image:url('${ideoFlag(key)}')"></span>
        <span class="tn">${IDEOLOGIES[key].label}</span><span class="tv">${count}</span>`;
      tally.appendChild(row);
    }
    dip.appendChild(tally);
    body.appendChild(dip);

    const nei = el('section', 'rail-block');
    nei.appendChild(el('p', 'eyebrow', 'Your neighbours'));
    const nlist = el('div', 'neigh-list');
    const ids = [...S.neighbours].filter((id) => nation(id));
    if (!ids.length) nlist.appendChild(el('p', 'empty', 'No land neighbours.'));
    for (const id of ids) {
      const nb = nation(id);
      const rel = relOf(id);
      const row = el('button', 'asset-row');
      row.innerHTML = `<span class="ai flag" style="background-image:url('${nationFlagUrl(nb, 40)}')"></span><span class="an">${esc(nb.name)}</span><span class="av rel-${rel}">${(IDEOLOGIES[nb.ideo] || IDEOLOGIES.nonaligned).label}</span>`;
      row.addEventListener('click', () => openNationRail(id));
      nlist.appendChild(row);
    }
    nei.appendChild(nlist);
    body.appendChild(nei);
  }

  function renderHomeRail(body) {
    const hint = el('section', 'rail-block');
    hint.innerHTML = `<p class="eyebrow">Command</p>
      <p class="rail-lead">Click a territory to read its country in this bar. Click one of your troops to open its menu, then right-click the map to march it. Your own flag, top left, opens your country menu.</p>`;
    body.appendChild(hint);

    const assets = el('section', 'rail-block');
    assets.appendChild(el('p', 'eyebrow', 'Your assets'));
    const list = el('div', 'asset-list');
    if (!S.cities.some((c) => c.cid === S.player) && !myFacts().length) {
      list.appendChild(el('p', 'empty', 'Nothing built yet. Factories come first — they make resources.'));
    }
    for (const c of S.cities.filter((x) => x.cid === S.player)) {
      const row = el('button', 'asset-row');
      row.innerHTML = `<span class="ai city"></span><span class="an">${esc(c.name)}</span><span class="av">city</span>`;
      row.addEventListener('click', () => openCity(c));
      list.appendChild(row);
    }
    for (const f of myFacts()) {
      const row = el('button', 'asset-row');
      row.innerHTML = `<span class="ai fact${f.active ? ' on' : ''}"></span><span class="an">${esc(f.name)}</span><span class="av">L${f.level}${f.active ? ` · ${rateOf(f)}/10s` : ' · idle'}</span>`;
      row.addEventListener('click', () => openFactory(f));
      list.appendChild(row);
    }
    for (const a of S.armies.filter((x) => x.cid === S.player)) {
      const p = armyProv(a);
      const row = el('button', 'asset-row');
      row.innerHTML = `<span class="ai army"></span><span class="an">${esc(p ? p.name : 'marching')}</span><span class="av">${fmt(a.inf)} inf · L${a.lvl}</span>`;
      row.addEventListener('click', () => selectArmy(a));
      list.appendChild(row);
    }
    assets.appendChild(list);
    body.appendChild(assets);

    const nei = el('section', 'rail-block');
    nei.appendChild(el('p', 'eyebrow', 'Your neighbours'));
    const nlist = el('div', 'neigh-list');
    const ids = [...S.neighbours].filter((id) => nation(id));
    if (!ids.length) nlist.appendChild(el('p', 'empty', 'No land neighbours.'));
    for (const id of ids) {
      const n = nation(id);
      const rel = relOf(id);
      const row = el('button', 'asset-row');
      row.innerHTML = `<span class="ai flag" style="background-image:url('${flagUrl(n.cca2, 40)}')"></span><span class="an">${esc(n.name)}</span><span class="av rel-${rel}">${rel === 'war' ? 'war' : rel === 'ally' ? 'ally' : 'neutral'}</span>`;
      row.addEventListener('click', () => openNationRail(id));
      nlist.appendChild(row);
    }
    nei.appendChild(nlist);
    body.appendChild(nei);
  }

  /* ---------------- log, hint, toast, modal ---------------- */
  function renderLog() {
    const log = $('#log');
    log.textContent = '';
    for (const item of S.log.slice(0, 40)) log.appendChild(el('p', `log-line ${item.cls || ''}`, item.text));
  }
  function pushLog(text, cls) {
    S.log.unshift({ text, cls });
    if (S.log.length > 60) S.log.length = 60;
    renderLog();
  }
  function setHint(text, sticky) {
    const h = $('#mapHint');
    if (!text) { h.textContent = sticky ? h.textContent : ''; h.classList.remove('on'); if (!sticky) h.hidden = true; return; }
    h.textContent = text;
    h.hidden = false;
    h.classList.add('on');
    if (!sticky) setTimeout(() => { if (h.textContent === text) { h.hidden = true; h.classList.remove('on'); } }, 3200);
  }
  const clearHint = () => { const h = $('#mapHint'); h.hidden = true; h.classList.remove('on'); h.textContent = ''; };
  function toast(text, kind) {
    const t = el('div', `toast ${kind || ''}`, text);
    $('#toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), 2400);
    setTimeout(() => t.remove(), 3000);
  }
  function openModal(card) {
    $('#modal').hidden = false;
    card.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeModal));
    card.querySelectorAll('img[data-flag]').forEach((img) => img.addEventListener('error', () => { img.style.visibility = 'hidden'; }));
    $('#modal').replaceChildren(card);
    $('#modal').firstChild.classList.add('show');
  }
  function closeModal() { $('#modal').hidden = true; $('#modal').textContent = ''; }

  /* ---------------- clock & AI ---------------- */
  function updateClock() {
    if (!S.player || !S.startedAt) return;
    const sec = Math.max(0, Math.floor((Date.now() - S.startedAt) / 1000));
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    $('#turnStamp').textContent = `${m}:${ss}`;
  }

  /* ---------------- setup ---------------- */
  function renderCountryList(filter = '') {
    const list = $('#countryList');
    list.textContent = '';
    const f = filter.trim().toLowerCase();
    const nations = [...S.nations.values()]
      .filter((n) => n.name.toLowerCase().includes(f))
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const n of nations) {
      const b = el('button', `cl-item${S.pick === n.id ? ' active' : ''}`);
      const dot = el('span', 'dot');
      dot.style.background = n.color;
      b.append(dot, el('span', null, n.name));
      b.addEventListener('click', () => selectNation(n.id));
      list.appendChild(b);
    }
    if (!nations.length) list.appendChild(el('p', 'empty', 'No country matches that search.'));
  }

  function selectNation(cid) {
    S.pick = cid;
    const n = S.nations.get(cid);
    const provs = S.provs.filter((p) => p.cid === cid);
    setFlag($('#ppFlag'), $('#ppFlagFallback'), n.cca2, n.name);
    $('#ppName').textContent = n.name;
    $('#ppSub').textContent = `${provs.length} provinces · ${n.capital || 'no capital'}`;
    $('#ppStats').innerHTML = `
      <div><dt>Provinces</dt><dd>${provs.length}</dd></div>
      <div><dt>Capital</dt><dd>${esc(n.capital || '—')}</dd></div>
      <div><dt>Neighbours</dt><dd>${(S.countryNb.get(cid) || new Set()).size}</dd></div>
      <div><dt>Government</dt><dd>${(IDEOLOGIES[n.ideo] || IDEOLOGIES.nonaligned).label}</dd></div>`;
    $('#startGame').disabled = false;
    renderCountryList($('#countrySearch').value);
    paint();
  }

  function startGame() {
    if (!S.pick) return;
    S.player = S.pick;
    S.phase = 'play';
    S.res = CONFIG.startRes;
    S.rp = 0;
    S.pp = CONFIG.startPP;
    S.startedAt = Date.now();
    S.ppAcc = 0;
    S.rpAcc = 0;
    S.cities = [];
    S.factories = [];
    S.armies = [];
    S.rel = new Map();
    S.passage = new Set();
    for (const n of S.nations.values()) S.rel.set(n.id, 'neutral');
    S.rel.set(S.player, 'ally');
    S.neighbours = new Set(S.countryNb.get(S.player) || []);
    S.neighbours.delete(S.player);

    S.selArmy = null;
    S.selProv = null;
    S.selNation = null;
    S.giveTo = null;
    document.body.classList.remove('giving');
    S.railMode = 'home';
    provSel.setAttribute('d', '');
    for (const p of S.provs) { p.owner = p.cid; p.annexed = false; }
    // nobody has troops until a city raises them

    $('#setup').classList.add('hidden');
    document.body.classList.remove('setup-open');
    pushLog(`You take command of ${nation(S.player).name}`, 'turn');
    pushLog('No factories are running — build one to start earning resources', 'turn');
    paint(); renderHUD(); renderRail(); renderArmies();
    setHint('Build a factory for resources, then a city to raise troops', false);
  }

  /* ---------------- boot ---------------- */
  function boot() {
    initData();
    initMap();
    document.body.classList.add('setup-open');
    renderCountryList('');
    paint();
    renderHUD();
    setHint('Pick a nation to begin — click the map or the list', true);

    $('#countrySearch').addEventListener('input', (e) => renderCountryList(e.target.value));
    $('#randomPick').addEventListener('click', () => {
      const pool = [...S.nations.values()];
      selectNation(pool[Math.floor(Math.random() * pool.length)].id);
    });
    $('#startGame').addEventListener('click', startGame);
    $('#buildBtn').addEventListener('click', openBuild);
    $('#flagWrap').addEventListener('click', () => { if (S.phase === 'play') selfRail(); });
    mapSvg.addEventListener('click', onMapClick);
    mapSvg.addEventListener('contextmenu', onMapContext);
    mapSvg.addEventListener('pointerdown', (e) => { if (e.button === 2) e.preventDefault(); });
    $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (S.giveTo) cancelGive();
        else if (S.buildKind) cancelBuild();
        else if (!$('#modal').hidden) closeModal();
      }
      if (S.buildKind && e.key === 'Enter') cancelBuild();
    });
    for (const b of document.querySelectorAll('[data-zoom]')) {
      b.addEventListener('click', () => {
        const t = d3.zoomTransform(mapSvg);
        const z = b.dataset.zoom;
        if (z === 'reset') d3.select(mapSvg).transition().duration(320).call(S.zoom.transform, d3.zoomIdentity);
        else {
          const k = clamp(t.k * (z === 'in' ? 1.6 : 1 / 1.6), 1, CONFIG.maxZoom);
          d3.select(mapSvg).transition().duration(240).call(S.zoom.scaleTo, k);
        }
      });
    }

    // everything happens live: factories, political power, research, AI patrols
    setInterval(() => {
      if (S.phase !== 'play') return;
      let gained = 0;
      for (const f of S.factories) {
        if (!f.active) continue;
        const amt = rateOf(f);
        if (f.cid === S.player) gained += amt;
        f.acc = (f.acc || 0) + 1;
        if (f.acc >= 10) {
          f.acc = 0;
          if (f.cid === S.player) { fxGain(f.lon, f.lat, `+${amt}`); }
        }
      }
      if (gained) S.res += gained / 10;

      S.ppAcc += 1;
      S.rpAcc += 1;
      let fresh = false;
      while (S.ppAcc >= CONFIG.ppEvery) { S.ppAcc -= CONFIG.ppEvery; S.pp += 1; fresh = true; }
      while (S.rpAcc >= CONFIG.rpEvery) { S.rpAcc -= CONFIG.rpEvery; S.rp += 1; fresh = true; }

      resolveBattles();
      renderHUD();
      updateClock();
    }, 1000);

    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.protocol === 'file:') {
      window.__AOW = { S, CONFIG, IDEOLOGIES, ideoAffinity, ideologyColor, landAt, findPath, openBuild, openFactory, openCity, startGame, selectNation, march, orderMove, renderHUD, paint, selectArmy, selectProvince, openNationRail, homeRail, selfRail, setIdeology, openTreaty, startGive, giveProvince, capitulate, homeLeft, claimProvince, resolveBattles, spawnInfantry, armyProv, renderRail };
    }
  }

  boot();
})();
