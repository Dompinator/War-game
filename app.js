/* Atlas of War — nations, factories, cities, docks, navy, armies & AI */
(() => {
  'use strict';

  const CONFIG = {
    cityCost: 100,
    factoryCost: 50,
    dockCost: 75,
    infCost: 5,
    infBatch: 1,
    navyCost: 15,
    warPP: 15,
    allyPP: 15,
    peacePP: 10,
    passagePP: 5,
    startRes: 200,
    startPP: 10,
    maxZoom: 45,
    levelCost: 40,
    levelMax: 5,
    rate: [2, 3, 4, 5, 10, 16], // resources per 10 seconds, by factory level - 1
    upCost: { 2: 8, 3: 16, 4: 32, 5: 64, 6: 128 },
    lvl6RP: 22,
    uniLvl6RP: 26,
    docksRP: 18,
    airbaseRP: 32,
    fighterRP: 58,
    nukeRP: 78,
    uniCost: 60,
    uniUpCost: { 2: 14, 3: 28, 4: 50, 5: 85, 6: 135 },
    uniRate: [1, 2, 4, 5, 6, 8], // RP per 30 seconds, by level 1..6
    uniEvery: 30,
    airbaseCost: 90,
    jetCost: 30,
    fighterCost: 60,
    nukeCost: 90,
    jetHP: 10,
    fighterHP: 24,
    ppEvery: 10, // seconds per political power
    rpEvery: 20,
    marchSpeed: 1.8, // constant visual map speed (SVG units/sec) for armies — never scaled by distance
    shipSpeed: 0.95, // constant visual map speed (SVG units/sec) for ships — never scaled by distance
    jetSpeed: 6.2, // aircraft fly much faster than troops and cross water freely
    fighterSpeed: 7.8,
    nukeSpeed: 9.2,
    battleDmg: 0.24, // share of strength traded per second of battle
    recruit: 1,
    recruitCost: 5,
    choicesEvery: 180, // 3 minutes per refresh of 3 Political Choices
    warProdPenalty: 20, // -20% productivity when declaring war
    tradeBoatCost: 20,
    tradeBoatSpeed: 0.52, // slower than navy warships (0.95)
    tradeReward: 10, // reference resources awarded per round trip at USA <-> Venezuela distance
    tradeRefDeg: 28, // great-circle degrees between Venezuela and US coast (= 10 resources baseline)
    tradeMinReward: 1.5, // minimum payout for ultra-short coastal hops
    tradeMaxReward: 60, // cap for extreme trans-oceanic voyages
    tradeBoatMaxHits: 3, // dies after 3 naval hits while at war
  };

  // How the computer-run nations play. `medium` is a notch above the original AI.
  const DIFFICULTY = {
    easy: {
      label: 'Easy',
      firstThink: [28, 90], think: [28, 60], budget: 8,
      income: 0.7, research: 0.7, power: 0.8, eager: 0.7,
      extraFacts: 0, extraCities: 0, shipsPeace: 2, shipsWar: 2, maxPlanes: 1,
      troopsPeace: 18, troopsWar: 30, batchPeace: 2, batchWar: 3, extraRecruits: 0,
      aggression: 0.7, warStart: 150, playerGrace: 240, warCooldown: 100, maxWars: 1, warEdge: 0,
      attackEdge: 1.0, hesitate: 0.35, cruise: 0.2, peaceAt: 0.3,
      saves: 0.4, seaStart: 360, tactical: false, allOut: false,
      tradeStart: 110, tradeChance: 0.14, maxTradeBoats: 1, tradeBuildReserve: 55,
    },
    medium: {
      label: 'Medium',
      firstThink: [12, 40], think: [14, 32], budget: 10,
      income: 1.2, research: 1.3, power: 1.15, eager: 1.15,
      extraFacts: 1, extraCities: 0, shipsPeace: 2, shipsWar: 4, maxPlanes: 2,
      troopsPeace: 34, troopsWar: 60, batchPeace: 4, batchWar: 7, extraRecruits: 1,
      aggression: 1.2, warStart: 85, playerGrace: 115, warCooldown: 65, maxWars: 1, warEdge: 0.8,
      attackEdge: 0.9, hesitate: 0, cruise: 0.1, peaceAt: 0.4,
      saves: 1, seaStart: 150, tactical: true, allOut: false,
      tradeStart: 45, tradeChance: 0.45, maxTradeBoats: 2, tradeBuildReserve: 35,
    },
    hard: {
      label: 'Hard',
      firstThink: [4, 16], think: [7, 14], budget: 24,
      income: 2, research: 2.5, power: 2, eager: 2,
      extraFacts: 3, extraCities: 1, shipsPeace: 2, shipsWar: 4, maxPlanes: 4,
      troopsPeace: 80, troopsWar: 180, batchPeace: 10, batchWar: 20, extraRecruits: 2,
      aggression: 4, warStart: 50, playerGrace: 90, warCooldown: 35, maxWars: 3, warEdge: 1.15,
      attackEdge: 1.05, hesitate: 0, cruise: 0, peaceAt: 0.65,
      saves: 1, seaStart: 75, tactical: true, allOut: true,
      tradeStart: 15, tradeChance: 0.85, maxTradeBoats: 4, tradeBuildReserve: 22,
    },
  };

  const RESEARCH_TREE = [
    { id: 'freedom', name: 'Freedom', cost: 0, req: null, x: 42, y: 50, desc: 'Starting liberty — allows cities, factories, universities & basic Jets once bases are built.' },
    { id: 'factory6', name: 'Factory Level 6', cost: 22, req: 'freedom', x: 64, y: 20, desc: 'Unlocks Factory Level 6 upgrade (16 res / 10s).' },
    { id: 'uni6', name: 'University Level 6', cost: 26, req: 'freedom', x: 86, y: 20, desc: 'Unlocks University Level 6 upgrade (8 RP / 30s).' },
    { id: 'docks', name: 'Docks', cost: 18, req: 'freedom', x: 18, y: 78, desc: 'Unlocks coastal Docks and Navy ships.' },
    { id: 'airbase', name: 'Airbase', cost: 32, req: 'freedom', x: 62, y: 72, desc: 'Unlocks Airbases and standard Jets (30 res).' },
    { id: 'fighter', name: 'Fighter Jet', cost: 58, req: 'airbase', x: 86, y: 56, desc: 'Unlocks Fighter Jets (60 res) at Airbases.' },
    { id: 'nuke', name: 'Nuke', cost: 78, req: 'airbase', x: 86, y: 84, desc: 'Unlocks Nukes (90 res) to wipe enemy territories.' },
  ];

  const POLITICAL_CHOICES = [
    // Democratic Choices
    { id: 'dem_press', ideo: 'democratic', name: 'Free Press', pp: 3, delta: 20 },
    { id: 'dem_speech', ideo: 'democratic', name: 'Freedom of Speech', pp: 4, delta: 30 },
    { id: 'dem_halls', ideo: 'democratic', name: 'Public Town Halls', pp: 2, delta: 10 },
    { id: 'dem_protest', ideo: 'democratic', name: 'Right to Protest', pp: 2, delta: -20 },
    { id: 'dem_consumer', ideo: 'democratic', name: 'Consumer Protection Laws', pp: 3, delta: -30 },
    { id: 'dem_anticorrupt', ideo: 'democratic', name: 'Anti-Corruption', pp: 4, delta: -10 },
    // Communist Choices
    { id: 'com_councils', ideo: 'communist', name: 'Workers Councils', pp: 2, delta: -30 },
    { id: 'com_aristocracy', ideo: 'communist', name: 'Abolish Aristocracy', pp: 1, delta: -20 },
    { id: 'com_literacy', ideo: 'communist', name: 'Workers Literacy Campaigns', pp: 1, delta: -10 },
    { id: 'com_posters', ideo: 'communist', name: 'State Propaganda Posters', pp: 4, delta: 20 },
    { id: 'com_housing', ideo: 'communist', name: 'Free Public Housing', pp: 3, delta: 10 },
    { id: 'com_labor', ideo: 'communist', name: 'Forced Labor Camps', pp: 2, delta: 30 },
    // Nationalist Choices
    { id: 'nat_budget', ideo: 'nationalist', name: 'Military First Budget', pp: 3, delta: 30 },
    { id: 'nat_totalwar', ideo: 'nationalist', name: 'Total War Economy', pp: 2, delta: 20 },
    { id: 'nat_domestic', ideo: 'nationalist', name: 'Buy Domestic Campaigns', pp: 1, delta: 10 },
    { id: 'nat_parades', ideo: 'nationalist', name: 'National Holidays & Parades', pp: 2, delta: -10 },
    { id: 'nat_flags', ideo: 'nationalist', name: 'Flag & Anthem Mandates', pp: 3, delta: -20 },
    { id: 'nat_textbooks', ideo: 'nationalist', name: 'State-Controlled Textbooks', pp: 4, delta: -30 },
  ];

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

  /* ---------------- Web Audio sound effects engine ---------------- */
  const SOUND_KEY = 'aow_sound_muted';
  let audioCtx = null;
  const sfxCooldown = new Map();
  function ensureAudioCtx() {
    if (S.soundMuted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { audioCtx = new AC(); } catch { return null; }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }
  function sfxTone(freq, dur, { type = 'triangle', gain = 0.09, endFreq = null, delay = 0 } = {}) {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), t0);
    if (endFreq != null) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.015, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  function sfxNoise(dur, { gain = 0.08, cutoff = 500, delay = 0 } = {}) {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(cutoff, ctx.currentTime + delay);
    const g = ctx.createGain();
    const t0 = ctx.currentTime + delay;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(ctx.destination);
    src.start(t0);
  }
  function canSfx(name, minMs = 80) {
    const now = performance.now();
    if (now - (sfxCooldown.get(name) || 0) < minMs) return false;
    sfxCooldown.set(name, now);
    return true;
  }
  const SFX = {
    click() {
      if (!canSfx('click', 55)) return;
      sfxTone(540, 0.045, { type: 'sine', gain: 0.045, endFreq: 420 });
    },
    build() {
      if (!canSfx('build', 120)) return;
      sfxTone(220, 0.09, { type: 'triangle', gain: 0.09, endFreq: 310 });
      sfxTone(330, 0.12, { type: 'triangle', gain: 0.08, delay: 0.06 });
    },
    recruit() {
      if (!canSfx('recruit', 100)) return;
      sfxTone(280, 0.08, { type: 'sawtooth', gain: 0.045, endFreq: 370 });
      sfxTone(420, 0.09, { type: 'triangle', gain: 0.06, delay: 0.05 });
    },
    research() {
      if (!canSfx('research', 160)) return;
      sfxTone(440, 0.11, { type: 'sine', gain: 0.07 });
      sfxTone(554, 0.12, { type: 'sine', gain: 0.07, delay: 0.07 });
      sfxTone(659, 0.18, { type: 'sine', gain: 0.08, delay: 0.14 });
    },
    trade() {
      if (!canSfx('trade', 260)) return;
      sfxTone(523.25, 0.09, { type: 'sine', gain: 0.07 });
      sfxTone(659.25, 0.12, { type: 'sine', gain: 0.07, delay: 0.065 });
      sfxTone(783.99, 0.16, { type: 'triangle', gain: 0.05, delay: 0.13 });
    },
    war() {
      if (!canSfx('war', 350)) return;
      sfxTone(145, 0.28, { type: 'sawtooth', gain: 0.085, endFreq: 110 });
      sfxTone(185, 0.32, { type: 'sawtooth', gain: 0.075, endFreq: 130, delay: 0.12 });
    },
    ally() {
      if (!canSfx('ally', 260)) return;
      sfxTone(392, 0.14, { type: 'triangle', gain: 0.075 });
      sfxTone(493.88, 0.16, { type: 'triangle', gain: 0.075, delay: 0.08 });
      sfxTone(587.33, 0.22, { type: 'sine', gain: 0.07, delay: 0.16 });
    },
    peace() {
      if (!canSfx('peace', 260)) return;
      sfxTone(349.23, 0.15, { type: 'sine', gain: 0.07 });
      sfxTone(440, 0.18, { type: 'sine', gain: 0.07, delay: 0.09 });
      sfxTone(523.25, 0.24, { type: 'sine', gain: 0.065, delay: 0.18 });
    },
    hit() {
      if (!canSfx('hit', 420)) return;
      sfxNoise(0.11, { gain: 0.09, cutoff: 420 });
      sfxTone(115, 0.11, { type: 'triangle', gain: 0.075, endFreq: 55 });
    },
    nukeLaunch() {
      if (!canSfx('nukeLaunch', 400)) return;
      sfxTone(240, 0.45, { type: 'sawtooth', gain: 0.065, endFreq: 760 });
    },
    nukeImpact() {
      if (!canSfx('nukeImpact', 400)) return;
      sfxNoise(0.65, { gain: 0.16, cutoff: 340 });
      sfxTone(90, 0.55, { type: 'sine', gain: 0.14, endFreq: 32 });
    },
  };
  function syncSoundButton() {
    const btn = $('#soundBtn');
    if (!btn) return;
    btn.classList.toggle('muted', !!S.soundMuted);
    btn.setAttribute('aria-pressed', S.soundMuted ? 'true' : 'false');
    btn.title = S.soundMuted ? 'Sound muted (click to unmute)' : 'Sound enabled (click to mute)';
  }
  function toggleSoundMute() {
    S.soundMuted = !S.soundMuted;
    try { localStorage.setItem(SOUND_KEY, S.soundMuted ? '1' : '0'); } catch {}
    syncSoundButton();
    if (!S.soundMuted) SFX.click();
  }

  const WORLD_EVENTS = [
    { id: 'none', name: 'None', desc: 'Normal global conditions', weight: 46, rare: false },
    { id: 'trading_crisis', name: 'Trading Crisis', desc: 'Money made in trades is cut in half', weight: 18, rare: false },
    { id: 'cold_winter', name: 'Cold Winter', desc: 'Everything moves at half speed', weight: 18, rare: false },
    { id: 'hot_summer', name: 'Hot Summer', desc: 'Everything deals half damage', weight: 14, rare: false },
    { id: 'economy_crisis', name: 'Economy Crisis', desc: 'Everything costs DOUBLE!', weight: 4, rare: true },
  ];
  const worldEventDef = (id) => WORLD_EVENTS.find((e) => e.id === id) || WORLD_EVENTS[0];
  const activeWorldEventId = () => (S.phase === 'play' && S.worldEventsEnabled && S.worldEvent ? S.worldEvent.id : 'none');
  const eventTradeMult = () => (activeWorldEventId() === 'trading_crisis' ? 0.5 : 1);
  const eventSpeedMult = () => (activeWorldEventId() === 'cold_winter' ? 0.5 : 1);
  const eventCostMult = () => (activeWorldEventId() === 'economy_crisis' ? 2 : 1);
  const eventDamageMult = () => (activeWorldEventId() === 'hot_summer' ? 0.5 : 1);
  const effCost = (base) => Math.max(1, Math.round(base * eventCostMult()));
  const effPolCost = (base) => Math.max(0, Math.round(base * eventCostMult()));
  const effRPCost = (base) => Math.max(0, Math.round(base * eventCostMult()));

  function renderWorldEventBanner(nowSec = S.startedAt ? (Date.now() - S.startedAt) / 1000 : 0) {
    const banner = $('#worldEventBanner');
    if (!banner) return;
    if (S.phase !== 'play' || !S.worldEventsEnabled || !S.worldEvent) {
      banner.hidden = true;
      return;
    }
    const def = worldEventDef(S.worldEvent.id);
    banner.hidden = false;
    banner.className = `world-event-pill${def.id !== 'none' ? ` active ev-${def.id}` : ''}`;
    const badge = $('#weBadge');
    const title = $('#weTitle');
    const desc = $('#weDesc');
    const timer = $('#weTimer');
    if (badge) badge.textContent = def.rare ? 'Rare Event' : 'World Event';
    if (title) title.textContent = `Event: ${def.name}`;
    if (desc) desc.textContent = def.desc;
    if (timer) {
      const rem = Math.max(0, Math.ceil((S.worldEvent.endSec || 0) - nowSec));
      timer.textContent = fmtCountdown(rem);
    }
  }

  function rollNextWorldEvent(nowSec = 0) {
    const prevId = S.worldEventLastId || 'none';
    const noneBlocked = S.worldEventNoneStreak >= 2;
    const pool = WORLD_EVENTS.filter((ev) => {
      if (ev.id === 'none') return !noneBlocked;
      if (ev.id === prevId) return false;
      if (ev.id === S.worldEventLastActiveId) return false;
      return true;
    });
    const list = pool.length ? pool : WORLD_EVENTS.filter((ev) => ev.id !== 'none');
    const totalW = list.reduce((s, e) => s + e.weight, 0);
    let r = Math.random() * totalW;
    let chosen = list[0];
    for (const ev of list) {
      r -= ev.weight;
      if (r <= 0) { chosen = ev; break; }
    }
    const durSec = 120 + Math.random() * 180; // 2–5 minutes
    S.worldEvent = { id: chosen.id, startSec: nowSec, endSec: nowSec + durSec };
    S.worldEventLastId = chosen.id;
    if (chosen.id === 'none') {
      S.worldEventNoneStreak = (S.worldEventNoneStreak || 0) + 1;
    } else {
      S.worldEventNoneStreak = 0;
      S.worldEventLastActiveId = chosen.id;
    }
    return chosen;
  }

  function tickWorldEvents(nowSec) {
    if (S.phase !== 'play' || !S.worldEventsEnabled) {
      renderWorldEventBanner(nowSec);
      return;
    }
    if (!S.worldEvent || nowSec >= (S.worldEvent.endSec || 0)) {
      const prevId = S.worldEvent ? S.worldEvent.id : null;
      const chosen = rollNextWorldEvent(nowSec);
      if (chosen.id !== 'none') {
        pushLog(`World Event: ${chosen.name} — ${chosen.desc}`, chosen.id === 'economy_crisis' ? 'war' : 'diplo');
        toast(`World Event: ${chosen.name} (${chosen.desc})`, chosen.id === 'economy_crisis' ? 'warn' : 'turn');
        recordReplayAction('event', '', `World Event: ${chosen.name} — ${chosen.desc}`, { forceFrame: true });
      } else if (prevId && prevId !== 'none') {
        pushLog(`World Event ended — normal conditions restored`, 'gain');
        toast('World Event ended: None', 'ok');
        recordReplayAction('event', '', 'World Event ended — normal conditions restored', { forceFrame: true });
      }
      if (prevId === 'economy_crisis' || chosen.id === 'economy_crisis' || prevId === 'trading_crisis' || chosen.id === 'trading_crisis') {
        renderRail();
      }
    }
    renderWorldEventBanner(nowSec);
  }

  const S = {
    phase: 'setup',
    difficulty: 'medium',
    multiplayer: false,
    roomCode: null,
    myId: Math.random().toString(36).slice(2, 10),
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
    productivity: 100,
    politicalChoices: [],
    choicesRefreshAt: 180,
    nextRebelCheck: 25,
    research6: false,
    research: { freedom: true, factory6: false, uni6: false, docks: false, airbase: false, fighter: false, nuke: false },
    rel: new Map(), // player<->other convenience mirror
    pairRel: new Map(), // symmetric nation-to-nation relations: "a|b" -> 'war'|'ally'|'neutral'
    passage: new Set(),
    aiPassage: new Set(), // AI nations granted passage across player territory
    alerts: [], // bottom-left notifications & incoming requests
    nextReqAt: 45,
    ai: new Map(), // cid -> { res, pp, rp, ppAcc, rpAcc, research6, research, nextThink, warCooldown, allyCooldown, ideoCooldown, reqCooldown }
    cities: [],
    factories: [],
    universities: [],
    docks: [],
    airbases: [],
    armies: [],
    ships: [],
    tradeBoats: [],
    planes: [],
    nukes: [],
    missiles: [],
    blasts: [],
    selArmy: null,
    selShip: null,
    selTradeBoat: null,
    selPlane: null,
    selProv: null,
    selNation: null,
    giveTo: null, // country id we are currently handing a territory to
    railMode: 'home', // 'home' | 'army' | 'ship' | 'trade' | 'plane' | 'nation' | 'self'
    buildKind: null,
    nukeMode: false,
    worldEventsEnabled: true,
    worldEvent: null,
    worldEventLastId: 'none',
    worldEventLastActiveId: null,
    worldEventNoneStreak: 1,
    soundMuted: (() => { try { return localStorage.getItem('aow_sound_muted') === '1'; } catch { return false; } })(),
    theme: (() => { try { const t = localStorage.getItem('aow_theme_v1'); return (t === 'hoi4' || t === 'realistic' || t === 'antique' || t === 'arctic' || t === 'tactical') ? t : 'classic'; } catch { return 'classic'; } })(),
    log: [],
    projection: null,
    pathGen: null,
    zoom: null,
    k: 1,
    neighbours: new Set(),
    sharedEdges: [],
    seq: 1,
    customMapActive: false,
    customMapMeta: { name: 'Custom World', author: 'Player' },
    editorBrushCid: null,
    editorRailMode: 'search', // 'search' | 'country'
    editorEditCid: null,
    editorSearch: '',
    editorPaintLock: false,
    // Host-owned combat outcomes must never be rolled back by delayed client snapshots.
    hostCombatAuthority: new Set(),
    hostDeadEntities: new Set(),
    // Monotonic network revisions prevent delayed Realtime packets rolling state backwards.
    playerSyncSeq: 0,
    remotePlayerSyncSeq: {},
    worldSyncSeq: 0,
    lastWorldSyncSeq: 0,
  };

  const mapSvg = $('#map');
  const baseG = $('#countryBase');
  const provG = $('#provinces');
  const cityG = $('#cityLayer');
  const factG = $('#factoryLayer');
  const uniG = $('#uniLayer');
  const dockG = $('#dockLayer');
  const airbaseG = $('#airbaseLayer');
  const tradeG = $('#tradeLayer');
  const shipG = $('#shipLayer');
  const armyG = $('#armyLayer');
  const planeG = $('#planeLayer');
  const missileG = $('#missileLayer');
  const ghostG = $('#ghostLayer');
  const provHover = $('#provHover');
  const provSel = $('#provSel');
  const seaRect = $('#sea');
  const seaTexPath = $('#seaTexture');
  const bordersPath = $('#borders');
  const coastlinePath = $('#coastline');
  const coastlineGlowPath = $('#coastlineGlow');
  const ownOutlinePath = $('#ownOutline');
  const ownMaskCut = $('#ownMaskCut');
  const allyOutlinePath = $('#allyOutline');
  const allyMaskCut = $('#allyMaskCut');
  const mapDefsEl = $('#mapDefs');
  const earthOceanBase = $('#earthOceanBase');
  const hoi4HighlightLayer = $('#hoi4HighlightLayer');
  const countryLabelsLayer = $('#countryLabels');

  const flagUrl = (cca2, w = 40) => (cca2 ? `https://flagcdn.com/w${w}/${cca2.toLowerCase()}.png` : '');

  // Supabase client for multiplayer rooms
  const SUPABASE_URL = 'https://izxffgsbaskjtzketqte.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_9Ireow3gCclg7w1ObLwvLQ_nkAdKrId';
  let supabase = null;
  let roomChannel = null;
  let mpSessionToken = null;
  let mpRoomId = null;
  let mpPollTimer = null;
  let mpLastVersion = -1;
  let mpLastLobbyAt = 0;
  let mpMapRevision = -1;
  let mpLastBuildingsJson = "";
  let mpVisualFrame = 0;
  let mpLastSnapshotAt = 0;
  let mpPollPromise = null;
  let mpPollQueued = null;
  let mpLoopId = 0;
  let mpAppliedVersion = -1;
  let mpUpdateGap = 900; // recent ms between server movement updates, leaning towards the slower ones
  let mpLastRelationsJson = '';
  let mpLastRailKey = '';
  let mpDrawnBuildingsKey = '';
  let mpCommandQueue = Promise.resolve();
  let mpCommandSince = 0; // when the command now on the wire was sent, 0 if none

  // Per frame, only slide the markers that are moving. Full redraws happen once per snapshot.
  function scheduleMultiplayerUnitAnimation() {
    if (mpVisualFrame) return;
    const frame = now => {
      mpVisualFrame = 0;
      let active = false, finished = false;
      const scale = (1 / S.k).toFixed(3);
      for (const [items, nodes] of [[S.armies, armyNodes], [S.ships, shipNodes], [S.planes, planeNodes]]) {
        for (const unit of items) {
          const tween = unit.mpTween;
          if (!tween) continue;
          const t = Math.max(0, Math.min(1, (now - tween.start) / tween.duration));
          unit.lon = tween.fromLon + (tween.toLon - tween.fromLon) * t;
          unit.lat = tween.fromLat + (tween.toLat - tween.fromLat) * t;
          if (t >= 1) { unit.mpTween = null; finished = true; }
          else active = true;
          const node = nodes.get(unit.id);
          if (!node) continue;
          const [x, y] = llXY(unit.lon, unit.lat);
          node.dataset.x = x.toFixed(2);
          node.dataset.y = y.toFixed(2);
          node.setAttribute('transform', `translate(${node.dataset.x},${node.dataset.y}) scale(${scale})`);
        }
      }
      if (active) mpVisualFrame = requestAnimationFrame(frame);
      if (finished) refreshMultiplayerRail();
    };
    mpVisualFrame = requestAnimationFrame(frame);
  }
  // Rebuilding the side panel resets scrolling and can swallow clicks, so only do it when its content changed.
  function refreshMultiplayerRail() {
    const unitKey = u => [u.id, u.cid, Math.round(u.inf ?? u.hp ?? 0), u.lvl, u.cargo && Math.round(u.cargo.inf), !!u.moving, !!u.battling];
    const selected = S.armies.find(a => a.id === S.selArmy) || S.ships.find(s => s.id === S.selShip) || S.planes.find(p => p.id === S.selPlane);
    const here = selected && !selected.mpTween ? landAt(selected.lon, selected.lat) : null;
    const key = JSON.stringify([
      S.railMode, S.selNation, S.selProv?.pid, selected?.id, here?.pid,
      Math.floor(S.pp), Math.round(S.productivity), S.research, mpLastRelationsJson,
      S.provs.map(p => p.owner).join(), mpBuildingsKey(), S.nukes.length,
      S.armies.map(unitKey), S.ships.map(unitKey), S.planes.map(unitKey),
    ]);
    if (key === mpLastRailKey) return;
    mpLastRailKey = key;
    const scroller = $('#railBody');
    const top = scroller.scrollTop;
    renderRail();
    scroller.scrollTop = top;
  }
  // Only the building fields that are visible on screen (ignores internal server timers).
  function mpBuildingsKey() {
    return JSON.stringify([S.cities, S.factories, S.universities, S.docks, S.airbases]
      .map(list => list.map(b => [b.id, b.cid, b.name, b.level, b.active, b.lon, b.lat, b.provId])));
  }
  // Commands go out one at a time, so a player's own orders never collide with each other on the server.
  function mpRequest(action, data = {}) {
    if (action !== "command") return mpSend(action, data);
    const result = mpCommandQueue.then(() => {
      mpCommandSince = performance.now();
      return mpSend(action, data).finally(() => { mpCommandSince = 0; });
    });
    mpCommandQueue = result.catch(() => {});
    return result;
  }
  async function mpSend(action, data) {
    const maxConflictRetries = action === "command" ? 8 : 0;
    for (let attempt = 0; ; attempt++) {
      const response = await fetch(SUPABASE_URL + "/functions/v1/war-game-api", {
        method: "POST",
        headers: { "Content-Type": "application/json", "apikey": SUPABASE_KEY, ...(mpSessionToken ? { "Authorization": "Bearer " + mpSessionToken } : {}) },
        body: JSON.stringify({ action, ...data })
      });
      const result = await response.json().catch(() => ({}));
      // A 409 here means the server's compare-and-swap lost a race with a world tick
      // or another player's command. The rejected write changed nothing, so safely
      // re-submit the same intent after a short jittered delay.
      if (response.status === 409 && action === "command" && attempt < maxConflictRetries &&
          /Another player changed the world at the same time/i.test(result.error || "")) {
        const delay = Math.min(900, 90 * (attempt + 1)) + Math.floor(Math.random() * 90);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      if (!response.ok) throw new Error(result.error || "Multiplayer server request failed");
      return result;
    }
  }
  function applyServerWorld(state, version) {
    if (!state || state.phase !== "running") return;
    // A reply older than what is on screen must never move the world backwards.
    if (version < mpAppliedVersion) { mpLastVersion = mpAppliedVersion; return; }
    const first = mpAppliedVersion < 0;
    const now = performance.now();
    // Slightly longer than the usual gap, so units are still gliding when the next update lands.
    const tweenDuration = Math.max(300, Math.min(2500, mpUpdateGap * 1.15));
    let unitsMoved = false;
    mpAppliedVersion = version;
    mpLastVersion = version;

    // The map is static for most ticks. Only rebuild expensive SVG layers when ownership actually changes.
    let mapChanged = false;
    if (first && Array.isArray(state.map?.nations) && state.map.nations.length) {
      const incomingIds = new Set(state.map.nations.map((mn) => String(mn.id)));
      const hasCustomShape = state.map.nations.some((mn) => !S.nations.has(String(mn.id)) || (mn.customFlags && Object.keys(mn.customFlags).length))
        || [...S.nations.keys()].some((id) => !incomingIds.has(id) && S.provs.some((p) => p.cid === id));
      for (const mn of state.map.nations) {
        const id = String(mn.id);
        const existing = S.nations.get(id);
        const merged = {
          id,
          name: mn.name || id,
          baseName: mn.baseName || mn.name || id,
          cca2: mn.cca2 != null ? mn.cca2 : (existing ? existing.cca2 : ''),
          color: mn.color || (existing ? existing.color : '#6f9f8c'),
          baseColor: mn.baseColor || mn.color || (existing ? existing.baseColor : '#6f9f8c'),
          ideoStart: mn.ideoStart || mn.ideo || (existing ? existing.ideoStart : 'nonaligned'),
          ideo: mn.ideo || mn.ideoStart || (existing ? existing.ideo : 'nonaligned'),
          capital: mn.capital != null ? mn.capital : (existing ? existing.capital : ''),
          area: existing ? existing.area : 10,
          baseEl: existing ? existing.baseEl : null,
          customFlags: mn.customFlags ? { ...mn.customFlags } : (existing?.customFlags || undefined),
          customColors: mn.customColors ? { ...mn.customColors } : (existing?.customColors || undefined),
          customNames: mn.customNames ? { ...mn.customNames } : (existing?.customNames || undefined),
        };
        S.nations.set(id, merged);
        if (merged.baseEl) {
          merged.baseEl.setAttribute('fill', merged.color);
          merged.baseEl.setAttribute('stroke', merged.color);
        }
      }
      if (hasCustomShape) {
        for (const id of [...S.nations.keys()]) if (!incomingIds.has(id)) S.nations.delete(id);
        recomputeCountryNb();
        S.customMapActive = true;
        ideoCache.clear();
        ideoPending.clear();
        mapChanged = true;
      }
    }
    if (Array.isArray(state.map?.provinces)) {
      const mapProvs = new Map(state.map.provinces.map(p => [String(p.pid), p]));
      for (const p of S.provs) {
        const remote = mapProvs.get(String(p.pid));
        if (remote) {
          const rCid = remote.cid != null ? remote.cid : p.cid;
          const rOwner = remote.owner != null ? remote.owner : '';
          if (p.cid !== rCid) { p.cid = rCid; mapChanged = true; }
          if ((rOwner === '' || nation(rOwner)) &&
              (p.owner !== rOwner || !!p.annexed !== !!remote.annexed || (p.takenFrom || null) !== (remote.takenFrom || null))) {
            p.owner = rOwner; p.annexed = !!remote.annexed; p.takenFrom = remote.takenFrom || null;
            mapChanged = true;
          }
        }
      }
      if (state.mapRevision != null) mpMapRevision = Number(state.mapRevision);
    }

    const buildings = state.buildings || [];
    const buildingsJson = JSON.stringify(buildings);
    if (buildingsJson !== mpLastBuildingsJson) {
      mpLastBuildingsJson = buildingsJson;
      const convert = b => ({ ...b, cid: b.nationId, provId: b.provinceId });
      S.cities = buildings.filter(b => b.kind === "city").map(convert);
      S.factories = buildings.filter(b => b.kind === "factory").map(convert);
      S.universities = buildings.filter(b => b.kind === "university").map(convert);
      S.docks = buildings.filter(b => b.kind === "dock").map(convert);
      S.airbases = buildings.filter(b => b.kind === "airbase").map(convert);
    }
    const buildingsKey = mpBuildingsKey();
    const buildingsChanged = buildingsKey !== mpDrawnBuildingsKey;
    mpDrawnBuildingsKey = buildingsKey;

    const mergeUnits = (incoming, current, kind) => {
      const previous = new Map(current.map(x => [String(x.id), x]));
      return (incoming || []).map(remote => {
        const unit = previous.get(String(remote.id)) || {};
        const fromLon = Number(unit.lon ?? remote.lon), fromLat = Number(unit.lat ?? remote.lat);
        const toLon = Number(remote.lon), toLat = Number(remote.lat);
        const tween = unit.mpTween;
        const target = unit.mpTarget;
        const newTarget = !target || Math.abs(toLon - target.lon) > 0.00001 || Math.abs(toLat - target.lat) > 0.00001;
        Object.assign(unit, remote, { cid: remote.nationId });
        unit.mpTarget = { lon: toLon, lat: toLat };
        unit.moving = !!remote.target;
        if (!newTarget) {
          // Same destination as before: let the current glide finish instead of restarting it.
          unit.mpTween = tween || null;
          unit.lon = tween ? fromLon : toLon; unit.lat = tween ? fromLat : toLat;
        } else if (target && Number.isFinite(toLon) && Number.isFinite(toLat)) {
          unitsMoved = true;
          unit.lon = fromLon; unit.lat = fromLat;
          unit.mpTween = { fromLon, fromLat, toLon, toLat, start: now, duration: tweenDuration };
        } else {
          unit.mpTween = null;
          unit.lon = toLon; unit.lat = toLat;
        }
        if (kind === "army") { unit.inf = remote.infantry; unit.lvl = 1; }
        return unit;
      });
    };
    S.armies = mergeUnits(state.armies, S.armies, "army");
    S.ships = mergeUnits(state.ships, S.ships, "ship");
    S.planes = mergeUnits(state.planes, S.planes, "plane");
    S.nukes = (state.nukes || []).map(x => ({ ...x, cid: x.nationId }));
    if (unitsMoved) {
      const gap = now - mpLastSnapshotAt;
      // Long gaps mean nothing was moving, so they say nothing about the server's pace.
      // Grow at once when updates slow down, shrink gently when they speed up again.
      if (mpLastSnapshotAt && gap < 3000) mpUpdateGap = gap > mpUpdateGap ? gap : mpUpdateGap * 0.85 + Math.max(200, gap) * 0.15;
      mpLastSnapshotAt = now;
    }
    const relationsJson = JSON.stringify(state.relations || {});
    const relationsChanged = relationsJson !== mpLastRelationsJson;
    mpLastRelationsJson = relationsJson;
    S.pairRel = new Map(Object.entries(state.relations || {}));
    if (S.player) {
      S.res = Number(state.resources?.[S.player]) || 0;
      S.rp = Number(state.research?.[S.player]) || 0;
      S.pp = Number(state.politicalPower?.[S.player]) || CONFIG.startPP;
      S.productivity = Number(state.productivity?.[S.player]) || 100;
      S.research = state.researchUnlocked?.[S.player] || { freedom:true, factory6:false, uni6:false, docks:false, airbase:false, fighter:false, nuke:false };
      S.research6 = !!S.research.factory6;
    }
    S.startedAt = Date.now() - (Number(state.tick) || 0) * 1000;
    S.phase = "play";
    if (first || !REC.active || REC.active.mode !== 'multiplayer') {
      initReplaySession('multiplayer');
    }
    recordMultiplayerDiff(state);
    if (first || mapChanged) { recomputeNeighbours(); paint(); }
    else if (relationsChanged) { rebuildOutlines(); renderAssets(); }
    else if (buildingsChanged) renderAssets();
    renderHUD();
    renderArmies(); renderShips(); renderPlanes();
    refreshMultiplayerRail();
    if (first) renderAlerts();
    scheduleMultiplayerUnitAnimation();
    $('#setup').classList.add('hidden');
    document.body.classList.remove('setup-open');
  }
  // One request at a time. A caller that arrives mid-request gets a fresh one right after it,
  // so "send command, then refresh" always sees the result of that command.
  function pollMultiplayer() {
    const run = () => {
      if (!mpPollPromise) mpPollPromise = fetchMultiplayer().finally(() => { mpPollPromise = null; });
      return mpPollPromise;
    };
    if (!mpPollPromise) return run();
    if (!mpPollQueued) mpPollQueued = mpPollPromise.then(() => { mpPollQueued = null; return run(); });
    return mpPollQueued;
  }
  async function refreshMultiplayerLobby() {
    mpLastLobbyAt = Date.now();
    const lobby = await mpRequest("lobby");
    for (const p of (lobby.players || [])) {
      if (p.nation_id && p.display_name) {
        REC.playerNames[p.nation_id] = p.display_name;
        if (REC.active && REC.active.mode === 'multiplayer') {
          REC.active.playerNames[p.nation_id] = p.display_name;
        }
      }
    }
    updateLobby((lobby.players || []).map(p => ({ id: p.user_id || p.display_name, host: p.role === "host", name: p.display_name, cid: p.nation_id })));
    return lobby;
  }
  async function fetchMultiplayer() {
    try {
      if (!mpLastLobbyAt || Date.now() - mpLastLobbyAt >= 5000) {
        if (mpAppliedVersion >= 0) {
          // In game, the lobby check runs alongside so it never delays a world update.
          refreshMultiplayerLobby().catch(e => console.warn("Multiplayer lobby:", e.message));
        } else if ((await refreshMultiplayerLobby()).room.status !== "running") return true;
      }
      const snap = await mpRequest("state", { sinceVersion: mpLastVersion, mapRevision: mpMapRevision });
      if (snap.unchanged) return true;
      if (S.pick && !S.player) S.player = S.pick;
      applyServerWorld(snap.state, Number(snap.version));
      return true;
    } catch (e) { console.warn("Multiplayer poll:", e.message); return false; }
  }
  // Starts requests about 500ms apart. A slow reply is followed almost at once instead of
  // waiting for the next fixed slot, and errors back off for a second.
  async function startMultiplayerLoop() {
    clearTimeout(mpPollTimer);
    const id = ++mpLoopId;
    const step = async () => {
      if (id !== mpLoopId) return;
      // Polling competes with a command for the server's world, so give a command up to 4s of room.
      if (mpCommandSince && performance.now() - mpCommandSince < 4000) { mpPollTimer = setTimeout(step, 100); return; }
      const began = performance.now();
      const ok = await pollMultiplayer();
      if (id !== mpLoopId) return;
      mpPollTimer = setTimeout(step, ok ? Math.max(250, 500 - (performance.now() - began)) : 1000);
    };
    await step();
  }
  async function startServerGame() {
    if (!S.pick) { toast("Choose a nation first", "warn"); return; }
    try {
      const activeIds = new Set(S.provs.map((p) => p.cid || p.owner).filter(Boolean));
      const map = {
        nations: [...S.nations.values()]
          .filter((n) => activeIds.has(n.id) || n.id === S.pick)
          .map((n) => ({
            id: n.id,
            name: n.name,
            baseName: n.baseName,
            cca2: n.cca2,
            color: n.color,
            baseColor: n.baseColor,
            ideoStart: n.ideoStart,
            ideo: n.ideo,
            capital: n.capital,
            ...(n.customFlags ? { customFlags: n.customFlags } : {}),
            ...(n.customColors ? { customColors: n.customColors } : {}),
            ...(n.customNames ? { customNames: n.customNames } : {}),
          })),
        provinces: S.provs.map((p) => ({
          pid: p.pid,
          cid: p.cid,
          owner: p.owner != null ? p.owner : p.cid,
          annexed: false,
          takenFrom: null,
          name: p.name,
          center: p.center,
        })),
      };
      const result = await mpRequest("start", { map, aiDifficulty: S.difficulty });
      S.player = S.pick;
      applyServerWorld(result.state, Number(result.version));
      toast("Shared Supabase world started", "ok");
    } catch (e) { toast(e.message, "warn"); }
  }

  if (window.supabase) {
    supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  }

  /* ---------------- ideologies & per-country flags/names ---------------- */
  const IDEOLOGIES = {
    democratic: {
      label: 'Democratic', blurb: 'elected rule',
      hue: 212, sat: 56, light: 46,
      note: 'Treaties come easily, wars are expensive to sell at home.',
      war: 20, ally: 15,
    },
    communist: {
      label: 'Communist', blurb: 'one-party rule',
      hue: 0, sat: 66, light: 42,
      note: 'Fellow socialist states are quick to sign. Old rivals will not.',
      war: 15, ally: 15,
    },
    nationalist: {
      label: 'Nationalist', blurb: 'strongman rule',
      hue: 22, sat: 58, light: 38,
      note: 'War is easy to declare. Alliances are harder to sell.',
      war: 10, ally: 15,
    },
    nonaligned: {
      label: 'Non-aligned', blurb: 'neutral course',
      hue: 158, sat: 26, light: 44,
      note: 'Nobody loves you, nobody hates you. Borders open a little easier.',
      war: 15, ally: 15,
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
  const IDEO_BY_ID = new Map(window.NATIONS.map((n) => [n.id, IDEO_START.get(n.cca2) || 'nonaligned']));
  const ideoOf = (cid) => IDEO_BY_ID.get(cid) || 'nonaligned';

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function nationNameForIdeo(n, ideo) {
    if (!n) return '';
    if (n.customNames && n.customNames[ideo] && String(n.customNames[ideo]).trim()) {
      return String(n.customNames[ideo]).trim();
    }
    const base = n.baseName || n.name;
    if (!ideo || ideo === n.ideoStart) return base;
    const h = hashStr(`${n.id}:${ideo}`);
    const clean = base.replace(/^The\s+/i, '');
    const needsThe = /^(United |Netherlands|Philippines|Bahamas|Gambia|Maldives|Seychelles|Comoros|Czech)/i.test(clean);
    const ofName = needsThe ? `the ${clean}` : clean;
    const forms = {
      communist: [
        `People's Republic of ${ofName}`,
        `Socialist Republic of ${ofName}`,
        `Union of ${ofName}`,
        `People's Commune of ${ofName}`,
      ],
      nationalist: [
        `Empire of ${ofName}`,
        `National State of ${ofName}`,
        `Sovereign Realm of ${ofName}`,
        `Iron Front of ${ofName}`,
      ],
      democratic: [
        `Republic of ${ofName}`,
        `Federal Republic of ${ofName}`,
        `Commonwealth of ${ofName}`,
        `Free Republic of ${ofName}`,
      ],
      nonaligned: [
        `Free State of ${ofName}`,
        `Neutral Republic of ${ofName}`,
        `Confederation of ${ofName}`,
        `Independent ${clean}`,
      ],
    };
    const list = forms[ideo] || forms.nonaligned;
    return list[h % list.length];
  }

  const ideoCache = new Map();
  const ideoPending = new Set();
  let flagRefreshTimer = 0;
  function scheduleFlagRefresh() {
    if (flagRefreshTimer) return;
    flagRefreshTimer = setTimeout(() => {
      flagRefreshTimer = 0;
      if (S.phase === 'play') {
        renderHUD();
        renderArmies();
        renderShips();
        renderRail();
        renderAlerts();
      }
    }, 40);
  }

  function fallbackIdeoSvg(n, ideo) {
    const h = hashStr(`${n ? n.id : '0'}:${ideo}`);
    const pal = {
      communist: ['#9f1d18', '#f2c64f'],
      nationalist: ['#1c1f24', '#d8a648'],
      democratic: ['#20588d', '#f2f5f7'],
      nonaligned: ['#2e6b54', '#e8ece9'],
    }[ideo] || ['#2e6b54', '#e8ece9'];
    const [c1, c2] = pal;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect width="60" height="40" fill="${c1}"/><rect x="3" y="3" width="54" height="34" fill="none" stroke="${c2}" stroke-width="1.4" opacity="0.75"/><circle cx="30" cy="20" r="${5 + (h % 3)}" fill="none" stroke="${c2}" stroke-width="1.8"/></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }

  function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
    ctx.beginPath();
    let rot = -Math.PI / 2;
    const step = Math.PI / spikes;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const x = cx + Math.cos(rot) * r;
      const y = cy + Math.sin(rot) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      rot += step;
    }
    ctx.closePath();
  }

  function composeFlagVariant(img, n, ideo) {
    const W = 84, H = 56;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return fallbackIdeoSvg(n, ideo);

    const h1 = hashStr(`${n ? n.id : '0'}:${n ? n.cca2 : ''}:${ideo}:1`);
    const h2 = hashStr(`${n ? n.id : '0'}:${ideo}:2`);

    // 1. Draw the actual normal country flag as the dominant base
    ctx.save();
    if (ideo === 'nationalist') ctx.filter = 'contrast(1.12) saturate(0.92)';
    else if (ideo === 'communist') ctx.filter = 'saturate(1.1) contrast(1.06)';
    else if (ideo === 'nonaligned') ctx.filter = 'saturate(0.84) brightness(0.97)';
    else ctx.filter = 'saturate(1.05) brightness(1.03)';
    ctx.drawImage(img, 0, 0, W, H);
    ctx.restore();

    // 2. Subtle ideology glaze + slight trim/stripe variant so it remains clearly the same country flag
    const variant = h1 % 3;
    if (ideo === 'communist') {
      ctx.fillStyle = 'rgba(175, 22, 18, 0.22)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(244, 200, 82, 0.78)';
      if (variant === 0) {
        ctx.fillRect(0, 0, W, 3);
        ctx.fillRect(0, H - 3, W, 3);
      } else if (variant === 1) {
        ctx.fillStyle = 'rgba(155, 20, 18, 0.75)';
        ctx.fillRect(0, 0, 10, H);
        ctx.fillStyle = 'rgba(244, 200, 82, 0.85)';
        ctx.fillRect(9, 0, 2, H);
      } else {
        ctx.strokeStyle = 'rgba(244, 200, 82, 0.75)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(2, 2, W - 4, H - 4);
      }
    } else if (ideo === 'nationalist') {
      ctx.fillStyle = 'rgba(20, 16, 12, 0.22)';
      ctx.fillRect(0, 0, W, H);
      if (variant === 0) {
        ctx.strokeStyle = 'rgba(218, 168, 72, 0.85)';
        ctx.lineWidth = 3;
        ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
      } else if (variant === 1) {
        ctx.fillStyle = 'rgba(18, 20, 24, 0.75)';
        ctx.fillRect(0, 0, 11, H);
        ctx.fillStyle = 'rgba(218, 168, 72, 0.88)';
        ctx.fillRect(10, 0, 2, H);
      } else {
        ctx.fillStyle = 'rgba(18, 20, 24, 0.72)';
        ctx.fillRect(0, 0, W, 3.5);
        ctx.fillRect(0, H - 3.5, W, 3.5);
        ctx.fillStyle = 'rgba(218, 168, 72, 0.82)';
        ctx.fillRect(0, 3.5, W, 1.2);
        ctx.fillRect(0, H - 4.7, W, 1.2);
      }
    } else if (ideo === 'democratic') {
      ctx.fillStyle = 'rgba(28, 92, 172, 0.16)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(240, 246, 255, 0.72)';
      if (variant === 0) {
        ctx.fillRect(0, 0, W, 2.5);
        ctx.fillRect(0, H - 2.5, W, 2.5);
      } else if (variant === 1) {
        ctx.fillStyle = 'rgba(28, 76, 138, 0.72)';
        ctx.fillRect(0, 0, 9, H);
        ctx.fillStyle = 'rgba(240, 246, 255, 0.82)';
        ctx.fillRect(8.5, 0, 1.5, H);
      } else {
        ctx.strokeStyle = 'rgba(240, 246, 255, 0.7)';
        ctx.lineWidth = 2;
        ctx.strokeRect(2, 2, W - 4, H - 4);
      }
    } else {
      ctx.fillStyle = 'rgba(40, 92, 74, 0.17)';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(232, 240, 232, 0.68)';
      ctx.lineWidth = 2;
      if (variant === 0) ctx.strokeRect(2, 2, W - 4, H - 4);
      else {
        ctx.fillStyle = 'rgba(232, 240, 232, 0.68)';
        ctx.fillRect(0, 0, W, 2.2);
        ctx.fillRect(0, H - 2.2, W, 2.2);
      }
    }

    // 3. Small crisp ideology emblem overlaid cleanly on upper hoist or center
    const ex = (h2 % 2 === 0 && variant !== 1) ? 18 : W * 0.5;
    const ey = (h2 % 2 === 0 && variant !== 1) ? 16 : H * 0.5;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 3;

    if (ideo === 'communist') {
      const s = 0.78;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.scale(s, s);
      const hsPaths = [
        'M -4.2 5.2 C 3.8 8.2 10.2 1.8 7.5 -5.8 C 5.8 -10.2 0.2 -11.5 -3.6 -8.8 C 0.8 -9.4 4.8 -6.6 5.4 -2.2 C 6.1 2.6 2.1 5.6 -2.6 4.0 Z',
        'M -2.5 3.6 L -7.6 8.7 A 1.35 1.35 0 1 1 -9.5 6.8 L -4.4 1.7 Z',
        'M -5.8 -6.0 L 8.8 8.6 L 7.1 10.3 L -7.5 -4.3 Z',
        'M -9.8 -2.8 L -4.2 -8.4 L -1.2 -5.4 L -4.6 -2.0 L -7.4 -0.4 Z',
      ];
      ctx.fillStyle = '#f5cf5b';
      ctx.strokeStyle = '#7a1210';
      ctx.lineWidth = 1.25;
      for (const d of hsPaths) {
        const p2 = new Path2D(d);
        ctx.stroke(p2);
        ctx.fill(p2);
      }
      ctx.restore();
    } else if (ideo === 'nationalist') {
      ctx.beginPath();
      ctx.moveTo(ex, ey - 8.5);
      ctx.lineTo(ex + 7, ey);
      ctx.lineTo(ex, ey + 8.5);
      ctx.lineTo(ex - 7, ey);
      ctx.closePath();
      ctx.fillStyle = '#e2b254';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#141619';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ex, ey, 2.3, 0, Math.PI * 2);
      ctx.fillStyle = '#141619';
      ctx.fill();
    } else if (ideo === 'democratic') {
      ctx.beginPath();
      ctx.arc(ex, ey, 7.6, 0, Math.PI * 2);
      ctx.strokeStyle = '#f2f7fc';
      ctx.lineWidth = 2;
      ctx.stroke();
      drawStar(ctx, ex, ey, 5, 4.4, 2);
      ctx.fillStyle = '#f2f7fc';
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = '#194575';
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(ex, ey, 7.2, 0, Math.PI * 2);
      ctx.strokeStyle = '#eef4ee';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      drawStar(ctx, ex, ey, 4, 6.2, 2.1);
      ctx.fillStyle = '#eef4ee';
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = '#1f3f35';
      ctx.stroke();
    }
    ctx.restore();

    try {
      return canvas.toDataURL('image/png');
    } catch {
      return fallbackIdeoSvg(n, ideo);
    }
  }

  function countryIdeoFlag(n, ideo) {
    const key = `${n ? n.id : '0'}:${ideo}`;
    if (ideoCache.has(key)) return ideoCache.get(key);
    const baseUrl = n && n.cca2 ? flagUrl(n.cca2, 80) : '';
    if (!baseUrl || typeof Image === 'undefined' || typeof document === 'undefined') {
      const fb = fallbackIdeoSvg(n, ideo);
      ideoCache.set(key, fb);
      return fb;
    }
    if (!ideoPending.has(key)) {
      ideoPending.add(key);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ideoPending.delete(key);
        ideoCache.set(key, composeFlagVariant(img, n, ideo));
        scheduleFlagRefresh();
      };
      img.onerror = () => {
        ideoPending.delete(key);
        ideoCache.set(key, fallbackIdeoSvg(n, ideo));
        scheduleFlagRefresh();
      };
      img.src = baseUrl;
    }
    // while loading (~30ms), return the real flag immediately so there is no broken flash
    return baseUrl;
  }

  const customFlagOf = (n, ideo) => (n && n.customFlags && ideo && n.customFlags[ideo]) ? n.customFlags[ideo] : '';

  /** the flag a nation flies right now — custom edited flag first, otherwise real-life flag or ideology variant */
  const nationFlagUrl = (n, w = 80) => {
    if (!n) return '';
    const activeIdeo = n.ideo || n.ideoStart || 'nonaligned';
    const custom = customFlagOf(n, activeIdeo);
    if (custom) return custom;
    return n.ideo && n.ideo !== n.ideoStart ? countryIdeoFlag(n, n.ideo) : (n.cca2 ? flagUrl(n.cca2, w) : fallbackIdeoSvg(n, activeIdeo));
  };
  const nationFlagUrlForIdeo = (n, ideo, w = 80) => {
    if (!n) return '';
    const custom = customFlagOf(n, ideo);
    if (custom) return custom;
    return ideo === n.ideoStart ? (n.cca2 ? flagUrl(n.cca2, w) : fallbackIdeoSvg(n, ideo)) : countryIdeoFlag(n, ideo);
  };

  function extractHue(col, fallback = 200) {
    const m = /^hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*\)$/i.exec(col || '');
    if (m) return +m[1];
    const hx = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(col || '').trim());
    if (!hx) return fallback;
    const r = parseInt(hx[1], 16) / 255;
    const g = parseInt(hx[2], 16) / 255;
    const b = parseInt(hx[3], 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    if (d === 0) return fallback;
    let h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? ((b - r) / d + 2) : ((r - g) / d + 4);
    return Math.round(h * 60);
  }

  /** each ideology recolours the country into its own palette, keeping a little of the original hue */
  function ideologyColor(n, ideo) {
    if (n?.customColors && n.customColors[ideo]) return n.customColors[ideo];
    if (ideo === n.ideoStart) return n.baseColor;
    const I = IDEOLOGIES[ideo] || IDEOLOGIES.nonaligned;
    const baseHue = extractHue(n.baseColor, 200);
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
  const buildingProv = (b) => {
    if (!b) return null;
    if (b.provId) {
      const p = S.byId.get(b.provId);
      if (p) return p;
    }
    const lon = b.landLon != null ? b.landLon : b.lon;
    const lat = b.landLat != null ? b.landLat : b.lat;
    const p = landAt(lon, lat);
    if (p && !b.provId) b.provId = p.pid;
    return p;
  };
  const buildingState = (b) => {
    const p = buildingProv(b);
    if (!p) return { usable: true, contested: false, owner: b.cid, holder: b.cid, prov: null };
    if (p.owner === b.cid) return { usable: true, contested: false, owner: b.cid, holder: b.cid, prov: p };
    return { usable: false, contested: true, owner: b.cid, holder: p.owner, prov: p };
  };
  const syncBuildingsInProvince = (p, force = false) => {
    if (!p || (!force && !p.annexed)) return;
    for (const b of S.cities) if (buildingProv(b) === p) b.cid = p.owner;
    for (const b of S.factories) if (buildingProv(b) === p) b.cid = p.owner;
    for (const b of S.universities) if (buildingProv(b) === p) b.cid = p.owner;
    for (const b of S.docks) if (buildingProv(b) === p) b.cid = p.owner;
    for (const b of S.airbases) if (buildingProv(b) === p) b.cid = p.owner;
  };
  const myCities = () => S.cities.filter((c) => c.cid === S.player);
  const myFacts = () => S.factories.filter((f) => f.cid === S.player);
  const myUnis = () => S.universities.filter((u) => u.cid === S.player);
  const myDocks = () => S.docks.filter((d) => d.cid === S.player);
  const myAirbases = () => S.airbases.filter((b) => b.cid === S.player);
  const myShips = () => S.ships.filter((s) => s.cid === S.player);
  const myPlanes = () => S.planes.filter((p) => p.cid === S.player);
  const myNukes = () => S.nukes.filter((k) => k.cid === S.player);
  const aiLevel = () => DIFFICULTY[S.difficulty] || DIFFICULTY.medium;
  const between = ([lo, hi]) => lo + Math.random() * (hi - lo);
  const rateOf = (f) => CONFIG.rate[clamp(f.level, 1, 6) - 1];
  const uniRateOf = (u) => CONFIG.uniRate[clamp(u.level, 1, 6) - 1];
  const prodMult = () => Math.max(0, (S.productivity ?? 100) / 100);
  const rawTotalRate = () => myFacts().filter((f) => f.active && buildingState(f).usable).reduce((s, f) => s + rateOf(f), 0);
  const totalRate = () => Math.round(rawTotalRate() * prodMult() * 10) / 10;
  const totalRPRate = () => myUnis().filter((u) => u.active && buildingState(u).usable).reduce((s, u) => s + uniRateOf(u), 0);
  const hasResearch = (id) => id === 'freedom' || !!S.research[id];
  const planeStrength = (pl) => (pl && pl.hp > 0 ? pl.hp : 0);

  function unlockResearch(id) {
    const node = RESEARCH_TREE.find((r) => r.id === id);
    if (!node) return false;
    if (hasResearch(id)) return false;
    if (node.req && !hasResearch(node.req)) {
      const reqNode = RESEARCH_TREE.find((r) => r.id === node.req);
      toast(`Research ${reqNode ? reqNode.name : node.req} first`, 'warn');
      return false;
    }
    const cost = effRPCost(node.cost);
    if (S.rp < cost) {
      toast(`${node.name} requires ${cost} RP`, 'warn');
      return false;
    }
    if (S.multiplayer) {
      mpRequest("command", { type: "research", payload: { id } })
        .then(() => { mpLastVersion = -1; pollMultiplayer(); })
        .catch(e => toast(e.message, "warn"));
      return true;
    }
    S.rp -= cost;
    S.research[id] = true;
    if (id === 'factory6') S.research6 = true;
    SFX.research();
    pushLog(`Researched: ${node.name}`, 'gain');
    recordReplayAction('research', S.player, `${actorLabelForReplay(S.player)} researched ${node.name}`);
    toast(`${node.name} unlocked!`, 'ok');
    renderHUD();
    renderRail();
    return true;
  }

  function applyProductivity(delta) {
    S.productivity = Math.max(0, Math.round((S.productivity ?? 100) + delta));
    return S.productivity;
  }

  function fmtCountdown(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  function drawPoliticalChoices(count = 3, excludeIds = []) {
    const ex = new Set(excludeIds);
    const preferred = POLITICAL_CHOICES.filter((c) => !ex.has(c.id));
    const pool = (preferred.length >= count ? preferred : [...POLITICAL_CHOICES]).slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, count);
  }

  function refreshPoliticalChoices(nowSec = (Date.now() - S.startedAt) / 1000) {
    const prevIds = (S.politicalChoices || []).map((c) => c.id);
    S.politicalChoices = drawPoliticalChoices(3, prevIds);
    S.choicesRefreshAt = nowSec + CONFIG.choicesEvery;
    if (S.railMode === 'self') renderRail();
  }

  function declareWarAsPlayer(targetCid) {
    if (!targetCid || targetCid === S.player) return false;
    const rel = getRel(S.player, targetCid);
    if (rel === 'ally' || rel === 'war') return false;
    setRel(S.player, targetCid, 'war');
    applyProductivity(-CONFIG.warProdPenalty);
    return true;
  }

  const relKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  function getRel(a, b) {
    if (!a || !b) return 'neutral';
    if (a === b) return 'own';
    return S.pairRel.get(relKey(a, b)) || 'neutral';
  }
  function setRel(a, b, val) {
    if (!a || !b || a === b) return;
    const prevRel = getRel(a, b);
    if (S.multiplayer && (a === S.player || b === S.player)) {
      const targetNation = a === S.player ? b : a;
      mpRequest("command", { type: "set_relation", payload: { targetNation, relation: val } })
        .then(() => { mpLastVersion = -1; pollMultiplayer(); })
        .catch(e => toast(e.message, "warn"));
    }
    S.pairRel.set(relKey(a, b), val);
    if (a === S.player) S.rel.set(b, val);
    else if (b === S.player) S.rel.set(a, val);
    if (!S.multiplayer && prevRel !== val) {
      if (val === 'war') {
        recordReplayAction('war', a, `War declared: ${actorLabelForReplay(a)} vs ${actorLabelForReplay(b)}`, { targetCid: b, chapter: true });
      } else if (val === 'ally') {
        recordReplayAction('ally', a, `Alliance formed: ${actorLabelForReplay(a)} & ${actorLabelForReplay(b)}`, { targetCid: b });
      } else if (prevRel === 'war' && val === 'neutral') {
        recordReplayAction('peace', a, `Peace treaty signed: ${actorLabelForReplay(a)} & ${actorLabelForReplay(b)}`, { targetCid: b, chapter: true });
      }
    }
    const other = a === S.player ? b : b === S.player ? a : null;
    if (other) {
      if (val === 'war') {
        SFX.war();
        S.passage.delete(other);
        S.aiPassage.delete(other);
        clearAlertsFor(other, ['ally', 'passage']);
      } else if (val === 'ally') {
        SFX.ally();
        clearAlertsFor(other, ['ally', 'peace', 'war_decl']);
      } else if (val === 'neutral') {
        clearAlertsFor(other, ['peace', 'war_decl']);
      }
      rebuildOutlines();
    } else if (val === 'neutral') {
      const before = S.alerts.length;
      S.alerts = S.alerts.filter((al) => {
        if (al.cid === a && al.reqType === `ally_war:${b}`) return false;
        if (al.cid === b && al.reqType === `ally_war:${a}`) return false;
        return true;
      });
      if (S.alerts.length !== before) renderAlerts();
    }
  }
  const atWar = (a, b) => a !== b && getRel(a, b) === 'war';
  const relOf = (cid) => (cid === S.player ? 'own' : getRel(S.player, cid));
  const playerIdeo = () => { const n = S.player && nation(S.player); return n ? n.ideo : 'nonaligned'; };
  const ideoCost = (ideo, kind) => {
    const I = IDEOLOGIES[ideo] || IDEOLOGIES.nonaligned;
    if (kind === 'war') return I.war;
    if (kind === 'ally') return CONFIG.allyPP;
    return CONFIG[kind === 'peace' ? 'peacePP' : 'passagePP'];
  };
  const polCost = (kind) => effPolCost(ideoCost(playerIdeo(), kind));

  const armyStrength = (a) => (a && a.inf > 0 ? a.inf * (1 + 0.2 * ((a.lvl || 1) - 1)) : 0);
  const shipStrength = (s) => (s && s.cargo && s.cargo.inf > 0 ? s.cargo.inf * (1 + 0.2 * ((s.cargo.lvl || 1) - 1)) : 0);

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

  function landAtExact(lon, lat) {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
    const arr = index.get(bkey(lon, lat));
    if (!arr) return null;
    for (const p of arr) {
      const b = p.bbox;
      if (lon < b[0] - 0.002 || lon > b[2] + 0.002 || lat < b[1] - 0.002 || lat > b[3] + 0.002) continue;
      if (provHit(p, lon, lat)) return p;
    }
    return null;
  }

  /* ---------------- data ---------------- */
  function initData() {
    for (const n of window.NATIONS) {
      const ideoStart = ideoOf(n.id);
      S.nations.set(n.id, {
        id: n.id, name: n.name, baseName: n.name, cca2: n.cca2 || '', color: n.color,
        baseColor: n.color, ideoStart, ideo: ideoStart,
        capital: n.capital, area: n.area,
      });
    }
    const edgeMap = new Map();
    for (const f of window.PROVINCES) {
      const rings = f.g.map((poly) => {
        const rs = poly.map(decodeRing);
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
        pid: f.p, name: f.n, cid: f.c, origCid: f.c, country: f.y, origName: f.n, origCapital: !!f.k,
        cca2: f.f, capital: !!f.k, owner: f.c, annexed: false,
        geom, rings, bbox, center: [sx / biggest.length, sy / biggest.length],
        _coast: null, edges: [],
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

      // collect shared border segments between distinct provinces for live dynamic borders
      for (const poly of rings) {
        for (const r of poly) {
          for (let i = 0; i < r.length - 1; i++) {
            const a = r[i], b = r[i + 1];
            const ax = Math.round(a[0] * 1000), ay = Math.round(a[1] * 1000);
            const bx = Math.round(b[0] * 1000), by = Math.round(b[1] * 1000);
            if (ax === bx && ay === by) continue;
            const s1 = `${ax},${ay}|${bx},${by}`;
            const s2 = `${bx},${by}|${ax},${ay}`;
            const ek = s1 < s2 ? s1 : s2;
            const prev = edgeMap.get(ek);
            if (!prev) edgeMap.set(ek, { p, a, b });
            else if (prev.p !== p && !prev.p2) prev.p2 = p;
          }
        }
      }
    }

    for (const e of edgeMap.values()) {
      const obj = {
        a: e.p, b: e.p2 || null, p1: e.a, p2: e.b, d: '',
        resolved: !!e.p2, internalSelf: false,
      };
      S.sharedEdges.push(obj);
      obj.a.edges.push(obj);
      if (obj.b) obj.b.edges.push(obj);
    }
  }

  /* ---------------- map & dynamic borders ---------------- */
  function initMap() {
    const topo = window.WORLD_TOPO;
    S.projection = d3.geoNaturalEarth1().fitExtent([[8, 8], [992, 544]], { type: 'Sphere' });
    S.pathGen = d3.geoPath(S.projection);

    $('#graticule').setAttribute('d', S.pathGen(d3.geoGraticule10()));
    const sphereD = S.pathGen({ type: 'Sphere' }) || '';
    $('#sphere').setAttribute('d', sphereD);
    const sphereClip = $('#worldSphereClipPath');
    if (sphereClip) sphereClip.setAttribute('d', sphereD);
    if (seaTexPath) seaTexPath.setAttribute('d', sphereD);

    // precompute projected path segments for live border updates
    for (const e of S.sharedEdges) {
      if (Math.abs(e.p1[0] - e.p2[0]) > 180) continue; // skip antimeridian wrap
      const xy1 = S.projection(e.p1);
      const xy2 = S.projection(e.p2);
      if (!xy1 || !xy2) continue;
      e.d = `M${xy1[0].toFixed(2)},${xy1[1].toFixed(2)}L${xy2[0].toFixed(2)},${xy2[1].toFixed(2)}`;
    }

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

    if (topo.objects.land) {
      const landMeshD = S.pathGen(topojson.mesh(topo, topo.objects.land)) || '';
      const landFillD = S.pathGen(topojson.feature(topo, topo.objects.land)) || '';
      const landClip = $('#worldLandClipPath');
      if (landClip) landClip.setAttribute('d', landFillD);
      if (coastlinePath) coastlinePath.setAttribute('d', landMeshD);
      if (coastlineGlowPath) coastlineGlowPath.setAttribute('d', landMeshD);
    }
    rebuildBorders();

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
    mapSvg.addEventListener('pointerleave', () => { hover(null); clearDockGhost(); });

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

  function resolveProvEdges(p) {
    if (!p || p._edgesResolved) return;
    p._edgesResolved = true;
    for (const e of p.edges) {
      if (e.resolved) continue;
      e.resolved = true;
      const dx = e.p2[0] - e.p1[0], dy = e.p2[1] - e.p1[1];
      const len = Math.hypot(dx, dy);
      if (len < 1e-6) continue;
      const mx = (e.p1[0] + e.p2[0]) * 0.5, my = (e.p1[1] + e.p2[1]) * 0.5;
      const nx = -dy / len, ny = dx / len;
      let foundOther = null, bothSame = false;
      for (const off of [0.012, 0.035]) {
        const l = landAtExact(mx + nx * off, my + ny * off);
        const r = landAtExact(mx - nx * off, my - ny * off);
        if (l && r && l === p && r === p) { bothSame = true; break; }
        const other = (l && l !== p) ? l : (r && r !== p) ? r : null;
        if (other) { foundOther = other; break; }
      }
      if (foundOther) {
        e.b = foundOther;
        foundOther.edges.push(e);
      } else if (bothSame) {
        e.internalSelf = true;
      }
    }
  }

  function resolveBorderRegion(p) {
    if (!p) return;
    resolveProvEdges(p);
    const b = p.bbox;
    for (const q of S.provs) {
      if (q === p || q._edgesResolved) continue;
      const qb = q.bbox;
      if (qb[2] < b[0] - 0.05 || qb[0] > b[2] + 0.05 || qb[3] < b[1] - 0.05 || qb[1] > b[3] + 0.05) continue;
      resolveProvEdges(q);
    }
  }

  function rebuildHoi4Overlay(focusCid) {
    if (!mapDefsEl || !hoi4HighlightLayer || !countryLabelsLayer) return;
    mapDefsEl.querySelectorAll('.h4-clip').forEach((node) => node.remove());
    hoi4HighlightLayer.textContent = '';
    countryLabelsLayer.textContent = '';
    if (S.theme !== 'hoi4' || S.phase === 'editor') return;

    const defsFrag = document.createDocumentFragment();
    const hlFrag = document.createDocumentFragment();
    const lblFrag = document.createDocumentFragment();

    const ownerProvs = new Map();
    for (const p of S.provs) {
      if (!p.owner || !p.d) continue;
      let list = ownerProvs.get(p.owner);
      if (!list) { list = []; ownerProvs.set(p.owner, list); }
      list.push(p);
    }

    const ownerEdges = new Map();
    for (const e of S.sharedEdges) {
      if (!e.d || e.internalSelf) continue;
      const oa = e.a?.owner || null;
      const ob = e.b?.owner || null;
      if (oa && oa !== ob) {
        let arr = ownerEdges.get(oa);
        if (!arr) { arr = []; ownerEdges.set(oa, arr); }
        arr.push(e.d);
      }
      if (ob && ob !== oa) {
        let arr = ownerEdges.get(ob);
        if (!arr) { arr = []; ownerEdges.set(ob, arr); }
        arr.push(e.d);
      }
    }

    const relActive = S.phase === 'play' || S.phase === 'replay';
    for (const [cid, provs] of ownerProvs) {
      const n = nation(cid);
      if (!n) continue;
      const isOwn = !!(focusCid && cid === focusCid);
      const isAlly = !!(focusCid && !isOwn && relActive && getRel(focusCid, cid) === 'ally');
      const fillD = provs.map((p) => p.d).join('');
      const edgeD = (ownerEdges.get(cid) || []).join('');
      const clipId = `h4c_${cid}`;

      const cp = sEl('clipPath', { id: clipId, class: 'h4-clip' });
      cp.appendChild(sEl('path', { d: fillD }));
      defsFrag.appendChild(cp);

      // Find largest connected component & bounding geometry (shared for ribbon sizing + label fit)
      const provSet = new Set(provs);
      const visited = new Set();
      const ptsByProv = new Map();
      let totalArea = 0;
      for (const p of provs) {
        const [px, py] = llXY(p.center[0], p.center[1]);
        const b0 = llXY(p.bbox[0], p.bbox[3]);
        const b1 = llXY(p.bbox[2], p.bbox[1]);
        const pw = Math.max(0.35, Math.abs(b1[0] - b0[0]));
        const ph = Math.max(0.35, Math.abs(b1[1] - b0[1]));
        const area = pw * ph;
        totalArea += area;
        ptsByProv.set(p, {
          px, py, pw, ph, area,
          minX: Math.min(b0[0], b1[0]), maxX: Math.max(b0[0], b1[0]),
          minY: Math.min(b0[1], b1[1]), maxY: Math.max(b0[1], b1[1]),
        });
      }

      let bestComp = null;
      let bestArea = -1;
      for (const startP of provs) {
        if (visited.has(startP)) continue;
        const comp = [];
        const q = [startP];
        visited.add(startP);
        let areaSum = 0;
        while (q.length) {
          const cur = q.pop();
          comp.push(cur);
          const curMeta = ptsByProv.get(cur);
          areaSum += curMeta.area;
          for (const ed of cur.edges) {
            const nb = ed.a === cur ? ed.b : ed.a;
            if (!nb || visited.has(nb) || !provSet.has(nb)) continue;
            const nbMeta = ptsByProv.get(nb);
            if (Math.abs(nbMeta.px - curMeta.px) > 120) continue; // skip antimeridian wrap
            visited.add(nb);
            q.push(nb);
          }
        }
        if (areaSum > bestArea) {
          bestArea = areaSum;
          bestComp = comp;
        }
      }

      // Scale inner border ribbon proportional to nation size so tiny states glow crisply without flooding
      const glowScale = clamp(Math.sqrt(Math.max(1, bestArea > 0 ? bestArea : totalArea)) * 0.42, 2.4, 13.5);
      const g = sEl('g', { 'clip-path': `url(#${clipId})` });
      if (isOwn) {
        g.appendChild(sEl('path', { d: fillD, fill: '#283038', 'fill-opacity': '0.68' }));
        if (edgeD) {
          g.appendChild(sEl('path', {
            d: edgeD, fill: 'none', stroke: '#d8ab4c', 'stroke-width': (glowScale * 0.55).toFixed(2),
            'stroke-opacity': '0.26', 'stroke-linejoin': 'round',
          }));
          g.appendChild(sEl('path', {
            d: edgeD, fill: 'none', stroke: '#f0cc75', 'stroke-width': Math.min(1.6, glowScale * 0.18).toFixed(2),
            'stroke-opacity': '0.52', 'stroke-linejoin': 'round',
          }));
        }
      } else if (isAlly) {
        g.appendChild(sEl('path', { d: fillD, fill: '#233329', 'fill-opacity': '0.68' }));
        if (edgeD) {
          g.appendChild(sEl('path', {
            d: edgeD, fill: 'none', stroke: '#62b372', 'stroke-width': (glowScale * 0.6).toFixed(2),
            'stroke-opacity': '0.32', 'stroke-linejoin': 'round',
          }));
          g.appendChild(sEl('path', {
            d: edgeD, fill: 'none', stroke: '#8ce09b', 'stroke-width': Math.min(1.6, glowScale * 0.18).toFixed(2),
            'stroke-opacity': '0.55', 'stroke-linejoin': 'round',
          }));
        }
      } else {
        g.appendChild(sEl('path', { d: fillD, fill: n.color, 'fill-opacity': '0.42' }));
        if (edgeD) {
          g.appendChild(sEl('path', {
            d: edgeD, fill: 'none', stroke: n.color, 'stroke-width': (glowScale * 1.15).toFixed(2),
            'stroke-opacity': '0.34', 'stroke-linejoin': 'round',
          }));
          g.appendChild(sEl('path', {
            d: edgeD, fill: 'none', stroke: lighten(n.color, 0.12), 'stroke-width': (glowScale * 0.54).toFixed(2),
            'stroke-opacity': '0.62', 'stroke-linejoin': 'round',
          }));
          g.appendChild(sEl('path', {
            d: edgeD, fill: 'none', stroke: lighten(n.color, 0.36), 'stroke-width': Math.min(1.9, glowScale * 0.22).toFixed(2),
            'stroke-opacity': '0.92', 'stroke-linejoin': 'round',
          }));
        }
      }
      hlFrag.appendChild(g);

      // Country labels ONLY for other countries (never own country or alliances)
      if (!isOwn && !isAlly && bestComp && bestComp.length) {
        let wSum = 0, cx0 = 0, cy0 = 0;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const p of bestComp) {
          const m = ptsByProv.get(p);
          wSum += m.area;
          cx0 += m.px * m.area;
          cy0 += m.py * m.area;
          if (m.minX < minX) minX = m.minX;
          if (m.maxX > maxX) maxX = m.maxX;
          if (m.minY < minY) minY = m.minY;
          if (m.maxY > maxY) maxY = m.maxY;
        }
        cx0 /= wSum;
        cy0 /= wSum;

        // Compute true principal orientation eigenvector (allows near-vertical labels like FRANCE)
        let cxx = 0, cyy = 0, cxy = 0;
        for (const p of bestComp) {
          const m = ptsByProv.get(p);
          const dx = m.px - cx0, dy = m.py - cy0;
          cxx += m.area * dx * dx;
          cyy += m.area * dy * dy;
          cxy += m.area * dx * dy;
        }
        const trace = cxx + cyy;
        const disc = Math.hypot(cxx - cyy, 2 * cxy);
        const lam1 = 0.5 * (trace + disc);
        const lam2 = Math.max(1e-6, 0.5 * (trace - disc));
        const elong = Math.sqrt(lam1 / lam2);

        let ang = bestComp.length > 1 ? (0.5 * Math.atan2(2 * cxy, cxx - cyy) * 180) / Math.PI : 0;
        if (!Number.isFinite(ang)) ang = 0;
        if (elong < 1.28) ang *= 0.48;
        ang = clamp(ang, -80, 80);

        const rad = (ang * Math.PI) / 180;
        const ux = Math.cos(rad), uy = Math.sin(rad);
        const vx = -uy, vy = ux;
        const boxDiag = Math.max(1.5, Math.hypot(maxX - minX, maxY - minY));

        const inCompXY = (x, y) => {
          if (x < minX || x > maxX || y < minY || y > maxY) return false;
          const ll = S.projection.invert([x, y]);
          if (!ll) return false;
          const lon = ll[0], lat = ll[1];
          for (const p of bestComp) {
            const m = ptsByProv.get(p);
            if (x < m.minX || x > m.maxX || y < m.minY || y > m.maxY) continue;
            if (provHit(p, lon, lat)) return true;
          }
          return false;
        };

        const rayExtent = (ax, ay, dx, dy, maxDist) => {
          const step = clamp(maxDist / 28, 0.22, 2.2);
          let lastIn = 0;
          let d = step;
          let misses = 0;
          for (; d <= maxDist; d += step) {
            if (inCompXY(ax + dx * d, ay + dy * d)) {
              lastIn = d;
              misses = 0;
            } else {
              misses++;
              if (misses > 1 || d - lastIn > step * 1.5) break;
            }
          }
          return Math.max(lastIn, step * 0.6);
        };

        // Pick best interior anchor from centroid + largest provinces so concave countries never leak
        const sortedProvs = bestComp.slice().sort((a, b) => ptsByProv.get(b).area - ptsByProv.get(a).area);
        const cands = [[cx0, cy0]];
        for (let i = 0; i < Math.min(5, sortedProvs.length); i++) {
          const m = ptsByProv.get(sortedProvs[i]);
          cands.push([m.px, m.py]);
          cands.push([(cx0 + m.px) * 0.5, (cy0 + m.py) * 0.5]);
        }

        let bestCx = cx0, bestCy = cy0, bestW = 0, bestH = 0, bestScore = -1;
        for (const [tx, ty] of cands) {
          if (!inCompXY(tx, ty)) continue;
          const rPos = rayExtent(tx, ty, ux, uy, boxDiag * 0.65);
          const rNeg = rayExtent(tx, ty, -ux, -uy, boxDiag * 0.65);
          const uPos = rayExtent(tx, ty, vx, vy, boxDiag * 0.55);
          const uNeg = rayExtent(tx, ty, -vx, -vy, boxDiag * 0.55);
          const midU = (rPos - rNeg) * 0.4;
          const midV = (uPos - uNeg) * 0.4;
          const rx = tx + ux * midU + vx * midV;
          const ry = ty + uy * midU + vy * midV;
          const useX = inCompXY(rx, ry) ? rx : tx;
          const useY = inCompXY(rx, ry) ? ry : ty;
          const w = (useX === rx ? (rayExtent(useX, useY, ux, uy, boxDiag * 0.65) + rayExtent(useX, useY, -ux, -uy, boxDiag * 0.65)) : (rPos + rNeg));
          const h = (useX === rx ? (rayExtent(useX, useY, vx, vy, boxDiag * 0.55) + rayExtent(useX, useY, -vx, -vy, boxDiag * 0.55)) : (uPos + uNeg));
          const score = Math.min(w, h * 3.5) * Math.sqrt(Math.max(0.01, w * h));
          if (score > bestScore) {
            bestScore = score;
            bestCx = useX;
            bestCy = useY;
            bestW = w;
            bestH = h;
          }
        }

        const labelText = String(n.name || '').trim().toUpperCase();
        if (labelText && bestScore > 0 && bestW >= 1.8 && bestH >= 0.9) {
          // Base font-size in CSS is 24px (avoids Chromium subpixel text bug), scaled linearly via SVG transform!
          const charWBase = 24 * 0.66; // Cinzel bold uppercase + 0.14em letter-spacing
          const lineHBase = 24 * 1.08;
          const fitRatioW = bestW < 18 ? 0.88 : 0.80;
          const fitRatioH = bestH < 12 ? 0.82 : 0.72;
          const targetW = bestW * fitRatioW;
          const targetH = bestH * fitRatioH;

          const lines1 = [labelText];
          let chosenLines = lines1;
          let chosenScale = Math.min(targetW / (Math.max(2, labelText.length) * charWBase), targetH / lineHBase);

          if (labelText.includes(' ') && labelText.length >= 10) {
            const words = labelText.split(/\s+/);
            if (words.length >= 2) {
              for (let split = 1; split < words.length; split++) {
                const l1 = words.slice(0, split).join(' ');
                const l2 = words.slice(split).join(' ');
                const maxLen = Math.max(l1.length, l2.length);
                const s2 = Math.min(targetW / (maxLen * charWBase), targetH / (lineHBase * 2.02));
                if (s2 > chosenScale * 1.16) {
                  chosenScale = s2;
                  chosenLines = [l1, l2];
                }
              }
            }
          }

          chosenScale = clamp(chosenScale, 0, 14.5 / 24);
          if (chosenScale * 24 >= 0.72) {
            const rotPart = Math.abs(ang) > 1.2 ? ` rotate(${ang.toFixed(1)})` : '';
            const txt = sEl('text', {
              class: 'country-label',
              x: '0',
              y: '0',
              transform: `translate(${bestCx.toFixed(2)},${bestCy.toFixed(2)})${rotPart} scale(${chosenScale.toFixed(4)})`,
            });
            if (chosenLines.length === 1) {
              txt.textContent = chosenLines[0];
            } else {
              const t1 = sEl('tspan', { x: '0', dy: '-0.54em' });
              t1.textContent = chosenLines[0];
              const t2 = sEl('tspan', { x: '0', dy: '1.14em' });
              t2.textContent = chosenLines[1];
              txt.append(t1, t2);
            }
            lblFrag.appendChild(txt);
          }
        }
      }
    }

    mapDefsEl.appendChild(defsFrag);
    hoi4HighlightLayer.appendChild(hlFrag);
    countryLabelsLayer.appendChild(lblFrag);
  }

  function rebuildOutlines() {
    if (!ownOutlinePath || !ownMaskCut || !allyOutlinePath || !allyMaskCut) return;
    const focusCid = S.phase === 'play' ? S.player : S.phase === 'replay' ? (REP.data?.player || null) : S.pick;
    const ownParts = [];
    const allyParts = [];
    if (focusCid) {
      for (const p of S.provs) {
        if (!p.d) continue;
        if (p.owner === focusCid) ownParts.push(p.d);
        else if ((S.phase === 'play' || S.phase === 'replay') && getRel(focusCid, p.owner) === 'ally') allyParts.push(p.d);
      }
    }
    const ownD = ownParts.join('');
    const allyD = allyParts.join('');
    ownMaskCut.setAttribute('d', ownD);
    ownOutlinePath.setAttribute('d', ownD);
    allyMaskCut.setAttribute('d', allyD);
    allyOutlinePath.setAttribute('d', allyD);
    rebuildHoi4Overlay(focusCid);
  }

  function rebuildBorders() {
    if (!bordersPath) return;
    const parts = [];
    for (const e of S.sharedEdges) {
      if (!e.d || !e.b || e.internalSelf) continue;
      if (e.a.owner !== e.b.owner) parts.push(e.d);
    }
    bordersPath.setAttribute('d', parts.join(''));
    rebuildOutlines();
  }

  function recomputeNeighbours() {
    if (!S.player) return;
    const nb = new Set();
    for (const e of S.sharedEdges) {
      if (!e.b) continue;
      if (e.a.owner === S.player && e.b.owner !== S.player) nb.add(e.b.owner);
      else if (e.b.owner === S.player && e.a.owner !== S.player) nb.add(e.a.owner);
    }
    // include initial maritime/adjacent neighbours whose homeland borders ours if needed
    S.neighbours = nb;
  }

  function neighboursOf(cid) {
    const nb = new Set();
    for (const e of S.sharedEdges) {
      if (!e.b) continue;
      if (e.a.owner === cid && e.b.owner !== cid) nb.add(e.b.owner);
      else if (e.b.owner === cid && e.a.owner !== cid) nb.add(e.a.owner);
    }
    if (nb.size === 0 && S.countryNb.has(cid)) {
      for (const other of S.countryNb.get(cid)) {
        if (other !== cid && ownedBy(other) > 0) nb.add(other);
      }
    }
    return nb;
  }

  let markerFrame = 0;
  function updateMarkerScale() {
    if (markerFrame) return;
    markerFrame = requestAnimationFrame(() => {
      markerFrame = 0;
      const s = (1 / S.k).toFixed(3);
      for (const g of [
        ...cityG.children, ...factG.children, ...uniG.children, ...dockG.children,
        ...airbaseG.children, ...shipG.children, ...armyG.children, ...planeG.children, ...missileG.children,
        ...[...tradeG.children].filter((el) => el.dataset && el.dataset.x),
      ]) {
        if (!g.dataset.x) continue;
        const rot = g.dataset.rot ? ` rotate(${g.dataset.rot})` : '';
        g.setAttribute('transform', `translate(${g.dataset.x},${g.dataset.y}) scale(${s})${rot}`);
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

  /* ---------------- coastline & shore snapping ---------------- */
  function getProvCoast(p) {
    if (p._coast) return p._coast;
    const pts = [];
    for (const poly of p.rings) {
      for (const r of poly) {
        const step = r.length > 160 ? 2 : 1;
        for (let i = 0; i < r.length - 1; i += step) {
          const ax = r[i][0], ay = r[i][1];
          const ni = Math.min(i + step, r.length - 1);
          const bx = r[ni][0], by = r[ni][1];
          const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
          if (L < 0.008) continue;
          const mx = (ax + bx) / 2, my = (ay + by) / 2;
          const nx = -dy / L, ny = dx / L;
          const w1 = !landAt(mx + nx * 0.08, my + ny * 0.08);
          const w2 = !landAt(mx - nx * 0.08, my - ny * 0.08);
          if (w1 === w2) continue;
          const ox = w1 ? nx : -nx, oy = w1 ? ny : -ny;
          const seaLon = mx + ox * 0.30, seaLat = my + oy * 0.30;
          const landLon = mx - ox * 0.05, landLat = my - oy * 0.05;
          if (seaLat < -84 || seaLat > 84 || seaLon < -179.5 || seaLon > 179.5) continue;
          if (!landAt(seaLon, seaLat) && provHit(p, landLon, landLat)) {
            pts.push({ prov: p, shore: [mx, my], land: [landLon, landLat], sea: [seaLon, seaLat] });
          }
        }
      }
    }
    p._coast = pts;
    return pts;
  }

  function findNearestOwnedCoast(cid, lon, lat, maxDist = 4.0) {
    let best = null;
    let bestD = maxDist;
    for (const p of S.provs) {
      if (p.owner !== cid) continue;
      const b = p.bbox;
      if (lon < b[0] - maxDist || lon > b[2] + maxDist || lat < b[1] - maxDist || lat > b[3] + maxDist) continue;
      const coast = getProvCoast(p);
      for (const pt of coast) {
        const d = dist(lon, lat, pt.shore[0], pt.shore[1]);
        if (d < bestD) { bestD = d; best = pt; }
      }
    }
    return best ? { ...best, dist: bestD } : null;
  }

  function findNearestCoastToLand(targetLon, targetLat, shipLon, shipLat) {
    const clickedProv = landAt(targetLon, targetLat);
    const candidates = [];
    if (clickedProv) {
      for (const pt of getProvCoast(clickedProv)) {
        candidates.push({ ...pt, dLand: dist(targetLon, targetLat, pt.shore[0], pt.shore[1]) });
      }
    }
    if (candidates.length === 0) {
      for (const p of S.provs) {
        const b = p.bbox;
        if (targetLon < b[0] - 8 || targetLon > b[2] + 8 || targetLat < b[1] - 8 || targetLat > b[3] + 8) continue;
        for (const pt of getProvCoast(p)) {
          candidates.push({ ...pt, dLand: dist(targetLon, targetLat, pt.shore[0], pt.shore[1]) });
        }
      }
    }
    candidates.sort((a, b) => a.dLand - b.dLand);
    // downsample candidate checks to avoid slow pathing on huge coasts
    const checked = [];
    for (const c of candidates) {
      if (checked.some((x) => dist(x.sea[0], x.sea[1], c.sea[0], c.sea[1]) < 0.35)) continue;
      checked.push(c);
      const path = findSeaPath([shipLon, shipLat], c.sea);
      if (path && path.length >= 2) return { ...c, seaPath: path };
      if (checked.length >= 18) break;
    }
    return null;
  }

  function findEmbarkCoast(army, ship) {
    const candidates = [];
    const aProv = armyProv(army);
    const searchR = 14;
    for (const p of S.provs) {
      if (p !== aProv) {
        const b = p.bbox;
        if (army.lon < b[0] - searchR || army.lon > b[2] + searchR || army.lat < b[1] - searchR || army.lat > b[3] + searchR) continue;
      }
      // prefer own/allied/passage coasts so troops don't accidentally violate neutral borders
      const rel = p.owner === army.cid ? 'own' : getRel(army.cid, p.owner);
      if (rel === 'neutral' && army.cid === S.player && !S.passage.has(p.owner)) continue;
      if (rel === 'neutral' && army.cid !== S.player) continue;
      for (const pt of getProvCoast(p)) {
        const dA = dist(army.lon, army.lat, pt.land[0], pt.land[1]);
        const dS = dist(ship.lon, ship.lat, pt.sea[0], pt.sea[1]);
        candidates.push({ ...pt, score: dA + dS * 0.45 });
      }
    }
    candidates.sort((a, b) => a.score - b.score);
    const checked = [];
    for (const c of candidates) {
      if (checked.some((x) => dist(x.shore[0], x.shore[1], c.shore[0], c.shore[1]) < 0.35)) continue;
      checked.push(c);
      const landPath = findPath([army.lon, army.lat], c.land, army.cid);
      if (!landPath || landPath.length < 2) {
        if (checked.length >= 24) break;
        continue;
      }
      const seaPath = findSeaPath([ship.lon, ship.lat], c.sea);
      if (seaPath && seaPath.length >= 2) return { ...c, landPath, seaPath };
      if (checked.length >= 24) break;
    }
    return null;
  }

  let dockGhostEl = null;
  function clearDockGhost() {
    if (dockGhostEl) { dockGhostEl.remove(); dockGhostEl = null; }
  }

  function resolveCityCoast(c) {
    if (!c) return null;
    const prov = buildingProv(c);
    if (c.coastal && c.seaLon != null && c.seaLat != null) {
      return { prov, shore: [c.lon, c.lat], sea: [c.seaLon, c.seaLat], land: [c.landLon ?? c.lon, c.landLat ?? c.lat] };
    }
    if (!prov) return null;
    const coast = getProvCoast(prov);
    let best = null;
    let bestD = 0.62;
    for (const pt of coast) {
      const d = dist(c.lon, c.lat, pt.shore[0], pt.shore[1]);
      if (d < bestD) { bestD = d; best = pt; }
    }
    if (!best) return null;
    c.coastal = true;
    c.seaLon = best.sea[0];
    c.seaLat = best.sea[1];
    c.landLon = best.land[0];
    c.landLat = best.land[1];
    return { prov, shore: [c.lon, c.lat], sea: best.sea, land: best.land };
  }
  const isCoastalCity = (c) => !!resolveCityCoast(c);

  function updateDockGhost(evt) {
    if (S.phase !== 'play' || (S.buildKind !== 'dock' && S.buildKind !== 'city')) { clearDockGhost(); return; }
    const ll = screenLL(evt);
    if (!ll || !Number.isFinite(ll[0]) || !Number.isFinite(ll[1])) { clearDockGhost(); return; }
    const overLand = landAt(ll[0], ll[1]);
    if (S.buildKind === 'city' && overLand) {
      // On land, show a coastal ring if touching shore (or nothing if purely inland)
      const nearCoast = overLand.owner === S.player ? findNearestOwnedCoast(S.player, ll[0], ll[1], 0.62) : null;
      if (!nearCoast) { clearDockGhost(); return; }
      const [sx, sy] = llXY(ll[0], ll[1]);
      if (!dockGhostEl) {
        dockGhostEl = sEl('g', { class: 'dock-ghost' });
        ghostG.appendChild(dockGhostEl);
      }
      dockGhostEl.textContent = '';
      const s = (1 / S.k).toFixed(3);
      const ring = sEl('circle', { class: 'snap-ok', cx: sx.toFixed(2), cy: sy.toFixed(2), r: (8.5 * Number(s)).toFixed(2) });
      dockGhostEl.appendChild(ring);
      return;
    }
    const maxSnapDist = S.buildKind === 'city' ? 3.8 : 3.5;
    const snap = findNearestOwnedCoast(S.player, ll[0], ll[1], maxSnapDist);
    const [cx, cy] = llXY(ll[0], ll[1]);
    if (!dockGhostEl) {
      dockGhostEl = sEl('g', { class: 'dock-ghost' });
      ghostG.appendChild(dockGhostEl);
    }
    dockGhostEl.textContent = '';
    const s = (1 / S.k).toFixed(3);
    if (snap) {
      const [sx, sy] = llXY(snap.shore[0], snap.shore[1]);
      const near = [...S.cities, ...S.factories, ...S.universities, ...S.docks, ...S.airbases].some((o) => dist(o.lon, o.lat, snap.shore[0], snap.shore[1]) < 0.6);
      const line = sEl('line', { x1: cx.toFixed(2), y1: cy.toFixed(2), x2: sx.toFixed(2), y2: sy.toFixed(2) });
      const ring = sEl('circle', {
        class: near ? 'snap-bad' : 'snap-ok',
        cx: sx.toFixed(2), cy: sy.toFixed(2), r: (9 * Number(s)).toFixed(2),
      });
      dockGhostEl.append(line, ring);
    } else {
      const ring = sEl('circle', {
        class: 'snap-bad',
        cx: cx.toFixed(2), cy: cy.toFixed(2), r: (7 * Number(s)).toFixed(2),
      });
      dockGhostEl.appendChild(ring);
    }
  }

  /* ---------------- markers (persistent DOM nodes for simultaneous movement!) ---------------- */
  function markerAt(x, y, cls, data) {
    const g = sEl('g', { class: cls });
    g.dataset.x = x.toFixed(2);
    g.dataset.y = y.toFixed(2);
    g.setAttribute('transform', `translate(${x.toFixed(2)},${y.toFixed(2)}) scale(${(1 / S.k).toFixed(3)})`);
    Object.assign(g.dataset, data);
    return g;
  }

  function isVisibleNation(cid) {
    if (S.phase === 'replay') return !!cid;
    if (S.phase !== 'play' || !S.player || !cid) return false;
    return cid === S.player || S.neighbours.has(cid) || getRel(S.player, cid) === 'war';
  }

  function isAssetVisible(asset) {
    if (!asset) return false;
    if (S.phase === 'replay') return true;
    if (isVisibleNation(asset.cid)) return true;
    const p = buildingProv(asset);
    return !!(p && isVisibleNation(p.owner));
  }

  function renderCities() {
    cityG.textContent = '';
    if (S.phase !== 'play' && S.phase !== 'replay') return;
    for (const c of S.cities) {
      if (!isAssetVisible(c)) continue;
      const st = buildingState(c);
      const coastal = isCoastalCity(c);
      const [x, y] = llXY(c.lon, c.lat);
      const g = markerAt(x, y, `city-mark${coastal ? ' coastal' : ''}${st.contested ? ' contested' : ''}`, { id: c.id });
      g.append(sEl('circle', { class: 'halo', r: '9.5' }));
      g.append(sEl('circle', { class: 'dot', r: '4.4' }));
      g.append(sEl('path', { class: 'cap', d: 'M-7 -11 h6.4 l-2 3.2 2 3.2 h-6.4 z' }));
      g.addEventListener('click', (e) => { e.stopPropagation(); if (S.phase === 'play') openCity(c); });
      cityG.appendChild(g);
    }
  }

  function renderFactories() {
    factG.textContent = '';
    if (S.phase !== 'play' && S.phase !== 'replay') return;
    for (const f of S.factories) {
      if (!isAssetVisible(f)) continue;
      const st = buildingState(f);
      const [x, y] = llXY(f.lon, f.lat);
      const g = markerAt(x, y, `factory-mark${f.active && st.usable ? ' live' : ''}${f.cid === S.player ? ' own' : ''}${st.contested ? ' contested' : ''}`, { id: f.id });
      g.append(sEl('rect', { class: 'plate', x: '-7.6', y: '-7.6', width: '15.2', height: '15.2', rx: '3.2' }));
      g.append(sEl('path', { class: 'cog', d: 'M-3.6 3.4 v-4.2 l2.2-3 2.2 3 v4.2 z M-4.6 3.4 h9.2 v1.2 h-9.2 z M-0.9 -1.2 h1.8 v2 h-1.8 z' }));
      const lvl = sEl('text', { class: 'lvl', x: '0', y: '-11.6' });
      lvl.textContent = `L${f.level}`;
      g.append(lvl);
      g.addEventListener('click', (e) => { e.stopPropagation(); if (S.phase === 'play') openFactory(f); });
      factG.appendChild(g);
    }
  }

  function renderDocks() {
    dockG.textContent = '';
    if (S.phase !== 'play' && S.phase !== 'replay') return;
    for (const d of S.docks) {
      if (!isAssetVisible(d)) continue;
      const st = buildingState(d);
      const [x, y] = llXY(d.lon, d.lat);
      const g = markerAt(x, y, `dock-mark${d.cid === S.player ? ' own' : ''}${st.contested ? ' contested' : ''}`, { id: d.id });
      g.append(sEl('rect', { class: 'plate', x: '-7.6', y: '-7.6', width: '15.2', height: '15.2', rx: '3.5' }));
      g.append(sEl('path', {
        class: 'anchor',
        d: 'M0 -4.2 v8.4 M-3 -1.8 h6 M-4.2 1.8 a4.2 4.2 0 0 0 8.4 0',
      }));
      g.addEventListener('click', (e) => { e.stopPropagation(); if (S.phase === 'play') openDock(d); });
      dockG.appendChild(g);
    }
  }

  function visibleArmies() {
    return S.armies.filter((a) => isVisibleNation(a.cid));
  }

  const armyNodes = new Map();
  function renderArmies() {
    if (S.phase !== 'play' && S.phase !== 'replay') {
      armyG.textContent = '';
      armyNodes.clear();
      return;
    }
    const vis = visibleArmies();
    const keep = new Set(vis.map((a) => a.id));
    for (const [id, node] of armyNodes) {
      if (!keep.has(id)) {
        node.remove();
        armyNodes.delete(id);
      }
    }
    const s = (1 / S.k).toFixed(3);
    for (const a of vis) {
      const [x, y] = llXY(a.lon, a.lat);
      const n = nation(a.cid);
      const cls = `army-mark${a.cid === S.player ? ' own' : ''}${S.selArmy === a.id ? ' sel' : ''}${a.battling ? ' battling' : ''}`;
      let g = armyNodes.get(a.id);
      if (!g) {
        g = sEl('g', { class: cls });
        g.dataset.id = a.id;
        const back = sEl('rect', { class: 'flagback', x: '-10.2', y: '-6.7', width: '20.4', height: '13.9', rx: '1.8' });
        const img = sEl('image', {
          x: '-9.5', y: '-6', width: '19', height: '12.5',
          preserveAspectRatio: 'xMidYMid slice', class: 'flag',
        });
        const org = sEl('rect', { class: 'orgbar', x: '-9.8', y: '-5.8', width: '2.1', height: '12.1', rx: '0.4' });
        const lvl = sEl('text', { class: 'lvl', x: '0', y: '-9.6' });
        const cnt = sEl('text', { class: 'cnt', x: '0', y: '14.6' });
        g.append(back, img, org, lvl, cnt);
        g.addEventListener('click', (e) => {
          e.stopPropagation();
          if (S.phase !== 'play') return;
          const cur = S.armies.find((q) => q.id === a.id);
          if (cur) selectArmy(cur);
        });
        armyG.appendChild(g);
        armyNodes.set(a.id, g);
      } else {
        g.setAttribute('class', cls);
      }
      g.dataset.x = x.toFixed(2);
      g.dataset.y = y.toFixed(2);
      g.setAttribute('transform', `translate(${x.toFixed(2)},${y.toFixed(2)}) scale(${s})`);
      const flag = nationFlagUrl(n, 40);
      const imgEl = g.children[1];
      if (imgEl.getAttribute('href') !== flag) imgEl.setAttribute('href', flag);
      g.children[3].textContent = `L${a.lvl}`;
      g.children[4].textContent = fmt(a.inf);
    }
  }

  function visibleShips() {
    return S.ships.filter((s) => isVisibleNation(s.cid));
  }

  const shipNodes = new Map();
  function renderShips() {
    if (S.phase !== 'play' && S.phase !== 'replay') {
      shipG.textContent = '';
      shipNodes.clear();
      return;
    }
    const vis = visibleShips();
    const keep = new Set(vis.map((sh) => sh.id));
    for (const [id, node] of shipNodes) {
      if (!keep.has(id)) {
        node.remove();
        shipNodes.delete(id);
      }
    }
    const sc = (1 / S.k).toFixed(3);
    for (const sh of vis) {
      const [x, y] = llXY(sh.lon, sh.lat);
      const n = nation(sh.cid);
      const hasCargo = !!(sh.cargo && sh.cargo.inf > 0);
      const cls = `ship-mark${sh.cid === S.player ? ' own' : ''}${S.selShip === sh.id ? ' sel' : ''}${hasCargo ? ' loaded' : ' empty-cargo'}${sh.battling ? ' battling' : ''}`;
      let g = shipNodes.get(sh.id);
      if (!g) {
        g = sEl('g', { class: cls });
        g.dataset.id = sh.id;
        const hull = sEl('path', {
          class: 'hull',
          d: 'M-11 0 L-7 6.5 L7 6.5 L11 0 L5 -1.5 L5 -6.5 L-5 -6.5 L-5 -1.5 Z',
        });
        const img = sEl('image', {
          x: '-4.2', y: '-5.8', width: '8.4', height: '5.4',
          preserveAspectRatio: 'xMidYMid slice', class: 'flag',
        });
        const cnt = sEl('text', { class: 'cnt', x: '0', y: '14.5' });
        g.append(hull, img, cnt);
        g.addEventListener('click', (e) => {
          e.stopPropagation();
          if (S.phase !== 'play') return;
          const cur = S.ships.find((q) => q.id === sh.id);
          if (cur) selectShip(cur);
        });
        shipG.appendChild(g);
        shipNodes.set(sh.id, g);
      } else {
        g.setAttribute('class', cls);
      }
      g.dataset.x = x.toFixed(2);
      g.dataset.y = y.toFixed(2);
      g.setAttribute('transform', `translate(${x.toFixed(2)},${y.toFixed(2)}) scale(${sc})`);
      const flag = nationFlagUrl(n, 40);
      const imgEl = g.children[1];
      if (imgEl.getAttribute('href') !== flag) imgEl.setAttribute('href', flag);
      g.children[2].textContent = hasCargo ? `${fmt(sh.cargo.inf)}` : '0';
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
    const directMode = S.phase === 'editor' || S.customMapActive;
    const isHoi = S.theme === 'hoi4' && S.phase !== 'editor';
    const isRealOrArc = S.theme === 'realistic' || S.theme === 'arctic';
    const n = p.owner ? nation(p.owner) : null;
    if (directMode) {
      if (!n) {
        p.el.style.fill = '#0d191b';
        p.el.style.fillOpacity = S.phase === 'editor' ? '0.68' : '0.45';
        p.el.classList.remove('occ');
        return;
      }
      if (S.phase === 'editor') {
        p.el.style.fill = n.color;
        p.el.style.fillOpacity = S.editorBrushCid === n.id ? '0.92' : '0.72';
        p.el.classList.remove('occ');
      } else if (S.phase === 'setup') {
        p.el.style.fill = n.color;
        p.el.style.fillOpacity = !S.pick ? (isRealOrArc ? '0.24' : '0.52') : S.pick === n.id ? (isRealOrArc ? '0.56' : '0.88') : (isRealOrArc ? '0.16' : '0.28');
        p.el.classList.remove('occ');
      } else {
        const occ = p.owner !== p.cid && !p.annexed;
        p.el.style.fill = isHoi ? (occ ? lighten(n.color, 0.35) : 'transparent') : (occ ? lighten(n.color, 0.45) : n.color);
        p.el.style.fillOpacity = isHoi ? (occ ? '0.24' : '0') : isRealOrArc ? (occ ? '0.52' : p.owner === S.player ? '0.48' : '0.32') : (occ ? '0.92' : p.owner === S.player ? '0.82' : '0.65');
        p.el.classList.toggle('occ', occ);
      }
      return;
    }
    if (isHoi) {
      const occ = !!(n && p.owner !== p.cid && !p.annexed);
      p.el.style.fill = occ ? lighten(n.color, 0.35) : '';
      p.el.style.fillOpacity = occ ? '0.22' : '';
      p.el.classList.toggle('occ', occ);
      return;
    }
    if (p.owner !== p.cid || !n?.baseEl) {
      if (n) {
        const occ = p.owner !== p.cid && !p.annexed;
        p.el.style.fill = p.annexed || p.owner === p.cid ? n.color : lighten(n.color, 0.45);
        p.el.style.fillOpacity = isRealOrArc ? (occ ? '0.50' : '0.44') : (p.annexed ? '0.96' : '0.92');
        p.el.classList.toggle('occ', occ);
        return;
      }
    }
    p.el.style.fill = '';
    p.el.style.fillOpacity = '';
    p.el.classList.remove('occ');
  }

  function renderUniversities() {
    uniG.textContent = '';
    if (S.phase !== 'play' && S.phase !== 'replay') return;
    for (const u of S.universities) {
      if (!isAssetVisible(u)) continue;
      const st = buildingState(u);
      const [x, y] = llXY(u.lon, u.lat);
      const g = markerAt(x, y, `uni-mark${u.active && st.usable ? ' live' : ''}${u.cid === S.player ? ' own' : ''}${st.contested ? ' contested' : ''}`, { id: u.id });
      g.append(sEl('rect', { class: 'plate', x: '-7.6', y: '-7.6', width: '15.2', height: '15.2', rx: '3.2' }));
      g.append(sEl('path', { class: 'cap', d: 'M0 -4.5 L5.2 -1.6 L0 1.2 L-5.2 -1.6 Z M-3.4 0.5 v2.8 c0 1 1.5 1.8 3.4 1.8 s3.4 -0.8 3.4 -1.8 v-2.8' }));
      const lvl = sEl('text', { class: 'lvl', x: '0', y: '-11.6' });
      lvl.textContent = `U${u.level}`;
      g.append(lvl);
      g.addEventListener('click', (e) => { e.stopPropagation(); if (S.phase === 'play') openUniversity(u); });
      uniG.appendChild(g);
    }
  }

  function renderAirbases() {
    airbaseG.textContent = '';
    if (S.phase !== 'play' && S.phase !== 'replay') return;
    for (const ab of S.airbases) {
      if (!isAssetVisible(ab)) continue;
      const st = buildingState(ab);
      const [x, y] = llXY(ab.lon, ab.lat);
      const g = markerAt(x, y, `airbase-mark${ab.cid === S.player ? ' own' : ''}${st.contested ? ' contested' : ''}`, { id: ab.id });
      g.append(sEl('rect', { class: 'plate', x: '-8.2', y: '-8.2', width: '16.4', height: '16.4', rx: '3.2' }));
      g.append(sEl('path', { class: 'runway', d: 'M-4.5 3.8 L4.5 -3.8 M-4.5 -3.8 L-1.2 -0.5 M1.2 0.5 L4.5 3.8' }));
      const badge = sEl('text', { class: 'badge', x: '0', y: '-11.8' });
      badge.textContent = 'AIR';
      g.append(badge);
      g.addEventListener('click', (e) => { e.stopPropagation(); if (S.phase === 'play') openAirbase(ab); });
      airbaseG.appendChild(g);
    }
  }

  function visiblePlanes() {
    return S.planes.filter((p) => isVisibleNation(p.cid));
  }

  const planeNodes = new Map();
  function renderPlanes() {
    if (S.phase !== 'play' && S.phase !== 'replay') {
      planeG.textContent = '';
      planeNodes.clear();
      return;
    }
    const vis = visiblePlanes();
    const keep = new Set(vis.map((p) => p.id));
    for (const [id, node] of planeNodes) {
      if (!keep.has(id)) {
        node.remove();
        planeNodes.delete(id);
      }
    }
    const sc = (1 / S.k).toFixed(3);
    for (const pl of vis) {
      const [x, y] = llXY(pl.lon, pl.lat);
      const cls = `plane-mark ${pl.kind === 'fighter' ? 'fighter' : 'jet'}${pl.cid === S.player ? ' own' : ''}${S.selPlane === pl.id ? ' sel' : ''}${pl.battling ? ' battling' : ''}`;
      let g = planeNodes.get(pl.id);
      if (!g) {
        g = sEl('g', { class: cls });
        g.dataset.id = pl.id;
        const rotG = sEl('g', { class: 'rot' });
        const wing = sEl('path', {
          class: 'wing',
          d: pl.kind === 'fighter'
            ? 'M0 -9.5 L2.2 -3 L9.5 2.5 L9.5 4.8 L2.2 2.2 L1.8 6.5 L4.4 8.5 L4.4 9.8 L0 8.2 L-4.4 9.8 L-4.4 8.5 L-1.8 6.5 L-2.2 2.2 L-9.5 4.8 L-9.5 2.5 L-2.2 -3 Z'
            : 'M0 -8.5 L1.8 -2 L8.2 3 L8.2 4.8 L1.8 2.4 L1.4 6 L3.6 7.8 L3.6 9 L0 7.6 L-3.6 9 L-3.6 7.8 L-1.4 6 L-1.8 2.4 L-8.2 4.8 L-8.2 3 L-1.8 -2 Z',
        });
        rotG.appendChild(wing);
        const cnt = sEl('text', { class: 'cnt', x: '0', y: '14.6' });
        g.append(rotG, cnt);
        g.addEventListener('click', (e) => {
          e.stopPropagation();
          if (S.phase !== 'play') return;
          const cur = S.planes.find((q) => q.id === pl.id);
          if (cur) selectPlane(cur);
        });
        planeG.appendChild(g);
        planeNodes.set(pl.id, g);
      } else {
        g.setAttribute('class', cls);
      }
      g.dataset.x = x.toFixed(2);
      g.dataset.y = y.toFixed(2);
      g.setAttribute('transform', `translate(${x.toFixed(2)},${y.toFixed(2)}) scale(${sc})`);
      g.children[0].setAttribute('transform', `rotate(${(pl.heading || 0).toFixed(1)})`);
      g.children[1].textContent = `${Math.max(1, Math.round(pl.hp))}`;
    }
  }

  function renderMissiles() {
    missileG.textContent = '';
    if (S.phase !== 'play' && S.phase !== 'replay') return;
    const sc = (1 / S.k).toFixed(3);
    const now = performance.now();
    // Active flying nukes — ALWAYS VISIBLE TO EVERYONE (no fog of war)
    for (const m of S.missiles) {
      const [fx, fy] = llXY(m.fromLon, m.fromLat);
      const [tx, ty] = llXY(m.toLon, m.toLat);
      const [cx, cy] = llXY(m.lon, m.lat);
      missileG.appendChild(sEl('path', {
        class: 'nuke-path',
        d: `M${fx.toFixed(2)},${fy.toFixed(2)} L${tx.toFixed(2)},${ty.toFixed(2)}`,
      }));
      const tgt = sEl('g', {
        transform: `translate(${tx.toFixed(2)},${ty.toFixed(2)}) scale(${sc})`,
      });
      tgt.appendChild(sEl('circle', { class: 'nuke-target-ring', r: '11' }));
      missileG.appendChild(tgt);

      const ang = (Math.atan2(ty - fy, tx - fx) * 180) / Math.PI + 90;
      const wh = sEl('g', {
        class: 'nuke-warhead',
        transform: `translate(${cx.toFixed(2)},${cy.toFixed(2)}) scale(${sc}) rotate(${ang.toFixed(1)})`,
      });
      wh.appendChild(sEl('path', { d: 'M0 -8.5 L2.6 -1.5 L2.6 5.5 L4.2 8 L0 6.2 L-4.2 8 L-2.6 5.5 L-2.6 -1.5 Z' }));
      missileG.appendChild(wh);
    }
    // Expanding shockwaves on impact (visible to everyone)
    S.blasts = S.blasts.filter((b) => now - b.start < 1650);
    for (const b of S.blasts) {
      const [bx, by] = llXY(b.lon, b.lat);
      const bg = sEl('g', {
        class: 'nuke-blast',
        transform: `translate(${bx.toFixed(2)},${by.toFixed(2)}) scale(${sc})`,
      });
      bg.appendChild(sEl('circle', { class: 'ring2', r: '8' }));
      bg.appendChild(sEl('circle', { class: 'ring1', r: '4' }));
      missileG.appendChild(bg);
    }
  }

  function visibleTradeBoats() {
    if (S.phase === 'replay') return S.tradeBoats;
    return S.tradeBoats.filter((tb) => isVisibleNation(tb.cid) || (tb.targetCityId && S.cities.some((c) => c.id === tb.targetCityId && isVisibleNation(c.cid))));
  }

  const tradeBoatNodes = new Map();
  function renderTradeBoats() {
    if (S.phase !== 'play' && S.phase !== 'replay') {
      tradeG.textContent = '';
      tradeBoatNodes.clear();
      return;
    }
    // Remove stale route lines (route paths have no data-id)
    for (const ch of [...tradeG.children]) {
      if (!ch.dataset.id) ch.remove();
    }
    const vis = visibleTradeBoats();
    const drawnRoutes = new Set();
    for (const tb of vis) {
      if (S.phase !== 'replay' && tb.cid !== S.player && tb.targetCityId) {
        const tgt = S.cities.find((c) => c.id === tb.targetCityId);
        if (!tgt || tgt.cid !== S.player) continue;
      }
      const home = S.cities.find((c) => c.id === tb.homeCityId);
      const tgt = tb.targetCityId ? S.cities.find((c) => c.id === tb.targetCityId) : null;
      if (!home || !tgt) continue;
      const rKey = `${home.id}->${tgt.id}`;
      if (drawnRoutes.has(rKey)) continue;
      drawnRoutes.add(rKey);
      const hc = resolveCityCoast(home);
      const tc = resolveCityCoast(tgt);
      if (!hc || !tc) continue;
      const [x1, y1] = llXY(hc.shore[0], hc.shore[1]);
      const [x2, y2] = llXY(tc.shore[0], tc.shore[1]);
      tradeG.insertBefore(sEl('path', {
        class: `trade-route-line${home.cid === S.player || tgt.cid === S.player ? ' own' : ''}`,
        d: `M${x1.toFixed(2)},${y1.toFixed(2)} L${x2.toFixed(2)},${y2.toFixed(2)}`,
      }), tradeG.firstChild);
    }

    const keep = new Set(vis.map((tb) => tb.id));
    for (const [id, node] of tradeBoatNodes) {
      if (!keep.has(id)) {
        node.remove();
        tradeBoatNodes.delete(id);
      }
    }
    const sc = (1 / S.k).toFixed(3);
    for (const tb of vis) {
      const [x, y] = llXY(tb.lon, tb.lat);
      const n = nation(tb.cid);
      const hp = Math.max(0, Math.round(tb.hp ?? CONFIG.tradeBoatMaxHits));
      const cls = `trade-boat-mark${tb.cid === S.player ? ' own' : ''}${S.selTradeBoat === tb.id ? ' sel' : ''}${hp < CONFIG.tradeBoatMaxHits ? ' damaged' : ''}`;
      let g = tradeBoatNodes.get(tb.id);
      if (!g) {
        g = sEl('g', { class: cls });
        g.dataset.id = tb.id;
        const hull = sEl('path', {
          class: 'hull',
          d: 'M-9 0.5 L-6 5.5 L6 5.5 L9 0.5 L4.5 -1 L4.5 -5 L-4.5 -5 L-4.5 -1 Z',
        });
        const cargo = sEl('rect', { class: 'cargo', x: '-3', y: '-3.5', width: '6', height: '3.2', rx: '0.6' });
        const img = sEl('image', {
          x: '-3.8', y: '0.2', width: '7.6', height: '4.6',
          preserveAspectRatio: 'xMidYMid slice', class: 'flag',
        });
        const hpTxt = sEl('text', { class: 'hp-txt', x: '0', y: '13.2' });
        g.append(hull, cargo, img, hpTxt);
        g.addEventListener('click', (e) => {
          e.stopPropagation();
          if (S.phase !== 'play') return;
          const cur = S.tradeBoats.find((q) => q.id === tb.id);
          if (cur) selectTradeBoat(cur);
        });
        tradeG.appendChild(g);
        tradeBoatNodes.set(tb.id, g);
      } else {
        g.setAttribute('class', cls);
      }
      g.dataset.x = x.toFixed(2);
      g.dataset.y = y.toFixed(2);
      g.setAttribute('transform', `translate(${x.toFixed(2)},${y.toFixed(2)}) scale(${sc})`);
      const flag = nationFlagUrl(n, 40);
      const imgEl = g.children[2];
      if (imgEl.getAttribute('href') !== flag) imgEl.setAttribute('href', flag);
      g.children[3].textContent = hp < CONFIG.tradeBoatMaxHits ? `${hp}/${CONFIG.tradeBoatMaxHits}` : 'TRD';
    }
  }

  function renderAssets() {
    renderCities();
    renderFactories();
    renderUniversities();
    renderDocks();
    renderAirbases();
    renderTradeBoats();
    renderShips();
    renderArmies();
    renderPlanes();
    renderMissiles();
  }

  function paint() {
    const directMode = S.phase === 'editor' || S.customMapActive;
    const hoiMode = S.theme === 'hoi4' && S.phase !== 'editor';
    const isRealOrArc = S.theme === 'realistic' || S.theme === 'arctic';
    if (baseG) baseG.style.display = (directMode || hoiMode) ? 'none' : '';
    for (const p of S.provs) paintOwner(p);
    if (!directMode && !hoiMode) {
      const baseOp = isRealOrArc ? '0.30' : S.theme === 'tactical' ? '0.42' : '0.62';
      const ownOp = isRealOrArc ? '0.48' : S.theme === 'tactical' ? '0.62' : '0.8';
      const setupOp = isRealOrArc ? '0.24' : '0.42';
      for (const [cid, n] of S.nations) {
        if (n.baseEl) n.baseEl.setAttribute('fill-opacity', S.phase === 'setup' ? setupOp : cid === S.player ? ownOp : baseOp);
      }
      if (S.phase === 'setup' && S.pick) {
        for (const [cid, n] of S.nations) if (n.baseEl) n.baseEl.setAttribute('fill-opacity', cid === S.pick ? (isRealOrArc ? '0.56' : '0.85') : (isRealOrArc ? '0.16' : '0.28'));
      }
    }
    rebuildBorders();
    provSel.setAttribute('d', S.selProv ? S.selProv.d : '');
    mapSvg.classList.toggle('build-mode', !!S.buildKind);
    document.body.classList.toggle('nuke-mode', !!S.nukeMode);
    renderAssets();
  }

  /* ---------------- HUD ---------------- */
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
      for (const id of ['sRes', 'sRP', 'sPP', 'sProd', 'sCities', 'sFact', 'sArmies', 'sShips']) {
        const node = $('#' + id);
        if (node) node.textContent = '—';
      }
      $('#sResRate').textContent = '';
      if ($('#sProdNote')) $('#sProdNote').textContent = '';
      return;
    }
    const n = nation(S.player);
    setFlag($('#flagImg'), $('#flagFallback'), n.cca2, n.name, nationFlagUrl(n, 80));
    $('#nationLine').textContent = `${n.name} · ${(IDEOLOGIES[n.ideo] || IDEOLOGIES.nonaligned).label}`;
    $('#flagWrap').title = `${n.name} — open your country menu`;
    $('#sRes').textContent = fmt(S.res);
    $('#sRP').textContent = fmt(S.rp);
    $('#sPP').textContent = fmt(S.pp);
    const prod = Math.round(S.productivity ?? 100);
    const prodEl = $('#sProd');
    const prodNote = $('#sProdNote');
    if (prodEl) {
      prodEl.textContent = `${prod}%`;
      prodEl.classList.toggle('warn', prod < 60);
      prodEl.classList.toggle('high', prod >= 80);
    }
    if (prodNote) {
      prodNote.textContent = prod < 40 ? 'high rebel risk' : prod < 60 ? 'rebel risk' : prod < 80 ? 'normal' : 'high';
      prodNote.classList.toggle('warn', prod < 60);
      prodNote.classList.toggle('idle', prod >= 60);
    }
    $('#sCities').textContent = myCities().length;
    $('#sFact').textContent = myFacts().length;
    $('#sArmies').textContent = S.armies.filter((a) => a.cid === S.player).length;
    if ($('#sShips')) $('#sShips').textContent = myShips().length;
    const r = totalRate();
    $('#sResRate').textContent = r ? `+${r}/10s` : 'idle';
    $('#sResRate').classList.toggle('idle', !r);
    const rpRate = totalRPRate();
    $('#sRPRate').textContent = rpRate ? `+${rpRate}/30s` : 'idle';
    $('#sRPRate').classList.toggle('idle', !rpRate);
    $('#sPPRate').textContent = `+1/${CONFIG.ppEvery}s`;
    $('#buildBtn').disabled = S.phase !== 'play';
    if ($('#researchBtn')) $('#researchBtn').disabled = S.phase !== 'play';
    const nb = $('#nukeBtn');
    const nc = $('#nukeCount');
    if (nb && nc) {
      const cnt = myNukes().length;
      nc.textContent = String(cnt);
      nb.classList.toggle('empty', cnt === 0);
      nb.classList.toggle('active', !!S.nukeMode);
    }
  }

  /* ---------------- selection ---------------- */
  function selectProvince(p) {
    S.selProv = p;
    S.selArmy = null;
    S.selShip = null;
    S.selTradeBoat = null;
    S.selPlane = null;
    provSel.setAttribute('d', p ? p.d : '');
    if (p && p.owner && openNationRail(p.owner, p)) {
      // opened nation rail
    } else homeRail();
    renderTradeBoats();
    renderArmies();
    renderShips();
    renderPlanes();
  }

  function clearProvince() {
    S.selProv = null;
    provSel.setAttribute('d', '');
  }

  function selectArmy(a) {
    if (a.cid !== S.player) {
      clearProvince();
      openNationRail(a.cid, armyProv(a), a);
      return;
    }
    S.selArmy = a.id;
    S.selShip = null;
    S.selTradeBoat = null;
    S.selPlane = null;
    S.selNation = S.player;
    S.railMode = 'army';
    clearProvince();
    renderTradeBoats();
    renderArmies();
    renderShips();
    renderPlanes();
    renderRail();
    revealRail();
  }

  function selectShip(sh) {
    if (sh.cid !== S.player) {
      clearProvince();
      openNationRail(sh.cid, null, null);
      return;
    }
    S.selShip = sh.id;
    S.selArmy = null;
    S.selTradeBoat = null;
    S.selPlane = null;
    S.selNation = S.player;
    S.railMode = 'ship';
    clearProvince();
    renderTradeBoats();
    renderArmies();
    renderShips();
    renderPlanes();
    renderRail();
    revealRail();
  }

  function selectTradeBoat(tb) {
    if (tb.cid !== S.player) {
      clearProvince();
      openNationRail(tb.cid, null, null);
      return;
    }
    S.selTradeBoat = tb.id;
    S.selArmy = null;
    S.selShip = null;
    S.selPlane = null;
    S.selNation = S.player;
    S.railMode = 'trade';
    clearProvince();
    renderTradeBoats();
    renderArmies();
    renderShips();
    renderPlanes();
    renderRail();
    revealRail();
  }

  function selectPlane(pl) {
    if (pl.cid !== S.player) {
      clearProvince();
      openNationRail(pl.cid, landAt(pl.lon, pl.lat), null);
      return;
    }
    S.selPlane = pl.id;
    S.selArmy = null;
    S.selShip = null;
    S.selTradeBoat = null;
    S.selNation = S.player;
    S.railMode = 'plane';
    clearProvince();
    renderTradeBoats();
    renderArmies();
    renderShips();
    renderPlanes();
    renderRail();
    revealRail();
  }

  /* ---------------- map interaction ---------------- */
  function onMapClick(e) {
    if (S.phase === 'replay') return;
    if (S.phase === 'editor') {
      const ll = screenLL(e);
      const p = landAt(ll[0], ll[1]);
      if (p) editorPaintProvince(p);
      return;
    }
    if (e.target.closest('.army-mark, .ship-mark, .trade-boat-mark, .plane-mark, .city-mark, .factory-mark, .uni-mark, .dock-mark, .airbase-mark')) {
      if (!S.nukeMode) return;
    }
    const ll = screenLL(e);
    const p = landAt(ll[0], ll[1]);
    if (S.phase === 'setup') {
      if (p && p.cid && nation(p.cid)) selectNation(p.cid);
      return;
    }
    if (S.nukeMode) {
      handleNukeTarget(ll, p);
      return;
    }
    if (S.giveTo) { giveProvince(p, S.giveTo); return; }
    if (S.buildKind) { placeBuild(ll, p); return; }
    selectProvince(p);
  }

  function hitArmyAt(e, ll, excludeId = null) {
    const mk = e.target.closest && e.target.closest('.army-mark');
    if (mk && mk.dataset.id && mk.dataset.id !== excludeId) {
      const found = S.armies.find((x) => x.id === mk.dataset.id);
      if (found) return found;
    }
    if (!ll) return null;
    const tol = 1.4 / Math.sqrt(S.k);
    let best = null, bestD = tol;
    for (const a of visibleArmies()) {
      if (a.id === excludeId) continue;
      const d = dist(a.lon, a.lat, ll[0], ll[1]);
      if (d < bestD) { bestD = d; best = a; }
    }
    return best;
  }

  function hitShipAt(e, ll, excludeId = null) {
    const mk = e.target.closest && e.target.closest('.ship-mark');
    if (mk && mk.dataset.id && mk.dataset.id !== excludeId) {
      const found = S.ships.find((x) => x.id === mk.dataset.id);
      if (found) return found;
    }
    if (!ll) return null;
    const tol = 1.4 / Math.sqrt(S.k);
    let best = null, bestD = tol;
    for (const sh of visibleShips()) {
      if (sh.id === excludeId) continue;
      const d = dist(sh.lon, sh.lat, ll[0], ll[1]);
      if (d < bestD) { bestD = d; best = sh; }
    }
    return best;
  }

  function hitPlaneAt(e, ll, excludeId = null) {
    const mk = e.target.closest && e.target.closest('.plane-mark');
    if (mk && mk.dataset.id && mk.dataset.id !== excludeId) {
      const found = S.planes.find((x) => x.id === mk.dataset.id);
      if (found) return found;
    }
    if (!ll) return null;
    const tol = 1.4 / Math.sqrt(S.k);
    let best = null, bestD = tol;
    for (const pl of visiblePlanes()) {
      if (pl.id === excludeId) continue;
      const d = dist(pl.lon, pl.lat, ll[0], ll[1]);
      if (d < bestD) { bestD = d; best = pl; }
    }
    return best;
  }

  function hitTradeBoatAt(e, ll, excludeId = null) {
    const mk = e.target.closest && e.target.closest('.trade-boat-mark');
    if (mk && mk.dataset.id && mk.dataset.id !== excludeId) {
      const found = S.tradeBoats.find((x) => x.id === mk.dataset.id);
      if (found) return found;
    }
    if (!ll) return null;
    const tol = 1.4 / Math.sqrt(S.k);
    let best = null, bestD = tol;
    for (const tb of visibleTradeBoats()) {
      if (tb.id === excludeId) continue;
      const d = dist(tb.lon, tb.lat, ll[0], ll[1]);
      if (d < bestD) { bestD = d; best = tb; }
    }
    return best;
  }

  function onMapContext(e) {
    e.preventDefault();
    if (S.phase !== 'play') return;
    const ll = screenLL(e);
    if (!ll || !Number.isFinite(ll[0]) || !Number.isFinite(ll[1])) return;

    if (S.railMode === 'plane' && S.selPlane) {
      const pl = S.planes.find((x) => x.id === S.selPlane);
      if (!pl || pl.cid !== S.player) return;

      const clickedPlane = hitPlaneAt(e, ll, pl.id);
      if (clickedPlane && clickedPlane.cid !== pl.cid) {
        orderAttackWithPlane(pl, clickedPlane, 'plane');
        return;
      }
      const clickedArmy = hitArmyAt(e, ll);
      if (clickedArmy && clickedArmy.cid !== pl.cid) {
        orderAttackWithPlane(pl, clickedArmy, 'army');
        return;
      }
      const clickedShip = hitShipAt(e, ll);
      if (clickedShip && clickedShip.cid !== pl.cid) {
        orderAttackWithPlane(pl, clickedShip, 'ship');
        return;
      }

      orderPlaneFly(pl, ll[0], ll[1]);
      return;
    }

    if (S.railMode === 'army' && S.selArmy) {
      const a = S.armies.find((x) => x.id === S.selArmy);
      if (!a || a.cid !== S.player) return;

      // 1) Troop right-clicked on a friendly ship -> board ship at nearest coast!
      const clickedShip = hitShipAt(e, ll);
      if (clickedShip && clickedShip.cid === S.player) {
        orderEmbark(a, clickedShip);
        return;
      }

      // 2) Troop right-clicked on another army -> start battling!
      const clickedArmy = hitArmyAt(e, ll, a.id);
      if (clickedArmy && clickedArmy.cid !== a.cid) {
        orderAttackArmy(a, clickedArmy);
        return;
      }

      // 3) Troop right-clicked on land -> march!
      orderMove(a, ll[0], ll[1]);
      return;
    }

    if (S.railMode === 'ship' && S.selShip) {
      const sh = S.ships.find((x) => x.id === S.selShip);
      if (!sh || sh.cid !== S.player) return;

      // 1) Ship right-clicked on another ship -> naval battle!
      const clickedShip = hitShipAt(e, ll, sh.id);
      if (clickedShip && clickedShip.cid !== sh.cid) {
        orderAttackShip(sh, clickedShip);
        return;
      }

      // 1b) Ship right-clicked on an enemy trading boat -> intercept and sink!
      const clickedTrade = hitTradeBoatAt(e, ll);
      if (clickedTrade && clickedTrade.cid !== sh.cid) {
        orderAttackTradeBoat(sh, clickedTrade);
        return;
      }

      // 2) Ship right-clicked on land -> sail to coast (and disembark if carrying troops!)
      const destProv = landAt(ll[0], ll[1]);
      if (destProv) {
        orderShipToLand(sh, ll[0], ll[1], destProv);
        return;
      }

      // 3) Ship right-clicked on water -> sail!
      orderShipSail(sh, ll[0], ll[1]);
      return;
    }

    if (S.railMode === 'trade' && S.selTradeBoat) {
      toast('Trading boats sail automatically between their home coastal city and Trade Route partner', 'turn');
      return;
    }

    if (S.selArmy) toast('Open the troop menu to march', 'warn');
    else if (S.selShip) toast('Open the ship menu to sail', 'warn');
    else if (S.selPlane) toast('Open the plane menu to fly', 'warn');
  }

  /* ---------------- research tree ---------------- */
  function openResearchTree() {
    if (S.phase !== 'play') return;
    const card = el('div', 'modal-inner research-modal');
    const edges = [
      ['freedom', 'factory6'],
      ['freedom', 'uni6'],
      ['freedom', 'docks'],
      ['freedom', 'airbase'],
      ['airbase', 'fighter'],
      ['airbase', 'nuke'],
    ];
    const byId = new Map(RESEARCH_TREE.map((r) => [r.id, r]));
    const linesHtml = edges.map(([a, b]) => {
      const na = byId.get(a), nb = byId.get(b);
      const cls = hasResearch(b) ? 'done' : hasResearch(a) ? 'ready' : '';
      return `<line class="rt-edge ${cls}" x1="${na.x}%" y1="${na.y}%" x2="${nb.x}%" y2="${nb.y}%" />`;
    }).join('');
    const nodesHtml = RESEARCH_TREE.map((node) => {
      const owned = hasResearch(node.id);
      const reqMet = !node.req || hasResearch(node.req);
      const rCost = effRPCost(node.cost);
      const canBuy = !owned && reqMet && S.rp >= rCost;
      const cls = owned ? 'owned' : !reqMet ? 'locked-req' : canBuy ? 'ready' : '';
      const costText = owned ? 'Owned' : `${rCost} RP`;
      return `<button type="button" class="rt-node ${cls}" data-res="${node.id}" style="left:${node.x}%;top:${node.y}%" ${owned ? 'disabled' : ''}>
        <div class="rt-node-top">
          <span class="rt-title">${esc(node.name)}</span>
          <span class="rt-cost">${costText}</span>
        </div>
        <span class="rt-sub">${esc(node.desc)}</span>
      </button>`;
    }).join('');

    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Technology</p><h3>Research Tree</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <p class="rt-rp">Available Research Points: <strong>${fmt(S.rp)} RP</strong> (+${totalRPRate()}/30s from Universities)</p>
      <div class="rt-board">
        <svg class="rt-lines" viewBox="0 0 100 100" preserveAspectRatio="none">${linesHtml}</svg>
        ${nodesHtml}
      </div>
      <p class="modal-foot">Build Universities to earn Research Points. Click any available node to unlock it.</p>`;
    openModal(card);
    card.querySelectorAll('[data-res]').forEach((btn) => btn.addEventListener('click', () => {
      if (unlockResearch(btn.dataset.res)) openResearchTree();
    }));
  }

  /* ---------------- build ---------------- */
  function openBuild() {
    if (S.phase !== 'play') return;
    const dockUnlocked = hasResearch('docks');
    const airUnlocked = hasResearch('airbase');
    const cityCost = effCost(CONFIG.cityCost);
    const factoryCost = effCost(CONFIG.factoryCost);
    const uniCost = effCost(CONFIG.uniCost);
    const dockCost = effCost(CONFIG.dockCost);
    const airbaseCost = effCost(CONFIG.airbaseCost);
    const recruitCost = effCost(CONFIG.recruitCost);
    const navyCost = effCost(CONFIG.navyCost);
    const card = el('div', 'modal-inner build-card');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Construction</p><h3>What are we building?</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <div class="build-grid five">
        <button class="build-opt" data-kind="city">
          <span class="bo-icon city"></span>
          <span class="bo-name">City</span>
          <span class="bo-cost">${cityCost} resources</span>
          <span class="bo-note">Recruit Infantry (${recruitCost} res). Snaps at coasts to unlock Trading Boats.</span>
        </button>
        <button class="build-opt" data-kind="factory">
          <span class="bo-icon factory"></span>
          <span class="bo-name">Factory</span>
          <span class="bo-cost">${factoryCost} resources</span>
          <span class="bo-note">Generates resources once activated. Upgrade up to level 6.</span>
        </button>
        <button class="build-opt" data-kind="university">
          <span class="bo-icon uni"></span>
          <span class="bo-name">University</span>
          <span class="bo-cost">${uniCost} resources</span>
          <span class="bo-note">Generates RP every 30s (1 to 8 RP by level).</span>
        </button>
        <button class="build-opt${dockUnlocked ? '' : ' locked'}" data-kind="dock">
          <span class="bo-icon dock"></span>
          <span class="bo-name">Dock</span>
          <span class="bo-cost">${dockUnlocked ? `${dockCost} resources` : `Research · ${effRPCost(CONFIG.docksRP)} RP`}</span>
          <span class="bo-note">${dockUnlocked ? `Snaps to coast. Build Navy ships (${navyCost} res each).` : 'Unlock Docks in the Research Tree first.'}</span>
        </button>
        <button class="build-opt${airUnlocked ? '' : ' locked'}" data-kind="airbase">
          <span class="bo-icon airbase"></span>
          <span class="bo-name">Airbase</span>
          <span class="bo-cost">${airUnlocked ? `${airbaseCost} resources` : `Research · ${effRPCost(CONFIG.airbaseRP)} RP`}</span>
          <span class="bo-note">${airUnlocked ? 'Recruit Jets, Fighter Jets, and Nukes.' : 'Unlock Airbase in the Research Tree first.'}</span>
        </button>
      </div>
      <p class="modal-foot">Cities snap to your coast when placed over water (unlocking Trading Boats). Docks also snap to coasts.</p>`;
    openModal(card);
    card.querySelectorAll('[data-kind]').forEach((b) => b.addEventListener('click', () => {
      const kind = b.dataset.kind;
      if (kind === 'dock' && !hasResearch('docks')) {
        toast(`Research Docks (${effRPCost(CONFIG.docksRP)} RP) in the Research Tree first`, 'warn');
        openResearchTree();
        return;
      }
      if (kind === 'airbase' && !hasResearch('airbase')) {
        toast(`Research Airbase (${effRPCost(CONFIG.airbaseRP)} RP) in the Research Tree first`, 'warn');
        openResearchTree();
        return;
      }
      const cost = effCost(kind === 'city' ? CONFIG.cityCost
        : kind === 'dock' ? CONFIG.dockCost
        : kind === 'university' ? CONFIG.uniCost
        : kind === 'airbase' ? CONFIG.airbaseCost
        : CONFIG.factoryCost);
      if (S.res < cost) { toast(`You need ${cost} resources`, 'warn'); return; }
      SFX.click();
      closeModal();
      S.nukeMode = false;
      S.buildKind = kind;
      paint();
      if (kind === 'dock') {
        setHint(`Move near a coast inside ${nation(S.player).name} — dock snaps to shore`, true);
      } else if (kind === 'city') {
        setHint(`Click land inside ${nation(S.player).name}, or move over water near shore to snap a Coastal City`, true);
      } else {
        setHint(`Click a spot inside ${nation(S.player).name} to place the ${kind}`, true);
      }
    }));
  }

  function placeBuild(ll, prov) {
    const kind = S.buildKind;
    if (S.multiplayer) {
      let payload;
      if (kind === "dock") {
        const snap = findNearestOwnedCoast(S.player, ll[0], ll[1], 3.5);
        if (!snap) { toast("Docks can only be built on your shores/coasts", "warn"); return; }
        payload = { kind, provinceId:snap.prov.pid, lon:snap.shore[0], lat:snap.shore[1], seaLon:snap.sea[0], seaLat:snap.sea[1], landLon:snap.land[0], landLat:snap.land[1], name:`${snap.prov.name} Dock` };
      } else if (kind === "city" && !prov) {
        const snap = findNearestOwnedCoast(S.player, ll[0], ll[1], 3.8);
        if (!snap) { toast("Move closer to your coast or choose land inside your country", "warn"); return; }
        payload = { kind, provinceId:snap.prov.pid, lon:snap.shore[0], lat:snap.shore[1], name: defaultCityName(snap.prov) };
      } else {
        if (!prov) { toast("Choose land for this building", "warn"); return; }
        payload = { kind, provinceId:prov.pid, lon:ll[0], lat:ll[1], name:kind === "city" ? defaultCityName(prov) : undefined };
      }
      SFX.build();
      mpRequest("command", { type: "build", payload })
        .then(() => { mpLastVersion = -1; cancelBuild(); return pollMultiplayer(); })
        .catch(e => toast(e.message, "warn"));
      return;
    }
    if (kind === 'dock') {
      if (!hasResearch('docks')) { toast('Research Docks first', 'warn'); cancelBuild(); return; }
      const snap = findNearestOwnedCoast(S.player, ll[0], ll[1], 3.5);
      if (!snap) {
        toast('Docks can only be built on your shores/coasts', 'warn');
        return;
      }
      const dockCost = effCost(CONFIG.dockCost);
      if (S.res < dockCost) { toast(`You need ${dockCost} resources`, 'warn'); cancelBuild(); return; }
      const near = [...S.cities, ...S.factories, ...S.universities, ...S.docks, ...S.airbases].some((o) => dist(o.lon, o.lat, snap.shore[0], snap.shore[1]) < 0.6);
      if (near) { toast('Too close to another build', 'warn'); return; }
      S.res -= dockCost;
      const d = {
        id: `d${S.seq++}`, cid: S.player,
        name: `${snap.prov.name} Dock`,
        lon: snap.shore[0], lat: snap.shore[1],
        seaLon: snap.sea[0], seaLat: snap.sea[1],
        landLon: snap.land[0], landLat: snap.land[1],
        provId: snap.prov.pid,
      };
      S.docks.push(d);
      SFX.build();
      pushLog(`Dock built at ${snap.prov.name}`, 'gain');
      recordReplayAction('build', S.player, `${actorLabelForReplay(S.player)} built Dock at ${snap.prov.name}`, { lon: d.lon, lat: d.lat });
      cancelBuild();
      paint(); renderHUD(); renderRail();
      openDock(d, true);
      return;
    }

    let placeLon = ll[0];
    let placeLat = ll[1];
    let targetProv = prov;
    let coastalSnap = null;
    if (kind === 'city' && !targetProv) {
      const snap = findNearestOwnedCoast(S.player, ll[0], ll[1], 3.8);
      if (!snap) {
        toast('Move cursor closer to your coast or click owned land', 'warn');
        return;
      }
      targetProv = snap.prov;
      placeLon = snap.shore[0];
      placeLat = snap.shore[1];
      coastalSnap = snap;
    }

    if (!targetProv) { toast('You cannot build on water', 'warn'); return; }
    if (targetProv.owner !== S.player) {
      toast('You can only build on land you hold', 'warn');
      return;
    }
    const cost = effCost(kind === 'city' ? CONFIG.cityCost
      : kind === 'university' ? CONFIG.uniCost
      : kind === 'airbase' ? CONFIG.airbaseCost
      : CONFIG.factoryCost);
    if (S.res < cost) { toast(`You need ${cost} resources`, 'warn'); cancelBuild(); return; }
    const near = [...S.cities, ...S.factories, ...S.universities, ...S.docks, ...S.airbases].some((o) => dist(o.lon, o.lat, placeLon, placeLat) < 0.6);
    if (near) { toast('Too close to another build', 'warn'); return; }
    S.res -= cost;
    SFX.build();
    if (kind === 'city') {
      const c = {
        id: `c${S.seq++}`,
        cid: S.player,
        name: defaultCityName(targetProv),
        lon: placeLon,
        lat: placeLat,
        provId: targetProv.pid,
        ...(coastalSnap ? {
          coastal: true,
          seaLon: coastalSnap.sea[0],
          seaLat: coastalSnap.sea[1],
          landLon: coastalSnap.land[0],
          landLat: coastalSnap.land[1],
        } : {}),
      };
      resolveCityCoast(c);
      S.cities.push(c);
      pushLog(`${c.coastal ? 'Coastal city' : 'City'} founded: ${c.name}`, 'gain');
      recordReplayAction('build', S.player, `${actorLabelForReplay(S.player)} founded ${c.coastal ? 'Coastal City' : 'City'} ${c.name}`, { lon: c.lon, lat: c.lat });
      cancelBuild();
      paint(); renderHUD(); renderRail();
      openCity(c, true);
      return;
    }
    if (kind === 'university') {
      const u = { id: `u${S.seq++}`, cid: S.player, name: `${targetProv.name} University`, lon: placeLon, lat: placeLat, level: 1, active: true, acc: 0, provId: targetProv.pid };
      S.universities.push(u);
      pushLog(`University built in ${targetProv.name} (+1 RP/30s)`, 'gain');
      recordReplayAction('build', S.player, `${actorLabelForReplay(S.player)} built ${u.name}`, { lon: u.lon, lat: u.lat });
      cancelBuild();
      paint(); renderHUD(); renderRail();
      openUniversity(u, true);
      return;
    }
    if (kind === 'airbase') {
      const ab = { id: `ab${S.seq++}`, cid: S.player, name: `${targetProv.name} Airbase`, lon: placeLon, lat: placeLat, provId: targetProv.pid };
      S.airbases.push(ab);
      pushLog(`Airbase constructed in ${targetProv.name}`, 'gain');
      recordReplayAction('build', S.player, `${actorLabelForReplay(S.player)} built ${ab.name}`, { lon: ab.lon, lat: ab.lat });
      cancelBuild();
      paint(); renderHUD(); renderRail();
      openAirbase(ab, true);
      return;
    }
    const f = { id: `f${S.seq++}`, cid: S.player, name: `Factory ${myFacts().length + 1}`, lon: placeLon, lat: placeLat, level: 1, active: false, provId: targetProv.pid };
    S.factories.push(f);
    pushLog('Factory built — activate it to start production', 'gain');
    recordReplayAction('build', S.player, `${actorLabelForReplay(S.player)} built ${f.name}`, { lon: f.lon, lat: f.lat });
    cancelBuild();
    paint(); renderHUD(); renderRail();
    openFactory(f, true);
  }

  function cancelBuild() {
    S.buildKind = null;
    clearDockGhost();
    paint();
    setHint('', false);
  }

  function defaultCityName(p) {
    let i = 1;
    const base = p.name.replace(/\s+/g, ' ');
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

  function spawnInfantry(lon, lat, amount, prov, cid = S.player) {
    if (S.multiplayer && cid === S.player) {
      mpRequest("command", { type: "recruit", payload: { count: amount } }).then(() => { mpLastVersion = -1; pollMultiplayer(); }).catch(e => toast(e.message, "warn"));
      return { army: null, created: false };
    }
    const p = prov || landAt(lon, lat);
    const mate = p && S.armies.find((x) => x.cid === cid && !x.moving && armyProv(x) === p);
    if (mate) { mate.inf += amount; return { army: mate, created: false }; }
    const [x, y] = spawnPointInProvince(p, [lon, lat]);
    const army = { id: `a${S.seq++}`, cid, lon: x, lat: y, inf: amount, lvl: 1 };
    S.armies.push(army);
    return { army, created: true };
  }

  function spawnShip(d) {
    let slon = d.seaLon, slat = d.seaLat;
    // small offset in water if multiple ships are anchored at the same dock
    for (let i = 0; i < 12; i++) {
      const clash = S.ships.some((s) => dist(s.lon, s.lat, slon, slat) < 0.25);
      if (!clash) break;
      const ang = Math.random() * Math.PI * 2;
      const candLon = d.seaLon + Math.cos(ang) * 0.35;
      const candLat = d.seaLat + Math.sin(ang) * 0.28;
      if (!landAt(candLon, candLat)) { slon = candLon; slat = candLat; }
    }
    const ship = {
      id: `s${S.seq++}`,
      cid: d.cid,
      name: `Ship ${S.ships.filter((s) => s.cid === d.cid).length + 1}`,
      lon: slon,
      lat: slat,
      dockId: d.id,
      cargo: null, // { inf, lvl }
      moving: false,
      battling: false,
    };
    S.ships.push(ship);
    return ship;
  }

  function geoDistDeg(lon1, lat1, lon2, lat2) {
    const rad = Math.PI / 180;
    const p1 = (lat1 || 0) * rad;
    const p2 = (lat2 || 0) * rad;
    const dl = ((lon2 || 0) - (lon1 || 0)) * rad;
    const c = Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dl);
    return Math.acos(Math.max(-1, Math.min(1, c))) / rad;
  }

  function tradeRouteBaseReward(homeCity, targetCity) {
    if (!homeCity || !targetCity) return CONFIG.tradeReward;
    const hc = resolveCityCoast(homeCity);
    const tc = resolveCityCoast(targetCity);
    const a = hc ? hc.sea : [homeCity.lon, homeCity.lat];
    const b = tc ? tc.sea : [targetCity.lon, targetCity.lat];
    const deg = geoDistDeg(a[0], a[1], b[0], b[1]);
    const raw = CONFIG.tradeReward * (deg / (CONFIG.tradeRefDeg || 28));
    return Math.round(clamp(raw, CONFIG.tradeMinReward || 1.5, CONFIG.tradeMaxReward || 60) * 10) / 10;
  }

  function tradeRoutePayout(homeCity, targetCity) {
    return Math.round(tradeRouteBaseReward(homeCity, targetCity) * eventTradeMult() * 10) / 10;
  }

  function eligibleTradeCities(homeCity) {
    if (!homeCity || !isCoastalCity(homeCity)) return [];
    return S.cities.filter((oc) => (
      oc.id !== homeCity.id
      && oc.cid !== homeCity.cid
      && getRel(homeCity.cid, oc.cid) === 'ally'
      && buildingState(oc).usable
      && isCoastalCity(oc)
    ));
  }

  function routeTradeBoat(tb, destCoast, leg, now = performance.now()) {
    if (!tb || !destCoast) return false;
    const path = findSeaPath([tb.lon, tb.lat], destCoast.sea);
    if (!path || path.length < 2) return false;
    tb.leg = leg;
    tb.moving = true;
    tb.moveState = buildMoveState(path, destCoast.sea, CONFIG.tradeBoatSpeed, now);
    ensureAnimLoop();
    return true;
  }

  function setCityTradeRoute(city, targetCityId, quiet = false) {
    if (!city || !isCoastalCity(city)) return false;
    const targetCity = targetCityId ? eligibleTradeCities(city).find((oc) => oc.id === targetCityId) : null;
    if (targetCityId && !targetCity) {
      if (!quiet && city.cid === S.player) toast('Select a coastal city owned by an ally', 'warn');
      return false;
    }
    if (targetCity) {
      const sc = resolveCityCoast(city);
      const tc = resolveCityCoast(targetCity);
      const checkPath = sc && tc ? findSeaPath(sc.sea, tc.sea) : null;
      if (!checkPath || checkPath.length < 2) {
        if (!quiet && city.cid === S.player) toast(`No open sea route between ${city.name} and ${targetCity.name}`, 'warn');
        return false;
      }
    }
    city.tradeTargetId = targetCity ? targetCity.id : null;
    const baseReward = targetCity ? tradeRouteBaseReward(city, targetCity) : CONFIG.tradeReward;
    const cityBoats = S.tradeBoats.filter((tb) => tb.homeCityId === city.id);
    const tc = targetCity ? resolveCityCoast(targetCity) : null;
    for (const tb of cityBoats) {
      tb.targetCityId = city.tradeTargetId;
      tb.tripBaseReward = baseReward;
      if (targetCity && tc && (tb.leg === 'outbound' || tb.leg === 'paused')) {
        if (!routeTradeBoat(tb, tc, 'outbound')) {
          tb.leg = 'paused';
          tb.moving = false;
          tb.moveState = null;
        }
      }
    }
    if (targetCity) {
      const payout = tradeRoutePayout(city, targetCity);
      if (city.cid === S.player && !quiet) {
        SFX.trade();
        pushLog(`Trade route set: ${city.name} ↔ ${targetCity.name} (${nation(targetCity.cid).name}, +${payout} res/trip)`, 'gain');
        toast(`Trade route set to ${targetCity.name} (+${payout} res/trip)${cityBoats.length ? ` — ${cityBoats.length} boat${cityBoats.length > 1 ? 's' : ''} rerouted` : ''}`, 'ok');
      }
      if (typeof recordReplayAction === 'function') {
        recordReplayAction('trade', city.cid, `${nation(city.cid)?.name || city.cid} set trade route: ${city.name} ↔ ${targetCity.name} (+${payout} res)`, { lon: city.lon, lat: city.lat, targetCid: targetCity.cid });
      }
    }
    renderTradeBoats();
    renderRail();
    return true;
  }

  function spawnTradeBoat(homeCity, targetCity) {
    const sc = resolveCityCoast(homeCity);
    const tc = resolveCityCoast(targetCity);
    if (!sc || !tc) return null;
    const seaPath = findSeaPath(sc.sea, tc.sea);
    if (!seaPath || seaPath.length < 2) return null;
    let slon = sc.sea[0], slat = sc.sea[1];
    for (let i = 0; i < 8; i++) {
      const clash = S.tradeBoats.some((b) => dist(b.lon, b.lat, slon, slat) < 0.2);
      if (!clash) break;
      const ang = Math.random() * Math.PI * 2;
      const candLon = sc.sea[0] + Math.cos(ang) * 0.25;
      const candLat = sc.sea[1] + Math.sin(ang) * 0.2;
      if (!landAt(candLon, candLat)) { slon = candLon; slat = candLat; }
    }
    const tb = {
      id: `tb${S.seq++}`,
      cid: homeCity.cid,
      name: `${homeCity.name} Trader ${S.tradeBoats.filter((x) => x.homeCityId === homeCity.id).length + 1}`,
      homeCityId: homeCity.id,
      targetCityId: targetCity.id,
      tripBaseReward: tradeRouteBaseReward(homeCity, targetCity),
      lon: slon,
      lat: slat,
      hp: CONFIG.tradeBoatMaxHits,
      maxHp: CONFIG.tradeBoatMaxHits,
      leg: 'outbound',
      moving: true,
      moveState: buildMoveState(seaPath, tc.sea, CONFIG.tradeBoatSpeed),
    };
    S.tradeBoats.push(tb);
    ensureAnimLoop();
    return tb;
  }

  function fxGain(lon, lat, text, isWar = false) {
    const [x, y] = llXY(lon, lat);
    const g = sEl('g', { transform: `translate(${x.toFixed(2)},${(y - 4).toFixed(2)}) scale(${(1 / S.k).toFixed(3)})` });
    const t = sEl('text', { class: `fx-gain${isWar ? ' fx-war' : ''}`, x: '0', y: '0' });
    t.textContent = text;
    g.appendChild(t);
    ghostG.appendChild(g);
    setTimeout(() => g.remove(), 1800);
  }

  /* ---------------- city, factory & dock modals ---------------- */
  function openCity(c, fresh) {
    const card = el('div', 'modal-inner city-card');
    const st = buildingState(c);
    const prov = st.prov || landAt(c.lon, c.lat);
    const coastal = resolveCityCoast(c);
    const canUse = st.usable && c.cid === S.player;
    const nearby = S.armies.find((a) => a.cid === c.cid && !a.moving && armyProv(a) === prov);
    const holderName = (nation(st.holder) || {}).name || 'Occupier';
    const ownerName = (nation(c.cid) || {}).name || 'Owner';
    const tradePartners = coastal && canUse ? eligibleTradeCities(c) : [];
    const activeRouteTarget = tradePartners.find((oc) => oc.id === c.tradeTargetId) || null;
    if (c.tradeTargetId && !activeRouteTarget && canUse) c.tradeTargetId = null;
    const cityBoats = S.tradeBoats.filter((tb) => tb.homeCityId === c.id);
    const refTradeReward = Math.round(CONFIG.tradeReward * eventTradeMult() * 10) / 10;
    const activeTradeReward = activeRouteTarget ? tradeRoutePayout(c, activeRouteTarget) : refTradeReward;
    const tradeBoatCost = effCost(CONFIG.tradeBoatCost);
    const recruitCost = effCost(CONFIG.recruitCost);

    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">${coastal ? 'Coastal City' : 'City'}</p><h3>${esc(c.name)}</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <p class="modal-sub">${esc(ownerName)}</p>
      ${st.contested ? `<div class="fact-state contested"><span class="dot"></span><div><strong>Occupied in active war (${esc(holderName)})</strong><span>Neither side can use this city until ${esc(ownerName)} retakes it or the war ends.</span></div></div>` : ''}
      ${canUse ? `<label class="field"><span>Name</span><input id="cityName" value="${esc(c.name)}" maxlength="28" /></label>` : ''}
      <dl class="fact-stats">
        <div><dt>Nearby army</dt><dd>${nearby ? `${fmt(nearby.inf)} infantry · L${nearby.lvl}` : 'none'}</dd></div>
        <div><dt>Province</dt><dd>${esc(prov ? prov.name : '—')}</dd></div>
        <div><dt>Location</dt><dd>${coastal ? 'Coastal (Trade enabled)' : 'Inland'}</dd></div>
        ${coastal ? `<div><dt>Trading Boats</dt><dd>${cityBoats.length}</dd></div>` : ''}
      </dl>
      ${canUse ? (coastal ? `
        <div class="city-trade-box">
          <div class="city-trade-head">
            <span>Trade Route</span>
            <span>${activeRouteTarget ? `+${activeTradeReward} res / round trip` : `Distance-based (USA↔VEN = ${refTradeReward})`}</span>
          </div>
          <select id="cityTradeTarget">
            <option value="">${tradePartners.length ? '— Select an allied coastal city —' : '— No allied coastal cities available —'}</option>
            ${tradePartners.map((oc) => {
              const pay = tradeRoutePayout(c, oc);
              return `<option value="${esc(oc.id)}"${c.tradeTargetId === oc.id ? ' selected' : ''}>${esc(oc.name)} (${esc((nation(oc.cid) || {}).name || oc.cid)}) · +${pay} res</option>`;
            }).join('')}
          </select>
          <button type="button" class="btn btn-primary" id="cityTradeBoat" ${activeRouteTarget ? '' : 'disabled'}>Make Trading Boat · ${tradeBoatCost} res</button>
          <p class="city-trade-meta">${activeRouteTarget
            ? `Active route to ${esc(activeRouteTarget.name)}. Distance payout: +${activeTradeReward} res per round trip${eventTradeMult() < 1 ? ' (halved by Trading Crisis)' : ''}. Boats sink in ${CONFIG.tradeBoatMaxHits} navy hits during war.`
            : `Payout scales with distance (USA ↔ Venezuela = ${refTradeReward} res). Closer routes pay less; distant routes pay more.`}</p>
        </div>` : `
        <div class="city-trade-box inland">
          <div class="city-trade-head"><span>Inland City</span><span>No sea access</span></div>
          <p class="city-trade-meta">Build a city snapped to a coast (move cursor over water near your shore) to unlock Trade Routes and Trading Boats.</p>
        </div>`) : ''}
      <div class="modal-actions">
        ${canUse ? `<button class="btn btn-primary" id="cityRecruit">Recruit ${CONFIG.recruit} Infantry · ${recruitCost} res</button>
        <button class="btn btn-ghost" id="citySave">Save name</button>` : ''}
        <button class="btn btn-ghost" data-close>${fresh ? 'Close' : 'Done'}</button>
      </div>
      <p class="modal-foot">Each Infantry joins the army standing at this city, or forms a new one here.</p>`;
    openModal(card);
    if (!canUse) return;
    const save = () => {
      const v = $('#cityName').value.trim();
      if (!v) return;
      if (S.multiplayer) {
        mpRequest("command", { type: "rename_city", payload: { buildingId: c.id, name: v } })
          .then(() => { mpLastVersion = -1; return pollMultiplayer(); })
          .then(() => { const updated = S.cities.find(x => x.id === c.id); if (updated) openCity(updated, fresh); })
          .catch(e => toast(e.message, "warn"));
        return;
      }
      c.name = v;
      SFX.click();
      pushLog(`City renamed to ${v}`, 'turn');
      paint(); renderRail();
      toast('City renamed', 'ok');
    };
    $('#cityTradeTarget')?.addEventListener('change', (e) => {
      const nextId = e.target.value || null;
      if (!nextId) {
        setCityTradeRoute(c, null);
        openCity(c, fresh);
        return;
      }
      if (!setCityTradeRoute(c, nextId)) {
        e.target.value = c.tradeTargetId || '';
        return;
      }
      openCity(c, fresh);
    });
    $('#cityTradeBoat')?.addEventListener('click', () => {
      if (S.multiplayer) {
        toast('Trading Boats run in Singleplayer campaigns', 'warn');
        return;
      }
      if (!buildingState(c).usable) { toast('Occupied in active war — city cannot be used', 'warn'); openCity(c, fresh); return; }
      const targetCity = eligibleTradeCities(c).find((oc) => oc.id === c.tradeTargetId);
      if (!targetCity) { toast('Select a Trade Route to an allied coastal city first', 'warn'); openCity(c, fresh); return; }
      const boatCost = effCost(CONFIG.tradeBoatCost);
      if (S.res < boatCost) { toast(`Trading Boat costs ${boatCost} resources`, 'warn'); return; }
      const previewPath = findSeaPath(coastal.sea, resolveCityCoast(targetCity).sea);
      if (!previewPath || previewPath.length < 2) {
        toast(`No open sea route between ${c.name} and ${targetCity.name}`, 'warn');
        return;
      }
      S.res -= boatCost;
      const tb = spawnTradeBoat(c, targetCity);
      if (!tb) { S.res += boatCost; toast('Could not launch Trading Boat from this coast', 'warn'); return; }
      SFX.recruit();
      pushLog(`Trading Boat launched from ${c.name} → ${targetCity.name} (+${tradeRoutePayout(c, targetCity)} res/trip)`, 'gain');
      if (typeof recordReplayAction === 'function') {
        recordReplayAction('trade', c.cid, `${nation(c.cid)?.name || c.cid} launched Trading Boat (${c.name} → ${targetCity.name})`, { lon: tb.lon, lat: tb.lat, targetCid: targetCity.cid });
      }
      fxGain(tb.lon, tb.lat, '+Trade Boat');
      renderHUD(); renderTradeBoats(); renderRail();
      openCity(c, fresh);
    });
    $('#cityRecruit').addEventListener('click', () => {
      if (S.multiplayer) {
        mpRequest("command", { type: "recruit", payload: { count: CONFIG.recruit } })
          .then(() => { mpLastVersion = -1; return pollMultiplayer(); })
          .then(() => { const updated = S.cities.find(x => x.id === c.id); if (updated) openCity(updated, fresh); })
          .catch(e => toast(e.message, "warn"));
        return;
      }
      if (!buildingState(c).usable) { toast('Occupied in active war — city cannot be used', 'warn'); openCity(c, fresh); return; }
      const recCost = effCost(CONFIG.recruitCost);
      if (S.res < recCost) { toast(`Recruiting Infantry needs ${recCost} resources`, 'warn'); return; }
      S.res -= recCost;
      const { army, created } = spawnInfantry(c.lon, c.lat, CONFIG.recruit, prov, S.player);
      SFX.recruit();
      pushLog(created ? `${CONFIG.recruit} Infantry raised in ${prov ? prov.name : c.name}` : `${CONFIG.recruit} Infantry joins the army in ${prov ? prov.name : c.name}`, 'gain');
      fxGain(army.lon, army.lat, `+${CONFIG.recruit}`);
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
    const cost = CONFIG.upCost[next] ? effCost(CONFIG.upCost[next]) : 0;
    const lvl6RP = effRPCost(CONFIG.lvl6RP);
    const locked6 = next === 6 && !hasResearch('factory6');
    const st = buildingState(f);
    const canUse = st.usable && f.cid === S.player;
    const holderName = (nation(st.holder) || {}).name || 'Occupier';
    const ownerName = (nation(f.cid) || {}).name || 'Owner';
    const running = f.active && st.usable;
    const card = el('div', 'modal-inner fact-card');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Factory · level ${f.level}</p><h3>${esc(f.name)}</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <p class="modal-sub">${esc(ownerName)}</p>
      <div class="fact-state ${st.contested ? 'contested' : running ? 'on' : 'off'}">
        <span class="dot"></span>
        <div>
          <strong>${st.contested ? `Occupied in active war (${esc(holderName)})` : running ? 'Active' : 'Inactive'}</strong>
          <span>${st.contested ? `Production suspended — unusable by either side until ${esc(ownerName)} retakes it or the war ends` : running ? `Producing ${factRateLine(f)}` : 'Not producing anything'}</span>
        </div>
      </div>
      <dl class="fact-stats">
        <div><dt>Level</dt><dd>${f.level} / 6</dd></div>
        <div><dt>Output</dt><dd>${st.usable ? `${rateOf(f)} per 10s` : '0 (locked)'}</dd></div>
        <div><dt>Next level</dt><dd>${f.level >= 6 ? 'maxed' : `${CONFIG.rate[next - 1]} per 10s`}</dd></div>
      </dl>
      <div class="modal-actions">
        ${canUse ? `<button class="btn ${f.active ? 'btn-warn' : 'btn-primary'}" id="factToggle">${f.active ? 'Deactivate' : 'Activate'}</button>
        ${f.level >= 6 ? '<button class="btn btn-ghost" disabled>Max level</button>'
    : locked6
      ? `<button class="btn btn-primary" id="factRes">Research level 6 · ${lvl6RP} RP</button>`
      : `<button class="btn btn-ghost" id="factUp">Upgrade · ${cost} resources</button>`}` : ''}
        <button class="btn btn-ghost" data-close>Close</button>
      </div>
      <p class="modal-foot">${locked6 ? `Level 6 needs Factory Level 6 in the Research Tree (${lvl6RP} RP).` : f.level >= 6 ? 'Factory is at maximum output.' : `Upgrading to level ${next} gives ${CONFIG.rate[next - 1]} resources every 10 seconds.`}</p>`;
    openModal(card);
    if (!canUse) return;

    $('#factToggle').addEventListener('click', () => {
      if (S.multiplayer) {
        mpRequest("command", { type: "set_building_active", payload: { buildingId: f.id, active: !f.active } })
          .then(() => { mpLastVersion = -1; return pollMultiplayer(); })
          .then(() => { const updated = S.factories.find(x => x.id === f.id); if (updated) openFactory(updated, fresh); })
          .catch(e => toast(e.message, "warn"));
        return;
      }
      if (!buildingState(f).usable) { openFactory(f, fresh); return; }
      f.active = !f.active;
      SFX.click();
      pushLog(`${f.name} ${f.active ? 'activated' : 'deactivated'}`, f.active ? 'gain' : 'turn');
      paint(); renderHUD(); renderRail();
      openFactory(f, fresh);
    });

    const up = $('#factUp');
    if (up) up.addEventListener('click', () => {
      if (S.multiplayer) {
        mpRequest("command", { type: "upgrade_building", payload: { buildingId: f.id } })
          .then(() => { mpLastVersion = -1; return pollMultiplayer(); })
          .then(() => { const updated = S.factories.find(x => x.id === f.id); if (updated) openFactory(updated, fresh); })
          .catch(e => toast(e.message, "warn"));
        return;
      }
      if (f.cid !== S.player || !buildingState(f).usable) return;
      if (S.res < cost) { toast(`Upgrading needs ${cost} resources`, 'warn'); return; }
      S.res -= cost;
      f.level = next;
      SFX.build();
      pushLog(`${f.name} upgraded to level ${f.level}`, 'gain');
      renderHUD(); paint(); renderRail();
      toast(`Factory level ${f.level}`, 'ok');
      openFactory(f, fresh);
    });

    const res = $('#factRes');
    if (res) res.addEventListener('click', () => {
      if (unlockResearch('factory6')) openFactory(f, fresh);
    });
  }

  function openUniversity(u, fresh) {
    const next = u.level + 1;
    const cost = CONFIG.uniUpCost[next] ? effCost(CONFIG.uniUpCost[next]) : 0;
    const uniLvl6RP = effRPCost(CONFIG.uniLvl6RP);
    const locked6 = next === 6 && !hasResearch('uni6');
    const st = buildingState(u);
    const canUse = st.usable && u.cid === S.player;
    const holderName = (nation(st.holder) || {}).name || 'Occupier';
    const ownerName = (nation(u.cid) || {}).name || 'Owner';
    const running = u.active && st.usable;
    const card = el('div', 'modal-inner fact-card');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">University · level ${u.level}</p><h3>${esc(u.name)}</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <p class="modal-sub">${esc(ownerName)}</p>
      <div class="fact-state ${st.contested ? 'contested' : running ? 'on' : 'off'}">
        <span class="dot"></span>
        <div>
          <strong>${st.contested ? `Occupied in active war (${esc(holderName)})` : running ? 'Researching' : 'Paused'}</strong>
          <span>${st.contested ? `Research suspended — unusable until ${esc(ownerName)} retakes it or the war ends` : running ? `Producing ${uniRateOf(u)} RP / 30s` : 'Not producing RP'}</span>
        </div>
      </div>
      <dl class="fact-stats">
        <div><dt>Level</dt><dd>${u.level} / ${hasResearch('uni6') ? 6 : 5}</dd></div>
        <div><dt>Output</dt><dd>${st.usable ? `${uniRateOf(u)} RP / 30s` : '0 (locked)'}</dd></div>
        <div><dt>Next level</dt><dd>${u.level >= 6 ? 'maxed' : `${CONFIG.uniRate[next - 1]} RP / 30s`}</dd></div>
      </dl>
      <div class="modal-actions">
        ${canUse ? `<button class="btn ${u.active ? 'btn-warn' : 'btn-primary'}" id="uniToggle">${u.active ? 'Pause' : 'Resume'}</button>
        ${u.level >= 6 ? '<button class="btn btn-ghost" disabled>Max level</button>'
    : locked6
      ? `<button class="btn btn-primary" id="uniRes">Research Lvl 6 · ${uniLvl6RP} RP</button>`
      : `<button class="btn btn-ghost" id="uniUp">Upgrade · ${cost} res</button>`}` : ''}
        <button class="btn btn-ghost" data-close>${fresh ? 'Close' : 'Done'}</button>
      </div>
      <p class="modal-foot">${locked6 ? `Level 5 is max until University Level 6 (${uniLvl6RP} RP) is unlocked in the Research Tree.` : u.level >= 6 ? 'University is at maximum research output (8 RP / 30s).' : `Levels: 1 (1/30), 2 (2/30), 3 (4/30), 4 (5/30), 5 (6/30), 6 (8/30).`}</p>`;
    openModal(card);
    if (!canUse) return;
    $('#uniToggle').addEventListener('click', () => {
      if (S.multiplayer) {
        mpRequest("command", { type: "set_building_active", payload: { buildingId: u.id, active: !u.active } })
          .then(() => { mpLastVersion = -1; return pollMultiplayer(); })
          .then(() => { const updated = S.universities.find(x => x.id === u.id); if (updated) openUniversity(updated, fresh); })
          .catch(e => toast(e.message, "warn"));
        return;
      }
      if (!buildingState(u).usable) { openUniversity(u, fresh); return; }
      u.active = !u.active;
      SFX.click();
      paint(); renderHUD(); renderRail();
      openUniversity(u, fresh);
    });
    const up = $('#uniUp');
    if (up) up.addEventListener('click', () => {
      if (S.multiplayer) {
        mpRequest("command", { type: "upgrade_building", payload: { buildingId: u.id } })
          .then(() => { mpLastVersion = -1; return pollMultiplayer(); })
          .then(() => { const updated = S.universities.find(x => x.id === u.id); if (updated) openUniversity(updated, fresh); })
          .catch(e => toast(e.message, "warn"));
        return;
      }
      if (u.cid !== S.player || !buildingState(u).usable) return;
      if (S.res < cost) { toast(`Upgrading needs ${cost} resources`, 'warn'); return; }
      S.res -= cost;
      u.level = next;
      SFX.build();
      pushLog(`${u.name} upgraded to level ${u.level} (${uniRateOf(u)} RP/30s)`, 'gain');
      toast(`University level ${u.level}`, 'ok');
      renderHUD(); paint(); renderRail();
      openUniversity(u, fresh);
    });
    const res = $('#uniRes');
    if (res) res.addEventListener('click', () => {
      if (unlockResearch('uni6')) openUniversity(u, fresh);
    });
  }

  function spawnPlane(ab, kind) {
    const ang = Math.random() * Math.PI * 2;
    const rad = S.planes.some((p) => dist(p.lon, p.lat, ab.lon, ab.lat) < 0.35) ? 0.28 : 0;
    const pl = {
      id: `pl${S.seq++}`,
      cid: ab.cid,
      kind,
      name: kind === 'fighter' ? 'Fighter Jet' : 'Jet',
      lon: ab.lon + Math.cos(ang) * rad,
      lat: ab.lat + Math.sin(ang) * rad * 0.72,
      hp: kind === 'fighter' ? CONFIG.fighterHP : CONFIG.jetHP,
      maxHp: kind === 'fighter' ? CONFIG.fighterHP : CONFIG.jetHP,
      heading: 0,
      moving: false,
      battling: false,
      battleWith: null,
      battleKind: null,
      targetId: null,
      targetKind: null,
    };
    S.planes.push(pl);
    return pl;
  }

  function openAirbase(ab, fresh) {
    const st = buildingState(ab);
    const prov = st.prov || landAt(ab.lon, ab.lat);
    const canUse = st.usable && ab.cid === S.player;
    const holderName = (nation(st.holder) || {}).name || 'Occupier';
    const ownerName = (nation(ab.cid) || {}).name || 'Owner';
    const fUnlocked = hasResearch('fighter');
    const nUnlocked = hasResearch('nuke');
    const jetCost = effCost(CONFIG.jetCost);
    const fighterCost = effCost(CONFIG.fighterCost);
    const nukeCost = effCost(CONFIG.nukeCost);
    const fighterRP = effRPCost(CONFIG.fighterRP);
    const nukeRP = effRPCost(CONFIG.nukeRP);
    const baseNukes = S.nukes.filter((k) => k.cid === ab.cid && k.baseId === ab.id).length;
    const card = el('div', 'modal-inner dock-card');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Airbase</p><h3>${esc(ab.name)}</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <p class="modal-sub">${esc(ownerName)}</p>
      ${st.contested ? `<div class="fact-state contested"><span class="dot"></span><div><strong>Occupied in active war (${esc(holderName)})</strong><span>Cannot recruit aircraft until ${esc(ownerName)} retakes it or the war ends.</span></div></div>` : ''}
      ${canUse ? `<label class="field"><span>Name</span><input id="abName" value="${esc(ab.name)}" maxlength="28" /></label>` : ''}
      <dl class="fact-stats">
        <div><dt>Province</dt><dd>${esc(prov ? prov.name : '—')}</dd></div>
        <div><dt>Stored nukes</dt><dd>${baseNukes}</dd></div>
      </dl>
      ${canUse ? `<div class="airbase-recruit-grid">
        <div class="ab-unit-row">
          <div class="ab-unit-info"><strong>Jet</strong><span>${jetCost} res · ${CONFIG.jetHP} pts · fast flight (No Research)</span></div>
          <button class="btn btn-sm btn-primary" id="abRecJet">Recruit · ${jetCost} res</button>
        </div>
        <div class="ab-unit-row">
          <div class="ab-unit-info"><strong>Fighter Jet</strong><span>${fUnlocked ? `${fighterCost} res · ${CONFIG.fighterHP} pts · air superiority` : `Locked — Research ${fighterRP} RP`}</span></div>
          <button class="btn btn-sm ${fUnlocked ? 'btn-primary' : 'btn-ghost'}" id="abRecFighter">${fUnlocked ? `Recruit · ${fighterCost} res` : 'Research'}</button>
        </div>
        <div class="ab-unit-row">
          <div class="ab-unit-info"><strong>Nuke</strong><span>${nUnlocked ? `${nukeCost} res · wipes territory buildings & armies` : `Locked — Research ${nukeRP} RP`}</span></div>
          <button class="btn btn-sm ${nUnlocked ? 'btn-danger' : 'btn-ghost'}" id="abRecNuke">${nUnlocked ? `Buy Nuke · ${nukeCost} res` : 'Research'}</button>
        </div>
      </div>` : ''}
      <div class="modal-actions">
        ${canUse ? '<button class="btn btn-ghost" id="abSave">Save name</button>' : ''}
        <button class="btn btn-ghost" data-close>${fresh ? 'Close' : 'Done'}</button>
      </div>
      <p class="modal-foot">Planes stay stationary until ordered, fly quickly over both land and water, and fight enemy units.</p>`;
    openModal(card);
    if (!canUse) return;
    const save = () => {
      const v = $('#abName').value.trim();
      if (!v) return;
      ab.name = v;
      SFX.click();
      paint(); renderRail();
      toast('Airbase renamed', 'ok');
    };
    $('#abSave').addEventListener('click', save);
    $('#abName').addEventListener('keydown', (e) => { if (e.key === 'Enter') { save(); closeModal(); } });
    $('#abRecJet').addEventListener('click', () => {
      if (S.multiplayer) {
        mpRequest("command", { type:"recruit_plane", payload:{ baseId:ab.id, kind:"jet" } })
          .then(() => { mpLastVersion=-1; return pollMultiplayer(); })
          .then(() => { const updated=S.airbases.find(x=>x.id===ab.id); if(updated) openAirbase(updated,fresh); })
          .catch(e=>toast(e.message,"warn"));
        return;
      }
      if (!buildingState(ab).usable) { openAirbase(ab, fresh); return; }
      const curJetCost = effCost(CONFIG.jetCost);
      if (S.res < curJetCost) { toast(`Recruiting a Jet costs ${curJetCost} resources`, 'warn'); return; }
      S.res -= curJetCost;
      const pl = spawnPlane(ab, 'jet');
      SFX.recruit();
      pushLog(`Jet deployed at ${ab.name}`, 'gain');
      fxGain(pl.lon, pl.lat, '+Jet');
      renderHUD(); renderPlanes(); renderRail();
      openAirbase(ab, fresh);
    });
    $('#abRecFighter').addEventListener('click', () => {
      if (S.multiplayer && hasResearch('fighter')) {
        mpRequest("command", { type:"recruit_plane", payload:{ baseId:ab.id, kind:"fighter" } })
          .then(() => { mpLastVersion=-1; return pollMultiplayer(); })
          .then(() => { const updated=S.airbases.find(x=>x.id===ab.id); if(updated) openAirbase(updated,fresh); })
          .catch(e=>toast(e.message,"warn"));
        return;
      }
      if (!hasResearch('fighter')) {
        if (!unlockResearch('fighter')) openResearchTree();
        else openAirbase(ab, fresh);
        return;
      }
      if (!buildingState(ab).usable) { openAirbase(ab, fresh); return; }
      const curFighterCost = effCost(CONFIG.fighterCost);
      if (S.res < curFighterCost) { toast(`Recruiting a Fighter Jet costs ${curFighterCost} resources`, 'warn'); return; }
      S.res -= curFighterCost;
      const pl = spawnPlane(ab, 'fighter');
      SFX.recruit();
      pushLog(`Fighter Jet deployed at ${ab.name}`, 'gain');
      fxGain(pl.lon, pl.lat, '+Fighter');
      renderHUD(); renderPlanes(); renderRail();
      openAirbase(ab, fresh);
    });
    $('#abRecNuke').addEventListener('click', () => {
      if (S.multiplayer && hasResearch('nuke')) {
        mpRequest("command", { type:"store_nuke", payload:{ baseId:ab.id } })
          .then(() => { mpLastVersion=-1; return pollMultiplayer(); })
          .then(() => { const updated=S.airbases.find(x=>x.id===ab.id); if(updated) openAirbase(updated,fresh); })
          .catch(e=>toast(e.message,"warn"));
        return;
      }
      if (!hasResearch('nuke')) {
        if (!unlockResearch('nuke')) openResearchTree();
        else openAirbase(ab, fresh);
        return;
      }
      if (!buildingState(ab).usable) { openAirbase(ab, fresh); return; }
      const curNukeCost = effCost(CONFIG.nukeCost);
      if (S.res < curNukeCost) { toast(`A Nuke costs ${curNukeCost} resources`, 'warn'); return; }
      S.res -= curNukeCost;
      S.nukes.push({ id: `nk${S.seq++}`, cid: S.player, baseId: ab.id, lon: ab.lon, lat: ab.lat });
      SFX.recruit();
      pushLog(`Nuclear warhead stored at ${ab.name}`, 'gain');
      fxGain(ab.lon, ab.lat, '+Nuke');
      renderHUD(); renderRail();
      openAirbase(ab, fresh);
    });
  }

  function openDock(d, fresh) {
    const st = buildingState(d);
    const prov = st.prov || landAt(d.landLon, d.landLat);
    const canUse = st.usable && d.cid === S.player;
    const holderName = (nation(st.holder) || {}).name || 'Occupier';
    const ownerName = (nation(d.cid) || {}).name || 'Owner';
    const navyCost = effCost(CONFIG.navyCost);
    const nearbyShips = S.ships.filter((s) => s.cid === d.cid && dist(s.lon, s.lat, d.seaLon, d.seaLat) < 1.2);
    const card = el('div', 'modal-inner dock-card');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Dock</p><h3>${esc(d.name)}</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <p class="modal-sub">${esc(ownerName)}</p>
      ${st.contested ? `<div class="fact-state contested"><span class="dot"></span><div><strong>Occupied in active war (${esc(holderName)})</strong><span>Neither side can use this dock until ${esc(ownerName)} retakes it or the war ends.</span></div></div>` : ''}
      ${canUse ? `<label class="field"><span>Name</span><input id="dockName" value="${esc(d.name)}" maxlength="28" /></label>` : ''}
      <dl class="fact-stats">
        <div><dt>Ships moored</dt><dd>${nearbyShips.length}</dd></div>
        <div><dt>Province</dt><dd>${esc(prov ? prov.name : '—')}</dd></div>
      </dl>
      <div class="modal-actions">
        ${canUse ? `<button class="btn btn-primary" id="dockNavy">Recruit Navy · ${navyCost} res</button>
        <button class="btn btn-ghost" id="dockSave">Save name</button>` : ''}
        <button class="btn btn-ghost" data-close>${fresh ? 'Close' : 'Done'}</button>
      </div>
      <p class="modal-foot">Navy spawns 1 ship offshore. Ships carry an army aboard — empty ships cannot deal damage in battle.</p>`;
    openModal(card);
    if (!canUse) return;
    const save = () => {
      const v = $('#dockName').value.trim();
      if (!v) return;
      d.name = v;
      SFX.click();
      paint(); renderRail();
      toast('Dock renamed', 'ok');
    };
    $('#dockNavy').addEventListener('click', () => {
      if (S.multiplayer) {
        mpRequest("command", { type:"recruit_ship", payload:{ dockId:d.id } })
          .then(() => { mpLastVersion=-1; return pollMultiplayer(); })
          .then(() => { const updated=S.docks.find(x=>x.id===d.id); if(updated) openDock(updated,fresh); })
          .catch(e=>toast(e.message,"warn"));
        return;
      }
      if (!buildingState(d).usable) { toast('Occupied in active war — dock cannot be used', 'warn'); openDock(d, fresh); return; }
      const curNavyCost = effCost(CONFIG.navyCost);
      if (S.res < curNavyCost) { toast(`Navy costs ${curNavyCost} resources`, 'warn'); return; }
      S.res -= curNavyCost;
      const ship = spawnShip(d);
      SFX.recruit();
      pushLog(`1 Navy ship launched at ${d.name}`, 'gain');
      fxGain(ship.lon, ship.lat, '+1 Ship');
      renderHUD(); renderShips(); renderRail();
      openDock(d, fresh);
    });
    $('#dockSave').addEventListener('click', save);
    $('#dockName').addEventListener('keydown', (e) => { if (e.key === 'Enter') { save(); closeModal(); } });
  }

  /* ---------------- fast binary-heap A* pathfinding (land & sea) ---------------- */
  const GRID = 0.5;
  const cellX = (lon) => Math.floor((lon + 180) / GRID);
  const cellY = (lat) => Math.floor((90 - lat) / GRID);
  const cellLon = (x) => -180 + (x + 0.5) * GRID;
  const cellLat = (y) => 90 - (y + 0.5) * GRID;
  const cellProvCache = new Map();
  function cellProv(x, y) {
    const k = `${x}:${y}`;
    let v = cellProvCache.get(k);
    if (v === undefined) {
      v = landAt(cellLon(x), cellLat(y)) || null;
      cellProvCache.set(k, v);
    }
    return v;
  }
  function cellLand(x, y) {
    return !!cellProv(x, y);
  }
  function canCrossProvince(cid, p) {
    if (!p) return false;
    if (!p.owner || !nation(p.owner)) return true;
    if (!cid || p.owner === cid) return true;
    const rel = getRel(cid, p.owner);
    if (rel === 'war' || rel === 'ally') return true;
    if (cid === S.player) return S.passage.has(p.owner);
    const remotePlayer = S.remotePlayers && S.remotePlayers[cid];
    if (remotePlayer && Array.isArray(remotePlayer.passage) && remotePlayer.passage.includes(p.owner)) return true;
    if (p.owner === S.player) return S.aiPassage.has(cid);
    const remoteOwner = S.remotePlayers && S.remotePlayers[p.owner];
    if (remoteOwner && Array.isArray(remoteOwner.aiPassage) && remoteOwner.aiPassage.includes(cid)) return true;
    return false;
  }
  function firstBlockedNationOnPath(path, cid) {
    if (!path || !cid) return null;
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i], b = path[i + 1];
      const steps = Math.max(1, Math.ceil(dist(a[0], a[1], b[0], b[1]) / 0.15));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const p = landAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
        if (p && !canCrossProvince(cid, p)) return p.owner;
      }
    }
    return null;
  }

  class MinHeap {
    constructor() { this.a = []; }
    get length() { return this.a.length; }
    push(v) {
      const a = this.a;
      a.push(v);
      let i = a.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (a[p].f <= a[i].f) break;
        const t = a[p]; a[p] = a[i]; a[i] = t;
        i = p;
      }
    }
    pop() {
      const a = this.a;
      const top = a[0];
      const last = a.pop();
      if (a.length) {
        a[0] = last;
        let i = 0;
        const n = a.length;
        while (true) {
          let l = i * 2 + 1, r = l + 1, m = i;
          if (l < n && a[l].f < a[m].f) m = l;
          if (r < n && a[r].f < a[m].f) m = r;
          if (m === i) break;
          const t = a[i]; a[i] = a[m]; a[m] = t;
          i = m;
        }
      }
      return top;
    }
  }

  function lineOfSight(a, b, isWater = false, cid = null) {
    const stepSize = (!isWater && cid) ? 0.16 : 0.25;
    const steps = Math.ceil(dist(a[0], a[1], b[0], b[1]) / stepSize) || 1;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const p = landAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
      if (isWater) {
        if (p) return false;
      } else {
        if (!p) return false;
        if (cid && !canCrossProvince(cid, p)) return false;
      }
    }
    return true;
  }

  function gridAStar(from, to, isWater, cid = null) {
    if (lineOfSight(from, to, isWater, cid)) return [from, to];
    const destProv = isWater ? null : landAt(to[0], to[1]);
    if (!isWater && cid && destProv && !canCrossProvince(cid, destProv)) return null;
    const sx = clamp(cellX(from[0]), 0, 719), sy = clamp(cellY(from[1]), 0, 359);
    const gx = clamp(cellX(to[0]), 0, 719), gy = clamp(cellY(to[1]), 0, 359);
    const start = `${sx}:${sy}`;
    const goal = `${gx}:${gy}`;
    const open = new MinHeap();
    open.push({ k: start, x: sx, y: sy, g: 0, f: 0 });
    const came = new Map();
    const cost = new Map([[start, 0]]);
    const closed = new Set();
    const h = (x, y) => Math.max(Math.abs(x - gx), Math.abs(y - gy)) * 1.414;
    let guard = 0;
    const passable = (x, y) => {
      const p = cellProv(x, y);
      if (isWater) return !p;
      return !!p && (!cid || canCrossProvince(cid, p));
    };

    while (open.length && guard++ < 60000) {
      const cur = open.pop();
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
        const smoothed = smooth([from, ...path], isWater, cid);
        if (!isWater && cid && firstBlockedNationOnPath(smoothed, cid)) return null;
        return smoothed;
      }
      if (closed.has(cur.k)) continue;
      closed.add(cur.k);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (!dx && !dy) continue;
          const nx = cur.x + dx, ny = cur.y + dy;
          if (nx < 0 || ny < 0 || nx >= 720 || ny >= 360) continue;
          const nk = `${nx}:${ny}`;
          if (nk !== goal && !passable(nx, ny)) continue;
          if (dx && dy && nk !== goal && (!passable(cur.x + dx, cur.y) || !passable(cur.x, cur.y + dy))) continue;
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

  const findPath = (from, to, cid = null) => gridAStar(from, to, false, cid);
  const findSeaPath = (from, to) => gridAStar(from, to, true, null);

  function smooth(path, isWater = false, cid = null) {
    if (path.length < 3) return path;
    const out = [path[0]];
    let i = 0;
    while (i < path.length - 1) {
      let j = path.length - 1;
      while (j > i + 1 && !lineOfSight(path[i], path[j], isWater, cid)) j--;
      out.push(path[j]);
      i = j;
    }
    return out;
  }

  function segMapLen(a, b) {
    if (S.projection) {
      const pA = llXY(a[0], a[1]);
      const pB = llXY(b[0], b[1]);
      return Math.hypot(pB[0] - pA[0], pB[1] - pA[1]);
    }
    return dist(a[0], a[1], b[0], b[1]);
  }

  function buildMoveState(path, goal, speed, now = performance.now()) {
    const cum = [0];
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      total += segMapLen(path[i - 1], path[i]);
      cum.push(total);
    }
    const dur = Math.max(40, (total / (speed * eventSpeedMult())) * 1000);
    return { path, cum, total, goal, baseSpeed: speed, start: now, dur, prog: 0, lastTick: now, lastRepath: now };
  }

  function stepMoveState(ms, now) {
    const prev = ms.lastTick ?? ms.start ?? now;
    const dt = Math.max(0, Math.min(120, now - prev));
    ms.lastTick = now;
    const spd = (ms.baseSpeed || 1) * eventSpeedMult();
    const curDur = ms.total > 0 && ms.baseSpeed > 0
      ? Math.max(40, (ms.total / Math.max(0.05, spd)) * 1000)
      : Math.max(40, ms.dur || 1000);
    ms.prog = clamp((ms.prog ?? 0) + dt / Math.max(1, curDur), 0, 1);
    return ms.prog;
  }

  function pointAlongPath(ms, t) {
    const path = ms.path;
    if (!path || path.length === 0) return [0, 0];
    if (path.length === 1 || ms.total <= 1e-9 || t <= 0) return path[0];
    if (t >= 1) return path[path.length - 1];
    const target = t * ms.total;
    const cum = ms.cum;
    let i = 0;
    while (i < cum.length - 2 && cum[i + 1] < target) i++;
    const seg = cum[i + 1] - cum[i];
    const f = seg > 1e-9 ? (target - cum[i]) / seg : 0;
    const p0 = path[i], p1 = path[i + 1];
    return [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f];
  }

  /* ---------------- movement & simultaneous animation loop ---------------- */
  let animRunning = false;
  function ensureAnimLoop() {
    if (animRunning) return;
    animRunning = true;
    requestAnimationFrame(tickUnits);
  }

  function onTradeBoatArrive(tb, now = performance.now()) {
    const homeCity = S.cities.find((c) => c.id === tb.homeCityId);
    if (!homeCity) {
      S.tradeBoats = S.tradeBoats.filter((x) => x.id !== tb.id);
      if (S.selTradeBoat === tb.id) { S.selTradeBoat = null; S.railMode = 'home'; }
      return;
    }
    const homeCoast = resolveCityCoast(homeCity);
    if (homeCity.cid !== tb.cid || !buildingState(homeCity).usable || !homeCoast) {
      tb.leg = 'paused';
      tb.moving = false;
      tb.moveState = null;
      return;
    }

    if (tb.leg === 'outbound') {
      const targetCity = eligibleTradeCities(homeCity).find((c) => c.id === (homeCity.tradeTargetId || tb.targetCityId))
        || eligibleTradeCities(homeCity).find((c) => c.id === homeCity.tradeTargetId);
      if (!targetCity) {
        if (!routeTradeBoat(tb, homeCoast, 'inbound', now)) {
          tb.leg = 'paused';
          tb.moving = false;
          tb.moveState = null;
        }
        return;
      }
      tb.targetCityId = targetCity.id;
      tb.tripBaseReward = tradeRouteBaseReward(homeCity, targetCity);
      if (!routeTradeBoat(tb, homeCoast, 'inbound', now)) {
        tb.leg = 'paused';
        tb.moving = false;
        tb.moveState = null;
      }
      return;
    }

    // Inbound leg arrived home -> completed 1 round trip!
    const paidTarget = tb.targetCityId ? S.cities.find((c) => c.id === tb.targetCityId) : null;
    const baseReward = paidTarget ? tradeRouteBaseReward(homeCity, paidTarget) : (tb.tripBaseReward ?? CONFIG.tradeReward);
    const reward = Math.round(baseReward * eventTradeMult() * 10) / 10;
    if (tb.cid === S.player) {
      S.res += reward;
      SFX.trade();
      fxGain(homeCity.lon, homeCity.lat, `+${reward} Trade`);
      renderHUD();
    } else {
      const ai = S.ai.get(tb.cid);
      if (ai) ai.res += reward;
    }

    const nextTarget = eligibleTradeCities(homeCity).find((c) => c.id === homeCity.tradeTargetId);
    const nextCoast = nextTarget ? resolveCityCoast(nextTarget) : null;
    if (nextTarget && nextCoast) {
      tb.targetCityId = nextTarget.id;
      tb.tripBaseReward = tradeRouteBaseReward(homeCity, nextTarget);
      if (!routeTradeBoat(tb, nextCoast, 'outbound', now)) {
        tb.leg = 'paused';
        tb.moving = false;
        tb.moveState = null;
      }
    } else {
      tb.leg = 'paused';
      tb.moving = false;
      tb.moveState = null;
    }
  }

  function tickUnits(now) {
    if (S.phase !== 'play') { animRunning = false; return; }
    let anyMoving = false;
    let armiesMoved = false;
    let shipsMoved = false;
    let tradeMoved = false;

    for (const a of S.armies) {
      if (!a.moving || !a.moveState) continue;
      anyMoving = true;
      armiesMoved = true;
      const ms = a.moveState;
      const t = stepMoveState(ms, now);
      const pos = pointAlongPath(ms, t);
      const prevP = landAt(a.lon, a.lat);
      const nextP = landAt(pos[0], pos[1]);
      if (nextP && nextP !== prevP && !canCrossProvince(a.cid, nextP)) {
        a.moving = false;
        a.moveState = null;
        a.targetArmyId = null;
        a.boardingShipId = null;
        provCache.delete(a);
        if (a.cid === S.player) {
          const blocker = nation(nextP.owner);
          toast(`Stopped at ${blocker ? blocker.name : 'border'} — ask for passage first`, 'warn');
        }
        continue;
      }
      a.lon = pos[0];
      a.lat = pos[1];

      // intercept moving target army if close enough
      if (a.targetArmyId) {
        const tgt = S.armies.find((x) => x.id === a.targetArmyId);
        if (!tgt || tgt.inf <= 0) {
          a.targetArmyId = null;
        } else if (dist(a.lon, a.lat, tgt.lon, tgt.lat) < 0.72) {
          a.moving = false;
          a.moveState = null;
          provCache.delete(a);
          startArmyBattle(a, tgt);
          continue;
        } else if (now - (ms.lastRepath || 0) > 650 && dist(tgt.lon, tgt.lat, ms.goal[0], ms.goal[1]) > 0.7) {
          ms.lastRepath = now;
          const np = findPath([a.lon, a.lat], [tgt.lon, tgt.lat], a.cid);
          if (np && np.length >= 2) {
            Object.assign(ms, buildMoveState(np, [tgt.lon, tgt.lat], CONFIG.marchSpeed, now));
          } else {
            a.moving = false;
            a.moveState = null;
            a.targetArmyId = null;
          }
        }
      }

      if (t >= 1) {
        a.moving = false;
        a.moveState = null;
        provCache.delete(a);
        onArmyArrive(a);
      }
    }

    for (const sh of S.ships) {
      if (!sh.moving || !sh.moveState) continue;
      anyMoving = true;
      shipsMoved = true;
      const ms = sh.moveState;
      const t = stepMoveState(ms, now);
      const pos = pointAlongPath(ms, t);
      sh.lon = pos[0];
      sh.lat = pos[1];

      if (sh.targetShipId) {
        const tgt = S.ships.find((x) => x.id === sh.targetShipId);
        if (!tgt) {
          sh.targetShipId = null;
        } else if (dist(sh.lon, sh.lat, tgt.lon, tgt.lat) < 0.9) {
          sh.moving = false;
          sh.moveState = null;
          startShipBattle(sh, tgt);
          continue;
        } else if (now - (ms.lastRepath || 0) > 650 && dist(tgt.lon, tgt.lat, ms.goal[0], ms.goal[1]) > 0.8) {
          ms.lastRepath = now;
          const np = findSeaPath([sh.lon, sh.lat], [tgt.lon, tgt.lat]);
          if (np && np.length >= 2) {
            Object.assign(ms, buildMoveState(np, [tgt.lon, tgt.lat], CONFIG.shipSpeed, now));
          }
        }
      }

      if (sh.targetTradeId) {
        const tb = S.tradeBoats.find((x) => x.id === sh.targetTradeId);
        if (!tb || !atWar(sh.cid, tb.cid)) {
          sh.targetTradeId = null;
        } else if (dist(sh.lon, sh.lat, tb.lon, tb.lat) < 0.95) {
          sh.moving = false;
          sh.moveState = null;
          continue;
        } else if (now - (ms.lastRepath || 0) > 650 && dist(tb.lon, tb.lat, ms.goal[0], ms.goal[1]) > 0.65) {
          ms.lastRepath = now;
          const np = findSeaPath([sh.lon, sh.lat], [tb.lon, tb.lat]);
          if (np && np.length >= 2) {
            Object.assign(ms, buildMoveState(np, [tb.lon, tb.lat], CONFIG.shipSpeed, now));
          }
        }
      }

      if (t >= 1) {
        sh.moving = false;
        sh.moveState = null;
        onShipArrive(sh);
      }
    }

    for (const tb of [...S.tradeBoats]) {
      if (!tb.moving || !tb.moveState) continue;
      anyMoving = true;
      tradeMoved = true;
      const ms = tb.moveState;
      const t = stepMoveState(ms, now);
      const pos = pointAlongPath(ms, t);
      tb.lon = pos[0];
      tb.lat = pos[1];
      if (t >= 1) {
        tb.moving = false;
        tb.moveState = null;
        onTradeBoatArrive(tb, now);
      }
    }

    let planesMoved = false;
    let missilesMoved = false;

    for (const pl of S.planes) {
      if (!pl.moving || !pl.moveState) continue;
      anyMoving = true;
      planesMoved = true;
      const ms = pl.moveState;
      const t = stepMoveState(ms, now);
      const pos = pointAlongPath(ms, t);
      pl.lon = pos[0];
      pl.lat = pos[1];

      if (pl.targetId && pl.targetKind) {
        const tgt = findPlaneTarget(pl.targetId, pl.targetKind);
        if (!tgt) {
          pl.targetId = null;
          pl.targetKind = null;
        } else if (dist(pl.lon, pl.lat, tgt.lon, tgt.lat) < 0.85) {
          pl.moving = false;
          pl.moveState = null;
          startPlaneBattle(pl, tgt, pl.targetKind);
          continue;
        } else if (now - (ms.lastRepath || 0) > 350 && dist(tgt.lon, tgt.lat, ms.goal[0], ms.goal[1]) > 0.45) {
          const speed = pl.kind === 'fighter' ? CONFIG.fighterSpeed : CONFIG.jetSpeed;
          const [x0, y0] = llXY(pl.lon, pl.lat);
          const [x1, y1] = llXY(tgt.lon, tgt.lat);
          if (Math.hypot(x1 - x0, y1 - y0) > 1e-4) {
            pl.heading = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI + 90;
          }
          Object.assign(ms, buildMoveState([[pl.lon, pl.lat], [tgt.lon, tgt.lat]], [tgt.lon, tgt.lat], speed, now));
        }
      }

      if (t >= 1) {
        pl.moving = false;
        pl.moveState = null;
        onPlaneArrive(pl);
      }
    }

    if (S.missiles.length) {
      anyMoving = true;
      missilesMoved = true;
      const impacted = [];
      for (const m of S.missiles) {
        const prev = m.lastTick ?? m.start ?? now;
        const dt = Math.max(0, Math.min(120, now - prev));
        m.lastTick = now;
        const curDur = (m.baseDur || m.dur || 1000) / Math.max(0.1, eventSpeedMult());
        m.prog = clamp((m.prog ?? 0) + dt / Math.max(1, curDur), 0, 1);
        const t = m.prog;
        m.lon = m.fromLon + (m.toLon - m.fromLon) * t;
        m.lat = m.fromLat + (m.toLat - m.fromLat) * t;
        if (t >= 1) impacted.push(m);
      }
      if (impacted.length) {
        const doneIds = new Set(impacted.map((x) => x.id));
        S.missiles = S.missiles.filter((x) => !doneIds.has(x.id));
        for (const m of impacted) onNukeImpact(m);
      }
    }
    if (S.blasts.length) {
      anyMoving = true;
      missilesMoved = true;
    }

    if (armiesMoved) renderArmies();
    if (shipsMoved) renderShips();
    if (tradeMoved) renderTradeBoats();
    if (planesMoved) renderPlanes();
    if (missilesMoved) renderMissiles();

    if (anyMoving) requestAnimationFrame(tickUnits);
    else {
      animRunning = false;
      renderRail();
    }
  }

  function orderMove(a, lon, lat) {
    if (S.multiplayer) {
      const serverDest = landAt(lon, lat);
      if (!serverDest) { toast("That is water — armies march on land", "warn"); return; }
      if (!canCrossProvince(S.player, serverDest)) { toast("You need passage or a war declaration to enter that territory", "warn"); return; }
      mpRequest("command", { type: "move_army", payload: { armyId: a.id, lon, lat } })
        .then(() => { mpLastVersion = -1; pollMultiplayer(); })
        .catch(e => toast(e.message, "warn"));
      return;
    }
    const dest = landAt(lon, lat);
    if (!dest) { toast('That is water — armies march on land', 'warn'); return; }
    if (!canCrossProvince(S.player, dest)) {
      askPassage(a, lon, lat, dest.owner, () => orderMove(a, lon, lat));
      return;
    }
    const permPath = findPath([a.lon, a.lat], [lon, lat], S.player);
    if (permPath && permPath.length >= 2) {
      a.targetArmyId = null;
      a.boardingShipId = null;
      march(a, lon, lat, permPath);
      return;
    }
    const rawPath = findPath([a.lon, a.lat], [lon, lat], null);
    if (!rawPath || rawPath.length < 2) {
      toast('No land route to that spot', 'warn');
      return;
    }
    const blockerCid = firstBlockedNationOnPath(rawPath, S.player);
    if (blockerCid) {
      askPassage(a, lon, lat, blockerCid, () => orderMove(a, lon, lat));
      return;
    }
    a.targetArmyId = null;
    a.boardingShipId = null;
    march(a, lon, lat, rawPath);
  }

  function askPassage(a, lon, lat, cid, onGranted) {
    const n = nation(cid);
    const aff = ideoAffinity(playerIdeo(), n.ideo);
    const chance = odds(0.55, aff);
    const cost = polCost('passage');
    const card = el('div', 'modal-inner pass-card');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Border request</p><h3>Cross ${esc(n.name)}?</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <p class="modal-sub">Your forces need permission to cross through ${esc(n.name)}. Ask for passage — they may refuse.</p>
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
        if (onGranted) onGranted();
        else march(a, lon, lat);
      } else {
        toast(`${n.name} refused your army`, 'warn');
        pushLog(`${n.name} refuses passage`, 'war');
        renderHUD(); closeModal();
      }
    });
  }

  function askWarAndAttack(cid, onDeclare) {
    const n = nation(cid);
    if (!n) return;
    const cost = polCost('war');
    const card = el('div', 'modal-inner pass-card');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Hostile order</p><h3>Declare war on ${esc(n.name)}?</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <p class="modal-sub">You are currently at peace with ${esc(n.name)}. Declaring war costs ${cost} PP and lowers Productivity by ${CONFIG.warProdPenalty}%.</p>
      <div class="modal-actions">
        <button class="btn btn-danger" id="warConfirm">Declare war & attack · ${cost} PP</button>
        <button class="btn btn-ghost" data-close>Cancel</button>
      </div>`;
    openModal(card);
    $('#warConfirm').addEventListener('click', () => {
      if (S.pp < cost) { toast(`War costs ${cost} political power`, 'warn'); return; }
      S.pp -= cost;
      declareWarAsPlayer(cid);
      pushLog(`${n.name}: war declared (-${CONFIG.warProdPenalty}% productivity)`, 'war');
      toast(`You are at war with ${n.name} (-${CONFIG.warProdPenalty}% productivity)`, 'warn');
      callDefensiveAllies(S.player, cid);
      closeModal();
      renderHUD(); renderAssets(); renderRail();
      onDeclare();
    });
  }

  /* ---------------- nuclear missiles & plane flight ---------------- */
  function toggleNukeMode() {
    if (S.phase !== 'play') return;
    if (S.nukeMode) { cancelNuke(); return; }
    if (myNukes().length === 0) {
      toast('No Nukes stored — buy Nukes at an Airbase', 'warn');
      return;
    }
    if (S.buildKind) cancelBuild();
    if (S.giveTo) cancelGive();
    S.nukeMode = true;
    paint();
    renderHUD();
    setHint('Nuke targeting active: click a territory owned by an enemy you are at war with (Esc cancels)', true);
  }

  function cancelNuke() {
    if (!S.nukeMode) return;
    S.nukeMode = false;
    paint();
    renderHUD();
    clearHint();
  }

  function handleNukeTarget(ll, p) {
    const stored = myNukes();
    if (!stored.length) {
      toast('No Nukes stored', 'warn');
      cancelNuke();
      return;
    }
    if (!p) {
      toast('Click a territory owned by a country you are at war with', 'warn');
      return;
    }
    if (p.owner === S.player || getRel(S.player, p.owner) !== 'war') {
      toast('You can only nuke territories of countries you are at war with', 'warn');
      return;
    }
    const nuke = stored[0];
    S.nukes = S.nukes.filter((k) => k.id !== nuke.id);
    S.nukeMode = false;
    clearHint();
    launchNuke(nuke, ll[0], ll[1], p);
  }

  function launchNuke(nuke, toLon, toLat, p) {
    const ab = S.airbases.find((b) => b.id === nuke.baseId);
    const fromLon = ab ? ab.lon : nuke.lon;
    const fromLat = ab ? ab.lat : nuke.lat;
    const mapDist = segMapLen([fromLon, fromLat], [toLon, toLat]);
    const dur = Math.max(900, (mapDist / CONFIG.nukeSpeed) * 1000);
    const now = performance.now();
    S.missiles.push({
      id: `ms${S.seq++}`,
      cid: nuke.cid,
      fromLon,
      fromLat,
      toLon,
      toLat,
      lon: fromLon,
      lat: fromLat,
      start: now,
      dur,
      baseDur: dur,
      prog: 0,
      lastTick: now,
      targetPid: p ? p.pid : null,
    });
    SFX.nukeLaunch();
    const targetName = p ? p.name : 'enemy territory';
    pushLog(`Nuke launched at ${targetName}!`, 'war');
    recordReplayAction('nuke', nuke.cid, `${actorLabelForReplay(nuke.cid)} launched a nuclear missile at ${targetName}`, { chapter: true, lon: toLon, lat: toLat, targetCid: p ? p.owner : '' });
    toast(`Nuke launched at ${targetName}!`, 'warn');
    paint();
    renderHUD();
    renderRail();
    ensureAnimLoop();
  }

  function onNukeImpact(m) {
    SFX.nukeImpact();
    const p = (m.targetPid && S.byId.get(m.targetPid)) || landAt(m.toLon, m.toLat);
    S.blasts.push({ cid: m.cid, lon: m.toLon, lat: m.toLat, start: performance.now() });
    if (p) {
      const deadArmyIds = new Set(S.armies.filter((a) => armyProv(a) === p).map((a) => a.id));
      const deadCityIds = new Set(S.cities.filter((c) => buildingProv(c) === p).map((c) => c.id));
      const deadCities = deadCityIds.size;
      const deadFacts = S.factories.filter((f) => buildingProv(f) === p).length;
      S.cities = S.cities.filter((c) => buildingProv(c) !== p);
      if (deadCityIds.size) {
        S.tradeBoats = S.tradeBoats.filter((tb) => !deadCityIds.has(tb.homeCityId));
        if (S.selTradeBoat && !S.tradeBoats.some((tb) => tb.id === S.selTradeBoat)) {
          S.selTradeBoat = null;
          if (S.railMode === 'trade') S.railMode = 'home';
        }
      }
      S.factories = S.factories.filter((f) => buildingProv(f) !== p);
      S.armies = S.armies.filter((a) => !deadArmyIds.has(a.id));
      for (const a of S.armies) {
        if (deadArmyIds.has(a.battleWith)) { a.battling = false; a.battleWith = null; a.battleKind = null; }
        if (deadArmyIds.has(a.targetArmyId)) a.targetArmyId = null;
      }
      for (const pl of S.planes) {
        if (pl.battleKind === 'army' && deadArmyIds.has(pl.battleWith)) {
          pl.battling = false; pl.battleWith = null; pl.battleKind = null;
        }
        if (pl.targetKind === 'army' && deadArmyIds.has(pl.targetId)) {
          pl.targetId = null; pl.targetKind = null;
        }
      }
      if (S.selArmy && deadArmyIds.has(S.selArmy)) {
        S.selArmy = null;
        if (S.railMode === 'army') S.railMode = 'home';
      }
      const wipedParts = [];
      if (deadFacts) wipedParts.push(`${deadFacts} ${deadFacts === 1 ? 'factory' : 'factories'}`);
      if (deadCities) wipedParts.push(`${deadCities} ${deadCities === 1 ? 'city' : 'cities'}`);
      if (deadArmyIds.size) wipedParts.push(`${deadArmyIds.size} ${deadArmyIds.size === 1 ? 'army' : 'armies'}`);
      const detail = wipedParts.length ? ` — wiped ${wipedParts.join(', ')}` : ' — territory scorched';
      pushLog(`Nuke detonated in ${p.name}${detail}`, 'war');
      recordReplayAction('nuke', m.cid, `Nuclear detonation in ${p.name}${detail}`, { chapter: true, lon: m.toLon, lat: m.toLat, targetCid: p.owner || '' });
      toast(`Nuke hit ${p.name}${detail}`, 'warn');
    }
    fxGain(m.toLon, m.toLat, 'NUKE HIT!', true);
    renderAssets();
    renderHUD();
    renderRail();
  }

  function orderPlaneFly(pl, lon, lat) {
    if (S.multiplayer) {
      mpRequest("command", { type:"move_plane", payload:{ unitId:pl.id, lon, lat } })
        .then(() => { mpLastVersion=-1; pollMultiplayer(); })
        .catch(e=>toast(e.message,"warn"));
      return true;
    }
    pl.targetId = null;
    pl.targetKind = null;
    const speed = pl.kind === 'fighter' ? CONFIG.fighterSpeed : CONFIG.jetSpeed;
    const [x0, y0] = llXY(pl.lon, pl.lat);
    const [x1, y1] = llXY(lon, lat);
    if (Math.hypot(x1 - x0, y1 - y0) > 1e-4) {
      pl.heading = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI + 90;
    }
    pl.moving = true;
    pl.battling = false;
    pl.battleWith = null;
    pl.battleKind = null;
    pl.moveState = buildMoveState([[pl.lon, pl.lat], [lon, lat]], [lon, lat], speed);
    ensureAnimLoop();
    if (S.railMode === 'plane') renderRail();
    return true;
  }

  function orderAttackWithPlane(pl, target, targetKind) {
    if (!pl || !target) return;
    const rel = getRel(pl.cid, target.cid);
    if (rel === 'ally') {
      if (pl.cid === S.player) toast('Cannot attack an allied unit', 'warn');
      return;
    }
    if (rel === 'neutral') {
      if (pl.cid === S.player) askWarAndAttack(target.cid, () => orderAttackWithPlane(pl, target, targetKind));
      return;
    }
    pl.targetId = target.id;
    pl.targetKind = targetKind;
    if (dist(pl.lon, pl.lat, target.lon, target.lat) < 0.85) {
      pl.moving = false;
      pl.moveState = null;
      startPlaneBattle(pl, target, targetKind);
      return;
    }
    const speed = pl.kind === 'fighter' ? CONFIG.fighterSpeed : CONFIG.jetSpeed;
    const [x0, y0] = llXY(pl.lon, pl.lat);
    const [x1, y1] = llXY(target.lon, target.lat);
    if (Math.hypot(x1 - x0, y1 - y0) > 1e-4) {
      pl.heading = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI + 90;
    }
    pl.moving = true;
    pl.battling = false;
    pl.battleWith = null;
    pl.battleKind = null;
    pl.moveState = buildMoveState([[pl.lon, pl.lat], [target.lon, target.lat]], [target.lon, target.lat], speed);
    ensureAnimLoop();
    if (S.railMode === 'plane') renderRail();
  }

  function onPlaneArrive(pl) {
    if (pl.targetId && pl.targetKind) {
      const tgt = findPlaneTarget(pl.targetId, pl.targetKind);
      pl.targetId = null;
      pl.targetKind = null;
      if (tgt && atWar(pl.cid, tgt.cid) && dist(pl.lon, pl.lat, tgt.lon, tgt.lat) < 1.1) {
        startPlaneBattle(pl, tgt, pl.targetKind || (tgt.inf != null ? 'army' : tgt.hp != null ? 'plane' : 'ship'));
        return;
      }
    }
    if (pl.cid === S.player) {
      const p = landAt(pl.lon, pl.lat);
      pushLog(`${pl.name} holding position${p ? ` over ${p.name}` : ' over water'}`, 'turn');
    }
  }

  function findPlaneTarget(id, kind) {
    if (!id) return null;
    if (kind === 'plane') return S.planes.find((x) => x.id === id && x.hp > 0);
    if (kind === 'army') return S.armies.find((x) => x.id === id && x.inf > 0);
    if (kind === 'ship') return S.ships.find((x) => x.id === id);
    return null;
  }

  function march(a, lon, lat, precomputedPath = null) {
    const path = precomputedPath || findPath([a.lon, a.lat], [lon, lat], a.cid);
    if (!path || path.length < 2) {
      if (a.cid === S.player) toast('No permitted land route to that spot', 'warn');
      return false;
    }
    a.from = [a.lon, a.lat];
    a.moving = true;
    a.battling = false;
    a.battleWith = null;
    a.moveState = buildMoveState(path, [lon, lat], CONFIG.marchSpeed);
    provCache.delete(a);
    ensureAnimLoop();
    if (S.railMode === 'army') renderRail();
    return true;
  }

  function sailShip(sh, lon, lat, precomputedPath = null) {
    const path = precomputedPath || findSeaPath([sh.lon, sh.lat], [lon, lat]);
    if (!path || path.length < 2) {
      if (sh.cid === S.player) toast('No sea route to that spot', 'warn');
      return false;
    }
    if (S.multiplayer) {
      mpRequest("command", { type:"move_ship", payload:{ unitId:sh.id, lon, lat } })
        .then(() => { mpLastVersion=-1; pollMultiplayer(); })
        .catch(e=>toast(e.message,"warn"));
      return true;
    }
    sh.moving = true;
    sh.battling = false;
    sh.battleWith = null;
    sh.moveState = buildMoveState(path, [lon, lat], CONFIG.shipSpeed);
    ensureAnimLoop();
    if (S.railMode === 'ship') renderRail();
    return true;
  }

  function orderAttackArmy(a, target) {
    const rel = getRel(a.cid, target.cid);
    if (rel === 'ally') {
      if (a.cid === S.player) toast('Cannot attack an allied army', 'warn');
      return;
    }
    if (rel === 'neutral') {
      if (a.cid === S.player) askWarAndAttack(target.cid, () => orderAttackArmy(a, target));
      return;
    }
    if (S.multiplayer && a.cid === S.player) {
      mpRequest("command", { type:"move_army", payload:{ armyId:a.id, lon:target.lon, lat:target.lat } })
        .then(() => { mpLastVersion=-1; pollMultiplayer(); })
        .catch(e=>toast(e.message,"warn"));
      return;
    }
    a.boardingShipId = null;
    if (dist(a.lon, a.lat, target.lon, target.lat) < 0.72) {
      a.moving = false;
      a.moveState = null;
      a.targetArmyId = target.id;
      startArmyBattle(a, target);
      return;
    }
    const permPath = findPath([a.lon, a.lat], [target.lon, target.lat], a.cid);
    if (!permPath || permPath.length < 2) {
      if (a.cid === S.player) {
        const rawPath = findPath([a.lon, a.lat], [target.lon, target.lat], null);
        const blockerCid = firstBlockedNationOnPath(rawPath, S.player);
        if (blockerCid) {
          askPassage(a, target.lon, target.lat, blockerCid, () => orderAttackArmy(a, target));
          return;
        }
        toast('No land route to reach that army', 'warn');
      }
      return;
    }
    a.targetArmyId = target.id;
    march(a, target.lon, target.lat, permPath);
  }

  function orderAttackShip(sh, target) {
    if (shipStrength(sh) <= 0) {
      if (sh.cid === S.player) toast('Empty ships have no army aboard and cannot deal damage', 'warn');
      return;
    }
    const rel = getRel(sh.cid, target.cid);
    if (rel === 'ally') {
      if (sh.cid === S.player) toast('Cannot attack an allied ship', 'warn');
      return;
    }
    if (rel === 'neutral') {
      if (sh.cid === S.player) askWarAndAttack(target.cid, () => orderAttackShip(sh, target));
      return;
    }
    sh.boardingArmyId = null;
    sh.disembarkPt = null;
    sh.targetTradeId = null;
    sh.targetShipId = target.id;
    if (dist(sh.lon, sh.lat, target.lon, target.lat) < 0.9) {
      sh.moving = false;
      sh.moveState = null;
      startShipBattle(sh, target);
      return;
    }
    sailShip(sh, target.lon, target.lat);
  }

  function orderAttackTradeBoat(sh, target) {
    if (!sh || !target) return;
    const rel = getRel(sh.cid, target.cid);
    if (rel === 'ally') {
      if (sh.cid === S.player) toast('Cannot attack an allied trading boat', 'warn');
      return;
    }
    if (rel === 'neutral') {
      if (sh.cid === S.player) askWarAndAttack(target.cid, () => orderAttackTradeBoat(sh, target));
      return;
    }
    sh.boardingArmyId = null;
    sh.disembarkPt = null;
    sh.targetShipId = null;
    sh.targetTradeId = target.id;
    if (dist(sh.lon, sh.lat, target.lon, target.lat) < 0.95) {
      sh.moving = false;
      sh.moveState = null;
      SFX.hit();
      return;
    }
    sailShip(sh, target.lon, target.lat);
  }

  function orderEmbark(army, ship) {
    const coast = findEmbarkCoast(army, ship);
    if (!coast) {
      if (army.cid === S.player) toast('No reachable coast found for troop and ship to meet', 'warn');
      return false;
    }
    // clear any prior boarding links
    for (const o of S.armies) if (o.boardingShipId === ship.id) o.boardingShipId = null;
    for (const o of S.ships) if (o.boardingArmyId === army.id) o.boardingArmyId = null;

    army.targetArmyId = null;
    army.boardingShipId = ship.id;
    ship.targetShipId = null;
    ship.disembarkPt = null;
    ship.boardingArmyId = army.id;

    if (dist(army.lon, army.lat, coast.land[0], coast.land[1]) < 0.15) {
      army.moving = false;
      army.moveState = null;
    } else {
      march(army, coast.land[0], coast.land[1], coast.landPath);
    }
    if (dist(ship.lon, ship.lat, coast.sea[0], coast.sea[1]) < 0.15) {
      ship.moving = false;
      ship.moveState = null;
    } else {
      sailShip(ship, coast.sea[0], coast.sea[1], coast.seaPath);
    }
    tryCompleteBoarding(ship, army);
    if (army.cid === S.player) toast('Troop and ship heading to nearest coast to embark', 'ok');
    return true;
  }

  function orderShipSail(sh, lon, lat) {
    sh.targetShipId = null;
    sh.boardingArmyId = null;
    sh.disembarkPt = null;
    sailShip(sh, lon, lat);
  }

  function orderShipToLand(sh, lon, lat, destProv) {
    const coast = findNearestCoastToLand(lon, lat, sh.lon, sh.lat);
    if (!coast) {
      if (sh.cid === S.player) toast('No reachable coast near that land', 'warn');
      return;
    }
    const landingOwner = coast.prov.owner;
    if (sh.cargo && sh.cargo.inf > 0 && sh.cid === S.player) {
      const rel = landingOwner === S.player ? 'own' : getRel(S.player, landingOwner);
      if (rel === 'neutral' && !S.passage.has(landingOwner)) {
        askPassage(null, coast.land[0], coast.land[1], landingOwner, () => orderShipToLand(sh, lon, lat, destProv));
        return;
      }
    }
    sh.targetShipId = null;
    sh.boardingArmyId = null;
    sh.disembarkPt = (sh.cargo && sh.cargo.inf > 0) ? coast.land : null;
    sailShip(sh, coast.sea[0], coast.sea[1], coast.seaPath);
  }

  function tryCompleteBoarding(sh, army) {
    if (!sh || !army) return false;
    if (army.boardingShipId !== sh.id || sh.boardingArmyId !== army.id) return false;
    if (army.moving || sh.moving) return false;

    if (sh.cargo && sh.cargo.inf > 0) {
      const totInf = sh.cargo.inf + army.inf;
      sh.cargo.lvl = Math.max(sh.cargo.lvl, army.lvl);
      sh.cargo.inf = totInf;
    } else {
      sh.cargo = { inf: army.inf, lvl: army.lvl };
    }
    const wasSelected = S.selArmy === army.id;
    S.armies = S.armies.filter((x) => x.id !== army.id);
    sh.boardingArmyId = null;
    if (sh.cid === S.player) {
      pushLog(`${fmt(army.inf)} infantry boarded ${sh.name}`, 'gain');
      toast('Troops embarked onto ship', 'ok');
      fxGain(sh.lon, sh.lat, 'Boarded');
      if (wasSelected) {
        S.selArmy = null;
        S.selShip = sh.id;
        S.railMode = 'ship';
      }
    }
    renderArmies(); renderShips(); renderHUD(); renderRail();
    return true;
  }

  function onArmyArrive(a) {
    if (a.boardingShipId) {
      const sh = S.ships.find((s) => s.id === a.boardingShipId);
      if (sh && tryCompleteBoarding(sh, a)) return;
      return;
    }
    if (a.targetArmyId) {
      const tgt = S.armies.find((x) => x.id === a.targetArmyId);
      a.targetArmyId = null;
      if (tgt && atWar(a.cid, tgt.cid) && dist(a.lon, a.lat, tgt.lon, tgt.lat) < 1.1) {
        startArmyBattle(a, tgt);
        return;
      }
    }
    const p = armyProv(a);
    if (!p) return;
    if (p.owner === a.cid) {
      if (a.cid === S.player) pushLog(`${fmt(a.inf)} infantry reach ${p.name}`, 'turn');
      return;
    }
    const rel = getRel(a.cid, p.owner);
    const defenders = S.armies.filter((x) => x !== a && !x.moving && x.cid === p.owner && armyProv(x) === p);
    if (rel === 'war') {
      if (defenders.length) {
        startArmyBattle(a, defenders[0]);
      } else {
        claimProvince(p, a.cid);
      }
      return;
    }
    if (rel === 'ally') {
      if (a.cid === S.player) pushLog(`${p.name}: allied territory`, 'turn');
      return;
    }
    if (a.cid === S.player && S.passage.has(p.owner)) {
      pushLog(`Your army crosses ${p.name} with permission`, 'turn');
      return;
    }
    if (a.cid !== S.player && p.owner === S.player && S.aiPassage.has(a.cid)) {
      return;
    }
    // neutral ground and no permission: turn the column around
    const ownerName = nation(p.owner) ? nation(p.owner).name : 'The owner';
    if (a.cid === S.player) {
      pushLog(`${ownerName} turns your army back at ${p.name}`, 'war');
      toast('That border is closed — declare war or ask for passage', 'warn');
    }
    if (a.from) { a.lon = a.from[0]; a.lat = a.from[1]; }
    provCache.delete(a);
    renderArmies();
  }

  function onShipArrive(sh) {
    if (sh.boardingArmyId) {
      const army = S.armies.find((a) => a.id === sh.boardingArmyId);
      if (army && tryCompleteBoarding(sh, army)) return;
      return;
    }
    if (sh.targetShipId) {
      const tgt = S.ships.find((x) => x.id === sh.targetShipId);
      sh.targetShipId = null;
      if (tgt && atWar(sh.cid, tgt.cid) && dist(sh.lon, sh.lat, tgt.lon, tgt.lat) < 1.2) {
        startShipBattle(sh, tgt);
        return;
      }
    }
    if (sh.disembarkPt && sh.cargo && sh.cargo.inf > 0) {
      const [dlon, dlat] = sh.disembarkPt;
      sh.disembarkPt = null;
      const landP = landAt(dlon, dlat);
      if (landP) {
        const cargo = sh.cargo;
        sh.cargo = null;
        const landed = {
          id: `a${S.seq++}`,
          cid: sh.cid,
          lon: dlon,
          lat: dlat,
          inf: cargo.inf,
          lvl: cargo.lvl,
          from: [dlon, dlat],
        };
        S.armies.push(landed);
        if (sh.cid === S.player) {
          pushLog(`${fmt(cargo.inf)} infantry disembarked at ${landP.name}`, 'gain');
          toast(`Troops landed in ${landP.name}`, 'ok');
          fxGain(dlon, dlat, 'Landed');
          if (S.selShip === sh.id) {
            S.selShip = null;
            S.selArmy = landed.id;
            S.railMode = 'army';
          }
        }
        onArmyArrive(landed);
        renderArmies(); renderShips(); renderHUD(); renderRail();
      }
    }
  }

  /** a territory changes hands while the war is still on, so it shows in a lighter shade */
  function claimProvince(p, cid) {
    if (p.owner === cid) return;
    const fromId = p.owner;
    const from = fromId ? nation(fromId) : null;
    const to = nation(cid);
    if (!fromId || !from) {
      p.cid = cid;
      p.owner = cid;
      p.annexed = true;
      p.takenFrom = null;
      syncBuildingsInProvince(p, true);
    } else {
      p.takenFrom = fromId;
      p.owner = cid;
      p.annexed = false;
    }
    paintOwner(p);
    resolveBorderRegion(p);
    rebuildBorders();
    recomputeNeighbours();
    renderAssets();
    if (cid === S.player || fromId === S.player) {
      pushLog(`${p.name} taken by ${to ? to.name : 'attacker'} from ${from ? from.name : 'its owner'}`, 'war');
    }
    if (cid === S.player) {
      toast(`${p.name} captured`, 'ok');
      fxGain(p.center[0], p.center[1], 'Captured');
    } else if (from && from.id === S.player) {
      toast(`${p.name} lost`, 'warn');
    }
    renderHUD();
    if (!S.multiplayer) {
      recordReplayAction('capture', cid, `${actorLabelForReplay(cid)} captured ${p.name}${from ? ` from ${actorLabelForReplay(fromId)}` : ''}`, { lon: p.center[0], lat: p.center[1], targetCid: fromId || '' });
    }
    if (from && ownedBy(from.id) === 0) { capitulate(from.id, cid); return; }
    if (S.railMode === 'nation' || S.railMode === 'home' || S.railMode === 'self') renderRail();
    if (S.multiplayer && S.isHost) broadcastState();
  }

  /** losing your last territory ends the war: the winner keeps everything */
  function capitulate(loserId, winnerId) {
    const loser = nation(loserId);
    const winner = nation(winnerId);
    if (!loser || !winner || loserId === winnerId) return;
    if (getRel(loserId, winnerId) === 'war') setRel(loserId, winnerId, 'neutral');
    const capPt = S.provs.find((x) => x.owner === winnerId || x.cid === loserId)?.center;
    recordReplayAction('capitulate', winnerId, `${actorLabelForReplay(loserId)} capitulated to ${actorLabelForReplay(winnerId)}`, {
      chapter: true,
      targetCid: loserId,
      lon: capPt ? capPt[0] : null,
      lat: capPt ? capPt[1] : null,
    });
    if (loserId === S.player) {
      pushLog(`Your last territory has fallen to ${winner.name}`, 'war');
      toast('Your nation has been conquered — you can still watch the world', 'warn');
      pushAlert({
        cid: winnerId, kind: 'war', reqType: 'defeat', eyebrow: 'Defeat',
        title: `${winner.name} conquered your nation`,
        body: 'All your territory has fallen. You can keep watching the world.',
        actions: [{ label: 'Dismiss', cls: 'btn-ghost', dismiss: true }],
      });
      paint(); renderHUD(); renderRail();
      return;
    }
    // transfer all remaining & captured territories from loser to winner
    let taken = 0;
    for (const p of S.provs) {
      const stillTheirs = p.owner === loserId;
      const takenFromThem = (p.cid === loserId || p.takenFrom === loserId) && p.owner === winnerId;
      if (!stillTheirs && !takenFromThem) continue;
      if (p.owner !== winnerId) taken++;
      p.owner = winnerId;
      p.annexed = true;
      p.takenFrom = null;
      syncBuildingsInProvince(p);
      paintOwner(p);
      resolveBorderRegion(p);
    }
    // remove defeated nation's leftover armies/ships/trade boats/planes/nukes or transfer buildings
    S.armies = S.armies.filter((a) => a.cid !== loserId);
    S.ships = S.ships.filter((s) => s.cid !== loserId);
    S.tradeBoats = S.tradeBoats.filter((tb) => tb.cid !== loserId);
    if (S.selTradeBoat && !S.tradeBoats.some((tb) => tb.id === S.selTradeBoat)) {
      S.selTradeBoat = null;
      if (S.railMode === 'trade') S.railMode = 'home';
    }
    S.planes = S.planes.filter((pl) => pl.cid !== loserId);
    S.nukes = S.nukes.filter((k) => k.cid !== loserId);
    for (const c of S.cities) if (c.cid === loserId) c.cid = winnerId;
    for (const f of S.factories) if (f.cid === loserId) f.cid = winnerId;
    for (const u of S.universities) if (u.cid === loserId) u.cid = winnerId;
    for (const d of S.docks) if (d.cid === loserId) d.cid = winnerId;
    for (const ab of S.airbases) if (ab.cid === loserId) ab.cid = winnerId;
    // end any remaining AI wars involving loser
    for (const n of S.nations.values()) {
      if (getRel(loserId, n.id) === 'war') setRel(loserId, n.id, 'neutral');
    }
    clearAlertsFor(loserId);

    recomputeNeighbours();
    if (winnerId === S.player) {
      pushLog(`${loser.name} capitulates — ${taken ? `${taken} territories and ` : ''}all its land is yours`, 'gain');
      toast(`${loser.name} capitulates — every territory is yours`, 'ok');
      pushAlert({
        cid: loserId, kind: 'good', reqType: 'capitulation', eyebrow: 'Victory',
        title: `${loser.name} capitulated`,
        body: `${taken ? `${taken} territories and all` : 'All'} remaining land is now yours.`,
        actions: [{ label: 'Dismiss', cls: 'btn-ghost', dismiss: true }],
      });
    } else {
      pushLog(`${loser.name} capitulates to ${winner.name}`, 'turn');
    }
    paint(); renderHUD(); renderRail();
  }

  /* ---------------- battles (armies & ships, points-based) ---------------- */
  function startArmyBattle(a, b) {
    if (!a || !b || a.id === b.id || !atWar(a.cid, b.cid)) return;
    a.moving = false; a.moveState = null; a.targetArmyId = null;
    b.moving = false; b.moveState = null; b.targetArmyId = null;
    a.battling = true; b.battling = true;
    a.battleWith = b.id; b.battleWith = a.id;
    if (a.cid === S.player || b.cid === S.player) {
      const p = armyProv(a) || armyProv(b);
      pushLog(`Battle begins${p ? ` in ${p.name}` : ''}!`, 'war');
    }
    renderArmies();
  }

  function startShipBattle(s1, s2) {
    if (!s1 || !s2 || s1.id === s2.id || !atWar(s1.cid, s2.cid)) return;
    s1.moving = false; s1.moveState = null; s1.targetShipId = null;
    s2.moving = false; s2.moveState = null; s2.targetShipId = null;
    s1.battling = true; s2.battling = true;
    s1.battleWith = s2.id; s2.battleWith = s1.id;
    if (s1.cid === S.player || s2.cid === S.player) {
      pushLog('Naval battle begins at sea!', 'war');
    }
    renderShips();
  }

  function startPlaneBattle(pl, target, kind) {
    if (!pl || !target || !atWar(pl.cid, target.cid)) return;
    pl.moving = false; pl.moveState = null; pl.targetId = null; pl.targetKind = null;
    pl.battling = true; pl.battleWith = target.id; pl.battleKind = kind;
    if (kind === 'plane') {
      target.moving = false; target.moveState = null; target.targetId = null; target.targetKind = null;
      target.battling = true; target.battleWith = pl.id; target.battleKind = 'plane';
    } else if (kind === 'army') {
      target.moving = false; target.moveState = null; target.targetArmyId = null;
      target.battling = true; target.battleWith = pl.id; target.battleKind = 'plane';
    } else if (kind === 'ship') {
      target.moving = false; target.moveState = null; target.targetShipId = null;
      target.battling = true; target.battleWith = pl.id; target.battleKind = 'plane';
    }
    if (pl.cid === S.player || target.cid === S.player) {
      pushLog(`Air strike engaged against ${nation(target.cid).name}!`, 'war');
    }
    renderPlanes();
  }

  const battleFx = new Map();
  function resolveBattles() {
    if (S.phase !== 'play') return;
    const dMult = eventDamageMult();

    // 1. Auto-engage stationary enemy armies at war in the same province or touching
    for (let i = 0; i < S.armies.length; i++) {
      const a = S.armies[i];
      if (a.moving || a.inf <= 0 || a.battleKind === 'plane') continue;
      for (let j = i + 1; j < S.armies.length; j++) {
        const b = S.armies[j];
        if (b.moving || b.inf <= 0 || b.battleKind === 'plane' || !atWar(a.cid, b.cid)) continue;
        const close = dist(a.lon, a.lat, b.lon, b.lat) < 0.85 || (armyProv(a) && armyProv(a) === armyProv(b));
        if (close) {
          a.battling = true; b.battling = true;
          a.battleWith = b.id; b.battleWith = a.id;
          a.battleKind = 'army'; b.battleKind = 'army';
        }
      }
    }

    // 2. Resolve active army battles — higher points wins, winner still loses points!
    const processed = new Set();
    let anyArmyChanged = false;
    for (const a of S.armies) {
      if (!a.battling || !a.battleWith || a.battleKind === 'plane' || processed.has(a.id)) continue;
      const b = S.armies.find((x) => x.id === a.battleWith && x.inf > 0);
      if (!b || !atWar(a.cid, b.cid)) {
        a.battling = false; a.battleWith = null; a.battleKind = null;
        continue;
      }
      processed.add(a.id);
      processed.add(b.id);
      if (S.multiplayer && S.isHost) {
        S.hostCombatAuthority.add(a.id);
        S.hostCombatAuthority.add(b.id);
      }
      anyArmyChanged = true;

      const ptsA = armyStrength(a);
      const ptsB = armyStrength(b);
      const aStronger = ptsA >= ptsB;
      const strong = aStronger ? a : b;
      const weak = aStronger ? b : a;
      const sPts = aStronger ? ptsA : ptsB;
      const wPts = aStronger ? ptsB : ptsA;

      const rate = CONFIG.battleDmg * dMult;
      const dmgToWeak = Math.max(0.6 * dMult, sPts * rate);
      const dmgToStrong = wPts * rate * 0.72; // winner always takes real losses, yet slower than loser
      if (a.cid === S.player || b.cid === S.player) SFX.hit();

      const weakBefore = Math.round(weak.inf);
      const strongBefore = Math.round(strong.inf);

      weak.inf = Math.max(0, weak.inf - dmgToWeak / (1 + 0.2 * (weak.lvl - 1)));
      strong.inf = Math.max(weak.inf <= 0 ? 1 : 0.1, strong.inf - dmgToStrong / (1 + 0.2 * (strong.lvl - 1)));

      const weakLoss = Math.max(0, weakBefore - Math.round(weak.inf));
      const strongLoss = Math.max(0, strongBefore - Math.round(strong.inf));
      if (weak.cid === S.player && weakLoss > 0) fxGain(weak.lon, weak.lat, `-${weakLoss}`, true);
      if (strong.cid === S.player && strongLoss > 0) fxGain(strong.lon, strong.lat, `-${strongLoss}`, true);

      if (weak.inf <= 0.05) {
        weak.inf = 0;
        strong.inf = Math.max(1, Math.round(strong.inf));
        strong.battling = false;
        strong.battleWith = null;
        // check if another enemy army is still in the province
        const p = armyProv(strong);
        if (p && p.owner !== strong.cid && atWar(strong.cid, p.owner)) {
          const otherDef = S.armies.some((x) => x !== weak && x.inf > 0 && x.cid === p.owner && armyProv(x) === p);
          if (!otherDef) claimProvince(p, strong.cid);
        }
      }
    }

    if (S.armies.some((a) => a.inf <= 0)) {
      const dead = S.armies.filter((a) => a.inf <= 0);
      for (const a of dead) {
        if (S.multiplayer && S.isHost) S.hostDeadEntities.add(a.id);
        if (a.id === S.selArmy) { S.selArmy = null; S.railMode = 'home'; }
        if (a.cid === S.player) {
          pushLog(`${nation(a.cid).name} army destroyed`, 'war');
          toast('An army was wiped out', 'warn');
        } else {
          pushLog(`${nation(a.cid).name} army destroyed`, 'gain');
        }
      }
      S.armies = S.armies.filter((a) => a.inf > 0);
      anyArmyChanged = true;
      renderHUD(); renderRail();
    }
    if (anyArmyChanged) renderArmies();

    // 3. Auto-engage stationary enemy ships close to each other
    for (let i = 0; i < S.ships.length; i++) {
      const s1 = S.ships[i];
      if (s1.moving || s1.battleKind === 'plane') continue;
      for (let j = i + 1; j < S.ships.length; j++) {
        const s2 = S.ships[j];
        if (s2.moving || s2.battleKind === 'plane' || !atWar(s1.cid, s2.cid)) continue;
        if (dist(s1.lon, s1.lat, s2.lon, s2.lat) < 0.95 && (shipStrength(s1) > 0 || shipStrength(s2) > 0)) {
          s1.battling = true; s2.battling = true;
          s1.battleWith = s2.id; s2.battleWith = s1.id;
          s1.battleKind = 'ship'; s2.battleKind = 'ship';
        }
      }
    }

    // 4. Resolve active ship battles — strength is embarked army; empty ships do ZERO damage!
    const shipProc = new Set();
    let anyShipChanged = false;
    const sunkShips = new Set();
    for (const s1 of S.ships) {
      if (!s1.battling || !s1.battleWith || s1.battleKind === 'plane' || shipProc.has(s1.id)) continue;
      const s2 = S.ships.find((x) => x.id === s1.battleWith && !sunkShips.has(x.id));
      if (!s2 || !atWar(s1.cid, s2.cid)) {
        s1.battling = false; s1.battleWith = null; s1.battleKind = null;
        continue;
      }
      shipProc.add(s1.id);
      shipProc.add(s2.id);
      if (S.multiplayer && S.isHost) {
        S.hostCombatAuthority.add(s1.id);
        S.hostCombatAuthority.add(s2.id);
      }
      anyShipChanged = true;

      const p1 = shipStrength(s1);
      const p2 = shipStrength(s2);
      if (p1 <= 0 && p2 <= 0) {
        // neither ship has an army aboard -> neither can deal damage!
        s1.battling = false; s1.battleWith = null;
        s2.battling = false; s2.battleWith = null;
        continue;
      }
      if (p1 > 0 && p2 <= 0) {
        // s2 has no army -> cannot do damage, s1 takes 0 damage and sinks s2!
        sunkShips.add(s2.id);
        s1.battling = false; s1.battleWith = null;
        if (s1.cid === S.player || s2.cid === S.player) {
          pushLog(`${nation(s2.cid).name} empty ship sunk by ${nation(s1.cid).name}`, s1.cid === S.player ? 'gain' : 'war');
        }
        continue;
      }
      if (p2 > 0 && p1 <= 0) {
        sunkShips.add(s1.id);
        s2.battling = false; s2.battleWith = null;
        if (s1.cid === S.player || s2.cid === S.player) {
          pushLog(`${nation(s1.cid).name} empty ship sunk by ${nation(s2.cid).name}`, s2.cid === S.player ? 'gain' : 'war');
        }
        continue;
      }

      // both ships carry armies! Higher points wins, winner still loses points
      const s1Stronger = p1 >= p2;
      const strong = s1Stronger ? s1 : s2;
      const weak = s1Stronger ? s2 : s1;
      const sPts = s1Stronger ? p1 : p2;
      const wPts = s1Stronger ? p2 : p1;

      const dmgToWeak = Math.max(0.6 * dMult, sPts * CONFIG.battleDmg * dMult);
      const dmgToStrong = wPts * CONFIG.battleDmg * 0.72 * dMult;
      if (s1.cid === S.player || s2.cid === S.player) SFX.hit();

      const wBefore = Math.round(weak.cargo.inf);
      const sBefore = Math.round(strong.cargo.inf);

      weak.cargo.inf = Math.max(0, weak.cargo.inf - dmgToWeak / (1 + 0.2 * (weak.cargo.lvl - 1)));
      strong.cargo.inf = Math.max(weak.cargo.inf <= 0 ? 1 : 0.1, strong.cargo.inf - dmgToStrong / (1 + 0.2 * (strong.cargo.lvl - 1)));

      const wLoss = Math.max(0, wBefore - Math.round(weak.cargo.inf));
      const sLoss = Math.max(0, sBefore - Math.round(strong.cargo.inf));
      if (weak.cid === S.player && wLoss > 0) fxGain(weak.lon, weak.lat, `-${wLoss}`, true);
      if (strong.cid === S.player && sLoss > 0) fxGain(strong.lon, strong.lat, `-${sLoss}`, true);

      if (weak.cargo.inf <= 0.05) {
        weak.cargo.inf = 0;
        strong.cargo.inf = Math.max(1, Math.round(strong.cargo.inf));
        strong.battling = false;
        strong.battleWith = null;
        sunkShips.add(weak.id);
        if (weak.cid === S.player || strong.cid === S.player) {
          pushLog(`${nation(weak.cid).name} ship sunk in naval battle`, weak.cid === S.player ? 'war' : 'gain');
          if (weak.cid === S.player) toast('Your ship was sunk', 'warn');
        }
      }
    }

    if (sunkShips.size) {
      if (S.selShip && sunkShips.has(S.selShip)) { S.selShip = null; S.railMode = 'home'; }
      if (S.multiplayer && S.isHost) for (const id of sunkShips) S.hostDeadEntities.add(id);
      S.ships = S.ships.filter((s) => !sunkShips.has(s.id));
      renderHUD(); renderRail();
    }
    if (anyShipChanged) renderShips();

    // 5. Auto-engage stationary enemy planes / armies / ships near stationary planes
    for (const pl of S.planes) {
      if (pl.moving || pl.hp <= 0 || pl.battling) continue;
      const ep = S.planes.find((x) => x !== pl && !x.moving && x.hp > 0 && !x.battling && atWar(pl.cid, x.cid) && dist(pl.lon, pl.lat, x.lon, x.lat) < 0.85);
      if (ep) { startPlaneBattle(pl, ep, 'plane'); continue; }
      const ea = S.armies.find((x) => !x.moving && x.inf > 0 && !x.battling && atWar(pl.cid, x.cid) && dist(pl.lon, pl.lat, x.lon, x.lat) < 0.85);
      if (ea) { startPlaneBattle(pl, ea, 'army'); continue; }
      const es = S.ships.find((x) => !x.moving && !x.battling && atWar(pl.cid, x.cid) && dist(pl.lon, pl.lat, x.lon, x.lat) < 0.85 && shipStrength(x) > 0);
      if (es) { startPlaneBattle(pl, es, 'ship'); }
    }

    // 6. Resolve active plane battles (plane vs plane, army, or ship)
    const planeProc = new Set();
    let anyPlaneChanged = false;
    let planeArmyChanged = false;
    const sunkPlaneShips = new Set();
    for (const pl of S.planes) {
      if (!pl.battling || !pl.battleWith || planeProc.has(pl.id)) continue;
      const kind = pl.battleKind || 'army';
      const tgt = findPlaneTarget(pl.battleWith, kind);
      if (!tgt || !atWar(pl.cid, tgt.cid)) {
        pl.battling = false; pl.battleWith = null; pl.battleKind = null;
        continue;
      }
      planeProc.add(pl.id);
      if (kind === 'plane') planeProc.add(tgt.id);
      if (S.multiplayer && S.isHost) {
        S.hostCombatAuthority.add(pl.id);
        if (tgt && tgt.id) S.hostCombatAuthority.add(tgt.id);
      }
      anyPlaneChanged = true;

      const rate = CONFIG.battleDmg * dMult;
      const pPts = planeStrength(pl);
      if (pl.cid === S.player || tgt.cid === S.player) SFX.hit();
      if (kind === 'plane') {
        const tPts = planeStrength(tgt);
        const pStronger = pPts >= tPts;
        const strong = pStronger ? pl : tgt;
        const weak = pStronger ? tgt : pl;
        const sPts = pStronger ? pPts : tPts;
        const wPts = pStronger ? tPts : pPts;
        weak.hp = Math.max(0, weak.hp - Math.max(0.5 * dMult, sPts * rate));
        strong.hp = Math.max(weak.hp <= 0 ? 1 : 0.1, strong.hp - wPts * rate * 0.72);
        if (weak.hp <= 0.05) {
          weak.hp = 0;
          strong.hp = Math.max(1, Math.round(strong.hp));
          strong.battling = false; strong.battleWith = null; strong.battleKind = null;
        }
      } else if (kind === 'army') {
        planeArmyChanged = true;
        const aPts = armyStrength(tgt);
        const pStronger = pPts >= aPts;
        const sPts = pStronger ? pPts : aPts;
        const wPts = pStronger ? aPts : pPts;
        const dmgWeak = Math.max(0.55 * dMult, sPts * rate);
        const dmgStrong = wPts * rate * 0.72;
        if (pStronger) {
          tgt.inf = Math.max(0, tgt.inf - dmgWeak / (1 + 0.2 * ((tgt.lvl || 1) - 1)));
          pl.hp = Math.max(tgt.inf <= 0 ? 1 : 0.1, pl.hp - dmgStrong);
        } else {
          pl.hp = Math.max(0, pl.hp - dmgWeak);
          tgt.inf = Math.max(pl.hp <= 0 ? 1 : 0.1, tgt.inf - dmgStrong / (1 + 0.2 * ((tgt.lvl || 1) - 1)));
        }
        if (tgt.inf <= 0.05) {
          tgt.inf = 0;
          pl.hp = Math.max(1, Math.round(pl.hp));
          pl.battling = false; pl.battleWith = null; pl.battleKind = null;
        } else if (pl.hp <= 0.05) {
          pl.hp = 0;
          tgt.inf = Math.max(1, Math.round(tgt.inf));
          tgt.battling = false; tgt.battleWith = null; tgt.battleKind = null;
        }
      } else if (kind === 'ship') {
        const sPts = shipStrength(tgt);
        if (sPts <= 0) {
          sunkPlaneShips.add(tgt.id);
          pl.battling = false; pl.battleWith = null; pl.battleKind = null;
        } else {
          const pStronger = pPts >= sPts;
          const strongPts = pStronger ? pPts : sPts;
          const weakPts = pStronger ? sPts : pPts;
          const dmgWeak = Math.max(0.55 * dMult, strongPts * rate);
          const dmgStrong = weakPts * rate * 0.72;
          if (pStronger) {
            tgt.cargo.inf = Math.max(0, tgt.cargo.inf - dmgWeak / (1 + 0.2 * ((tgt.cargo.lvl || 1) - 1)));
            pl.hp = Math.max(tgt.cargo.inf <= 0 ? 1 : 0.1, pl.hp - dmgStrong);
          } else {
            pl.hp = Math.max(0, pl.hp - dmgWeak);
            tgt.cargo.inf = Math.max(pl.hp <= 0 ? 1 : 0.1, tgt.cargo.inf - dmgStrong / (1 + 0.2 * ((tgt.cargo.lvl || 1) - 1)));
          }
          if (tgt.cargo.inf <= 0.05) {
            tgt.cargo.inf = 0;
            sunkPlaneShips.add(tgt.id);
            pl.hp = Math.max(1, Math.round(pl.hp));
            pl.battling = false; pl.battleWith = null; pl.battleKind = null;
          } else if (pl.hp <= 0.05) {
            pl.hp = 0;
            tgt.cargo.inf = Math.max(1, Math.round(tgt.cargo.inf));
            tgt.battling = false; tgt.battleWith = null; tgt.battleKind = null;
          }
        }
      }
    }

    if (S.planes.some((p) => p.hp <= 0)) {
      for (const p of S.planes) {
        if (p.hp <= 0 && S.multiplayer && S.isHost) S.hostDeadEntities.add(p.id);
        if (p.hp <= 0 && p.id === S.selPlane) { S.selPlane = null; S.railMode = 'home'; }
      }
      S.planes = S.planes.filter((p) => p.hp > 0);
      anyPlaneChanged = true;
      renderHUD(); renderRail();
    }
    if (S.armies.some((a) => a.inf <= 0)) {
      for (const a of S.armies) {
        if (a.inf <= 0 && S.multiplayer && S.isHost) S.hostDeadEntities.add(a.id);
        if (a.inf <= 0 && a.id === S.selArmy) { S.selArmy = null; S.railMode = 'home'; }
      }
      S.armies = S.armies.filter((a) => a.inf > 0);
      planeArmyChanged = true;
      renderHUD(); renderRail();
    }
    if (sunkPlaneShips.size) {
      if (S.multiplayer && S.isHost) for (const id of sunkPlaneShips) S.hostDeadEntities.add(id);
      if (S.selShip && sunkPlaneShips.has(S.selShip)) { S.selShip = null; S.railMode = 'home'; }
      S.ships = S.ships.filter((s) => !sunkPlaneShips.has(s.id));
      renderShips(); renderHUD(); renderRail();
    }
    if (anyPlaneChanged) renderPlanes();
    if (planeArmyChanged) renderArmies();

    // 7. Enemy Navy strikes Trading Boats during war (3 normal hits to sink)
    if (S.tradeBoats.length) {
      let tradeHit = false;
      const sunkTrades = new Set();
      for (const tb of S.tradeBoats) {
        const attacker = S.ships.find((sh) => !sh.battling && atWar(sh.cid, tb.cid) && dist(sh.lon, sh.lat, tb.lon, tb.lat) < 0.95);
        if (!attacker) continue;
        tb.hp = (tb.hp ?? CONFIG.tradeBoatMaxHits) - (1 * dMult);
        tradeHit = true;
        if (attacker.cid === S.player || tb.cid === S.player) {
          SFX.hit();
          fxGain(tb.lon, tb.lat, tb.hp <= 0.01 ? 'Sunk!' : 'Hit!', true);
        }
        if (tb.hp <= 0.01) {
          sunkTrades.add(tb.id);
          for (const sh of S.ships) if (sh.targetTradeId === tb.id) sh.targetTradeId = null;
          if (attacker.cid === S.player || tb.cid === S.player) {
            pushLog(`${nation(tb.cid).name} trading boat sunk by ${nation(attacker.cid).name}`, tb.cid === S.player ? 'war' : 'gain');
            if (tb.cid === S.player) toast('A Trading Boat was sunk by enemy Navy!', 'warn');
          }
        }
      }
      if (sunkTrades.size) {
        if (S.selTradeBoat && sunkTrades.has(S.selTradeBoat)) { S.selTradeBoat = null; S.railMode = 'home'; }
        S.tradeBoats = S.tradeBoats.filter((tb) => !sunkTrades.has(tb.id));
        renderHUD(); renderRail();
      }
      if (tradeHit || sunkTrades.size) renderTradeBoats();
    }
  }

  /* ---------------- diplomacy & rail ---------------- */
  const relWord = (rel) => (rel === 'war' ? 'At war' : rel === 'ally' ? 'Allied' : rel === 'own' ? 'Your nation' : 'Neutral');
  const ownedBy = (cid) => S.provs.filter((p) => p.owner === cid).length;
  const homeLeft = (cid) => {
    let total = 0, held = 0;
    for (const p of S.provs) {
      if (p.cid !== cid) continue;
      total++;
      if (p.owner === cid) held++;
    }
    return { total, held, share: total ? held / total : 0 };
  };
  const infOf = (cid) =>
    S.armies.filter((a) => a.cid === cid).reduce((s, a) => s + a.inf, 0)
    + S.ships.filter((sh) => sh.cid === cid && sh.cargo).reduce((s, sh) => s + sh.cargo.inf, 0);

  function revealRail() {
    if (window.innerWidth > 900) return;
    const r = $('#rail');
    if (r && r.scrollIntoView) r.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function openNationRail(cid, prov) {
    if (!nation(cid)) return false;
    S.railMode = 'nation';
    S.selNation = cid;
    S.selArmy = null;
    S.selShip = null;
    S.selPlane = null;
    if (prov) { S.selProv = prov; provSel.setAttribute('d', prov.d); }
    renderArmies();
    renderShips();
    renderPlanes();
    renderRail();
    revealRail();
    return true;
  }

  function homeRail() {
    S.railMode = 'home';
    S.selArmy = null;
    S.selShip = null;
    S.selPlane = null;
    S.selNation = null;
    clearProvince();
    renderArmies();
    renderShips();
    renderPlanes();
    renderRail();
  }

  function selfRail() {
    if (!S.player) return;
    S.railMode = 'self';
    S.selArmy = null;
    S.selShip = null;
    S.selPlane = null;
    S.selNation = S.player;
    renderArmies();
    renderShips();
    renderPlanes();
    renderRail();
    revealRail();
  }

  /** a change of government repaints the country, swaps its flag & name and shifts how treaties go */
  function setIdeology(cid, ideo) {
    const n = nation(cid);
    if (!n || !IDEOLOGIES[ideo] || n.ideo === ideo) return;
    n.ideo = ideo;
    n.name = nationNameForIdeo(n, ideo);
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
      const walkouts = [...S.nations.keys()]
        .filter((id) => id !== S.player && getRel(S.player, id) === 'ally' && ideoAffinity(ideo, (nation(id) || {}).ideo) < 0)
        .filter(() => Math.random() < 0.5);
      for (const id of walkouts) setRel(S.player, id, 'neutral');
      if (walkouts.length) {
        const names = walkouts.map((id) => nation(id).name);
        pushLog(`${names.join(', ')} ${names.length > 1 ? 'end' : 'ends'} the alliance`, 'war');
        toast(`Alliance ended: ${names.join(', ')}`, 'warn');
        for (const id of walkouts) {
          const wn = nation(id);
          pushAlert({
            cid: id, kind: 'war', reqType: 'ally_break', eyebrow: 'Alliance ended',
            title: `${wn.name} ended your alliance`,
            body: `They oppose your new ${IDEOLOGIES[ideo].label.toLowerCase()} government.`,
            actions: [{ label: 'Inspect', cls: 'btn-ghost', onClick: () => openNationRail(id) }, { label: 'Dismiss', cls: 'btn-ghost', dismiss: true }],
          });
        }
      }
    } else {
      const aiWalkouts = [...S.nations.keys()]
        .filter((id) => id !== cid && id !== S.player && getRel(cid, id) === 'ally' && ideoAffinity(ideo, (nation(id) || {}).ideo) < 0)
        .filter(() => Math.random() < 0.4);
      for (const id of aiWalkouts) {
        setRel(cid, id, 'neutral');
        if (isVisibleNation(cid) || isVisibleNation(id)) {
          pushLog(`${nation(id).name} ends alliance with ${n.name}`, 'diplo');
        }
      }
      if (S.neighbours.has(cid) || getRel(S.player, cid) === 'war' || getRel(S.player, cid) === 'ally') {
        pushLog(`${n.baseName} becomes ${n.name} (${IDEOLOGIES[ideo].label})`, 'diplo');
      }
    }
    if (!S.multiplayer) {
      recordReplayAction('ideology', cid, `${actorLabelForReplay(cid)} adopted ${IDEOLOGIES[ideo].label}`);
    }
    paint();
    renderHUD();
    renderRail();
  }

  function renderRail() {
    const body = $('#railBody');
    body.textContent = '';
    if (S.phase === 'editor') {
      renderEditorRail(body);
      return;
    }
    if (S.phase === 'replay') {
      renderReplayRail(body);
      return;
    }
    if (S.phase !== 'play') return;
    if (S.railMode === 'army') {
      const a = S.armies.find((x) => x.id === S.selArmy);
      if (a) { renderArmyRail(body, a); return; }
      S.railMode = 'home';
    }
    if (S.railMode === 'ship') {
      const sh = S.ships.find((x) => x.id === S.selShip);
      if (sh) { renderShipRail(body, sh); return; }
      S.railMode = 'home';
    }
    if (S.railMode === 'trade') {
      const tb = S.tradeBoats.find((x) => x.id === S.selTradeBoat);
      if (tb) { renderTradeBoatRail(body, tb); return; }
      S.railMode = 'home';
    }
    if (S.railMode === 'plane') {
      const pl = S.planes.find((x) => x.id === S.selPlane);
      if (pl) { renderPlaneRail(body, pl); return; }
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
    if (S.multiplayer) {
      mpRequest("command", { type:"end_war", payload:{ targetNation:cid, keepClaims:!!keepClaims } })
        .then(() => { mpLastVersion=-1; pollMultiplayer(); })
        .catch(e=>toast(e.message,"warn"));
      return;
    }
    const n = nation(cid);
    setRel(S.player, cid, 'neutral');
    SFX.peace();
    if (keepClaims) {
      for (const p of S.provs) {
        if (p.owner === p.cid && !p.takenFrom) continue;
        if ((p.owner === S.player && (p.cid === cid || p.takenFrom === cid))
          || (p.owner === cid && (p.cid === S.player || p.takenFrom === S.player))) {
          p.annexed = true;
          p.takenFrom = null;
          syncBuildingsInProvince(p);
          paintOwner(p);
        }
      }
    }
    pushLog(`Treaty signed with ${n.name}`, 'gain');
    toast(`Treaty signed with ${n.name}`, 'ok');
    paint(); renderHUD(); renderRail();
  }

  function returnLand(cid) {
    if (S.multiplayer) {
      mpRequest("command", { type:"return_land", payload:{ targetNation:cid } })
        .then(() => { mpLastVersion=-1; pollMultiplayer(); })
        .catch(e=>toast(e.message,"warn"));
      return;
    }
    const n = nation(cid);
    let back = 0;
    for (const p of S.provs) {
      if ((p.cid !== cid && p.takenFrom !== cid) || p.owner !== S.player) continue;
      p.owner = cid;
      p.annexed = false;
      p.takenFrom = null;
      syncBuildingsInProvince(p, true);
      paintOwner(p);
      resolveBorderRegion(p);
      back++;
    }
    recomputeNeighbours();
    renderAssets();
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

  function militaryStrengthOf(cid) {
    let total = 0;
    for (const a of S.armies) if (a.cid === cid) total += armyStrength(a);
    for (const sh of S.ships) if (sh.cid === cid) total += shipStrength(sh);
    for (const pl of S.planes) if (pl.cid === cid) total += planeStrength(pl);
    return total;
  }

  function nationStateSummary(cid) {
    const hl = homeLeft(cid);
    const homeLost = clamp(1 - hl.share, 0, 1);
    const activeWars = [...S.nations.keys()].filter((o) => o !== cid && getRel(cid, o) === 'war' && ownedBy(o) > 0).length;
    const usableFacts = S.factories.filter((f) => f.cid === cid && f.active && buildingState(f).usable).length;
    const usableCities = S.cities.filter((c) => c.cid === cid && buildingState(c).usable).length;
    const milStr = militaryStrengthOf(cid);
    const ai = S.ai.get(cid);
    const res = cid === S.player ? S.res : (ai ? ai.res : 0);
    let poor = homeLost * 0.55;
    if (milStr < 8) poor += 0.28;
    else if (milStr < 18) poor += 0.14;
    if (usableFacts === 0) poor += 0.16;
    if (usableCities === 0) poor += 0.14;
    if (res < 25) poor += 0.08;
    if (activeWars > 1) poor += Math.min(0.25, (activeWars - 1) * 0.14);
    poor = clamp(poor, 0, 1);
    return { homeShare: hl.share, homeLost, activeWars, usableFacts, usableCities, milStr, poor };
  }

  function warCondition(targetId, requesterId) {
    const stT = nationStateSummary(targetId);
    const stO = nationStateSummary(requesterId);
    const capturedFromTarget = stT.homeLost;
    const capturedFromOther = stO.homeLost;
    const denom = Math.max(15, stT.milStr + stO.milStr);
    const strBalance = (stO.milStr - stT.milStr) / denom;
    const warScore = clamp(
      capturedFromTarget * 0.85
      - capturedFromOther * 0.70
      + strBalance * 0.42
      + stT.poor * 0.35
      - stO.poor * 0.18,
      -0.85,
      1.25
    );
    let label = 'Even';
    if (stT.poor >= 0.65 || warScore >= 0.75) label = 'Desperate (very poor state)';
    else if (stT.poor >= 0.38 || warScore >= 0.35) label = 'Struggling (poor state)';
    else if (warScore <= -0.25) label = 'Winning the war';
    return {
      capturedFromTarget,
      capturedFromOther,
      strBalance,
      poor: stT.poor,
      otherPoor: stO.poor,
      warScore,
      label,
    };
  }

  const TREATIES = [
    {
      id: 'white', name: 'White peace', cost: CONFIG.peacePP,
      note: 'The fighting stops and the land you have taken stays yours.',
      odds: (ctx) => clamp(0.38 + 0.48 * ctx.warScore + 0.15 * ctx.poor, 0.05, 0.96),
      apply: (cid) => endWar(cid, true),
    },
    {
      id: 'tribute', name: 'Tribute', cost: 20,
      note: 'They pay 200 resources, and their homeland goes back to them.',
      odds: (ctx) => clamp(0.14 + 0.52 * ctx.warScore + 0.25 * ctx.poor, 0.03, 0.94),
      apply: (cid) => { S.res += 200; returnLand(cid); endWar(cid, false); },
    },
    {
      id: 'disarm', name: 'Disarmament', cost: 30,
      note: 'Their armies lose half their infantry. You keep what you hold.',
      odds: (ctx) => clamp(0.08 + 0.50 * ctx.warScore + 0.28 * ctx.poor, 0.02, 0.92),
      apply: (cid) => { disarmNation(cid); endWar(cid, true); },
    },
    {
      id: 'annex', name: 'Annex everything', cost: 60,
      note: 'Every territory they own becomes yours — even ones you never marched into.',
      odds: (ctx) => clamp(0.02 + 0.56 * ctx.warScore + 0.26 * ctx.poor + 0.22 * ctx.capturedFromTarget, 0.01, 0.96),
      apply: (cid) => capitulate(cid, S.player),
    },
  ];

  function openTreaty(cid) {
    const n = nation(cid);
    if (!n || cid === S.player) return;
    const isWar = relOf(cid) === 'war';
    const ctx = warCondition(cid, S.player);
    const heldPct = Math.round(ctx.capturedFromTarget * 100);
    const card = el('div', 'modal-inner treaty-card');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Treaty with ${esc(n.name)}</p><h3>What do you demand?</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <p class="modal-sub">War status: <strong>${esc(ctx.label)}</strong> · You hold ${heldPct}% of ${esc(n.name)}'s homeland. Nations in a poor state are much more likely to accept harsher terms.</p>
      <div class="build-grid treaty-grid">
        ${TREATIES.map((t) => {
          const tCost = effPolCost(t.cost);
          return `<button class="build-opt treaty-opt" data-treaty="${t.id}"${isWar ? '' : ' disabled'}>
          <span class="bo-name">${t.name}</span>
          <span class="bo-cost">${tCost} PP · ${pct(t.odds(ctx))} acceptance</span>
          <span class="bo-note">${t.note}</span>
        </button>`;
        }).join('')}
      </div>
      <p class="modal-foot">${isWar ? 'They can accept or decline based on how the war is going. A declined treaty still costs the PP.' : 'Treaties can only be proposed while you are at war.'}</p>`;
    openModal(card);
    card.querySelectorAll('[data-treaty]').forEach((b) => b.addEventListener('click', () => {
      if (!isWar) return;
      const t = TREATIES.find((x) => x.id === b.dataset.treaty);
      if (!t) return;
      const tCost = effPolCost(t.cost);
      if (S.pp < tCost) { toast(`That treaty costs ${tCost} political power`, 'warn'); return; }
      S.pp -= tCost;
      const curCtx = warCondition(cid, S.player);
      if (Math.random() < t.odds(curCtx)) {
        closeModal();
        t.apply(cid);
      } else {
        pushLog(`${n.name} declines your ${t.name.toLowerCase()}`, 'war');
        toast(`${n.name} declined the treaty`, 'warn');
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
    if (S.multiplayer) {
      if (!p) { toast("Pick a territory on land", "warn"); return; }
      mpRequest("command", { type:"transfer_province", payload:{ provinceId:p.pid, targetNation:cid } })
        .then(() => { mpLastVersion=-1; S.giveTo=null; document.body.classList.remove("giving"); return pollMultiplayer(); })
        .catch(e=>toast(e.message,"warn"));
      return;
    }
    if (!p) { toast('Pick a territory on land', 'warn'); return; }
    if (p.owner !== S.player) { toast('You can only give land you hold', 'warn'); return; }
    if (ownedBy(S.player) <= 1) { toast('You cannot give away your last territory', 'warn'); cancelGive(); return; }
    const n = nation(cid);
    p.owner = cid;
    p.annexed = true;
    p.takenFrom = null;
    syncBuildingsInProvince(p);
    paintOwner(p);
    resolveBorderRegion(p);
    recomputeNeighbours();
    pushLog(`${p.name} handed over to ${n.name}`, 'turn');
    toast(`${p.name} is now ${n.name}'s`, 'ok');
    S.giveTo = null;
    document.body.classList.remove('giving');
    clearHint();
    paint(); renderHUD(); renderRail();
  }

  function notifyAllyWarDeclaration(allyId, targetId, defensive = false) {
    if (S.phase !== 'play' || !S.player) return;
    if (allyId === S.player || targetId === S.player) return;
    if (getRel(S.player, allyId) !== 'ally' || getRel(S.player, targetId) !== 'neutral') return;
    if (ownedBy(targetId) === 0) return;
    const allyN = nation(allyId);
    const tgtN = nation(targetId);
    if (!allyN || !tgtN) return;
    pushAlert({
      cid: allyId,
      kind: 'req',
      reqType: `ally_war:${targetId}`,
      eyebrow: defensive ? 'Ally under attack' : 'Ally declared war',
      title: defensive ? `${tgtN.name} declared war on ${allyN.name}` : `${allyN.name} declared war on ${tgtN.name}`,
      body: `Your ally ${allyN.name} is at war with ${tgtN.name}. Join them? You do not have to join if you stay out.`,
      actions: [
        {
          label: `Join war vs ${tgtN.name}`,
          cls: 'btn-danger',
          onClick: () => {
            if (ownedBy(targetId) === 0 || getRel(S.player, targetId) === 'war') return;
            if (getRel(S.player, targetId) === 'ally') {
              toast(`Cannot declare war — you are allied with ${tgtN.name}`, 'warn');
              return;
            }
            declareWarAsPlayer(targetId);
            pushLog(`You joined your ally ${allyN.name} in war against ${tgtN.name}! (-${CONFIG.warProdPenalty}% productivity)`, 'war');
            toast(`Joined war against ${tgtN.name} (-${CONFIG.warProdPenalty}% productivity)`, 'warn');
            callDefensiveAllies(S.player, targetId);
            renderAssets();
            renderHUD();
            renderRail();
          },
        },
        {
          label: 'Stay out',
          cls: 'btn-ghost',
          onClick: () => {
            pushLog(`Stayed out of ${allyN.name}'s war against ${tgtN.name}`, 'turn');
          },
        },
      ],
    });
  }

  function callDefensiveAllies(aggressorId, victimId) {
    const agg = nation(aggressorId);
    const vic = nation(victimId);
    if (!agg || !vic) return;
    const stAgg = nationStateSummary(aggressorId);
    for (const allyId of S.nations.keys()) {
      if (allyId === aggressorId || allyId === victimId || allyId === S.player) continue;
      if (getRel(victimId, allyId) !== 'ally') continue;
      if (getRel(allyId, aggressorId) !== 'neutral') continue;
      if (ownedBy(allyId) === 0) continue;
      const allyN = nation(allyId);
      const stAlly = nationStateSummary(allyId);
      const aff = ideoAffinity((allyN || {}).ideo, vic.ideo);
      // Allies are NOT required to join wars; if in a poor state they most likely stay out
      let joinOdds = 0.60 + aff * 0.25 - stAlly.poor * 0.72;
      if (stAlly.activeWars > 0) joinOdds -= 0.28;
      if (stAlly.milStr < Math.max(8, stAgg.milStr * 0.35)) joinOdds -= 0.22;
      joinOdds = clamp(joinOdds, 0.04, 0.85);
      if (Math.random() > joinOdds) {
        if (victimId === S.player) {
          pushLog(`${allyN.name} stays out of the war against ${agg.name}${stAlly.poor >= 0.3 ? ' (poor state)' : ''}`, 'diplo');
          toast(`${allyN.name} declined to join the war`, 'warn');
        }
        continue;
      }
      setRel(allyId, aggressorId, 'war');
      if (aggressorId === S.player) {
        pushLog(`${allyN.name} honors its alliance with ${vic.name} and declares war on you!`, 'war');
        pushAlert({
          cid: allyId, kind: 'war', reqType: 'war_decl', eyebrow: 'Alliance called',
          title: `${allyN.name} joined the war against you`,
          body: `${allyN.name} honored its defensive pact with ${vic.name}.`,
          actions: [
            { label: 'Inspect', cls: 'btn-danger', onClick: () => openNationRail(allyId), closeOnAct: false },
            { label: 'Dismiss', cls: 'btn-ghost', dismiss: true },
          ],
        });
      } else if (victimId === S.player) {
        pushLog(`Your ally ${allyN.name} joins the war against ${agg.name}!`, 'gain');
        toast(`Ally ${allyN.name} joins the war!`, 'ok');
      } else {
        pushLog(`${allyN.name} joins its ally ${vic.name} against ${agg.name}`, 'war');
      }
    }
  }

  function renderNationRail(body, cid) {
    const n = nation(cid);
    const rel = relOf(cid);
    const prov = S.selProv;
    const held = S.provs.filter((p) => p.owner === cid && p.cid !== cid).length;
    const vis = isVisibleNation(cid);
    const here = vis ? S.armies.filter((a) => a.cid === cid && prov && !a.moving && armyProv(a) === prov) : [];
    const box = el('section', 'rail-block nation-hero');
    const aff = ideoAffinity(playerIdeo(), n.ideo);
    const allyChance = odds(0.5, aff);
    const conquered = cid !== S.player && ownedBy(cid) === 0;
    const aiWars = [...S.nations.keys()].filter((other) => other !== cid && other !== S.player && getRel(cid, other) === 'war');
    const aiAllies = [...S.nations.keys()].filter((other) => other !== cid && getRel(cid, other) === 'ally' && ownedBy(other) > 0);
    let actions = '';
    let oddsNote = '';
    if (conquered) {
      actions = '';
      oddsNote = '<p class="rail-note">Conquered — no territory left. They keep watching, but they have nothing to bargain with.</p>';
    } else if (cid !== S.player) {
      if (rel === 'war') {
        oddsNote = '<p class="rail-note">At war. Open Treaty to end it on your terms — or keep marching.</p>';
      } else if (rel === 'ally') {
        actions = `<button class="btn btn-warn" id="declWar" disabled title="End alliance first to declare war">Declare war · ${polCost('war')} PP</button>
          <button class="btn btn-danger" id="endAlly">End alliance</button>`;
        oddsNote = '<p class="rail-note">Allied — you cannot declare war on each other while allied. End the alliance first to break ties.</p>';
      } else {
        actions = `<button class="btn btn-warn" id="declWar">Declare war · ${polCost('war')} PP</button>
          <button class="btn btn-primary" id="reqAlly">Alliance · ${polCost('ally')} PP</button>`;
        const lean = n.ideo === playerIdeo() ? 'same government' : aff > 0 ? 'a little goodwill' : aff < 0 ? 'opposing governments' : 'no lean either way';
        oddsNote = `<p class="rail-note">Acceptance ${pct(allyChance)} — ${lean} (you are ${(IDEOLOGIES[playerIdeo()] || IDEOLOGIES.nonaligned).label.toLowerCase()}, they are ${(IDEOLOGIES[n.ideo] || IDEOLOGIES.nonaligned).label.toLowerCase()})</p>`;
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
      ${prov && prov.owner !== prov.cid ? `<p class="rail-note">Held by ${esc((nation(prov.owner) || {}).name || '—')}${prov.annexed ? '' : ' · war claim (buildings locked)'}</p>` : ''}
      ${here.length ? `<p class="rail-note">${fmt(here.reduce((s, a) => s + a.inf, 0))} infantry standing here</p>` : ''}
      ${aiWars.length ? `<p class="rail-note rel-war">At war with: ${esc(aiWars.map((id) => nation(id).name).slice(0, 3).join(', '))}${aiWars.length > 3 ? '…' : ''}</p>` : ''}
      ${aiAllies.length ? `<p class="rail-note rel-ally">Allied with: ${esc(aiAllies.map((id) => nation(id).name).slice(0, 3).join(', '))}${aiAllies.length > 3 ? '…' : ''}</p>` : ''}
      <dl class="rail-stats">
        <div><dt>Government</dt><dd>${(IDEOLOGIES[n.ideo] || IDEOLOGIES.nonaligned).label}</dd></div>
        <div><dt>Capital</dt><dd>${esc(n.capital || '—')}</dd></div>
        <div><dt>Territories</dt><dd>${ownedBy(cid)}</dd></div>
        <div><dt>Infantry</dt><dd>${vis ? fmt(infOf(cid)) : 'Hidden'}</dd></div>
        <div><dt>Held abroad</dt><dd>${held}</dd></div>
        <div><dt>Cities</dt><dd>${vis ? S.cities.filter((c) => c.cid === cid).length : 'Hidden'}</dd></div>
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
    if (war && !war.disabled) war.addEventListener('click', () => {
      if (getRel(S.player, cid) === 'ally') {
        toast('You cannot declare war on an ally — end the alliance first', 'warn');
        return;
      }
      const cost = polCost('war');
      if (S.pp < cost) { toast(`War costs ${cost} political power`, 'warn'); return; }
      S.pp -= cost;
      declareWarAsPlayer(cid);
      pushLog(`${n.name}: war declared (-${CONFIG.warProdPenalty}% productivity)`, 'war');
      toast(`You are at war with ${n.name} (-${CONFIG.warProdPenalty}% productivity)`, 'warn');
      callDefensiveAllies(S.player, cid);
      renderHUD(); renderAssets(); renderRail();
    });
    const endAllyBtn = $('#endAlly');
    if (endAllyBtn) endAllyBtn.addEventListener('click', () => {
      setRel(S.player, cid, 'neutral');
      S.passage.delete(cid);
      S.aiPassage.delete(cid);
      clearAlertsFor(cid);
      pushLog(`You ended your alliance with ${n.name}`, 'war');
      toast(`Alliance with ${n.name} ended`, 'warn');
      paint(); renderHUD(); renderRail();
    });
    const ally = $('#reqAlly');
    if (ally && !ally.disabled) ally.addEventListener('click', () => {
      const cost = polCost('ally');
      if (S.pp < cost) { toast(`An alliance costs ${cost} political power`, 'warn'); return; }
      S.pp -= cost;
      if (Math.random() < allyChance) {
        setRel(S.player, cid, 'ally');
        pushLog(`${n.name} accepts your alliance`, 'gain');
        toast(`${n.name} is now your ally`, 'ok');
      } else {
        pushLog(`${n.name} declines your alliance`, 'war');
        toast(`${n.name} declined`, 'warn');
      }
      paint(); renderHUD(); renderArmies(); renderShips(); renderRail();
    });
  }

  function renderArmyRail(body, a) {
    const n = nation(a.cid);
    const p = armyProv(a);
    const trainCost = effCost(CONFIG.infBatch * CONFIG.infCost);
    const nextCost = effCost(CONFIG.levelCost * a.lvl);
    const box = el('section', 'rail-block sel-army');
    box.innerHTML = `
      <div class="rail-mode-bar">
        <p class="eyebrow">Troop menu</p>
        <button class="btn btn-mini btn-ghost" id="railBack">Command</button>
      </div>
      <div class="rail-hero army-hero">
        <div class="flag-wrap"><img src="${nationFlagUrl(n, 80)}" alt="" data-flag /></div>
        <div><h2>${esc(n.name)} infantry</h2><p>Level ${a.lvl} · ${esc(p ? p.name : 'on the march')}</p></div>
      </div>
      <dl class="rail-stats">
        <div><dt>Infantry</dt><dd>${fmt(a.inf)}</dd></div>
        <div><dt>Strength</dt><dd>${Math.round(armyStrength(a))} pts</dd></div>
        <div><dt>Status</dt><dd>${a.battling ? 'Battling' : a.boardingShipId ? 'Boarding ship' : a.moving ? 'Marching' : 'Holding'}</dd></div>
        <div><dt>Territory</dt><dd>${esc(p ? p.name : '—')}</dd></div>
      </dl>
      <div class="rail-actions">
        <button class="btn btn-mini btn-primary" id="armyTrain">Train ${CONFIG.infBatch} Infantry · ${trainCost} res</button>
        <button class="btn btn-mini btn-ghost" id="armyLevel" ${a.lvl >= CONFIG.levelMax ? 'disabled' : ''}>${a.lvl >= CONFIG.levelMax ? 'Max level' : `Level up · ${nextCost} res`}</button>
      </div>
      <div class="rail-actions" style="margin-top:6px">
        <button class="btn btn-mini btn-ghost" id="railDeselect">Deselect</button>
      </div>
      <p class="rail-note">Right-click land to march, right-click an enemy army to battle, or right-click your ship to board it.</p>`;
    body.appendChild(box);
    box.querySelector('img[data-flag]')?.addEventListener('error', (e) => { e.target.style.visibility = 'hidden'; });
    $('#railBack').addEventListener('click', homeRail);
    $('#railDeselect').addEventListener('click', homeRail);
    $('#armyTrain').addEventListener('click', () => {
      const cost = effCost(CONFIG.infBatch * CONFIG.infCost);
      if (S.res < cost) { toast(`Training needs ${cost} resources`, 'warn'); return; }
      S.res -= cost;
      a.inf += CONFIG.infBatch;
      SFX.recruit();
      pushLog(`${CONFIG.infBatch} Infantry joins the army in ${p ? p.name : 'the field'} (${fmt(a.inf)})`, 'gain');
      renderHUD(); renderArmies(); renderRail();
    });
    const upBtn = $('#armyLevel');
    if (upBtn && !upBtn.disabled) upBtn.addEventListener('click', () => {
      const cost = effCost(CONFIG.levelCost * a.lvl);
      if (S.res < cost) { toast(`Training needs ${cost} resources`, 'warn'); return; }
      S.res -= cost;
      a.lvl += 1;
      SFX.recruit();
      pushLog(`Army raised to level ${a.lvl}`, 'gain');
      renderHUD(); renderArmies(); renderRail();
    });
  }

  function renderShipRail(body, sh) {
    const n = nation(sh.cid);
    const hasCargo = !!(sh.cargo && sh.cargo.inf > 0);
    const str = Math.round(shipStrength(sh));
    const box = el('section', 'rail-block sel-army');
    box.innerHTML = `
      <div class="rail-mode-bar">
        <p class="eyebrow">Ship menu</p>
        <button class="btn btn-mini btn-ghost" id="railBack">Command</button>
      </div>
      <div class="rail-hero army-hero">
        <div class="flag-wrap"><img src="${nationFlagUrl(n, 80)}" alt="" data-flag /></div>
        <div><h2>${esc(sh.name)}</h2><p>${hasCargo ? `${fmt(sh.cargo.inf)} infantry aboard · L${sh.cargo.lvl}` : 'No army aboard'}</p></div>
      </div>
      <dl class="rail-stats">
        <div><dt>Army inside</dt><dd>${hasCargo ? fmt(sh.cargo.inf) : 'None'}</dd></div>
        <div><dt>Strength</dt><dd>${str} pts${str === 0 ? ' (0 dmg)' : ''}</dd></div>
        <div><dt>Status</dt><dd>${sh.battling ? 'Battling' : sh.disembarkPt ? 'Landing' : sh.boardingArmyId ? 'Picking up troop' : sh.moving ? 'Sailing' : 'Anchored'}</dd></div>
        <div><dt>Nation</dt><dd>${esc(n.name)}</dd></div>
      </dl>
      <div class="rail-actions">
        <button class="btn btn-mini btn-ghost" id="railDeselect">Deselect</button>
      </div>
      <p class="rail-note">Right-click water to sail, right-click land to go to coast (disembarks troops), or right-click an enemy ship/trading boat to attack.</p>`;
    body.appendChild(box);
    box.querySelector('img[data-flag]')?.addEventListener('error', (e) => { e.target.style.visibility = 'hidden'; });
    $('#railBack').addEventListener('click', homeRail);
    $('#railDeselect').addEventListener('click', homeRail);
  }

  function renderTradeBoatRail(body, tb) {
    const n = nation(tb.cid);
    const home = S.cities.find((c) => c.id === tb.homeCityId);
    const tgt = tb.targetCityId ? S.cities.find((c) => c.id === tb.targetCityId) : null;
    const hp = Math.max(0, Math.round((tb.hp ?? CONFIG.tradeBoatMaxHits) * 10) / 10);
    const payout = home && tgt
      ? tradeRoutePayout(home, tgt)
      : Math.round((tb.tripBaseReward ?? CONFIG.tradeReward) * eventTradeMult() * 10) / 10;
    const box = el('section', 'rail-block sel-army');
    box.innerHTML = `
      <div class="rail-mode-bar">
        <p class="eyebrow">Trading Boat</p>
        <button class="btn btn-mini btn-ghost" id="railBack">Command</button>
      </div>
      <div class="rail-hero army-hero">
        <div class="flag-wrap"><img src="${nationFlagUrl(n, 80)}" alt="" data-flag /></div>
        <div><h2>${esc(tb.name)}</h2><p>${home && tgt ? `${esc(home.name)} ↔ ${esc(tgt.name)}` : 'No active route'}</p></div>
      </div>
      <dl class="rail-stats">
        <div><dt>Hull</dt><dd>${hp} / ${CONFIG.tradeBoatMaxHits} hits</dd></div>
        <div><dt>Payout</dt><dd>+${payout} res / trip</dd></div>
        <div><dt>Leg</dt><dd>${tb.leg === 'inbound' ? 'Returning home' : tb.leg === 'outbound' ? 'Outbound' : 'Paused'}</dd></div>
        <div><dt>Combat</dt><dd>Unarmed</dd></div>
      </dl>
      <div class="rail-actions">
        ${home ? `<button class="btn btn-mini btn-primary" id="tradeOpenCity">Change Route</button>` : ''}
        <button class="btn btn-mini btn-ghost" id="railDeselect">Deselect</button>
      </div>
      <p class="rail-note">Trading boats automatically carry cargo back and forth. Change the Trade Route in ${home ? esc(home.name) : 'its home city'} to reroute them.</p>`;
    body.appendChild(box);
    box.querySelector('img[data-flag]')?.addEventListener('error', (e) => { e.target.style.visibility = 'hidden'; });
    $('#railBack').addEventListener('click', homeRail);
    $('#railDeselect').addEventListener('click', homeRail);
    $('#tradeOpenCity')?.addEventListener('click', () => { if (home) openCity(home); });
  }

  function renderPlaneRail(body, pl) {
    const n = nation(pl.cid);
    const p = landAt(pl.lon, pl.lat);
    const str = Math.round(planeStrength(pl));
    const box = el('section', 'rail-block sel-army');
    box.innerHTML = `
      <div class="rail-mode-bar">
        <p class="eyebrow">Aircraft menu</p>
        <button class="btn btn-mini btn-ghost" id="railBack">Command</button>
      </div>
      <div class="rail-hero army-hero">
        <div class="flag-wrap"><img src="${nationFlagUrl(n, 80)}" alt="" data-flag /></div>
        <div><h2>${esc(pl.name)}</h2><p>${pl.kind === 'fighter' ? 'Fighter Jet' : 'Standard Jet'} · ${esc(p ? p.name : 'over water')}</p></div>
      </div>
      <dl class="rail-stats">
        <div><dt>Strength</dt><dd>${str} pts</dd></div>
        <div><dt>Speed</dt><dd>${pl.kind === 'fighter' ? 'Very fast' : 'Fast'}</dd></div>
        <div><dt>Status</dt><dd>${pl.battling ? 'Battling' : pl.moving ? 'Flying' : 'Stationary'}</dd></div>
        <div><dt>Airspace</dt><dd>${esc(p ? p.name : 'Open water')}</dd></div>
      </dl>
      <div class="rail-actions">
        <button class="btn btn-mini btn-ghost" id="railDeselect">Deselect</button>
      </div>
      <p class="rail-note">Right-click anywhere on land or water to fly and stay there, or right-click an enemy troop, plane, or ship to attack.</p>`;
    body.appendChild(box);
    box.querySelector('img[data-flag]')?.addEventListener('error', (e) => { e.target.style.visibility = 'hidden'; });
    $('#railBack').addEventListener('click', homeRail);
    $('#railDeselect').addEventListener('click', homeRail);
  }

  function renderSelfRail(body) {
    const n = nation(S.player);
    if (!n) return;
    const I = IDEOLOGIES[n.ideo] || IDEOLOGIES.nonaligned;
    const allies = [...S.nations.keys()].filter((id) => id !== S.player && getRel(S.player, id) === 'ally').length;
    const wars = [...S.nations.keys()].filter((id) => id !== S.player && getRel(S.player, id) === 'war').length;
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
        <div><dt>Productivity</dt><dd>${Math.round(S.productivity ?? 100)}%</dd></div>
        <div><dt>Cities</dt><dd>${myCities().length}</dd></div>
        <div><dt>Factories</dt><dd>${myFacts().length}</dd></div>
        <div><dt>Docks / Ships</dt><dd>${myDocks().length} / ${myShips().length}</dd></div>
        <div><dt>Infantry</dt><dd>${fmt(infOf(S.player))}</dd></div>
        <div><dt>Allies / Wars</dt><dd>${allies} / ${wars}</dd></div>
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
      b.innerHTML = `<span class="if" style="background-image:url('${nationFlagUrlForIdeo(n, key, 80)}')"></span>
        <span class="in"><b>${ideo.label}</b><span>${ideo.blurb}</span></span>`;
      b.addEventListener('click', () => setIdeology(S.player, key));
      grid.appendChild(b);
    }
    gov.appendChild(grid);
    const hint = el('p', 'ideo-hint');
    hint.innerHTML = `${I.note} War ${effPolCost(I.war)} PP (-${CONFIG.warProdPenalty}% prod) · alliance ${effPolCost(I.ally)} PP. Nations that share your government sign far more readily — rivals far less.`;
    gov.appendChild(hint);
    body.appendChild(gov);

    const pol = el('section', 'rail-block');
    const nowSec = (Date.now() - S.startedAt) / 1000;
    const rem = Math.max(0, Math.ceil((S.choicesRefreshAt || 0) - nowSec));
    const chead = el('div', 'choices-head');
    chead.append(el('p', 'eyebrow', 'Political Choices'), Object.assign(el('span', 'choices-timer', `Refreshes in ${fmtCountdown(rem)}`), { id: 'choicesTimer' }));
    pol.appendChild(chead);
    const clist = el('div', 'choice-list');
    if (!S.politicalChoices || !S.politicalChoices.length) {
      clist.appendChild(el('p', 'empty', 'All 3 choices enacted — new random choices arrive when the 3-minute timer refreshes.'));
    } else {
      for (const ch of S.politicalChoices) {
        const ideoLabel = (IDEOLOGIES[ch.ideo] || IDEOLOGIES.nonaligned).label;
        const chCost = effPolCost(ch.pp);
        const canAfford = S.pp >= chCost;
        const btn = el('button', `choice-card${canAfford ? '' : ' locked'}`);
        btn.type = 'button';
        btn.innerHTML = `
          <div class="choice-top">
            <span class="choice-ideo ideo-${ch.ideo}">${ideoLabel}</span>
            <span class="choice-cost">${chCost} PP</span>
          </div>
          <div class="choice-name">${esc(ch.name)}</div>
          <div class="choice-fx ${ch.delta >= 0 ? 'pos' : 'neg'}">${ch.delta >= 0 ? '+' : ''}${ch.delta}% Productivity</div>`;
        btn.addEventListener('click', () => {
          if (S.pp < chCost) { toast(`"${ch.name}" requires ${chCost} political power`, 'warn'); return; }
          S.pp -= chCost;
          SFX.click();
          applyProductivity(ch.delta);
          S.politicalChoices = S.politicalChoices.filter((x) => x.id !== ch.id);
          pushLog(`Political choice: ${ch.name} (${ch.delta >= 0 ? '+' : ''}${ch.delta}% productivity)`, ch.delta >= 0 ? 'gain' : 'war');
          toast(`${ch.name}: ${ch.delta >= 0 ? '+' : ''}${ch.delta}% productivity`, ch.delta >= 0 ? 'ok' : 'warn');
          renderHUD();
          renderRail();
        });
        clist.appendChild(btn);
      }
    }
    pol.appendChild(clist);
    body.appendChild(pol);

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
      <p class="rail-lead">Click a territory to read its country in this bar. Click one of your troops or ships to open its menu, then right-click the map to command it. Your own flag, top left, opens your country menu.</p>`;
    body.appendChild(hint);

    const myTrades = S.tradeBoats.filter((tb) => tb.cid === S.player);
    const assets = el('section', 'rail-block');
    assets.appendChild(el('p', 'eyebrow', 'Your assets'));
    const list = el('div', 'asset-list');
    if (!myCities().length && !myFacts().length && !myUnis().length && !myDocks().length && !myAirbases().length && !myShips().length && !myTrades.length && !myPlanes().length && !S.armies.some((a) => a.cid === S.player)) {
      list.appendChild(el('p', 'empty', 'Nothing built yet. Factories come first — they make resources.'));
    }
    for (const c of myCities()) {
      const st = buildingState(c);
      const coastal = isCoastalCity(c);
      const row = el('button', 'asset-row');
      row.innerHTML = `<span class="ai city"></span><span class="an">${esc(c.name)}</span><span class="av${st.usable ? '' : ' rel-war'}">${!st.usable ? 'occupied' : coastal ? 'coastal' : 'city'}</span>`;
      row.addEventListener('click', () => openCity(c));
      list.appendChild(row);
    }
    for (const f of myFacts()) {
      const st = buildingState(f);
      const row = el('button', 'asset-row');
      row.innerHTML = `<span class="ai fact${f.active && st.usable ? ' on' : ''}"></span><span class="an">${esc(f.name)}</span><span class="av${st.usable ? '' : ' rel-war'}">L${f.level}${!st.usable ? ' · occupied' : f.active ? ` · ${rateOf(f)}/10s` : ' · idle'}</span>`;
      row.addEventListener('click', () => openFactory(f));
      list.appendChild(row);
    }
    for (const u of myUnis()) {
      const st = buildingState(u);
      const row = el('button', 'asset-row');
      row.innerHTML = `<span class="ai uni${u.active && st.usable ? ' on' : ''}"></span><span class="an">${esc(u.name)}</span><span class="av${st.usable ? '' : ' rel-war'}">U${u.level}${!st.usable ? ' · occupied' : u.active ? ` · ${uniRateOf(u)}/30s` : ' · paused'}</span>`;
      row.addEventListener('click', () => openUniversity(u));
      list.appendChild(row);
    }
    for (const d of myDocks()) {
      const st = buildingState(d);
      const row = el('button', 'asset-row');
      row.innerHTML = `<span class="ai dock"></span><span class="an">${esc(d.name)}</span><span class="av${st.usable ? '' : ' rel-war'}">${st.usable ? 'dock' : 'occupied'}</span>`;
      row.addEventListener('click', () => openDock(d));
      list.appendChild(row);
    }
    for (const ab of myAirbases()) {
      const st = buildingState(ab);
      const nk = S.nukes.filter((k) => k.cid === S.player && k.baseId === ab.id).length;
      const row = el('button', 'asset-row');
      row.innerHTML = `<span class="ai airbase"></span><span class="an">${esc(ab.name)}</span><span class="av${st.usable ? '' : ' rel-war'}">${!st.usable ? 'occupied' : nk ? `${nk} nuke${nk > 1 ? 's' : ''}` : 'airbase'}</span>`;
      row.addEventListener('click', () => openAirbase(ab));
      list.appendChild(row);
    }
    for (const a of S.armies.filter((x) => x.cid === S.player)) {
      const p = armyProv(a);
      const row = el('button', 'asset-row');
      row.innerHTML = `<span class="ai army"></span><span class="an">${esc(p ? p.name : 'marching')}</span><span class="av">${fmt(a.inf)} inf · L${a.lvl}</span>`;
      row.addEventListener('click', () => selectArmy(a));
      list.appendChild(row);
    }
    for (const sh of myShips()) {
      const hasCargo = !!(sh.cargo && sh.cargo.inf > 0);
      const row = el('button', 'asset-row');
      row.innerHTML = `<span class="ai ship${hasCargo ? ' loaded' : ''}"></span><span class="an">${esc(sh.name)}</span><span class="av">${hasCargo ? `${fmt(sh.cargo.inf)} aboard` : 'empty'}</span>`;
      row.addEventListener('click', () => selectShip(sh));
      list.appendChild(row);
    }
    for (const tb of myTrades) {
      const tgt = tb.targetCityId ? S.cities.find((c) => c.id === tb.targetCityId) : null;
      const row = el('button', 'asset-row');
      row.innerHTML = `<span class="ai trade"></span><span class="an">${esc(tb.name)}</span><span class="av">${tgt ? esc(tgt.name) : 'paused'}</span>`;
      row.addEventListener('click', () => selectTradeBoat(tb));
      list.appendChild(row);
    }
    for (const pl of myPlanes()) {
      const row = el('button', 'asset-row');
      row.innerHTML = `<span class="ai plane"></span><span class="an">${esc(pl.name)}</span><span class="av">${Math.round(pl.hp)} pts</span>`;
      row.addEventListener('click', () => selectPlane(pl));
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
      row.innerHTML = `<span class="ai flag" style="background-image:url('${nationFlagUrl(n, 40)}')"></span><span class="an">${esc(n.name)}</span><span class="av rel-${rel}">${rel === 'war' ? 'war' : rel === 'ally' ? 'ally' : 'neutral'}</span>`;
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
  function clearAlertsFor(cid, reqTypes = null) {
    const before = S.alerts.length;
    S.alerts = S.alerts.filter((al) => {
      if (al.cid !== cid) return true;
      if (reqTypes && reqTypes.length) return !reqTypes.includes(al.reqType);
      return false;
    });
    if (S.alerts.length !== before) renderAlerts();
  }
  function dismissAlert(id) {
    const before = S.alerts.length;
    S.alerts = S.alerts.filter((al) => al.id !== id);
    if (S.alerts.length !== before) renderAlerts();
  }
  function pushAlert({ cid, kind = 'info', reqType = null, eyebrow = 'Notice', title, body = '', actions = [] }) {
    if (S.phase !== 'play') return null;
    if (reqType && S.alerts.some((al) => al.cid === cid && al.reqType === reqType)) return null;
    const alert = {
      id: `al${S.seq++}`,
      cid: cid || null,
      kind,
      reqType,
      eyebrow,
      title,
      body,
      actions,
    };
    S.alerts.push(alert);
    while (S.alerts.length > 6) S.alerts.shift();
    renderAlerts();
    return alert.id;
  }
  function renderAlerts() {
    const host = $('#alerts');
    if (!host) return;
    host.textContent = '';
    if (S.phase !== 'play') return;
    for (const al of S.alerts) {
      const n = al.cid ? nation(al.cid) : null;
      const card = el('div', `alert-card ${al.kind || ''}`);
      const head = el('div', 'alert-head');
      if (n) {
        const fw = el('div', 'flag-wrap small');
        const img = document.createElement('img');
        img.src = nationFlagUrl(n, 80);
        img.alt = '';
        img.addEventListener('error', () => { img.hidden = true; });
        fw.appendChild(img);
        head.appendChild(fw);
      }
      const meta = el('div', 'alert-meta');
      meta.appendChild(el('p', 'alert-eyebrow', al.eyebrow));
      meta.appendChild(el('p', 'alert-title', al.title));
      if (al.body) meta.appendChild(el('p', 'alert-body', al.body));
      const x = el('button', 'alert-close', '×');
      x.type = 'button';
      x.title = 'Dismiss';
      x.addEventListener('click', () => dismissAlert(al.id));
      head.append(meta, x);
      card.appendChild(head);

      if (al.actions && al.actions.length) {
        const row = el('div', 'alert-actions');
        for (const act of al.actions) {
          const b = el('button', `btn ${act.cls || 'btn-ghost'}`, act.label);
          b.type = 'button';
          b.addEventListener('click', () => {
            if (typeof act.onClick === 'function') act.onClick(al);
            if (act.dismiss || act.closeOnAct !== false) dismissAlert(al.id);
          });
          row.appendChild(b);
        }
        card.appendChild(row);
      }
      host.appendChild(card);
    }
  }
  function openModal(card) {
    $('#modal').hidden = false;
    card.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeModal));
    card.querySelectorAll('img[data-flag]').forEach((img) => img.addEventListener('error', () => { img.style.visibility = 'hidden'; }));
    $('#modal').replaceChildren(card);
    $('#modal').firstChild.classList.add('show');
  }
  function closeModal() { $('#modal').hidden = true; $('#modal').textContent = ''; }

  /* ---------------- clock & AI opponents ---------------- */
  function updateClock() {
    if (!S.player || !S.startedAt) return;
    const sec = Math.max(0, Math.floor((Date.now() - S.startedAt) / 1000));
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    $('#turnStamp').textContent = `${m}:${ss}`;
  }

  /** send one idle ship to open water off another coast within range */
  function aiCruise(ships) {
    const sh = ships.find((s) => !s.moving && !s.battling && !s.boardingArmyId && !(s.cargo && s.cargo.inf > 0));
    if (!sh) return;
    const near = S.provs.filter((p) => {
      const d = dist(sh.lon, sh.lat, p.center[0], p.center[1]);
      return d > 6 && d < 40;
    });
    for (let i = 0; i < 4 && near.length; i++) {
      const coast = getProvCoast(near[Math.floor(Math.random() * near.length)]);
      if (!coast.length) continue;
      const [lon, lat] = coast[Math.floor(Math.random() * coast.length)].sea;
      sailShip(sh, lon, lat);
      return;
    }
  }

  /** hard AI: buy a warhead and drop it where the enemy has the most to lose */
  function aiStrategicStrike(cid, ai, nowSec, myWars, usableAirbases) {
    const nukeCost = effCost(CONFIG.nukeCost);
    if (!ai.research.nuke || !usableAirbases.length || !myWars.length) return;
    if (nowSec < (ai.nukeCooldown || 0) || ai.res < nukeCost + 60) return;
    const enemies = myWars.filter((id) => id !== S.player || nowSec >= aiLevel().playerGrace * 3);
    const value = new Map();
    const add = (p, v) => { if (p && enemies.includes(p.owner)) value.set(p, (value.get(p) || 0) + v); };
    for (const b of [...S.cities, ...S.factories]) add(buildingProv(b), 10);
    for (const a of S.armies) if (enemies.includes(a.cid)) add(armyProv(a), a.inf);
    for (const a of S.armies) if (a.cid === cid) value.delete(armyProv(a)); // never hit our own troops
    const best = [...value].sort((x, y) => y[1] - x[1])[0];
    if (!best || best[1] < 15) return;
    const [target] = best;
    const base = usableAirbases[0];
    ai.res -= nukeCost;
    ai.nukeCooldown = nowSec + 150;
    launchNuke({ id: `nk${S.seq++}`, cid, baseId: base.id, lon: base.lon, lat: base.lat }, target.center[0], target.center[1], target);
  }

  function aiStep(cid, ai, nowSec) {
    const owned = S.provs.filter((p) => p.owner === cid);
    if (owned.length === 0) return;
    const L = aiLevel();
    const chance = (p) => Math.random() < p * L.eager;

    const cities = S.cities.filter((c) => c.cid === cid);
    const facts = S.factories.filter((f) => f.cid === cid);
    const unis = S.universities.filter((u) => u.cid === cid);
    const docks = S.docks.filter((d) => d.cid === cid);
    const airbases = S.airbases.filter((ab) => ab.cid === cid);
    const usableCities = cities.filter((c) => buildingState(c).usable);
    const usableFacts = facts.filter((f) => buildingState(f).usable);
    const usableUnis = unis.filter((u) => buildingState(u).usable);
    const usableDocks = docks.filter((d) => buildingState(d).usable);
    const usableAirbases = airbases.filter((ab) => buildingState(ab).usable);
    const armies = S.armies.filter((a) => a.cid === cid);
    const ships = S.ships.filter((s) => s.cid === cid);
    const planes = S.planes.filter((pl) => pl.cid === cid);
    const n = nation(cid);
    const myWars = [...S.nations.keys()].filter((other) => other !== cid && getRel(cid, other) === 'war' && ownedBy(other) > 0);
    const myAllies = [...S.nations.keys()].filter((other) => other !== cid && getRel(cid, other) === 'ally' && ownedBy(other) > 0);
    const alliedPlayer = getRel(cid, S.player) === 'ally';
    const coastalOwned = owned.filter((p) => getProvCoast(p).length > 0);

    if (!ai.research) {
      ai.research = { freedom: true, factory6: !!ai.research6, uni6: false, docks: false, airbase: false, fighter: false, nuke: false };
    }
    // Coastal nations that have a university learn seafaring after a while, sooner on harder levels
    if (!ai.research.docks && unis.length && coastalOwned.length > 0 && nowSec >= L.seaStart) ai.research.docks = true;

    // Spend AI RP earned from Universities in priority order
    const rpCostDocks = effRPCost(CONFIG.docksRP);
    const rpCostFact6 = effRPCost(CONFIG.lvl6RP);
    const rpCostUni6 = effRPCost(CONFIG.uniLvl6RP);
    const rpCostAir = effRPCost(CONFIG.airbaseRP);
    const rpCostFighter = effRPCost(CONFIG.fighterRP);
    const rpCostNuke = effRPCost(CONFIG.nukeRP);
    if (L.allOut) {
      const order = [['docks', rpCostDocks], ['airbase', rpCostAir], ['nuke', rpCostNuke], ['fighter', rpCostFighter], ['factory6', rpCostFact6], ['uni6', rpCostUni6]];
      const next = order.find(([id]) => !ai.research[id] && (id !== 'docks' || coastalOwned.length > 0));
      if (next && ai.rp >= next[1]) {
        ai.rp -= next[1];
        ai.research[next[0]] = true;
        if (next[0] === 'factory6') ai.research6 = true;
      }
    } else if (!ai.research.docks && coastalOwned.length > 0 && ai.rp >= rpCostDocks) {
      ai.rp -= rpCostDocks;
      ai.research.docks = true;
    } else if (!ai.research.factory6 && ai.rp >= rpCostFact6) {
      ai.rp -= rpCostFact6;
      ai.research.factory6 = true;
      ai.research6 = true;
    } else if (!ai.research.uni6 && ai.rp >= rpCostUni6) {
      ai.rp -= rpCostUni6;
      ai.research.uni6 = true;
    } else if (!ai.research.airbase && ai.rp >= rpCostAir) {
      ai.rp -= rpCostAir;
      ai.research.airbase = true;
    } else if (ai.research.airbase && !ai.research.fighter && ai.rp >= rpCostFighter) {
      ai.rp -= rpCostFighter;
      ai.research.fighter = true;
    } else if (ai.research.airbase && !ai.research.nuke && ai.rp >= rpCostNuke) {
      ai.rp -= rpCostNuke;
      ai.research.nuke = true;
    }

    let needPaint = false;
    let acted = false; // realistic pace: at most 1 build, upgrade, or recruitment action per think step

    // Put money aside for the buildings that open up research and the sea, keeping a small guard
    const navyGap = !unis.length || (ai.research.docks && coastalOwned.length > 0 && !docks.length) || (usableDocks.length > 0 && !ships.length);
    const saving = nowSec >= L.seaStart && navyGap && facts.length >= 1 && cities.length >= 1 && (!myWars.length || infOf(cid) >= 25) && (ai.saveRoll ??= Math.random()) < L.saves; // easy: only some nations plan ahead

    // 1. Build factories to survive & earn resources (first factory always comes first)
    const factCost = effCost(CONFIG.factoryCost);
    const maxFacts = clamp(Math.ceil(owned.length / 4) + 1, 2, 4) + L.extraFacts;
    if (!acted && ai.res >= factCost && (facts.length === 0 || (!saving && usableCities.length >= 1 && facts.length < maxFacts && ai.res >= factCost + 60 && chance(0.45)))) {
      const p = owned[Math.floor(Math.random() * owned.length)];
      const [lon, lat] = spawnPointInProvince(p, p.center);
      const near = [...S.cities, ...S.factories, ...S.universities, ...S.docks, ...S.airbases].some((o) => dist(o.lon, o.lat, lon, lat) < 0.55);
      if (!near) {
        ai.res -= factCost;
        const f = { id: `f${S.seq++}`, cid, name: `Factory ${facts.length + 1}`, lon, lat, level: 1, active: true, provId: p.pid };
        S.factories.push(f);
        facts.push(f);
        usableFacts.push(f);
        recordReplayAction('build', cid, `${actorLabelForReplay(cid)} built ${f.name}`, { lon, lat });
        needPaint = true;
        acted = true;
      }
    }

    // 2. Build cities (AI allies actively build a coastal city so they can trade with the player/allies!)
    const cityCost = effCost(CONFIG.cityCost);
    const hasCoastalCity = cities.some((c) => isCoastalCity(c));
    const wantAllyCoast = !hasCoastalCity && coastalOwned.length > 0 && (alliedPlayer || myAllies.length > 0);
    const maxCities = clamp(Math.ceil(owned.length / 6), 1, 3) + L.extraCities + (wantAllyCoast ? 1 : 0);
    if (!acted && ai.res >= cityCost && facts.length >= 1 && cities.length < maxCities && (!(saving && cities.length) || wantAllyCoast)) {
      if (wantAllyCoast) {
        const cp = coastalOwned[Math.floor(Math.random() * coastalOwned.length)];
        const coast = getProvCoast(cp);
        if (coast.length) {
          const pt = coast[Math.floor(Math.random() * coast.length)];
          const near = [...S.cities, ...S.factories, ...S.universities, ...S.docks, ...S.airbases].some((o) => dist(o.lon, o.lat, pt.shore[0], pt.shore[1]) < 0.55);
          if (!near) {
            ai.res -= cityCost;
            const c = {
              id: `c${S.seq++}`, cid, name: defaultCityName(cp),
              lon: pt.shore[0], lat: pt.shore[1], provId: cp.pid,
              coastal: true, seaLon: pt.sea[0], seaLat: pt.sea[1], landLon: pt.land[0], landLat: pt.land[1],
            };
            S.cities.push(c);
            cities.push(c);
            usableCities.push(c);
            recordReplayAction('build', cid, `${actorLabelForReplay(cid)} founded Coastal City ${c.name}`, { lon: c.lon, lat: c.lat });
            needPaint = true;
            acted = true;
          }
        }
      }
      if (!acted) {
        const p = owned.find((q) => q.capital) || owned[Math.floor(Math.random() * owned.length)];
        const [lon, lat] = spawnPointInProvince(p, p.center);
        const near = [...S.cities, ...S.factories, ...S.universities, ...S.docks, ...S.airbases].some((o) => dist(o.lon, o.lat, lon, lat) < 0.55);
        if (!near) {
          ai.res -= cityCost;
          const c = { id: `c${S.seq++}`, cid, name: defaultCityName(p), lon, lat, provId: p.pid };
          resolveCityCoast(c);
          S.cities.push(c);
          cities.push(c);
          usableCities.push(c);
          recordReplayAction('build', cid, `${actorLabelForReplay(cid)} founded ${c.coastal ? 'Coastal City' : 'City'} ${c.name}`, { lon: c.lon, lat: c.lat });
          needPaint = true;
          acted = true;
        }
      }
    }

    // 2b. Build Universities to earn RP and upgrade them
    const uniCost = effCost(CONFIG.uniCost);
    const maxUnis = owned.length >= 10 ? 2 : 1;
    if (!acted && facts.length >= 1 && cities.length >= 1 && unis.length < maxUnis && ((saving && !unis.length && ai.res >= uniCost) || (!saving && ai.res >= uniCost + 25 && chance(0.35)))) {
      const p = owned[Math.floor(Math.random() * owned.length)];
      const [lon, lat] = spawnPointInProvince(p, p.center);
      const near = [...S.cities, ...S.factories, ...S.universities, ...S.docks, ...S.airbases].some((o) => dist(o.lon, o.lat, lon, lat) < 0.55);
      if (!near) {
        ai.res -= uniCost;
        const u = { id: `u${S.seq++}`, cid, name: `${p.name} University`, lon, lat, level: 1, active: true, acc: 0, provId: p.pid };
        S.universities.push(u);
        unis.push(u);
        usableUnis.push(u);
        recordReplayAction('build', cid, `${actorLabelForReplay(cid)} built ${u.name}`, { lon, lat });
        needPaint = true;
        acted = true;
      }
    }
    if (!acted && !saving && usableUnis.length > 0 && chance(0.32)) {
      const upU = usableUnis.find((u) => u.level < 5 || (u.level === 5 && ai.research.uni6));
      if (upU) {
        const next = upU.level + 1;
        const cost = CONFIG.uniUpCost[next] ? effCost(CONFIG.uniUpCost[next]) : 0;
        if (cost && ai.res >= cost + 35) {
          ai.res -= cost;
          upU.level = next;
          needPaint = true;
          acted = true;
        }
      }
    }

    // 3. Upgrade an existing usable factory when prosperous
    if (!acted && !saving && usableFacts.length > 0 && cities.length > 0 && chance(0.45)) {
      const upTarget = usableFacts.find((f) => f.level < 5 || (f.level === 5 && ai.research.factory6));
      if (upTarget) {
        const next = upTarget.level + 1;
        const cost = CONFIG.upCost[next] ? effCost(CONFIG.upCost[next]) : 0;
        if (cost && ai.res >= cost + 35) {
          ai.res -= cost;
          upTarget.level = next;
          needPaint = true;
          acted = true;
        }
      }
    }

    // 4. Build a dock on coast (requires Docks research) & recruit navy (ships)
    const dockCost = effCost(CONFIG.dockCost);
    const navyCost = effCost(CONFIG.navyCost);
    const wantDocks = coastalOwned.length >= 8 ? 2 : 1;
    if (!acted && ai.research.docks && cities.length >= 1 && facts.length >= 1 && coastalOwned.length > 0 && docks.length < wantDocks && ((saving && !docks.length && ai.res >= dockCost) || (!saving && ai.res >= dockCost + (docks.length ? 90 : 25) && chance(docks.length ? 0.14 : 0.34)))) {
      const p = coastalOwned[Math.floor(Math.random() * coastalOwned.length)];
      const coast = getProvCoast(p);
      if (coast.length) {
        const pt = coast[Math.floor(Math.random() * coast.length)];
        const near = [...S.cities, ...S.factories, ...S.universities, ...S.docks, ...S.airbases].some((o) => dist(o.lon, o.lat, pt.shore[0], pt.shore[1]) < 0.6);
        if (!near) {
          ai.res -= dockCost;
          const d = {
            id: `d${S.seq++}`, cid, name: `${p.name} Dock`,
            lon: pt.shore[0], lat: pt.shore[1],
            seaLon: pt.sea[0], seaLat: pt.sea[1],
            landLon: pt.land[0], landLat: pt.land[1],
            provId: p.pid,
          };
          S.docks.push(d);
          docks.push(d);
          usableDocks.push(d);
          recordReplayAction('build', cid, `${actorLabelForReplay(cid)} built ${d.name}`, { lon: d.lon, lat: d.lat });
          needPaint = true;
          acted = true;
        }
      }
    }
    const maxShips = myWars.length ? L.shipsWar : L.shipsPeace;
    if (!acted && usableDocks.length > 0 && ships.length < maxShips && ((saving && !ships.length && ai.res >= navyCost) || (!saving && ai.res >= navyCost + 20 && chance(myWars.length ? 0.48 : 0.32)))) {
      ai.res -= navyCost;
      const d = usableDocks[Math.floor(Math.random() * usableDocks.length)];
      const ship = spawnShip(d);
      ships.push(ship);
      needPaint = true;
      acted = true;
    }

    // 4b. Build Airbase (if researched) & recruit Jets / Fighter Jets
    const airbaseCost = effCost(CONFIG.airbaseCost);
    const fighterCost = effCost(CONFIG.fighterCost);
    const jetCost = effCost(CONFIG.jetCost);
    if (!acted && !saving && ai.research.airbase && airbases.length < 1 && ai.res >= airbaseCost + 30 && chance(0.3)) {
      const p = owned[Math.floor(Math.random() * owned.length)];
      const [lon, lat] = spawnPointInProvince(p, p.center);
      const near = [...S.cities, ...S.factories, ...S.universities, ...S.docks, ...S.airbases].some((o) => dist(o.lon, o.lat, lon, lat) < 0.6);
      if (!near) {
        ai.res -= airbaseCost;
        const ab = { id: `ab${S.seq++}`, cid, name: `${p.name} Airbase`, lon, lat, provId: p.pid };
        S.airbases.push(ab);
        airbases.push(ab);
        usableAirbases.push(ab);
        recordReplayAction('build', cid, `${actorLabelForReplay(cid)} built ${ab.name}`, { lon, lat });
        needPaint = true;
        acted = true;
      }
    }
    if (!acted && !saving && usableAirbases.length > 0 && planes.length < L.maxPlanes && chance(0.35)) {
      const ab = usableAirbases[0];
      if (ai.research.fighter && ai.res >= fighterCost + 25) {
        ai.res -= fighterCost;
        planes.push(spawnPlane(ab, 'fighter'));
        needPaint = true;
        acted = true;
      } else if (ai.res >= jetCost + 20) {
        ai.res -= jetCost;
        planes.push(spawnPlane(ab, 'jet'));
        needPaint = true;
        acted = true;
      }
    }

    // 4c. AI Trading Boats (Easy trades rarely, Medium normal, Hard quicker & smarter shortest-safe routes; allies prioritize player)
    const usableCoastal = usableCities.filter((c) => isCoastalCity(c));
    if (usableCoastal.length > 0 && nowSec >= (L.tradeStart ?? 45)) {
      const myBoats = S.tradeBoats.filter((tb) => tb.cid === cid);
      let routeReadyCity = null;
      let routeReadyTarget = null;
      for (const hc of usableCoastal) {
        const partners = eligibleTradeCities(hc);
        if (!partners.length) continue;
        const curPartner = partners.find((oc) => oc.id === hc.tradeTargetId);
        if (curPartner && !L.allOut) {
          if (!routeReadyCity) { routeReadyCity = hc; routeReadyTarget = curPartner; }
          continue;
        }
        const hcCoast = resolveCityCoast(hc);
        if (!hcCoast) continue;
        const scored = partners.map((oc) => {
          const d = dist(hc.lon, hc.lat, oc.lon, oc.lat);
          const pay = tradeRouteBaseReward(hc, oc);
          const playerBonus = oc.cid === S.player ? (alliedPlayer ? -65 : -25) : 0;
          const valueScore = L.allOut ? (d - pay * 2.2) : (d - pay * 0.9);
          return { oc, score: valueScore + playerBonus };
        }).sort((a, b) => a.score - b.score);
        for (const cand of scored.slice(0, L.allOut ? 5 : 3)) {
          const tcCoast = resolveCityCoast(cand.oc);
          const p = tcCoast ? findSeaPath(hcCoast.sea, tcCoast.sea) : null;
          if (p && p.length >= 2) {
            if (hc.tradeTargetId !== cand.oc.id) setCityTradeRoute(hc, cand.oc.id, true);
            if (!routeReadyCity) { routeReadyCity = hc; routeReadyTarget = cand.oc; }
            break;
          }
        }
      }
      const tradeBoatCost = effCost(CONFIG.tradeBoatCost);
      const maxBoats = (L.maxTradeBoats ?? 2) + (alliedPlayer ? 1 : 0);
      if (!acted && !saving && !myWars.length && routeReadyCity && routeReadyTarget
        && myBoats.length < maxBoats
        && ai.res >= tradeBoatCost + (L.tradeBuildReserve ?? 35)
        && Math.random() < (L.tradeChance ?? 0.45)) {
        const tb = spawnTradeBoat(routeReadyCity, routeReadyTarget);
        if (tb) {
          ai.res -= tradeBoatCost;
          needPaint = true;
          acted = true;
        }
      }
    }

    // 5. Gradually recruit infantry ONLY at usable cities (not locked out by active war occupation)
    const infCost = effCost(CONFIG.infCost);
    const levelCost = effCost(CONFIG.levelCost);
    if (!acted && (!saving || infOf(cid) < 16) && usableCities.length > 0 && ai.res >= infCost * 2 && (armies.length < 3 || infOf(cid) < (myWars.length ? L.troopsWar : L.troopsPeace))) {
      const maxBatch = myWars.length ? L.batchWar : L.batchPeace;
      const count = Math.min(maxBatch, Math.floor((ai.res - 25) / infCost));
      if (count >= 1) {
        const c = usableCities[Math.floor(Math.random() * usableCities.length)];
        const p = buildingProv(c);
        if (p && p.owner === cid) {
          ai.res -= count * infCost;
          spawnInfantry(c.lon, c.lat, count, p, cid);
          needPaint = true;
          acted = true;
        }
      }
    }
    if (!acted) {
      for (const a of armies) {
        if (a.lvl < 4 && a.inf >= 18 && ai.res >= levelCost * a.lvl + 50 && Math.random() < 0.14) {
          ai.res -= levelCost * a.lvl;
          a.lvl += 1;
          needPaint = true;
          acted = true;
          break;
        }
      }
    }

    // 5b. Stronger AI keeps raising troops in the same turn instead of sitting on its money
    for (let i = 0; i < L.extraRecruits && !saving; i++) {
      const target = myWars.length ? L.troopsWar : L.troopsPeace;
      const reserve = myWars.length ? 25 : 110; // peacetime savings go towards buildings
      const count = Math.min(L.batchWar, Math.floor((ai.res - reserve) / infCost), Math.ceil(target - infOf(cid)));
      if (count < 1 || !usableCities.length) break;
      const c = usableCities[Math.floor(Math.random() * usableCities.length)];
      const p = buildingProv(c);
      if (!p || p.owner !== cid) continue;
      ai.res -= count * infCost;
      spawnInfantry(c.lon, c.lat, count, p, cid);
      needPaint = true;
    }
    if (L.allOut) aiStrategicStrike(cid, ai, nowSec, myWars, usableAirbases);

    // 6. Occasional ideology shift
    if (nowSec >= ai.ideoCooldown) {
      ai.ideoCooldown = nowSec + 90 + Math.random() * 150;
      if (Math.random() < 0.07) {
        const choices = IDEO_ORDER.filter((k) => k !== n.ideo);
        setIdeology(cid, choices[Math.floor(Math.random() * choices.length)]);
      }
    }

    // 7. AI-vs-AI Alliances & Wars (only after nations have had time to establish economies)
    const nb = neighboursOf(cid);
    if (myWars.length === 0 && nowSec > 55 && nowSec >= (ai.allyCooldown || 55) && myAllies.length < 2) {
      const aCost = effPolCost(ideoCost(n.ideo, 'ally'));
      if (ai.pp >= aCost && Math.random() < 0.09) {
        const refPt = owned[0].center;
        const pool = [];
        const topoNb = S.countryNb.get(cid) || new Set();
        for (const other of S.nations.keys()) {
          if (other === cid || other === S.player) continue;
          if (getRel(cid, other) !== 'neutral' || ownedBy(other) === 0) continue;
          const otherN = nation(other);
          const aff = ideoAffinity(n.ideo, otherN.ideo);
          if (aff < 0) continue;
          const otherAllies = [...S.nations.keys()].filter((x) => x !== other && getRel(other, x) === 'ally' && ownedBy(x) > 0).length;
          if (otherAllies >= 3) continue;
          const otherProv = S.provs.find((p) => p.owner === other);
          const d = otherProv ? dist(refPt[0], refPt[1], otherProv.center[0], otherProv.center[1]) : 999;
          const regional = nb.has(other) || topoNb.has(other) || d < 40;
          if (!regional && aff < 0.25) continue;
          const score = aff * 40 + (nb.has(other) ? 18 : topoNb.has(other) ? 12 : 0) - d * 0.4;
          pool.push({ other, aff, score });
        }
        if (pool.length) {
          pool.sort((a, b) => b.score - a.score);
          const pick = pool[Math.floor(Math.random() * Math.min(4, pool.length))];
          ai.pp -= aCost;
          ai.allyCooldown = nowSec + 120 + Math.random() * 140;
          if (Math.random() < odds(0.52, pick.aff)) {
            setRel(cid, pick.other, 'ally');
            pushLog(`${n.name} and ${nation(pick.other).name} form an alliance`, 'diplo');
          }
        }
      }
    }

    if (myWars.length < L.maxWars && nowSec > L.warStart && nowSec >= ai.warCooldown && armies.length > 0 && infOf(cid) >= 12 * (myWars.length + 1)) {
      const wCost = effPolCost(ideoCost(n.ideo, 'war'));
      if (ai.pp >= wCost) {
        const aggr = n.ideo === 'nationalist' ? 0.11 : n.ideo === 'communist' ? 0.08 : n.ideo === 'nonaligned' ? 0.045 : 0.025;
        if (Math.random() < aggr * L.aggression) {
          const refPt = owned[0].center;
          const candIds = new Set([...nb, ...(S.countryNb.get(cid) || [])]);
          // Coastal powers with ships can also wage overseas wars against other coastal nations
          if (ships.length > 0 && coastalOwned.length > 0) {
            const seaTargets = [];
            for (const other of S.nations.keys()) {
              if (other === cid || candIds.has(other)) continue;
              if (getRel(cid, other) !== 'neutral' || ownedBy(other) === 0) continue;
              const otherCoast = S.provs.find((p) => p.owner === other && getProvCoast(p).length > 0);
              if (!otherCoast) continue;
              const d = dist(refPt[0], refPt[1], otherCoast.center[0], otherCoast.center[1]);
              if (d < (L.allOut ? 110 : 44)) seaTargets.push({ other, d });
            }
            seaTargets.sort((a, b) => a.d - b.d);
            for (const st of seaTargets.slice(0, 4)) candIds.add(st.other);
          }

          const targets = [...candIds].filter((other) => {
            if (other === cid || getRel(cid, other) !== 'neutral') return false;
            if (ownedBy(other) === 0) return false;
            if (other === S.player && nowSec < L.playerGrace) return false;
            // tactical nations only start fights they can expect to win
            if (L.warEdge && militaryStrengthOf(cid) < militaryStrengthOf(other) * L.warEdge) return false;
            return true;
          });
          if (targets.length) {
            // hard AI picks the weakest prey, others mostly follow ideology
            const appeal = L.allOut
              ? new Map(targets.map((t) => [t, militaryStrengthOf(t) + ownedBy(t) * 2 - (nb.has(t) ? 15 : 0) + ideoAffinity(n.ideo, nation(t).ideo) * 20]))
              : new Map(targets.map((t) => [t, ideoAffinity(n.ideo, nation(t).ideo)]));
            targets.sort((x, y) => appeal.get(x) - appeal.get(y));
            const tgtId = targets[Math.floor(Math.random() * Math.min(L.allOut ? 2 : 3, targets.length))];
            ai.pp -= wCost;
            ai.warCooldown = nowSec + L.warCooldown;
            setRel(cid, tgtId, 'war');
            if (tgtId === S.player) {
              pushLog(`${n.name} declares war on you!`, 'war');
              pushAlert({
                cid,
                kind: 'war',
                reqType: 'war_decl',
                eyebrow: 'War declared',
                title: `${n.name} declared war on you!`,
                body: `${n.name} is mobilizing forces against your territory.`,
                actions: [
                  { label: 'Inspect', cls: 'btn-danger', onClick: () => openNationRail(cid), closeOnAct: false },
                  { label: 'Dismiss', cls: 'btn-ghost', dismiss: true },
                ],
              });
              renderAssets();
              renderHUD(); renderRail();
            } else {
              pushLog(`${n.name} declares war on ${nation(tgtId).name}`, 'war');
              if (getRel(S.player, cid) === 'ally') {
                notifyAllyWarDeclaration(cid, tgtId, false);
              } else if (getRel(S.player, tgtId) === 'ally') {
                notifyAllyWarDeclaration(tgtId, cid, true);
              }
            }
            callDefensiveAllies(cid, tgtId);
          }
        }
      }
    }

    // 7b. Incoming AI diplomatic requests to player (peace offers, alliance & passage requests)
    if (nowSec >= S.nextReqAt && nowSec >= ai.reqCooldown && S.alerts.length < 4 && ownedBy(cid) > 0) {
      const pRel = getRel(cid, S.player);
      const isNb = S.neighbours.has(cid);
      const aff = ideoAffinity(n.ideo, playerIdeo());
      const wcP = warCondition(cid, S.player);
      if (pRel === 'war' && (wcP.warScore > 0.25 || wcP.poor > 0.35)) {
        if (Math.random() < clamp(0.18 + wcP.poor * 0.35, 0.15, 0.5)) {
          const trib = wcP.poor >= 0.55 && ai.res >= 120 ? 150 : ai.res >= 100 ? 100 : 0;
          ai.reqCooldown = nowSec + 110 + Math.random() * 90;
          S.nextReqAt = nowSec + 35;
          pushAlert({
            cid,
            kind: 'req',
            reqType: 'peace',
            eyebrow: 'Peace offer',
            title: `${n.name} asks for peace`,
            body: trib ? `You keep occupied land, plus ${trib} resources tribute.` : 'White peace — fighting stops and you keep occupied land.',
            actions: [
              {
                label: 'Accept peace',
                cls: 'btn-primary',
                onClick: () => {
                  if (getRel(S.player, cid) !== 'war') return;
                  if (trib && ai.res >= trib) { ai.res -= trib; S.res += trib; }
                  endWar(cid, true);
                },
              },
              {
                label: 'Reject',
                cls: 'btn-ghost',
                onClick: () => { pushLog(`Rejected peace offer from ${n.name}`, 'turn'); },
              },
            ],
          });
        }
      } else if (pRel === 'neutral' && nowSec > 75 && (isNb || aff > 0)) {
        const allyOdds = aff >= 0.25 ? 0.055 : aff >= 0 && isNb ? 0.028 : 0;
        if (allyOdds > 0 && Math.random() < allyOdds) {
          ai.reqCooldown = nowSec + 150 + Math.random() * 140;
          S.nextReqAt = nowSec + 45;
          pushAlert({
            cid,
            kind: 'req',
            reqType: 'ally',
            eyebrow: 'Alliance request',
            title: `${n.name} proposes an alliance`,
            body: `${(IDEOLOGIES[n.ideo] || IDEOLOGIES.nonaligned).label} government seeks mutual defense and open borders.`,
            actions: [
              {
                label: 'Accept',
                cls: 'btn-primary',
                onClick: () => {
                  if (ownedBy(cid) === 0 || getRel(S.player, cid) === 'war') return;
                  setRel(S.player, cid, 'ally');
                  S.passage.add(cid);
                  S.aiPassage.add(cid);
                  pushLog(`Alliance formed with ${n.name}`, 'gain');
                  toast(`${n.name} is now your ally`, 'ok');
                  renderHUD(); renderRail();
                },
              },
              {
                label: 'Decline',
                cls: 'btn-ghost',
                onClick: () => { pushLog(`Declined alliance with ${n.name}`, 'turn'); },
              },
            ],
          });
        } else if (isNb && nowSec > 50 && !S.aiPassage.has(cid) && Math.random() < 0.035) {
          ai.reqCooldown = nowSec + 130 + Math.random() * 130;
          S.nextReqAt = nowSec + 45;
          pushAlert({
            cid,
            kind: 'req',
            reqType: 'passage',
            eyebrow: 'Border request',
            title: `${n.name} asks for military passage`,
            body: 'Grant mutual permission for troops to cross each other’s borders.',
            actions: [
              {
                label: 'Grant',
                cls: 'btn-primary',
                onClick: () => {
                  S.aiPassage.add(cid);
                  S.passage.add(cid);
                  pushLog(`Mutual passage granted with ${n.name}`, 'gain');
                  toast(`Passage granted to ${n.name}`, 'ok');
                },
              },
              {
                label: 'Refuse',
                cls: 'btn-ghost',
                onClick: () => { pushLog(`Refused passage for ${n.name}`, 'turn'); },
              },
            ],
          });
        }
      }
    }

    // 8. Wartime army & ship movement for AI
    if (myWars.length > 0) {
      const targetCid = myWars[0];
      const idleArmies = armies.filter((a) => !a.moving && !a.battling && !a.boardingShipId);
      const reservedShips = new Set();
      const claimed = new Set(); // provinces another army was already sent to this turn
      for (const a of idleArmies) {
        if (Math.random() < L.hesitate) continue; // slower AI leaves some armies waiting
        const enemyArmies = S.armies.filter((e) => myWars.includes(e.cid) && !e.battling);
        const enemyProvs = S.provs.filter((p) => myWars.includes(p.owner));
        if (!enemyProvs.length) continue;

        // attack weaker/nearby enemy army or march into closest enemy province
        let picked = false;
        if (enemyArmies.length) {
          // tactical nations deal with invaders on their own land before anything else
          const invading = (e) => L.tactical && (armyProv(e) || {}).owner === cid;
          const reach = (e) => dist(a.lon, a.lat, e.lon, e.lat) - (invading(e) ? 8 : 0);
          enemyArmies.sort((x, y) => reach(x) - reach(y));
          const prey = enemyArmies.find((e) => dist(a.lon, a.lat, e.lon, e.lat) < 12 && armyStrength(a) >= armyStrength(e) * L.attackEdge);
          const closestEnemy = L.tactical ? prey : enemyArmies[0] === prey ? prey : null;
          if (closestEnemy) {
            const p = findPath([a.lon, a.lat], [closestEnemy.lon, closestEnemy.lat], cid);
            if (p && p.length >= 2) {
              a.targetArmyId = closestEnemy.id;
              march(a, closestEnemy.lon, closestEnemy.lat, p);
              picked = true;
            }
          }
        }
        if (!picked) {
          // tactical nations value capitals, cities and factories, and spread their armies out
          const worth = (p) => {
            let score = dist(a.lon, a.lat, p.center[0], p.center[1]);
            if (!L.tactical) return score;
            if (p.capital) score -= 2.5;
            if (prized.has(p.pid)) score -= 3;
            if (claimed.has(p.pid)) score += 4;
            return score;
          };
          const prized = new Set(L.tactical ? [...S.cities, ...S.factories, ...S.airbases].filter((b) => myWars.includes(b.cid)).map((b) => b.provId) : []);
          const ranked = enemyProvs.map((p) => [worth(p), p]).sort((x, y) => x[0] - y[0]);
          for (const [, ep] of ranked.slice(0, 6)) {
            if (march(a, ep.center[0], ep.center[1])) { picked = true; claimed.add(ep.pid); break; }
          }
        }
        // if landlocked from enemy, embark onto an idle empty AI ship
        if (!picked && ships.length > 0) {
          const free = ships.filter((s) => !reservedShips.has(s.id) && !s.moving && !s.battling && !s.boardingArmyId && (!s.cargo || s.cargo.inf <= 0));
          if (L.tactical) free.sort((x, y) => dist(a.lon, a.lat, x.lon, x.lat) - dist(a.lon, a.lat, y.lon, y.lat));
          const emptyShip = free[0];
          if (emptyShip && orderEmbark(a, emptyShip)) {
            reservedShips.add(emptyShip.id);
          }
        }
      }

      // AI naval orders (loaded ships attack enemy ships or land on enemy coast)
      for (const sh of ships) {
        if (sh.moving || sh.battling || sh.boardingArmyId) continue;
        if (sh.cargo && sh.cargo.inf > 0) {
          const enemyShips = S.ships.filter((es) => myWars.includes(es.cid) && !es.battling && shipStrength(sh) >= shipStrength(es));
          if (enemyShips.length) {
            enemyShips.sort((x, y) => dist(sh.lon, sh.lat, x.lon, x.lat) - dist(sh.lon, sh.lat, y.lon, y.lat));
            if (dist(sh.lon, sh.lat, enemyShips[0].lon, enemyShips[0].lat) < 24) {
              orderAttackShip(sh, enemyShips[0]);
              continue;
            }
          }
          const enemyProvs = S.provs.filter((p) => myWars.includes(p.owner) && getProvCoast(p).length > 0);
          if (enemyProvs.length) {
            enemyProvs.sort((x, y) => dist(sh.lon, sh.lat, x.center[0], x.center[1]) - dist(sh.lon, sh.lat, y.center[0], y.center[1]));
            for (const ep of enemyProvs.slice(0, 6)) {
              orderShipToLand(sh, ep.center[0], ep.center[1], ep);
              if (sh.moving) break;
            }
          }
        } else if (!sh.targetTradeId && S.tradeBoats.length) {
          const enemyTrades = S.tradeBoats.filter((tb) => myWars.includes(tb.cid) && dist(sh.lon, sh.lat, tb.lon, tb.lat) < 22);
          if (enemyTrades.length) {
            enemyTrades.sort((x, y) => dist(sh.lon, sh.lat, x.lon, x.lat) - dist(sh.lon, sh.lat, y.lon, y.lat));
            orderAttackTradeBoat(sh, enemyTrades[0]);
          }
        }
      }

      // AI air strikes with idle planes
      for (const pl of planes) {
        if (pl.moving || pl.battling) continue;
        const ePlanes = S.planes.filter((x) => myWars.includes(x.cid) && x.hp > 0);
        const eArmies = S.armies.filter((x) => myWars.includes(x.cid) && x.inf > 0);
        if (ePlanes.length) {
          ePlanes.sort((x, y) => dist(pl.lon, pl.lat, x.lon, x.lat) - dist(pl.lon, pl.lat, y.lon, y.lat));
          if (dist(pl.lon, pl.lat, ePlanes[0].lon, ePlanes[0].lat) < 40) {
            orderAttackWithPlane(pl, ePlanes[0], 'plane');
            continue;
          }
        }
        if (L.tactical) {
          const eShips = S.ships.filter((x) => myWars.includes(x.cid) && shipStrength(x) > 0 && planeStrength(pl) >= shipStrength(x));
          eShips.sort((x, y) => dist(pl.lon, pl.lat, x.lon, x.lat) - dist(pl.lon, pl.lat, y.lon, y.lat));
          if (eShips.length && dist(pl.lon, pl.lat, eShips[0].lon, eShips[0].lat) < 40) {
            orderAttackWithPlane(pl, eShips[0], 'ship');
            continue;
          }
        }
        if (eArmies.length) {
          eArmies.sort((x, y) => dist(pl.lon, pl.lat, x.lon, x.lat) - dist(pl.lon, pl.lat, y.lon, y.lat));
          if (dist(pl.lon, pl.lat, eArmies[0].lon, eArmies[0].lat) < 40) {
            orderAttackWithPlane(pl, eArmies[0], 'army');
          }
        }
      }

      // AI-vs-AI peace treaties: losing / poor-state countries propose peace, winner can accept or decline
      if (targetCid !== S.player) {
        const wc = warCondition(cid, targetCid);
        if ((wc.poor >= L.peaceAt || (!L.allOut && wc.warScore >= 0.45)) && Math.random() < 0.08) {
          const rev = warCondition(targetCid, cid);
          // Winner declines if dominating & healthy, accepts if tired/in poor state or already gained enough
          const acceptOdds = clamp(0.28 + rev.poor * 0.52 + (wc.capturedFromTarget >= 0.5 ? 0.30 : 0) - Math.max(0, -rev.warScore) * 0.25, 0.08, 0.92);
          if (Math.random() < acceptOdds) {
            const targAi = S.ai.get(targetCid);
            let paid = 0;
            if (wc.poor >= 0.55 && ai.res >= 80 && targAi) {
              paid = Math.min(120, Math.floor(ai.res * 0.5));
              ai.res -= paid;
              targAi.res += paid;
            }
            setRel(cid, targetCid, 'neutral');
            for (const p of S.provs) {
              if ((p.owner === cid && (p.cid === targetCid || p.takenFrom === targetCid))
                || (p.owner === targetCid && (p.cid === cid || p.takenFrom === cid))) {
                p.annexed = true;
                p.takenFrom = null;
                syncBuildingsInProvince(p);
                paintOwner(p);
                resolveBorderRegion(p);
              }
            }
            rebuildBorders();
            renderAssets();
            pushLog(`${n.name} and ${nation(targetCid).name} sign peace${paid ? ` (${paid} res tribute)` : ''}`, 'diplo');
          }
        }
      }
    } else if (coastalOwned.length > 0) {
      // Peace time: return loaded AI ships to friendly shores so troops disembark
      for (const sh of ships) {
        if (sh.moving || sh.battling || sh.boardingArmyId) continue;
        if (sh.cargo && sh.cargo.inf > 0) {
          const homeP = coastalOwned[0];
          orderShipToLand(sh, homeP.center[0], homeP.center[1], homeP);
        }
      }
    }
    // Peace time: now and then a ship sets off to visit somewhere else
    if (!myWars.length && Math.random() < L.cruise) aiCruise(ships);

    if (needPaint) renderAssets();
  }

  /* ---------------- conquered nation rebellions ---------------- */
  function triggerRebellion(rebelCid, chosenProv = null) {
    const rebelN = nation(rebelCid);
    if (!rebelN || !S.player || rebelCid === S.player) return false;
    if (ownedBy(S.player) <= 1) return false;
    const candProvs = S.provs.filter((p) => p.cid === rebelCid && p.owner === S.player);
    if (!candProvs.length) return false;

    let p = chosenProv && candProvs.includes(chosenProv) ? chosenProv : null;
    if (!p) {
      const withCity = candProvs.find((x) => S.cities.some((c) => buildingProv(c) === x));
      p = withCity || candProvs.slice().sort((a, b) => (b.area || 1) - (a.area || 1))[0];
    }

    p.owner = rebelCid;
    p.annexed = true;
    p.takenFrom = null;
    syncBuildingsInProvince(p, true);

    let city = S.cities.find((c) => buildingProv(c) === p && c.cid === rebelCid);
    if (!city) {
      const [cx, cy] = interiorPoint(p, p.center);
      city = {
        id: `c${S.seq++}`,
        cid: rebelCid,
        name: defaultCityName(p),
        lon: cx,
        lat: cy,
        provId: p.pid,
      };
      S.cities.push(city);
    }

    const freeSoldiers = clamp(Math.round(8 + (60 - Math.min(60, S.productivity ?? 100)) * 0.2), 8, 20);
    spawnInfantry(city.lon, city.lat, freeSoldiers, p, rebelCid);

    if (!S.ai.has(rebelCid)) {
      S.ai.set(rebelCid, {
        res: 120,
        pp: 10,
        rp: 0,
        ppAcc: 0,
        rpAcc: 0,
        research6: false,
        nextThink: 2,
        warCooldown: 60,
        allyCooldown: 60,
        ideoCooldown: 120,
        reqCooldown: 60,
      });
    } else {
      const ai = S.ai.get(rebelCid);
      ai.res = Math.max(ai.res, 120);
      ai.nextThink = 0;
    }

    setRel(rebelCid, S.player, 'war');
    paintOwner(p);
    resolveBorderRegion(p);
    rebuildBorders();
    rebuildOutlines();
    recomputeNeighbours();
    renderAssets();
    paint();
    renderHUD();
    renderRail();

    const rIdeo = (IDEOLOGIES[rebelN.ideo] || IDEOLOGIES.nonaligned).label.toLowerCase();
    pushLog(`Rebellion! ${rebelN.name} (${rIdeo}) rises up in ${p.name} and declares war on you!`, 'war');
    recordReplayAction('rebel', rebelCid, `${actorLabelForReplay(rebelCid)} rebelled in ${p.name} against ${actorLabelForReplay(S.player)}`, { chapter: true, targetCid: S.player, lon: city.lon, lat: city.lat });
    toast(`${rebelN.name} rebelled in ${p.name}!`, 'warn');
    pushAlert({
      cid: rebelCid,
      kind: 'war',
      reqType: 'war_decl',
      eyebrow: 'Rebellion',
      title: `${rebelN.name} rebelled in ${p.name}!`,
      body: `Low productivity sparked a ${rIdeo} uprising. Rebels seized ${p.name} with a city and ${freeSoldiers} free troops and declared war on you.`,
      actions: [
        { label: 'Inspect', cls: 'btn-danger', onClick: () => openNationRail(rebelCid, p), closeOnAct: false },
        { label: 'Dismiss', cls: 'btn-ghost', dismiss: true },
      ],
    });
    if (S.multiplayer && S.isHost) broadcastState();
    return true;
  }

  function tickRebellions(nowSec) {
    if (S.phase !== 'play' || !S.player) return;
    if (nowSec < (S.nextRebelCheck || 0)) return;
    const prod = S.productivity ?? 100;
    // 60-80% Normal, 80-100% High -> no rebellions at 60% or higher
    if (prod >= 60 || ownedBy(S.player) <= 1) {
      S.nextRebelCheck = nowSec + 5;
      return;
    }

    const pIdeo = playerIdeo();
    const candidates = [];
    for (const n of S.nations.values()) {
      if (n.id === S.player || ownedBy(n.id) > 0) continue;
      const heldProvs = S.provs.filter((p) => p.cid === n.id && p.owner === S.player);
      if (!heldProvs.length) continue;
      let weight = 0.25;
      if (n.ideo !== pIdeo) {
        weight = ideoAffinity(pIdeo, n.ideo) < 0 ? 2.0 : 1.2;
      } else {
        weight = prod < 40 ? 0.7 : 0.2;
      }
      candidates.push({ cid: n.id, weight });
    }

    if (!candidates.length) {
      S.nextRebelCheck = nowSec + 5;
      return;
    }

    const maxW = Math.max(...candidates.map((c) => c.weight));
    const chance = prod < 40
      // Under 40% productivity: high chance of rebellion
      ? clamp((0.20 + ((40 - prod) / 40) * 0.24) * clamp(maxW / 1.4, 0.75, 1.35), 0.18, 0.48)
      // 40% to 59% productivity: rebellions can happen, but remain rare
      : clamp((0.015 + ((60 - prod) / 20) * 0.028) * clamp(maxW / 1.6, 0.65, 1.2), 0.012, 0.055);
    if (Math.random() < chance) {
      const totalW = candidates.reduce((s, c) => s + c.weight, 0);
      let roll = Math.random() * totalW;
      let picked = candidates[0].cid;
      for (const c of candidates) {
        roll -= c.weight;
        if (roll <= 0) { picked = c.cid; break; }
      }
      if (triggerRebellion(picked)) {
        S.nextRebelCheck = nowSec + (prod < 40 ? 28 : 55);
        return;
      }
    }
    S.nextRebelCheck = nowSec + 5;
  }

  function tickAI() {
    if (S.phase !== 'play') return;
    const nowSec = (Date.now() - S.startedAt) / 1000;

    // 1. Update AI PP (RP is produced strictly by Universities)
    for (const [cid, ai] of S.ai) {
      if (cid === S.player) continue;
      ai.ppAcc += aiLevel().power;
      while (ai.ppAcc >= CONFIG.ppEvery) { ai.ppAcc -= CONFIG.ppEvery; ai.pp += 1; }
    }

    // 2. Staggered AI decisions, longest-waiting nations first
    const L = aiLevel();
    const due = [...S.ai].filter(([cid, ai]) => cid !== S.player && nowSec >= ai.nextThink)
      .sort((x, y) => x[1].nextThink - y[1].nextThink);
    const began = performance.now();
    for (const [cid, ai] of due.slice(0, L.budget)) {
      ai.nextThink = nowSec + between(L.think);
      aiStep(cid, ai, nowSec);
      if (performance.now() - began > 60) break; // keep the game responsive; the rest go next second
    }
  }

  /* ---------------- setup ---------------- */
  function playableNations() {
    const withLand = new Set(S.provs.map((p) => p.cid).filter(Boolean));
    return [...S.nations.values()].filter((n) => withLand.has(n.id));
  }

  function renderCountryList(filter = '') {
    const list = $('#countryList');
    list.textContent = '';
    const f = filter.trim().toLowerCase();
    const nations = playableNations()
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
    const n = S.nations.get(cid);
    if (!n) return;
    const previousPick = S.pick;
    S.pick = cid;
    const provs = S.provs.filter((p) => p.cid === cid);
    setFlag($('#ppFlag'), $('#ppFlagFallback'), n.cca2, n.name, nationFlagUrl(n, 80));
    $('#ppName').textContent = n.name;
    $('#ppSub').textContent = `${provs.length} provinces · ${n.capital || 'no capital'}`;
    $('#ppStats').innerHTML = `
      <div><dt>Provinces</dt><dd>${provs.length}</dd></div>
      <div><dt>Capital</dt><dd>${esc(n.capital || '—')}</dd></div>
      <div><dt>Neighbours</dt><dd>${(S.countryNb.get(cid) || new Set()).size}</dd></div>
      <div><dt>Government</dt><dd>${(IDEOLOGIES[n.ideo] || IDEOLOGIES.nonaligned).label}</dd></div>`;
    $('#startGame').disabled = S.multiplayer ? true : false;
    if (S.multiplayer && mpSessionToken) {
      mpRequest("claim", { nationId: cid }).then(() => pollMultiplayer()).catch(e => {
        S.pick = previousPick;
        toast(e.message, "warn");
        renderCountryList($('#countrySearch').value);
        paint();
      });
    }
    renderCountryList($('#countrySearch').value);
    paint();
  }

  function startGame() {
    if (!S.pick) return;
    S.player = S.pick;
    S.phase = 'play';
    if (S.multiplayer && roomChannel) {
      const n = nation(S.player);
      roomChannel.send({
        type: 'broadcast',
        event: 'claim',
        payload: { id: S.myId, nation: n ? n.name : S.player, cid: S.player },
      });
    }
    S.res = CONFIG.startRes;
    S.rp = 0;
    S.pp = CONFIG.startPP;
    S.productivity = 100;
    S.politicalChoices = drawPoliticalChoices(3);
    S.choicesRefreshAt = CONFIG.choicesEvery;
    S.nextRebelCheck = 25;
    S.research6 = false;
    S.research = { freedom: true, factory6: false, uni6: false, docks: false, airbase: false, fighter: false, nuke: false };
    S.startedAt = Date.now();
    S.ppAcc = 0;
    S.rpAcc = 0;
    S.cities = [];
    S.factories = [];
    S.universities = [];
    S.docks = [];
    S.airbases = [];
    S.armies = [];
    S.ships = [];
    S.tradeBoats = [];
    S.planes = [];
    S.nukes = [];
    S.missiles = [];
    S.blasts = [];
    S.rel = new Map();
    S.pairRel = new Map();
    S.passage = new Set();
    S.aiPassage = new Set();
    S.alerts = [];
    S.nextReqAt = 45;
    S.ai = new Map();
    armyNodes.clear();
    shipNodes.clear();
    tradeBoatNodes.clear();
    planeNodes.clear();

    S.worldEventLastId = 'none';
    S.worldEventLastActiveId = null;
    S.worldEventNoneStreak = 1;
    S.worldEvent = S.worldEventsEnabled
      ? { id: 'none', startSec: 0, endSec: 90 + Math.random() * 90 }
      : null;

    const activeSet = new Set(S.provs.map((p) => p.cid).filter(Boolean));
    for (const n of S.nations.values()) {
      S.rel.set(n.id, 'neutral');
      if (n.id !== S.player && activeSet.has(n.id)) {
        S.ai.set(n.id, {
          res: CONFIG.startRes,
          pp: CONFIG.startPP,
          rp: 0,
          ppAcc: 0,
          rpAcc: 0,
          research6: false,
          research: { freedom: true, factory6: false, uni6: false, docks: false, airbase: false, fighter: false, nuke: false },
          nextThink: between(aiLevel().firstThink),
          warCooldown: 0,
          allyCooldown: 45 + Math.random() * 90,
          ideoCooldown: 45 + Math.random() * 130,
          reqCooldown: 35 + Math.random() * 90,
        });
      }
    }
    S.rel.set(S.player, 'ally');

    S.selArmy = null;
    S.selShip = null;
    S.selTradeBoat = null;
    S.selPlane = null;
    S.selProv = null;
    S.selNation = null;
    S.giveTo = null;
    S.buildKind = null;
    S.nukeMode = false;
    document.body.classList.remove('giving', 'nuke-mode');
    S.railMode = 'home';
    provSel.setAttribute('d', '');
    for (const p of S.provs) { p.owner = p.cid; p.annexed = false; p.takenFrom = null; }
    for (const p of S.provs) if (p.owner === S.player) resolveBorderRegion(p);
    recomputeNeighbours();

    $('#setup').classList.add('hidden');
    document.body.classList.remove('setup-open');
    pushLog(`You take command of ${nation(S.player).name}`, 'turn');
    pushLog('No factories are running — build one to start earning resources', 'turn');
    initReplaySession('singleplayer');
    paint(); renderHUD(); renderRail(); renderAlerts(); renderWorldEventBanner(0);
    setHint('Build a factory for resources, then a city to raise troops', false);
  }

  /* ---------------- multiplayer rooms ---------------- */
  async function joinRoom(code, isHost) {
    S.isHost = isHost;
    document.body.classList.remove('menu-open');
    $('#multiMenu').hidden = true;
    $('#setup').hidden = false;
    document.body.classList.add('setup-open');
    $('#lobbyInfo').hidden = false;
    $('#startGame').hidden = true;
    $('#hostStartBtn').hidden = !isHost;
    setHint(isHost ? `Room ${code} created — share the code and choose a nation.` : `Joined room ${code}. Choose a nation.`, true);
    mpAppliedVersion = -1;
    await startMultiplayerLoop();
  }

  function updateLobby(players) {
    const el = $('#lobbyPlayers');
    if (!el) return;
    el.innerHTML = players.map(p => {
      const claim = p.cid ? ` → ${p.name || p.cid}` : ' (choosing)';
      return `<div>${p.host ? '★ ' : ''}${p.id.slice(0,4)}…${claim}</div>`;
    }).join('');
    const hostBtn = $('#hostStartBtn');
    if (hostBtn && S.isHost) {
      const claimed = players.filter(p => p.cid).length;
      hostBtn.disabled = claimed < 1;
      hostBtn.textContent = claimed >= 1 ? `START GAME (${claimed} players ready)` : 'Waiting for players…';
    }
  }

  function startMultiplayerGame(assignments) {
    // assignments: { playerId: nationCid }
    S.playerAssignments = { ...assignments };
    S.remotePlayers = {};
    const playerOrder = Object.keys(assignments).sort();
    const playerSlot = Math.max(0, playerOrder.indexOf(S.myId));
    // Reserve a deterministic ID range per player so simultaneous builds/recruits never collide.
    S.seq = (playerSlot + 1) * 100000 + 1;
    const myCid = assignments[S.myId];
    if (!myCid) {
      alert('You did not claim a nation in time.');
      return;
    }
    S.pick = myCid;
    S.player = myCid;
    S.phase = 'play';

    // Initialize AI for all nations not claimed by any player
    const claimedCids = new Set(Object.values(assignments));
    S.ai = new Map();
    for (const n of S.nations.values()) {
      S.rel.set(n.id, 'neutral');
      if (!claimedCids.has(n.id)) {
        S.ai.set(n.id, {
          res: CONFIG.startRes,
          pp: CONFIG.startPP,
          rp: 0,
          ppAcc: 0,
          rpAcc: 0,
          research6: false,
          research: { freedom: true, factory6: false, uni6: false, docks: false, airbase: false, fighter: false, nuke: false },
          nextThink: 14 + Math.random() * 46,
          warCooldown: 0,
          allyCooldown: 45 + Math.random() * 90,
          ideoCooldown: 45 + Math.random() * 130,
          reqCooldown: 35 + Math.random() * 90,
        });
      }
    }
    S.rel.set(S.player, 'ally');

    // Rest of normal start (reset units, etc.)
    S.res = CONFIG.startRes;
    S.rp = 0;
    S.pp = CONFIG.startPP;
    S.productivity = 100;
    S.politicalChoices = drawPoliticalChoices(3);
    S.choicesRefreshAt = CONFIG.choicesEvery;
    S.nextRebelCheck = 25;
    S.research6 = false;
    S.research = { freedom: true, factory6: false, uni6: false, docks: false, airbase: false, fighter: false, nuke: false };
    S.startedAt = Date.now();
    S.ppAcc = 0;
    S.rpAcc = 0;
    S.cities = [];
    S.factories = [];
    S.universities = [];
    S.docks = [];
    S.airbases = [];
    S.armies = [];
    S.ships = [];
    S.tradeBoats = [];
    S.planes = [];
    S.nukes = [];
    S.missiles = [];
    S.blasts = [];
    S.pairRel = new Map();
    S.passage = new Set();
    S.aiPassage = new Set();
    S.alerts = [];
    S.nextReqAt = 45;
    armyNodes.clear();
    shipNodes.clear();
    tradeBoatNodes.clear();
    planeNodes.clear();

    S.worldEventLastId = 'none';
    S.worldEventLastActiveId = null;
    S.worldEventNoneStreak = 1;
    S.worldEvent = S.worldEventsEnabled
      ? { id: 'none', startSec: 0, endSec: 90 + Math.random() * 90 }
      : null;

    S.selArmy = null;
    S.selShip = null;
    S.selTradeBoat = null;
    S.selPlane = null;
    S.selProv = null;
    S.selNation = null;
    S.giveTo = null;
    S.buildKind = null;
    S.nukeMode = false;
    document.body.classList.remove('giving', 'nuke-mode');
    S.railMode = 'home';
    provSel.setAttribute('d', '');
    for (const p of S.provs) { p.owner = p.cid; p.annexed = false; p.takenFrom = null; }
    for (const p of S.provs) if (p.owner === S.player) resolveBorderRegion(p);
    recomputeNeighbours();

    $('#setup').classList.add('hidden');
    document.body.classList.remove('setup-open');
    pushLog(`Multiplayer started — you control ${nation(S.player).name}`, 'turn');
    pushLog('Unclaimed nations are controlled by AI', 'turn');
    initReplaySession('multiplayer');
    paint(); renderHUD(); renderRail(); renderAlerts(); renderWorldEventBanner(0);
    setHint('Build a factory for resources, then a city to raise troops', false);
  }

  function sendCommand(cmd) {
    if (!S.multiplayer || !roomChannel) return;
    roomChannel.send({
      type: 'broadcast',
      event: 'command',
      payload: { ...cmd, id: S.myId, ts: Date.now() },
    });
  }

  function serializeSyncEntities(items) {
    const now = performance.now();
    return items.map((source) => {
      const item = JSON.parse(JSON.stringify(source));
      if (item.moveState && Number.isFinite(item.moveState.start)) {
        item.moveState.syncProgress = clamp((now - item.moveState.start) / Math.max(1, item.moveState.dur || 1), 0, 1);
        delete item.moveState.start;
        delete item.moveState.lastRepath;
      }
      if (Number.isFinite(item.start) && Number.isFinite(item.dur)) {
        item.syncProgress = clamp((now - item.start) / Math.max(1, item.dur), 0, 1);
        delete item.start;
      } else if (Number.isFinite(item.start) && item.cid != null) {
        item.syncAge = Math.max(0, now - item.start);
        delete item.start;
      }
      return item;
    });
  }

  function hydrateSyncEntities(items) {
    const now = performance.now();
    return items.map((source) => {
      const item = source;
      if (item.moveState && Number.isFinite(item.moveState.syncProgress)) {
        item.moveState.start = now - item.moveState.syncProgress * Math.max(1, item.moveState.dur || 1);
        item.moveState.lastRepath = now;
        delete item.moveState.syncProgress;
      }
      if (Number.isFinite(item.syncProgress) && Number.isFinite(item.dur)) {
        item.start = now - item.syncProgress * Math.max(1, item.dur);
        delete item.syncProgress;
      } else if (Number.isFinite(item.syncAge)) {
        item.start = now - item.syncAge;
        delete item.syncAge;
      }
      return item;
    });
  }

  function playerSyncSnapshot() {
    if (!S.player || S.phase !== 'play') return null;
    const cid = S.player;
    const own = (items) => serializeSyncEntities(items.filter((item) => item && item.cid === cid));
    const nationData = nation(cid);
    return {
      id: S.myId,
      cid,
      sentAt: Date.now(),
      syncSeq: ++S.playerSyncSeq,
      player: {
        res: S.res, rp: S.rp, pp: S.pp, productivity: S.productivity,
        research6: S.research6, research: S.research,
        ppAcc: S.ppAcc, rpAcc: S.rpAcc,
        politicalChoices: S.politicalChoices, choicesRefreshAt: S.choicesRefreshAt,
        passage: [...S.passage], aiPassage: [...S.aiPassage],
      },
      nation: nationData ? {
        id: nationData.id, name: nationData.name, baseName: nationData.baseName,
        cca2: nationData.cca2, color: nationData.color, ideo: nationData.ideo,
        ideoStart: nationData.ideoStart,
      } : null,
      // Send the full ownership index so the host also learns when this player loses
      // a previously captured province (otherwise the old owner can remain stuck).
      provinces: S.provs.map((p) => ({
        pid: p.pid, owner: p.owner, annexed: p.annexed, takenFrom: p.takenFrom,
      })),
      pairRel: [...S.pairRel].filter(([key]) => key.split('|').includes(cid)),
      entities: {
        cities: own(S.cities), factories: own(S.factories), universities: own(S.universities),
        docks: own(S.docks), airbases: own(S.airbases), armies: own(S.armies),
        ships: own(S.ships), planes: own(S.planes), nukes: own(S.nukes),
        missiles: own(S.missiles), blasts: own(S.blasts),
      },
      seq: S.seq,
    };
  }

  function applyRemotePlayerState(payload) {
    // A room member may only publish state for the nation assigned to their presence ID.
    if (!S.isHost || !payload || !S.playerAssignments ||
        S.playerAssignments[payload.id] !== payload.cid || !payload.entities) return;
    const lastSeq = S.remotePlayerSyncSeq[payload.id] || 0;
    const incomingSeq = Number(payload.syncSeq) || 0;
    if (!incomingSeq || incomingSeq <= lastSeq) return;
    S.remotePlayerSyncSeq[payload.id] = incomingSeq;
    const cid = payload.cid;
    S.remotePlayers = S.remotePlayers || {};
    S.remotePlayers[cid] = { ...(payload.player || {}), passage: payload.player?.passage || [], aiPassage: payload.player?.aiPassage || [] };
    if (payload.nation) {
      const n = nation(cid);
      if (n) {
        Object.assign(n, payload.nation);
        if (n.baseEl) {
          n.baseEl.setAttribute('fill', n.color);
          n.baseEl.setAttribute('stroke', n.color);
        }
      }
    }
    let territoryChanged = false;
    for (const data of payload.provinces || []) {
      const p = S.byId.get(data.pid);
      if (!p || !nation(data.owner)) continue;
      // Only the nation that currently owns a province may submit a change
      // away from that ownership. This permits legitimate local actions such
      // as rebellion, cession and annexation, while stale packets cannot
      // reclaim land already captured by another nation.
      if (p.owner !== cid) continue;
      const nextOwner = data.owner;
      const nextAnnexed = !!data.annexed;
      const nextTakenFrom = data.takenFrom || null;
      if (p.owner === nextOwner && p.annexed === nextAnnexed && p.takenFrom === nextTakenFrom) continue;
      p.owner = nextOwner;
      p.annexed = nextAnnexed;
      p.takenFrom = nextTakenFrom;
      if (p.annexed) syncBuildingsInProvince(p, true);
      paintOwner(p);
      territoryChanged = true;
    }
    for (const [key, value] of payload.pairRel || []) S.pairRel.set(key, value);
    for (const [name, incoming] of Object.entries(payload.entities)) {
      if (!Array.isArray(S[name]) || !Array.isArray(incoming)) continue;
      const currentById = new Map(S[name].map((item) => [item.id, item]));
      const accepted = [];
      for (const source of incoming) {
        if (!source || source.cid !== cid) continue;
        if (S.hostDeadEntities.has(source.id)) continue;
        const existing = currentById.get(source.id);
        let next = source;
        if (existing && S.hostCombatAuthority.has(source.id)) {
          // Clients may continue to submit movement/orders, but combat health,
          // cargo losses and battle links are exclusively host-authoritative.
          if (name === 'armies') {
            next = {
              ...source,
              inf: existing.inf,
              battling: !!existing.battling,
              battleWith: existing.battleWith || null,
              battleKind: existing.battleKind || null,
            };
          } else if (name === 'ships') {
            next = {
              ...source,
              cargo: existing.cargo ? { ...existing.cargo } : source.cargo,
              battling: !!existing.battling,
              battleWith: existing.battleWith || null,
              battleKind: existing.battleKind || null,
            };
          } else if (name === 'planes') {
            next = {
              ...source,
              hp: existing.hp,
              battling: !!existing.battling,
              battleWith: existing.battleWith || null,
              battleKind: existing.battleKind || null,
            };
          }
        }
        accepted.push(next);
      }
      S[name] = S[name].filter((item) => item.cid !== cid).concat(hydrateSyncEntities(accepted));
    }
    paint();
    rebuildBorders();
    if (territoryChanged) rebuildOutlines();
    recomputeNeighbours();
    renderAssets();
    renderHUD();
    renderRail();
    // Immediately distribute accepted ownership changes to every room member.
    if (territoryChanged) broadcastState();
  }

  function applyRemoteCommand(payload) {
    // Legacy command messages are retained for compatibility with existing clients.
    if (payload.action === 'selectNation' && payload.cid) {
      pushLog(`Player selected nation ${payload.cid}`, 'turn');
    }
  }

  function applyRemoteState(payload) {
    if (!payload || payload.phase !== 'play' || !payload.world) return;
    const incomingSeq = Number(payload.world.syncSeq) || 0;
    if (!incomingSeq || incomingSeq <= S.lastWorldSyncSeq) return;
    S.lastWorldSyncSeq = incomingSeq;
    const world = payload.world;
    if (Array.isArray(world.provinces)) {
      for (const data of world.provinces) {
        const p = S.byId.get(data.pid);
        if (!p) continue;
        p.owner = data.owner;
        p.annexed = !!data.annexed;
        p.takenFrom = data.takenFrom || null;
      }
    }
    if (Array.isArray(world.nations)) {
      for (const data of world.nations) {
        const n = nation(data.id);
        if (!n) continue;
        Object.assign(n, data);
        if (n.baseEl) {
          n.baseEl.setAttribute('fill', n.color);
          n.baseEl.setAttribute('stroke', n.color);
        }
      }
    }
    for (const name of ['cities','factories','universities','docks','airbases','armies','ships','planes','nukes','missiles','blasts']) {
      if (Array.isArray(world[name])) S[name] = hydrateSyncEntities(world[name]);
    }
    if (Array.isArray(world.pairRel)) S.pairRel = new Map(world.pairRel);
    if (Array.isArray(world.ai)) S.ai = new Map(world.ai);
    if (Array.isArray(world.passage)) S.passage = new Set(world.passage);
    if (Array.isArray(world.aiPassage)) S.aiPassage = new Set(world.aiPassage);
    S.remotePlayers = world.remotePlayers || {};
    S.phase = 'play';
    paint();
    rebuildBorders();
    recomputeNeighbours();
    renderAssets();
    renderHUD();
    renderArmies();
    renderShips();
    renderPlanes();
    renderRail();
    renderAlerts();
  }

  function broadcastState() {
    if (!S.multiplayer || !S.isHost || !roomChannel || S.phase !== 'play') return;
    const nationData = (n) => ({
      id: n.id, name: n.name, baseName: n.baseName, cca2: n.cca2,
      color: n.color, ideo: n.ideo, ideoStart: n.ideoStart,
    });
    // Publish the host's own nation through the same shared player-state
    // structure used for remote players, so every client receives every
    // human player's economy, research, productivity and passage permissions.
    const sharedPlayers = { ...(S.remotePlayers || {}) };
    if (S.player) {
      sharedPlayers[S.player] = {
        res: S.res, rp: S.rp, pp: S.pp, productivity: S.productivity,
        research6: S.research6, research: { ...S.research },
        ppAcc: S.ppAcc, rpAcc: S.rpAcc,
        politicalChoices: S.politicalChoices,
        choicesRefreshAt: S.choicesRefreshAt,
        passage: [...S.passage], aiPassage: [...S.aiPassage],
      };
    }
    roomChannel.send({
      type: 'broadcast',
      event: 'state',
      payload: {
        phase: 'play',
        world: {
          provinces: S.provs.map((p) => ({ pid: p.pid, owner: p.owner, annexed: p.annexed, takenFrom: p.takenFrom })),
          nations: [...S.nations.values()].map(nationData),
          cities: serializeSyncEntities(S.cities), factories: serializeSyncEntities(S.factories),
          universities: serializeSyncEntities(S.universities), docks: serializeSyncEntities(S.docks),
          airbases: serializeSyncEntities(S.airbases), armies: serializeSyncEntities(S.armies),
          ships: serializeSyncEntities(S.ships), planes: serializeSyncEntities(S.planes),
          nukes: serializeSyncEntities(S.nukes), missiles: serializeSyncEntities(S.missiles),
          blasts: serializeSyncEntities(S.blasts),
          pairRel: [...S.pairRel], ai: [...S.ai], passage: [...S.passage],
          aiPassage: [...S.aiPassage], remotePlayers: sharedPlayers, seq: S.seq,
          syncSeq: ++S.worldSyncSeq,
        },
      },
    });
  }

  function publishPlayerState() {
    if (!S.multiplayer || S.isHost || !roomChannel || S.phase !== 'play') return;
    const payload = playerSyncSnapshot();
    if (payload) roomChannel.send({ type: 'broadcast', event: 'playerState', payload });
  }

  /* ---------------- Accounts (PFP, Bio, Saved Maps) & Custom Maps ---------------- */
  const LOCAL_MAPS_KEY = 'aow_local_community_maps_v1';
  const ACCOUNTS_KEY = 'aow_accounts_v1';
  const ACTIVE_ACCOUNT_KEY = 'aow_active_account_id_v1';
  const ACCOUNT_MAPS_KEY = 'aow_account_maps_v1';
  const COMMUNITY_SQL_SNIPPET = `create table if not exists public.community_maps (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  author text not null default 'Player',
  country_count integer not null default 0,
  data jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.community_maps enable row level security;
create policy "Public read community_maps" on public.community_maps for select using (true);
create policy "Public insert community_maps" on public.community_maps for insert with check (true);`;

  const PFP_PRESETS = [
    { label: 'Gold Crown', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#132528"/><path d="M12 44 L16 22 L27 32 L32 18 L37 32 L48 22 L52 44 Z" fill="#d8a648"/><rect x="13" y="46" width="38" height="5" rx="2" fill="#d8a648"/></svg>' },
    { label: 'Red Star', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#5e1312"/><polygon points="32,12 37.8,25.4 52.2,26.6 41.3,36 44.6,50 32,42.6 19.4,50 22.7,36 11.8,26.6 26.2,25.4" fill="#f5cf5b"/></svg>' },
    { label: 'Imperial Eagle', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#181c22"/><path d="M32 13 L37 22 L50 18 L42 29 L50 38 L37 34 L32 49 L27 34 L14 38 L22 29 L14 18 L27 22 Z" fill="#d8a648"/></svg>' },
    { label: 'Naval Anchor', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#10273f"/><circle cx="32" cy="18" r="5" fill="none" stroke="#ece5d5" stroke-width="3.5"/><path d="M32 23 V48 M21 29 H43 M18 39 C18 47 25 51 32 51 C39 51 46 47 46 39" fill="none" stroke="#ece5d5" stroke-width="3.8" stroke-linecap="round"/></svg>' },
    { label: 'Shield Crest', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#1c3a2f"/><path d="M17 14 H47 V32 C47 43 32 51 32 51 C32 51 17 43 17 32 Z" fill="#ece5d5"/><path d="M32 17 V47 M20 31 H44" stroke="#1c3a2f" stroke-width="4"/></svg>' },
    { label: 'Compass Rose', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#0d1e1f"/><polygon points="32,10 37,27 54,32 37,37 32,54 27,37 10,32 27,27" fill="#d8a648"/><circle cx="32" cy="32" r="5" fill="#0d1e1f"/></svg>' },
  ].map((p) => ({ label: p.label, url: `data:image/svg+xml,${encodeURIComponent(p.svg)}` }));

  let currentAccount = null;

  const accountInitials = (name) => {
    const clean = String(name || 'A').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    return (parts.length >= 2 ? (parts[0][0] + parts[1][0]) : clean.slice(0, 2)).toUpperCase() || 'A';
  };

  function avatarInnerHtml(acctOrProfile, fallbackName = 'Player') {
    const pfp = acctOrProfile?.pfp || '';
    const nm = acctOrProfile?.username || acctOrProfile?.name || fallbackName;
    if (pfp) return `<img src="${esc(pfp)}" alt="" />`;
    return `<span>${esc(accountInitials(nm))}</span>`;
  }

  function hashSecret(pw) {
    let h1 = 2166136261;
    let h2 = 0x9e3779b9;
    const s = `aow_salt_v1:${String(pw || '')}`;
    for (let i = 0; i < s.length; i++) {
      h1 ^= s.charCodeAt(i);
      h1 = Math.imul(h1, 16777619);
      h2 ^= s.charCodeAt(i) + i;
      h2 = Math.imul(h2, 2246822519);
    }
    return `${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}`;
  }

  function readAccountsStore() {
    try {
      const raw = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  }

  function writeAccountsStore(store) {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(store));
  }

  function readAllSavedMaps() {
    try {
      const raw = JSON.parse(localStorage.getItem(ACCOUNT_MAPS_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  function writeAllSavedMaps(list) {
    localStorage.setItem(ACCOUNT_MAPS_KEY, JSON.stringify(list));
  }

  function getAccountSavedMaps(ownerId = currentAccount?.id) {
    if (!ownerId) return [];
    return readAllSavedMaps().filter((m) => m.ownerId === ownerId);
  }

  function saveMapRecordForAccount(record) {
    const all = readAllSavedMaps().filter((m) => m.id !== record.id);
    all.unshift(record);
    writeAllSavedMaps(all.slice(0, 60));
  }

  function deleteAccountSavedMap(mapId) {
    if (!currentAccount) return;
    const next = readAllSavedMaps().filter((m) => !(m.id === mapId && m.ownerId === currentAccount.id));
    writeAllSavedMaps(next);
  }

  function signOutCurrentAccount() {
    setActiveAccount(null);
    if (supabase?.auth) {
      supabase.auth.signOut().catch(() => {});
    }
    toast('Signed out', 'ok');
  }

  function renderAccountChrome() {
    const bar = $('#menuAccountBar');
    if (bar) {
      if (currentAccount) {
        bar.innerHTML = `
          <div class="menu-account-left">
            <div class="acct-avatar">${avatarInnerHtml(currentAccount)}</div>
            <div class="acct-meta">
              <strong>${esc(currentAccount.username)}</strong>
              <p class="acct-bio-preview">${esc(currentAccount.bio || 'No bio set yet — click Profile to edit')}</p>
            </div>
          </div>
          <div class="menu-account-actions">
            <button type="button" class="btn btn-sm btn-ghost" id="btnMenuAccount">Profile</button>
            <button type="button" class="btn btn-sm btn-danger" id="btnMenuSignOut">Sign Out</button>
          </div>`;
        $('#btnMenuAccount', bar)?.addEventListener('click', () => openAccountModal({ initialTab: 'profile' }));
        $('#btnMenuSignOut', bar)?.addEventListener('click', () => signOutCurrentAccount());
      } else {
        bar.innerHTML = `
          <div class="menu-account-left">
            <div class="acct-avatar"><span>?</span></div>
            <div class="acct-meta">
              <strong>Not signed in</strong>
              <p class="acct-bio-preview">Set PFP, Bio &amp; save your maps</p>
            </div>
          </div>
          <div class="menu-account-actions">
            <button type="button" class="btn btn-sm btn-primary" id="btnMenuSignIn">Sign In</button>
            <button type="button" class="btn btn-sm btn-ghost" id="btnMenuCreateAcct">Create Account</button>
          </div>`;
        $('#btnMenuSignIn', bar)?.addEventListener('click', () => openAccountModal({ authMode: 'signin' }));
        $('#btnMenuCreateAcct', bar)?.addEventListener('click', () => openAccountModal({ authMode: 'signup' }));
      }
    }

    for (const id of ['#edAccountBtn', '#commAccountBtn']) {
      const btn = $(id);
      if (!btn) continue;
      if (currentAccount) {
        btn.innerHTML = `<span class="acct-avatar-sm">${avatarInnerHtml(currentAccount)}</span><span>${esc(currentAccount.username)}</span>`;
      } else {
        btn.innerHTML = `<span class="acct-avatar-sm"><span>?</span></span><span>Account</span>`;
      }
    }

    const authorIn = $('#edAuthorName');
    if (authorIn && currentAccount && (!authorIn.value || authorIn.value === 'Player')) {
      authorIn.value = currentAccount.username;
      if (S.customMapMeta) S.customMapMeta.author = currentAccount.username;
    }
  }

  function setActiveAccount(acct) {
    currentAccount = acct ? { ...acct } : null;
    if (acct) {
      const store = readAccountsStore();
      store[acct.id] = { ...acct };
      writeAccountsStore(store);
      localStorage.setItem(ACTIVE_ACCOUNT_KEY, acct.id);
    } else {
      localStorage.removeItem(ACTIVE_ACCOUNT_KEY);
    }
    renderAccountChrome();
    if (typeof refreshReplayMenuUI === 'function') refreshReplayMenuUI();
  }

  async function loadAccountSession() {
    const activeId = localStorage.getItem(ACTIVE_ACCOUNT_KEY);
    const store = readAccountsStore();
    if (activeId && store[activeId]) {
      currentAccount = { ...store[activeId] };
    }
    renderAccountChrome();

    if (supabase?.auth) {
      try {
        const { data } = await supabase.auth.getSession();
        const user = data?.session?.user;
        if (user) {
          const md = user.user_metadata || {};
          const existing = store[user.id] || {};
          const merged = {
            id: user.id,
            username: md.username || existing.username || (user.email || '').split('@')[0] || 'Commander',
            email: user.email || existing.email || '',
            passHash: existing.passHash || '',
            pfp: md.pfp != null ? md.pfp : (existing.pfp || ''),
            bio: md.bio != null ? md.bio : (existing.bio || ''),
            createdAt: existing.createdAt || user.created_at || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          setActiveAccount(merged);
        }
      } catch {
        // stay on local session seamlessly
      }
    }
  }

  async function registerAccount({ username, password, bio = '' }) {
    const cleanName = String(username || '').trim();
    if (cleanName.length < 2) throw new Error('Username must be at least 2 characters.');
    if (String(password || '').length < 4) throw new Error('Password must be at least 4 characters.');

    const store = readAccountsStore();
    const dup = Object.values(store).find((a) => a.username.toLowerCase() === cleanName.toLowerCase());
    if (dup) throw new Error('An account with that username already exists.');

    let acctId = `acct_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    let email = cleanName.includes('@') ? cleanName : `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '.') || 'user'}@users.atlasofwar.local`;

    if (supabase?.auth && cleanName.includes('@')) {
      try {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { username: cleanName.split('@')[0], bio, pfp: '' } },
        });
        if (!error && data?.user?.id) acctId = data.user.id;
      } catch {
        // non-blocking fallback to local vault
      }
    }

    const acct = {
      id: acctId,
      username: cleanName.includes('@') ? cleanName.split('@')[0] : cleanName,
      email,
      passHash: hashSecret(password),
      pfp: '',
      bio: String(bio || '').trim().slice(0, 240),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setActiveAccount(acct);
    return acct;
  }

  async function loginAccount({ username, password }) {
    const cleanName = String(username || '').trim();
    const pw = String(password || '');
    if (!cleanName || !pw) throw new Error('Enter both username and password.');

    const store = readAccountsStore();
    const found = Object.values(store).find(
      (a) => a.username.toLowerCase() === cleanName.toLowerCase() || (a.email && a.email.toLowerCase() === cleanName.toLowerCase())
    );
    if (found) {
      if (found.passHash && found.passHash !== hashSecret(pw)) {
        throw new Error('Incorrect password.');
      }
      setActiveAccount(found);
      return found;
    }

    if (supabase?.auth && cleanName.includes('@')) {
      const { data, error } = await supabase.auth.signInWithPassword({ email: cleanName, password: pw });
      if (error || !data?.user) throw new Error(error?.message || 'Account not found.');
      const md = data.user.user_metadata || {};
      const acct = {
        id: data.user.id,
        username: md.username || cleanName.split('@')[0],
        email: cleanName,
        passHash: hashSecret(pw),
        pfp: md.pfp || '',
        bio: md.bio || '',
        createdAt: data.user.created_at || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setActiveAccount(acct);
      return acct;
    }
    throw new Error('No account found with that username.');
  }

  async function updateAccountProfile({ username, bio, pfp }) {
    if (!currentAccount) throw new Error('Not signed in.');
    const cleanName = String(username || '').trim();
    if (cleanName.length < 2) throw new Error('Username must be at least 2 characters.');

    const updated = {
      ...currentAccount,
      username: cleanName,
      bio: String(bio || '').trim().slice(0, 240),
      pfp: pfp != null ? pfp : (currentAccount.pfp || ''),
      updatedAt: new Date().toISOString(),
    };
    setActiveAccount(updated);

    if (supabase?.auth) {
      try {
        await supabase.auth.updateUser({
          data: { username: updated.username, bio: updated.bio, pfp: updated.pfp },
        });
      } catch {
        // keep local update active
      }
    }
    return updated;
  }

  function processPfpUpload(file, cb) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 144;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        cb(canvas.toDataURL('image/png'));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  function openAuthorProfileModal(profile) {
    if (!profile) return;
    const card = el('div', 'modal-inner account-modal');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Creator Profile</p><h3>${esc(profile.username || 'Player')}</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <div class="acct-profile-head">
        <div class="acct-avatar-lg">${avatarInnerHtml(profile)}</div>
        <div class="acct-pfp-controls">
          <strong style="font-size:15px;color:var(--paper);">${esc(profile.username || 'Player')}</strong>
          <p style="font-size:12.5px;color:var(--paper-dim);white-space:pre-wrap;line-height:1.5;">${esc(profile.bio || 'No bio added yet.')}</p>
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;">
        <button type="button" class="btn btn-ghost" data-close>Close</button>
      </div>`;
    openModal(card);
  }

  function openAccountModal(opts = {}) {
    let tab = currentAccount ? (opts.initialTab || 'profile') : 'auth';
    let authMode = opts.authMode || 'signin';
    let draftPfp = currentAccount?.pfp || '';

    const card = el('div', 'modal-inner account-modal');
    openModal(card);

    const renderSavedMapsList = (hostEl) => {
      const maps = getAccountSavedMaps();
      if (!maps.length) {
        hostEl.innerHTML = `<p class="empty" style="margin:8px 0;">No maps saved to your account yet. Open Map Editor and click <b>Save</b>!</p>`;
        return;
      }
      hostEl.innerHTML = '';
      for (const m of maps) {
        const row = el('div', 'acct-saved-row');
        const when = m.updatedAt ? new Date(m.updatedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
        row.innerHTML = `
          <div class="acct-saved-meta">
            <strong>${esc(m.name)}</strong>
            <span>${m.countryCount || 0} countries${when ? ` · Saved ${when}` : ''}</span>
          </div>
          <div class="acct-saved-acts">
            <button type="button" class="btn btn-sm btn-primary" data-sm-edit>Edit</button>
            <button type="button" class="btn btn-sm btn-ghost" data-sm-dl>Download</button>
            <button type="button" class="btn btn-sm btn-ghost" data-sm-play>Play</button>
            <button type="button" class="btn btn-sm btn-danger" data-sm-del>Delete</button>
          </div>`;
        $('[data-sm-edit]', row).addEventListener('click', () => {
          try {
            applyCustomMap(m.data);
            S.customMapMeta.savedId = m.id;
            closeModal();
            openMapEditor(true);
            toast(`Loaded "${m.name}" from account`, 'ok');
          } catch (err) { toast(err.message, 'warn'); }
        });
        $('[data-sm-dl]', row).addEventListener('click', () => downloadMapPayload(m.data));
        $('[data-sm-play]', row).addEventListener('click', () => {
          closeModal();
          launchCustomMapSingleplayer(m.data);
        });
        $('[data-sm-del]', row).addEventListener('click', () => {
          deleteAccountSavedMap(m.id);
          if (S.customMapMeta?.savedId === m.id) delete S.customMapMeta.savedId;
          renderSavedMapsList(hostEl);
          toast(`Deleted "${m.name}"`, 'warn');
        });
        hostEl.appendChild(row);
      }
    };

    const bindCloseBtns = () => {
      card.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeModal));
    };

    const renderBody = () => {
      if (!currentAccount) {
        card.innerHTML = `
          <header class="modal-head">
            <div><p class="eyebrow">Atlas of War Account</p><h3>${authMode === 'signin' ? 'Sign In' : 'Create Account'}</h3></div>
            <button class="modal-x" data-close>×</button>
          </header>
          ${opts.reason ? `<p style="font-size:12px;color:var(--gold);margin-bottom:10px;">${esc(opts.reason)}</p>` : ''}
          <div class="acct-tabs">
            <button type="button" class="fe-tab${authMode === 'signin' ? ' active' : ''}" data-auth-mode="signin">Sign In</button>
            <button type="button" class="fe-tab${authMode === 'signup' ? ' active' : ''}" data-auth-mode="signup">Create Account</button>
          </div>
          <form class="acct-form" id="acctAuthForm">
            <label>Username (or Email)
              <input id="acctUserIn" type="text" maxlength="48" placeholder="Commander…" required autocomplete="username" />
            </label>
            <label>Password
              <input id="acctPassIn" type="password" maxlength="64" placeholder="At least 4 characters…" required autocomplete="${authMode === 'signin' ? 'current-password' : 'new-password'}" />
            </label>
            ${authMode === 'signup' ? `
              <label>Bio (Optional)
                <textarea id="acctBioIn" maxlength="240" placeholder="Write a short bio about your maps or playstyle…"></textarea>
              </label>` : ''}
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;margin-top:4px;">
              <div>
                ${opts.showDownloadFallback ? `<button type="button" class="btn btn-ghost" id="acctFallbackDl">Download File (.json)</button>` : ''}
              </div>
              <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-ghost" data-close>Cancel</button>
                <button type="submit" class="btn btn-primary">${authMode === 'signin' ? 'Sign In' : 'Create Account'}</button>
              </div>
            </div>
          </form>`;
        card.querySelectorAll('[data-auth-mode]').forEach((b) => {
          b.addEventListener('click', () => {
            authMode = b.dataset.authMode;
            renderBody();
          });
        });
        $('#acctFallbackDl', card)?.addEventListener('click', () => {
          closeModal();
          exportEditorMapFile();
        });
        $('#acctAuthForm', card).addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            const username = $('#acctUserIn', card).value;
            const password = $('#acctPassIn', card).value;
            const bio = $('#acctBioIn', card)?.value || '';
            const acct = authMode === 'signup'
              ? await registerAccount({ username, password, bio })
              : await loginAccount({ username, password });
            draftPfp = acct.pfp || '';
            toast(`Signed in as ${acct.username}`, 'ok');
            if (typeof opts.onAfterLogin === 'function') {
              closeModal();
              opts.onAfterLogin(acct);
              return;
            }
            tab = opts.initialTab || 'profile';
            renderBody();
          } catch (err) {
            toast(err.message || 'Authentication failed', 'warn');
          }
        });
        bindCloseBtns();
        return;
      }

      const replayMeta = getReplayMetaForAccount(currentAccount.id);
      card.innerHTML = `
        <header class="modal-head">
          <div><p class="eyebrow">Account</p><h3>${esc(currentAccount.username)}</h3></div>
          <button class="modal-x" data-close>×</button>
        </header>
        <div class="acct-tabs three">
          <button type="button" class="fe-tab${tab === 'profile' ? ' active' : ''}" data-acct-tab="profile">Profile</button>
          <button type="button" class="fe-tab${tab === 'maps' ? ' active' : ''}" data-acct-tab="maps">Saved Maps (${getAccountSavedMaps().length})</button>
          <button type="button" class="fe-tab${tab === 'replay' ? ' active' : ''}" data-acct-tab="replay">Latest Replay</button>
        </div>
        <div id="acctTabBody"></div>`;

      card.querySelectorAll('[data-acct-tab]').forEach((b) => {
        b.addEventListener('click', () => {
          tab = b.dataset.acctTab;
          renderBody();
        });
      });

      const bodyEl = $('#acctTabBody', card);
      if (tab === 'replay') {
        if (!replayMeta) {
          bodyEl.innerHTML = `
            <div class="acct-replay-card">
              <p class="empty" style="margin:6px 0;">No match replay saved to this account yet. Play a Singleplayer or Multiplayer match and your latest game will save here automatically.</p>
              <div style="display:flex;justify-content:flex-end;">
                <button type="button" class="btn btn-ghost" data-close>Close</button>
              </div>
            </div>`;
          bindCloseBtns();
          return;
        }
        const savedWhen = replayMeta.savedAt ? new Date(replayMeta.savedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
        bodyEl.innerHTML = `
          <div class="acct-replay-card">
            <div class="acct-saved-meta">
              <strong>${esc(replayMeta.playerName || 'Commander')} · ${replayMeta.mode === 'multiplayer' ? 'Multiplayer' : 'Singleplayer'}</strong>
              <span>Saved ${esc(savedWhen)}${replayMeta.customMapName ? ` · Map: ${esc(replayMeta.customMapName)}` : ''}</span>
            </div>
            <dl class="acct-replay-stats">
              <div><dt>Duration</dt><dd>${fmtCountdown(replayMeta.durationSec || 0)}</dd></div>
              <div><dt>Wars &amp; Chapters</dt><dd>${replayMeta.warCount || 0} wars</dd></div>
              <div><dt>Logged Actions</dt><dd>${replayMeta.eventCount || 0}</dd></div>
              <div><dt>Difficulty</dt><dd>${esc(replayMeta.difficulty || 'medium')}</dd></div>
            </dl>
            <p style="font-size:11.5px;color:var(--muted);line-height:1.45;">Only your latest match is kept on your account — starting a new game replaces this replay once play begins.</p>
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-danger" id="acctDeleteReplayBtn">Delete Replay</button>
              <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-ghost" data-close>Close</button>
                <button type="button" class="btn btn-primary" id="acctWatchReplayBtn">Watch Replay</button>
              </div>
            </div>
          </div>`;
        $('#acctWatchReplayBtn', bodyEl).addEventListener('click', async () => {
          closeModal();
          await openLatestReplayForCurrentAccount();
        });
        $('#acctDeleteReplayBtn', bodyEl).addEventListener('click', async () => {
          await deleteReplayForAccount(currentAccount.id);
          toast('Saved replay deleted', 'warn');
          renderBody();
        });
        bindCloseBtns();
        return;
      }
      if (tab === 'maps') {
        const listWrap = el('div', 'acct-saved-list');
        renderSavedMapsList(listWrap);
        bodyEl.appendChild(listWrap);
        const foot = el('div', '');
        foot.style.cssText = 'display:flex;justify-content:space-between;gap:8px;margin-top:12px;padding-top:10px;border-top:1px solid var(--line);';
        foot.innerHTML = `
          <button type="button" class="btn btn-sm btn-ghost" id="acctSaveCurrentNow">Save Current Map Here</button>
          <button type="button" class="btn btn-ghost" data-close>Close</button>`;
        bodyEl.appendChild(foot);
        $('#acctSaveCurrentNow', foot).addEventListener('click', () => {
          saveEditorMapToAccount(false);
          renderSavedMapsList(listWrap);
        });
        bindCloseBtns();
        return;
      }

      bodyEl.innerHTML = `
        <div class="acct-profile-head">
          <div class="acct-avatar-lg" id="acctPfpPreview">${avatarInnerHtml({ ...currentAccount, pfp: draftPfp })}</div>
          <div class="acct-pfp-controls">
            <div class="acct-pfp-actions">
              <label class="btn btn-sm btn-primary" style="cursor:pointer;">
                Upload PFP
                <input id="acctPfpInput" type="file" accept="image/*" hidden />
              </label>
              <button type="button" class="btn btn-sm btn-ghost" id="acctClearPfpBtn">Remove PFP</button>
            </div>
            <div class="acct-pfp-presets">
              ${PFP_PRESETS.map((p, idx) => `<button type="button" class="acct-pfp-preset" data-pfp-preset="${idx}" title="${esc(p.label)}"><img src="${p.url}" alt="" /></button>`).join('')}
            </div>
          </div>
        </div>
        <form class="acct-form" id="acctProfileForm">
          <label>Username
            <input id="acctProfName" type="text" maxlength="32" value="${esc(currentAccount.username)}" required />
          </label>
          <label>Bio
            <textarea id="acctProfBio" maxlength="240" placeholder="Tell others about yourself or the worlds you build…">${esc(currentAccount.bio || '')}</textarea>
          </label>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px;">
            <button type="button" class="btn btn-sm btn-danger" id="acctSignOutBtn">Sign Out</button>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-ghost" data-close>Close</button>
              <button type="submit" class="btn btn-primary">Save Profile</button>
            </div>
          </div>
        </form>`;

      const syncPfpPreview = () => {
        const prev = $('#acctPfpPreview', bodyEl);
        if (prev) prev.innerHTML = avatarInnerHtml({ username: $('#acctProfName', bodyEl)?.value || currentAccount.username, pfp: draftPfp });
      };
      $('#acctPfpInput', bodyEl).addEventListener('change', (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        processPfpUpload(f, (dataUrl) => {
          draftPfp = dataUrl;
          syncPfpPreview();
        });
      });
      $('#acctClearPfpBtn', bodyEl).addEventListener('click', () => {
        draftPfp = '';
        syncPfpPreview();
      });
      bodyEl.querySelectorAll('[data-pfp-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = PFP_PRESETS[Number(btn.dataset.pfpPreset)];
          if (item) {
            draftPfp = item.url;
            syncPfpPreview();
          }
        });
      });
      $('#acctSignOutBtn', bodyEl).addEventListener('click', () => {
        signOutCurrentAccount();
        closeModal();
      });
      $('#acctProfileForm', bodyEl).addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await updateAccountProfile({
            username: $('#acctProfName', bodyEl).value,
            bio: $('#acctProfBio', bodyEl).value,
            pfp: draftPfp,
          });
          toast('Profile updated!', 'ok');
          renderBody();
        } catch (err) {
          toast(err.message || 'Could not update profile', 'warn');
        }
      });
      bindCloseBtns();
    };

    renderBody();
  }

  function openSavedMapsModal() {
    if (!currentAccount) {
      openAccountModal({
        initialTab: 'maps',
        reason: 'Sign in or create an account to view and manage your saved maps.',
      });
      return;
    }
    openAccountModal({ initialTab: 'maps' });
  }

  function downloadMapPayload(payload) {
    const slug = String(payload.name || 'custom-map').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom-map';
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atlas-of-war-${slug}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Downloaded ${a.download}`, 'ok');
  }

  function setEditorMapName(nextName, sourceEl = null) {
    const clean = String(nextName != null ? nextName : '');
    S.customMapMeta = {
      ...(S.customMapMeta || {}),
      name: clean,
    };
    const hudIn = $('#edMapName');
    if (hudIn && sourceEl !== hudIn) hudIn.value = clean;
    const railIn = $('#edRailMapName');
    if (railIn && sourceEl !== railIn) railIn.value = clean;
    if (S.phase === 'editor') {
      const nl = $('#nationLine');
      if (nl) nl.textContent = `Map Editor · ${clean.trim() || 'Custom World'}`;
    }
  }

  async function saveEditorMapToAccount(opts = {}) {
    const { forceNew = false, nameOverride = null } = typeof opts === 'object' && opts ? opts : {};
    if (!currentAccount) {
      openAccountModal({
        authMode: 'signup',
        reason: 'Sign in or create an account to save this map to your account.',
        showDownloadFallback: true,
        onAfterLogin: () => saveEditorMapToAccount({ forceNew, nameOverride }),
      });
      return null;
    }
    if (nameOverride != null) setEditorMapName(nameOverride);
    const payload = serializeCurrentMap(nameOverride, currentAccount.username);
    payload.authorProfile = {
      id: currentAccount.id,
      username: currentAccount.username,
      pfp: currentAccount.pfp || '',
      bio: currentAccount.bio || '',
    };
    const countryCount = payload.nations.filter((n) => payload.provinces.some((p) => p.cid === n.id)).length;
    const nowIso = new Date().toISOString();
    const existingById = !forceNew && S.customMapMeta?.savedId
      ? getAccountSavedMaps().find((m) => m.id === S.customMapMeta.savedId)
      : null;
    const savedId = existingById ? existingById.id : `map_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const record = {
      id: savedId,
      ownerId: currentAccount.id,
      name: payload.name,
      author: currentAccount.username,
      countryCount,
      createdAt: existingById?.createdAt || nowIso,
      updatedAt: nowIso,
      data: payload,
    };
    saveMapRecordForAccount(record);
    S.customMapMeta = {
      ...(S.customMapMeta || {}),
      name: payload.name,
      author: currentAccount.username,
      savedId,
    };
    setEditorMapName(payload.name);
    if ($('#edAuthorName') && (!$('#edAuthorName').value || $('#edAuthorName').value === 'Player')) {
      $('#edAuthorName').value = currentAccount.username;
    }
    if (supabase) {
      try {
        await supabase.from('user_maps').upsert({
          id: savedId,
          user_id: currentAccount.id,
          name: payload.name,
          author: currentAccount.username,
          country_count: countryCount,
          data: payload,
          updated_at: nowIso,
        });
      } catch {
        // local account storage already saved cleanly
      }
    }
    if (S.phase === 'editor') renderRail();
    toast(`Saved "${payload.name}" to ${currentAccount.username}'s account`, 'ok');
    return record;
  }

  function openSaveMapModal() {
    if (!currentAccount) {
      openAccountModal({
        authMode: 'signup',
        reason: 'Sign in or create an account to save this map to your account.',
        showDownloadFallback: true,
        onAfterLogin: () => openSaveMapModal(),
      });
      return;
    }
    const existing = S.customMapMeta?.savedId
      ? getAccountSavedMaps().find((m) => m.id === S.customMapMeta.savedId)
      : null;
    const curName = ($('#edMapName')?.value || S.customMapMeta?.name || 'Custom World').trim() || 'Custom World';
    const card = el('div', 'modal-inner');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Save Map to Account</p><h3>Name &amp; Save Map</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <form class="acct-form" id="saveMapForm">
        <label>Map Name
          <input id="saveMapNameIn" type="text" maxlength="48" value="${esc(curName)}" required />
        </label>
        <p style="font-size:11.5px;color:var(--muted);">Saving as <b>${esc(currentAccount.username)}</b>${existing ? ` · Currently linked to "${esc(existing.name)}"` : ''}.</p>
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;margin-top:6px;">
          <button type="button" class="btn btn-ghost" id="saveModalDlBtn">Download (.json)</button>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-ghost" data-close>Cancel</button>
            ${existing ? `<button type="button" class="btn btn-ghost" id="saveAsNewBtn">Save as New</button>` : ''}
            <button type="submit" class="btn btn-primary">${existing ? 'Save Changes' : 'Save Map'}</button>
          </div>
        </div>
      </form>`;
    openModal(card);
    const nameIn = $('#saveMapNameIn', card);
    setTimeout(() => { nameIn?.focus(); nameIn?.select(); }, 20);
    nameIn?.addEventListener('input', (e) => setEditorMapName(e.target.value));
    $('#saveModalDlBtn', card)?.addEventListener('click', () => {
      setEditorMapName(nameIn.value);
      closeModal();
      exportEditorMapFile();
    });
    $('#saveAsNewBtn', card)?.addEventListener('click', async () => {
      const nm = nameIn.value.trim() || 'Custom World';
      closeModal();
      await saveEditorMapToAccount({ forceNew: true, nameOverride: nm });
    });
    $('#saveMapForm', card)?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nm = nameIn.value.trim() || 'Custom World';
      closeModal();
      await saveEditorMapToAccount({ forceNew: false, nameOverride: nm });
    });
  }

  function colorToHex(col) {
    if (!col) return '#6f9f8c';
    const trimmed = String(col).trim();
    if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed.toLowerCase();
    if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
      return '#' + trimmed.slice(1).split('').map((c) => c + c).join('').toLowerCase();
    }
    const hsl = /^hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*\)$/i.exec(trimmed);
    if (hsl) {
      let h = (+hsl[1] % 360 + 360) % 360;
      const s = +hsl[2] / 100;
      const l = +hsl[3] / 100;
      const c = (1 - Math.abs(2 * l - 1)) * s;
      const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
      const m = l - c / 2;
      let r = 0, g = 0, b = 0;
      if (h < 60) [r, g, b] = [c, x, 0];
      else if (h < 120) [r, g, b] = [x, c, 0];
      else if (h < 180) [r, g, b] = [0, c, x];
      else if (h < 240) [r, g, b] = [0, x, c];
      else if (h < 300) [r, g, b] = [x, 0, c];
      else [r, g, b] = [c, 0, x];
      const hex = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
      return `#${hex(r)}${hex(g)}${hex(b)}`;
    }
    const rgb = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i.exec(trimmed);
    if (rgb) {
      return '#' + [rgb[1], rgb[2], rgb[3]].map((v) => clamp(+v, 0, 255).toString(16).padStart(2, '0')).join('');
    }
    return '#6f9f8c';
  }

  function recomputeCountryNb() {
    const nb = new Map();
    for (const id of S.nations.keys()) nb.set(id, new Set());
    for (const e of S.sharedEdges) {
      if (!e.b || !e.a) continue;
      const a = e.a.cid, b = e.b.cid;
      if (!a || !b || a === b) continue;
      if (!nb.has(a)) nb.set(a, new Set());
      if (!nb.has(b)) nb.set(b, new Set());
      nb.get(a).add(b);
      nb.get(b).add(a);
    }
    S.countryNb = nb;
  }

  function clearPickPreview() {
    S.pick = null;
    const fl = $('#ppFlag');
    const fb = $('#ppFlagFallback');
    if (fl) fl.hidden = true;
    if (fb) { fb.hidden = false; fb.textContent = '?'; }
    if ($('#ppName')) $('#ppName').textContent = 'No nation selected';
    if ($('#ppSub')) $('#ppSub').textContent = 'Click the map or pick from the list';
    if ($('#ppStats')) $('#ppStats').innerHTML = '';
    if ($('#startGame')) $('#startGame').disabled = true;
  }

  function resetToDefaultWorld() {
    const oldBase = new Map();
    for (const n of S.nations.values()) if (n.baseEl) oldBase.set(n.id, n.baseEl);
    S.nations.clear();
    for (const n of window.NATIONS) {
      const ideoStart = ideoOf(n.id);
      const baseEl = oldBase.get(n.id) || baseG?.querySelector(`path[data-cid="${n.id}"]`) || null;
      if (baseEl) {
        baseEl.setAttribute('fill', n.color);
        baseEl.setAttribute('stroke', n.color);
      }
      S.nations.set(n.id, {
        id: n.id,
        name: n.name,
        baseName: n.name,
        cca2: n.cca2 || '',
        color: n.color,
        baseColor: n.color,
        ideoStart,
        ideo: ideoStart,
        capital: n.capital,
        area: n.area,
        baseEl,
      });
    }
    for (const p of S.provs) {
      p.cid = p.origCid;
      p.owner = p.origCid;
      p.name = p.origName || p.name;
      p.capital = !!p.origCapital;
      p.annexed = false;
      p.takenFrom = null;
    }
    S.customMapActive = false;
    S.customMapMeta = { name: 'Atlas of War', author: 'World' };
    S.editorBrushCid = null;
    S.editorEditCid = null;
    S.editorRailMode = 'search';
    ideoCache.clear();
    ideoPending.clear();
    recomputeCountryNb();
    clearPickPreview();
    renderCountryList('');
    paint();
  }

  function serializeCurrentMap(nameOverride = null, authorOverride = null) {
    const mapName = (nameOverride != null ? nameOverride : $('#edMapName')?.value || S.customMapMeta?.name || 'Custom World').trim() || 'Custom World';
    const author = (authorOverride != null ? authorOverride : $('#edAuthorName')?.value || S.customMapMeta?.author || 'Player').trim() || 'Player';
    const nations = [...S.nations.values()].map((n) => ({
      id: n.id,
      name: n.name,
      baseName: n.baseName || n.name,
      cca2: n.cca2 || '',
      color: n.color,
      baseColor: n.baseColor || n.color,
      ideoStart: n.ideoStart || n.ideo || 'nonaligned',
      ideo: n.ideo || n.ideoStart || 'nonaligned',
      capital: n.capital || '',
      area: n.area || 10,
      ...(n.customFlags && Object.keys(n.customFlags).length ? { customFlags: { ...n.customFlags } } : {}),
      ...(n.customFlagSpecs && Object.keys(n.customFlagSpecs).length ? { customFlagSpecs: JSON.parse(JSON.stringify(n.customFlagSpecs)) } : {}),
      ...(n.customSimpleSpecs && Object.keys(n.customSimpleSpecs).length ? { customSimpleSpecs: JSON.parse(JSON.stringify(n.customSimpleSpecs)) } : {}),
      ...(n.customColors && Object.keys(n.customColors).length ? { customColors: { ...n.customColors } } : {}),
      ...(n.customNames && Object.keys(n.customNames).length ? { customNames: { ...n.customNames } } : {}),
    }));
    const provinces = S.provs.map((p) => ({
      pid: p.pid,
      cid: p.cid || '',
      owner: p.cid || '',
      name: p.name,
      capital: !!p.capital,
    }));
    return {
      version: 1,
      name: mapName,
      author,
      createdAt: new Date().toISOString(),
      nations,
      provinces,
    };
  }

  function applyCustomMap(raw, opts = {}) {
    if (!raw || !Array.isArray(raw.nations) || !Array.isArray(raw.provinces)) {
      throw new Error('Invalid map file format.');
    }
    const oldBase = new Map();
    for (const [id, n] of S.nations) if (n.baseEl) oldBase.set(id, n.baseEl);
    S.nations.clear();
    for (const item of raw.nations) {
      const id = String(item.id || '').trim();
      if (!id) continue;
      const baseEl = oldBase.get(id) || baseG?.querySelector(`path[data-cid="${id}"]`) || null;
      const startIdeo = IDEOLOGIES[item.ideoStart || item.ideo] ? (item.ideoStart || item.ideo) : 'nonaligned';
      const customFlags = item.customFlags && typeof item.customFlags === 'object' ? { ...item.customFlags } : undefined;
      const customFlagSpecs = item.customFlagSpecs && typeof item.customFlagSpecs === 'object'
        ? JSON.parse(JSON.stringify(item.customFlagSpecs))
        : undefined;
      const customSimpleSpecs = item.customSimpleSpecs && typeof item.customSimpleSpecs === 'object'
        ? JSON.parse(JSON.stringify(item.customSimpleSpecs))
        : undefined;
      const customColors = item.customColors && typeof item.customColors === 'object' ? { ...item.customColors } : undefined;
      const customNames = item.customNames && typeof item.customNames === 'object' ? { ...item.customNames } : undefined;
      const resolvedCol = (customColors && customColors[startIdeo]) || String(item.color || '#6f9f8c');
      const resolvedName = (customNames && customNames[startIdeo] && String(customNames[startIdeo]).trim()) || String(item.name || id);
      S.nations.set(id, {
        id,
        name: resolvedName,
        baseName: String(item.baseName || resolvedName),
        cca2: item.cca2 ? String(item.cca2) : '',
        color: resolvedCol,
        baseColor: String(item.baseColor || resolvedCol),
        ideoStart: startIdeo,
        ideo: startIdeo,
        capital: item.capital ? String(item.capital) : '',
        area: Number(item.area) || 10,
        baseEl,
        ...(customFlags ? { customFlags } : {}),
        ...(customFlagSpecs ? { customFlagSpecs } : {}),
        ...(customSimpleSpecs ? { customSimpleSpecs } : {}),
        ...(customColors ? { customColors } : {}),
        ...(customNames ? { customNames } : {}),
      });
    }
    const provById = new Map(raw.provinces.map((rp) => [String(rp.pid), rp]));
    for (const p of S.provs) {
      const rp = provById.get(String(p.pid));
      if (rp) {
        const cid = rp.cid && S.nations.has(String(rp.cid)) ? String(rp.cid) : '';
        p.cid = cid;
        p.owner = cid;
        if (rp.name) p.name = String(rp.name);
        p.capital = !!rp.capital;
      } else {
        p.cid = '';
        p.owner = '';
      }
      p.annexed = false;
      p.takenFrom = null;
      resolveBorderRegion(p);
    }
    S.customMapActive = true;
    S.customMapMeta = {
      name: String(raw.name || opts.name || 'Custom World'),
      author: String(raw.author || opts.author || 'Player'),
    };
    if ($('#edMapName')) $('#edMapName').value = S.customMapMeta.name;
    if ($('#edAuthorName')) $('#edAuthorName').value = S.customMapMeta.author;
    S.editorBrushCid = null;
    S.editorEditCid = null;
    S.editorRailMode = 'search';
    ideoCache.clear();
    ideoPending.clear();
    recomputeCountryNb();
    clearPickPreview();
    renderCountryList('');
    paint();
  }

  /* ---------------- Interactive Shape Flag Editor ---------------- */
  const FLAG_W = 120;
  const FLAG_H = 80;
  let flagLayerSeq = 1;
  const newFlagLayerId = () => `fl_${flagLayerSeq++}_${Math.random().toString(36).slice(2, 6)}`;

  const FLAG_SHAPE_DEFS = [
    { type: 'rect', label: 'Rectangle', twoDim: true, defW: 40, defH: 26, icon: '<rect x="3" y="5" width="18" height="14" rx="1"/>' },
    { type: 'circle', label: 'Circle', twoDim: false, defW: 26, defH: 26, icon: '<circle cx="12" cy="12" r="8"/>' },
    { type: 'ring', label: 'Ring', twoDim: false, defW: 28, defH: 28, icon: '<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2.8"/>' },
    { type: 'triangle', label: 'Triangle', twoDim: true, defW: 32, defH: 28, icon: '<polygon points="12,4 21,20 3,20"/>' },
    { type: 'star', label: '5-Star', twoDim: false, defW: 24, defH: 24, icon: '<polygon points="12,3 14.7,9 21,9.5 16.2,13.8 17.6,20 12,16.7 6.4,20 7.8,13.8 3,9.5 9.3,9"/>' },
    { type: 'diamond', label: 'Diamond', twoDim: true, defW: 26, defH: 30, icon: '<polygon points="12,3 20,12 12,21 4,12"/>' },
    { type: 'cross', label: 'Cross', twoDim: true, defW: 32, defH: 32, icon: '<path d="M9,3 h6 v6 h6 v6 h-6 v6 h-6 v-6 h-6 v-6 h6 z"/>' },
    { type: 'stripe-diag', label: 'Diag Band', twoDim: true, defW: 130, defH: 14, icon: '<polygon points="3,19 8,19 21,5 16,5"/>' },
    { type: 'shield', label: 'Shield', twoDim: true, defW: 24, defH: 28, icon: '<path d="M5,4 h14 v7 c0,6 -7,9 -7,9 s-7,-3 -7,-9 z"/>' },
    { type: 'crescent', label: 'Crescent', twoDim: false, defW: 26, defH: 26, icon: '<path d="M14.2,4.4 A8,8 0 1,0 14.2,19.6 A6.8,6.8 0 1,1 14.2,4.4 Z"/>' },
    { type: 'hammer-sickle', label: 'Hammer & Sickle', twoDim: false, defW: 26, defH: 26, icon: '<g transform="translate(12 12) scale(0.82)"><path d="M -4.2 5.2 C 3.8 8.2 10.2 1.8 7.5 -5.8 C 5.8 -10.2 0.2 -11.5 -3.6 -8.8 C 0.8 -9.4 4.8 -6.6 5.4 -2.2 C 6.1 2.6 2.1 5.6 -2.6 4.0 Z"/><path d="M -2.5 3.6 L -7.6 8.7 A 1.35 1.35 0 1 1 -9.5 6.8 L -4.4 1.7 Z"/><path d="M -5.8 -6.0 L 8.8 8.6 L 7.1 10.3 L -7.5 -4.3 Z"/><path d="M -9.8 -2.8 L -4.2 -8.4 L -1.2 -5.4 L -4.6 -2.0 L -7.4 -0.4 Z"/></g>' },
    { type: 'eagle', label: 'Eagle Crest', twoDim: true, defW: 30, defH: 24, icon: '<path d="M12,4 l3,4 7,-2 -4,6 4,5 -7,-2 -3,5 -3,-5 -7,2 4,-5 -4,-6 7,2 z"/>' },
  ];
  const FLAG_SHAPE_BY_TYPE = Object.fromEntries(FLAG_SHAPE_DEFS.map((d) => [d.type, d]));

  const FLAG_TEMPLATES = [
    { id: 'blank', label: 'Blank Field' },
    { id: 'soviet', label: 'Soviet Communist (Hammer & Sickle)' },
    { id: 'h-tricolor', label: 'Horizontal Tricolor' },
    { id: 'v-tricolor', label: 'Vertical Tricolor' },
    { id: 'h-bicolor', label: 'Horizontal Bicolor' },
    { id: 'v-bicolor', label: 'Vertical Bicolor' },
    { id: 'nordic', label: 'Nordic Cross' },
    { id: 'cross', label: 'Centered Cross' },
    { id: 'saltire', label: 'Saltire (Diagonal X)' },
    { id: 'chevron', label: 'Hoist Triangle' },
    { id: 'canton', label: 'Canton & Stripes' },
    { id: 'democratic', label: 'Democratic Crest' },
    { id: 'nationalist', label: 'Nationalist Cross' },
    { id: 'nonaligned', label: 'Non-aligned Crest' },
  ];

  function flagStarPoints(ro, ri) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? ro : ri;
      pts.push(`${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`);
    }
    return pts.join(' ');
  }

  function renderFlagShapeInner(layer) {
    const w = Math.max(2, Number(layer.w) || 20);
    const h = Math.max(2, Number(layer.h) || w);
    const col = esc(layer.color || '#ffffff');
    switch (layer.type) {
      case 'rect':
        return `<rect x="${(-w / 2).toFixed(2)}" y="${(-h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="${col}"/>`;
      case 'circle':
        return `<circle cx="0" cy="0" r="${(w / 2).toFixed(2)}" fill="${col}"/>`;
      case 'ring': {
        const sw = Math.max(1.4, w * 0.16);
        const r = Math.max(1, w / 2 - sw / 2);
        return `<circle cx="0" cy="0" r="${r.toFixed(2)}" fill="none" stroke="${col}" stroke-width="${sw.toFixed(2)}"/>`;
      }
      case 'triangle':
        return `<polygon points="0,${(-h / 2).toFixed(2)} ${(w / 2).toFixed(2)},${(h / 2).toFixed(2)} ${(-w / 2).toFixed(2)},${(h / 2).toFixed(2)}" fill="${col}"/>`;
      case 'star':
        return `<polygon points="${flagStarPoints(w / 2, w * 0.205)}" fill="${col}"/>`;
      case 'diamond':
        return `<polygon points="0,${(-h / 2).toFixed(2)} ${(w / 2).toFixed(2)},0 0,${(h / 2).toFixed(2)} ${(-w / 2).toFixed(2)},0" fill="${col}"/>`;
      case 'cross': {
        const bw = w * 0.3;
        const bh = h * 0.3;
        return `<path d="M${(-bw / 2).toFixed(2)},${(-h / 2).toFixed(2)} h${bw.toFixed(2)} v${((h - bh) / 2).toFixed(2)} h${((w - bw) / 2).toFixed(2)} v${bh.toFixed(2)} h${(-(w - bw) / 2).toFixed(2)} v${((h - bh) / 2).toFixed(2)} h${(-bw).toFixed(2)} v${(-(h - bh) / 2).toFixed(2)} h${(-(w - bw) / 2).toFixed(2)} v${(-bh).toFixed(2)} h${((w - bw) / 2).toFixed(2)} z" fill="${col}"/>`;
      }
      case 'stripe-diag':
        return `<rect x="${(-w / 2).toFixed(2)}" y="${(-h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="${col}"/>`;
      case 'shield':
        return `<path d="M${(-w / 2).toFixed(2)},${(-h / 2).toFixed(2)} h${w.toFixed(2)} v${(h * 0.48).toFixed(2)} c0,${(h * 0.34).toFixed(2)} ${(-w / 2).toFixed(2)},${(h * 0.52).toFixed(2)} ${(-w / 2).toFixed(2)},${(h * 0.52).toFixed(2)} s${(-w / 2).toFixed(2)},${(-h * 0.18).toFixed(2)} ${(-w / 2).toFixed(2)},${(-h * 0.52).toFixed(2)} z" fill="${col}"/>`;
      case 'crescent': {
        const r = w / 2;
        const x1 = (0.25 * r).toFixed(2);
        const y1 = (0.968 * r).toFixed(2);
        const ri = (0.98 * r).toFixed(2);
        return `<path d="M${x1},${-y1} A${r.toFixed(2)},${r.toFixed(2)} 0 1,0 ${x1},${y1} A${ri},${ri} 0 1,1 ${x1},${-y1} Z" fill="${col}"/>`;
      }
      case 'hammer-sickle': {
        const s = (w / 24).toFixed(4);
        return `<g transform="scale(${s})" fill="${col}">
          <path d="M -4.2 5.2 C 3.8 8.2 10.2 1.8 7.5 -5.8 C 5.8 -10.2 0.2 -11.5 -3.6 -8.8 C 0.8 -9.4 4.8 -6.6 5.4 -2.2 C 6.1 2.6 2.1 5.6 -2.6 4.0 Z"/>
          <path d="M -2.5 3.6 L -7.6 8.7 A 1.35 1.35 0 1 1 -9.5 6.8 L -4.4 1.7 Z"/>
          <path d="M -5.8 -6.0 L 8.8 8.6 L 7.1 10.3 L -7.5 -4.3 Z"/>
          <path d="M -9.8 -2.8 L -4.2 -8.4 L -1.2 -5.4 L -4.6 -2.0 L -7.4 -0.4 Z"/>
        </g>`;
      }
      case 'eagle': {
        const sx = (w / 28).toFixed(4);
        const sy = (h / 24).toFixed(4);
        return `<g transform="scale(${sx} ${sy})" fill="${col}"><path d="M0,-12 L4,-6 L14,-9 L8,-1 L14,6 L4,3 L0,11 L-4,3 L-14,6 L-8,-1 L-14,-9 L-4,-6 Z"/></g>`;
      }
      default:
        return '';
    }
  }

  function renderFlagLayerSvg(layer, interactive = false) {
    const x = Number(layer.x ?? 60).toFixed(2);
    const y = Number(layer.y ?? 40).toFixed(2);
    const rot = Number(layer.rot || 0).toFixed(1);
    const attr = interactive ? ` data-fe-layer="${esc(layer.id)}"` : '';
    return `<g${attr} transform="translate(${x} ${y}) rotate(${rot})">${renderFlagShapeInner(layer)}</g>`;
  }

  function buildFlagLayersSvgDataUrl(spec) {
    const bg = `<rect width="${FLAG_W}" height="${FLAG_H}" fill="${esc(spec?.bgColor || '#1d4e89')}"/>`;
    const body = (spec?.layers || []).map((l) => renderFlagLayerSvg(l, false)).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FLAG_W} ${FLAG_H}">${bg}${body}</svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }

  function makeFlagTemplateSpec(tplId, primaryColor = '#1d4e89') {
    const mk = (type, x, y, w, h, color, rot = 0) => ({ id: newFlagLayerId(), type, x, y, w, h, rot, color });
    if (tplId === 'soviet') {
      return {
        bgColor: '#9f1d18',
        layers: [
          mk('hammer-sickle', 24, 24, 21, 21, '#f5cf5b', 0),
          mk('star', 24, 9, 8.5, 8.5, '#f5cf5b', 0),
        ],
      };
    }
    if (tplId === 'h-tricolor') {
      return {
        bgColor: primaryColor,
        layers: [
          mk('rect', 60, 40, 120, 27, '#f4f7fb'),
          mk('rect', 60, 67, 120, 27, '#1d3557'),
        ],
      };
    }
    if (tplId === 'v-tricolor') {
      return {
        bgColor: primaryColor,
        layers: [
          mk('rect', 60, 40, 40, 80, '#f4f7fb'),
          mk('rect', 100, 40, 40, 80, '#a42424'),
        ],
      };
    }
    if (tplId === 'h-bicolor') {
      return {
        bgColor: primaryColor,
        layers: [mk('rect', 60, 60, 120, 40, '#f4f7fb')],
      };
    }
    if (tplId === 'v-bicolor') {
      return {
        bgColor: primaryColor,
        layers: [mk('rect', 90, 40, 60, 80, '#ece5d5')],
      };
    }
    if (tplId === 'nordic') {
      return {
        bgColor: primaryColor,
        layers: [
          mk('rect', 42, 40, 18, 80, '#ffffff'),
          mk('rect', 60, 40, 120, 18, '#ffffff'),
          mk('rect', 42, 40, 11, 80, '#d8a648'),
          mk('rect', 60, 40, 120, 11, '#d8a648'),
        ],
      };
    }
    if (tplId === 'cross') {
      return {
        bgColor: primaryColor,
        layers: [
          mk('rect', 60, 40, 18, 80, '#f4f7fb'),
          mk('rect', 60, 40, 120, 18, '#f4f7fb'),
        ],
      };
    }
    if (tplId === 'saltire') {
      return {
        bgColor: primaryColor,
        layers: [
          mk('stripe-diag', 60, 40, 155, 14, '#ffffff', 33.7),
          mk('stripe-diag', 60, 40, 155, 14, '#ffffff', -33.7),
        ],
      };
    }
    if (tplId === 'chevron') {
      return {
        bgColor: primaryColor,
        layers: [
          mk('rect', 60, 60, 120, 40, '#f4f7fb'),
          mk('triangle', 26, 40, 80, 56, '#d8a648', 90),
        ],
      };
    }
    if (tplId === 'canton') {
      return {
        bgColor: '#f4f7fb',
        layers: [
          mk('rect', 60, 7, 120, 13.5, primaryColor),
          mk('rect', 60, 33.5, 120, 13.5, primaryColor),
          mk('rect', 60, 60, 120, 13.5, primaryColor),
          mk('rect', 28, 23, 56, 46, '#1b3b6f'),
          mk('star', 28, 23, 18, 18, '#ffffff'),
        ],
      };
    }
    if (tplId === 'democratic') {
      return {
        bgColor: '#1d4e89',
        layers: [
          mk('rect', 60, 40, 120, 27, '#f4f7fb'),
          mk('rect', 60, 67, 120, 27, '#2a6f97'),
          mk('ring', 60, 40, 24, 24, '#1d4e89'),
          mk('star', 60, 40, 14, 14, '#1d4e89'),
        ],
      };
    }
    if (tplId === 'nationalist') {
      return {
        bgColor: '#1a1d22',
        layers: [
          mk('rect', 60, 40, 18, 80, '#7c2019'),
          mk('rect', 60, 40, 120, 18, '#7c2019'),
          mk('rect', 60, 40, 11, 80, '#d8a648'),
          mk('rect', 60, 40, 120, 11, '#d8a648'),
          mk('diamond', 60, 40, 24, 28, '#f4e4b8'),
        ],
      };
    }
    if (tplId === 'nonaligned') {
      return {
        bgColor: primaryColor || '#235946',
        layers: [
          mk('rect', 90, 40, 60, 80, '#ece5d5'),
          mk('circle', 60, 40, 24, 24, '#d8a648'),
        ],
      };
    }
    return { bgColor: primaryColor || '#1d4e89', layers: [] };
  }

  function defaultSpecForIdeology(n, ideo) {
    const baseHex = colorToHex(n?.color || '#336688');
    if (ideo === 'communist') return makeFlagTemplateSpec('soviet', '#9f1d18');
    if (ideo === 'nationalist') return makeFlagTemplateSpec('nationalist', baseHex);
    if (ideo === 'democratic') return makeFlagTemplateSpec('democratic', baseHex);
    return makeFlagTemplateSpec('nonaligned', baseHex);
  }

  /* ---------------- Simple (Classic) Flag Helpers ---------------- */
  const FLAG_SIMPLE_LAYOUTS = [
    { id: 'h-tricolor', label: 'Horizontal Tricolor' },
    { id: 'v-tricolor', label: 'Vertical Tricolor' },
    { id: 'h-bicolor', label: 'Horizontal Bicolor' },
    { id: 'v-bicolor', label: 'Vertical Bicolor' },
    { id: 'nordic', label: 'Nordic Cross' },
    { id: 'cross', label: 'Centered Cross' },
    { id: 'saltire', label: 'Saltire (Diagonal X)' },
    { id: 'canton', label: 'Canton & Stripes' },
    { id: 'chevron', label: 'Hoist Triangle' },
    { id: 'diagonal', label: 'Diagonal Sash' },
    { id: 'solid', label: 'Solid Field' },
  ];

  const FLAG_SIMPLE_EMBLEMS = [
    { id: 'none', label: 'None' },
    { id: 'star', label: '5-Point Star' },
    { id: 'circle', label: 'Sun / Disc' },
    { id: 'ringstar', label: 'Ring & Star' },
    { id: 'diamond', label: 'Diamond Crest' },
    { id: 'shield', label: 'State Shield' },
    { id: 'crescent', label: 'Crescent & Star' },
    { id: 'hammer-sickle', label: 'Hammer & Sickle' },
    { id: 'eagle', label: 'Winged Emblem' },
  ];

  const IDEO_SIMPLE_FLAG_PRESETS = {
    democratic: { layout: 'h-tricolor', c1: '#1d4e89', c2: '#f4f7fb', c3: '#2a6f97', emblem: 'ringstar', ec: '#f4f7fb', pos: 'center' },
    communist: { layout: 'solid', c1: '#9f1d18', c2: '#d8a648', c3: '#74110e', emblem: 'hammer-sickle', ec: '#f5cf5b', pos: 'canton' },
    nationalist: { layout: 'cross', c1: '#1a1d22', c2: '#d8a648', c3: '#7c2019', emblem: 'diamond', ec: '#f4e4b8', pos: 'center' },
    nonaligned: { layout: 'v-bicolor', c1: '#235946', c2: '#ece5d5', c3: '#d8a648', emblem: 'circle', ec: '#d8a648', pos: 'center' },
  };

  function defaultSimpleSpecForIdeology(n, ideo) {
    const def = IDEO_SIMPLE_FLAG_PRESETS[ideo] || IDEO_SIMPLE_FLAG_PRESETS.nonaligned;
    return {
      ...def,
      c1: ideo === (n?.ideoStart || n?.ideo) ? colorToHex(n?.color || def.c1) : def.c1,
    };
  }

  function buildSimpleFlagSvgDataUrl(spec) {
    const W = FLAG_W;
    const H = FLAG_H;
    const { layout, c1, c2, c3, emblem, ec, pos } = spec;
    let bg = `<rect width="${W}" height="${H}" fill="${esc(c1)}"/>`;
    if (layout === 'h-tricolor') {
      bg = `<rect width="${W}" height="${(H / 3).toFixed(1)}" y="0" fill="${esc(c1)}"/>
        <rect width="${W}" height="${(H / 3).toFixed(1)}" y="${(H / 3).toFixed(1)}" fill="${esc(c2)}"/>
        <rect width="${W}" height="${(H / 3 + 0.5).toFixed(1)}" y="${((H * 2) / 3).toFixed(1)}" fill="${esc(c3)}"/>`;
    } else if (layout === 'v-tricolor') {
      bg = `<rect width="${(W / 3).toFixed(1)}" height="${H}" x="0" fill="${esc(c1)}"/>
        <rect width="${(W / 3).toFixed(1)}" height="${H}" x="${(W / 3).toFixed(1)}" fill="${esc(c2)}"/>
        <rect width="${(W / 3 + 0.5).toFixed(1)}" height="${H}" x="${((W * 2) / 3).toFixed(1)}" fill="${esc(c3)}"/>`;
    } else if (layout === 'h-bicolor') {
      bg = `<rect width="${W}" height="40" y="0" fill="${esc(c1)}"/><rect width="${W}" height="40" y="40" fill="${esc(c2)}"/>`;
    } else if (layout === 'v-bicolor') {
      bg = `<rect width="60" height="${H}" x="0" fill="${esc(c1)}"/><rect width="60" height="${H}" x="60" fill="${esc(c2)}"/>`;
    } else if (layout === 'nordic') {
      bg = `<rect width="${W}" height="${H}" fill="${esc(c1)}"/>
        <rect x="33" y="0" width="18" height="${H}" fill="${esc(c3)}"/><rect x="0" y="31" width="${W}" height="18" fill="${esc(c3)}"/>
        <rect x="36" y="0" width="12" height="${H}" fill="${esc(c2)}"/><rect x="0" y="34" width="${W}" height="12" fill="${esc(c2)}"/>`;
    } else if (layout === 'cross') {
      bg = `<rect width="${W}" height="${H}" fill="${esc(c1)}"/>
        <rect x="51" y="0" width="18" height="${H}" fill="${esc(c3)}"/><rect x="0" y="31" width="${W}" height="18" fill="${esc(c3)}"/>
        <rect x="54" y="0" width="12" height="${H}" fill="${esc(c2)}"/><rect x="0" y="34" width="${W}" height="12" fill="${esc(c2)}"/>`;
    } else if (layout === 'saltire') {
      bg = `<rect width="${W}" height="${H}" fill="${esc(c1)}"/>
        <line x1="0" y1="0" x2="${W}" y2="${H}" stroke="${esc(c3)}" stroke-width="18"/>
        <line x1="${W}" y1="0" x2="0" y2="${H}" stroke="${esc(c3)}" stroke-width="18"/>
        <line x1="0" y1="0" x2="${W}" y2="${H}" stroke="${esc(c2)}" stroke-width="11"/>
        <line x1="${W}" y1="0" x2="0" y2="${H}" stroke="${esc(c2)}" stroke-width="11"/>`;
    } else if (layout === 'canton') {
      let stripes = '';
      for (let i = 0; i < 7; i++) {
        stripes += `<rect x="0" y="${(i * (H / 7)).toFixed(2)}" width="${W}" height="${(H / 7 + 0.4).toFixed(2)}" fill="${i % 2 === 0 ? esc(c1) : esc(c2)}"/>`;
      }
      bg = `${stripes}<rect x="0" y="0" width="54" height="45.8" fill="${esc(c3)}"/>`;
    } else if (layout === 'chevron') {
      bg = `<rect width="${W}" height="40" y="0" fill="${esc(c1)}"/><rect width="${W}" height="40" y="40" fill="${esc(c2)}"/>
        <polygon points="0,0 56,40 0,80" fill="${esc(c3)}"/>`;
    } else if (layout === 'diagonal') {
      bg = `<rect width="${W}" height="${H}" fill="${esc(c1)}"/>
        <polygon points="0,80 120,0 120,80" fill="${esc(c2)}"/>
        <line x1="0" y1="${H}" x2="${W}" y2="0" stroke="${esc(c3)}" stroke-width="18"/>`;
    }
    const ex = pos === 'canton' ? 27 : pos === 'hoist' ? 25 : 60;
    const ey = pos === 'canton' ? 22 : 40;
    const starPts = (cx, cy, ro, ri) => {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? ro : ri;
        pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
      }
      return pts.join(' ');
    };
    let emb = '';
    if (emblem === 'star') {
      emb = `<polygon points="${starPts(ex, ey, 14, 5.8)}" fill="${esc(ec)}"/>`;
    } else if (emblem === 'circle') {
      emb = `<circle cx="${ex}" cy="${ey}" r="14" fill="${esc(ec)}"/>`;
    } else if (emblem === 'ringstar') {
      emb = `<circle cx="${ex}" cy="${ey}" r="14.5" fill="none" stroke="${esc(ec)}" stroke-width="2.8"/>
        <polygon points="${starPts(ex, ey, 9.5, 4)}" fill="${esc(ec)}"/>`;
    } else if (emblem === 'diamond') {
      emb = `<polygon points="${ex},${ey - 15} ${ex + 13},${ey} ${ex},${ey + 15} ${ex - 13},${ey}" fill="${esc(ec)}"/>
        <circle cx="${ex}" cy="${ey}" r="4.5" fill="${esc(c1)}"/>`;
    } else if (emblem === 'shield') {
      emb = `<path d="M${ex - 11},${ey - 12} h22 v11 c0,8 -11,13 -11,13 s-11,-5 -11,-13 z" fill="${esc(ec)}" stroke="${esc(c1)}" stroke-width="1.5"/>`;
    } else if (emblem === 'crescent') {
      emb = `<circle cx="${ex - 2}" cy="${ey}" r="13" fill="${esc(ec)}"/>
        <circle cx="${ex + 2.8}" cy="${ey}" r="10.2" fill="${esc(c1)}"/>
        <polygon points="${starPts(ex + 7.5, ey, 5.2, 2.1)}" fill="${esc(ec)}"/>`;
    } else if (emblem === 'hammer-sickle') {
      emb = `<g transform="translate(${ex} ${ey}) scale(0.95)" fill="${esc(ec)}">
        <path d="M -4.2 5.2 C 3.8 8.2 10.2 1.8 7.5 -5.8 C 5.8 -10.2 0.2 -11.5 -3.6 -8.8 C 0.8 -9.4 4.8 -6.6 5.4 -2.2 C 6.1 2.6 2.1 5.6 -2.6 4.0 Z"/>
        <path d="M -2.5 3.6 L -7.6 8.7 A 1.35 1.35 0 1 1 -9.5 6.8 L -4.4 1.7 Z"/>
        <path d="M -5.8 -6.0 L 8.8 8.6 L 7.1 10.3 L -7.5 -4.3 Z"/>
        <path d="M -9.8 -2.8 L -4.2 -8.4 L -1.2 -5.4 L -4.6 -2.0 L -7.4 -0.4 Z"/>
      </g>`;
    } else if (emblem === 'eagle') {
      emb = `<path d="M${ex},${ey - 12} l4,6 12,-3 -7,9 6,7 -11,-3 -4,8 -4,-8 -11,3 6,-7 -7,-9 12,3 z" fill="${esc(ec)}"/>`;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${bg}${emb}</svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }

  function simpleSpecToAdvancedSpec(sp) {
    const mk = (type, x, y, w, h, color, rot = 0) => ({ id: newFlagLayerId(), type, x, y, w, h, rot, color });
    let bgColor = sp.c1 || '#1d4e89';
    const layers = [];
    if (sp.layout === 'h-tricolor') {
      layers.push(mk('rect', 60, 40, 120, 27, sp.c2), mk('rect', 60, 67, 120, 27, sp.c3));
    } else if (sp.layout === 'v-tricolor') {
      layers.push(mk('rect', 60, 40, 40, 80, sp.c2), mk('rect', 100, 40, 40, 80, sp.c3));
    } else if (sp.layout === 'h-bicolor') {
      layers.push(mk('rect', 60, 60, 120, 40, sp.c2));
    } else if (sp.layout === 'v-bicolor') {
      layers.push(mk('rect', 90, 40, 60, 80, sp.c2));
    } else if (sp.layout === 'nordic') {
      layers.push(
        mk('rect', 42, 40, 18, 80, sp.c3), mk('rect', 60, 40, 120, 18, sp.c3),
        mk('rect', 42, 40, 12, 80, sp.c2), mk('rect', 60, 40, 120, 12, sp.c2)
      );
    } else if (sp.layout === 'cross') {
      layers.push(
        mk('rect', 60, 40, 18, 80, sp.c3), mk('rect', 60, 40, 120, 18, sp.c3),
        mk('rect', 60, 40, 12, 80, sp.c2), mk('rect', 60, 40, 120, 12, sp.c2)
      );
    } else if (sp.layout === 'saltire') {
      layers.push(
        mk('stripe-diag', 60, 40, 155, 16, sp.c3, 33.7), mk('stripe-diag', 60, 40, 155, 16, sp.c3, -33.7),
        mk('stripe-diag', 60, 40, 155, 10, sp.c2, 33.7), mk('stripe-diag', 60, 40, 155, 10, sp.c2, -33.7)
      );
    } else if (sp.layout === 'canton') {
      bgColor = sp.c2;
      for (let i = 0; i < 4; i++) layers.push(mk('rect', 60, (i * 2 + 0.5) * (80 / 7), 120, 80 / 7 + 0.4, sp.c1));
      layers.push(mk('rect', 27, 22.9, 54, 45.8, sp.c3));
    } else if (sp.layout === 'chevron') {
      layers.push(mk('rect', 60, 60, 120, 40, sp.c2), mk('triangle', 19, 40, 80, 56, sp.c3, 90));
    } else if (sp.layout === 'diagonal') {
      layers.push(mk('stripe-diag', 60, 40, 160, 18, sp.c3, -33.7));
    }
    const ex = sp.pos === 'canton' ? 27 : sp.pos === 'hoist' ? 25 : 60;
    const ey = sp.pos === 'canton' ? 22 : 40;
    const ec = sp.ec || '#f5cf5b';
    if (sp.emblem === 'star') layers.push(mk('star', ex, ey, 26, 26, ec));
    else if (sp.emblem === 'circle') layers.push(mk('circle', ex, ey, 26, 26, ec));
    else if (sp.emblem === 'ringstar') layers.push(mk('ring', ex, ey, 28, 28, ec), mk('star', ex, ey, 18, 18, ec));
    else if (sp.emblem === 'diamond') layers.push(mk('diamond', ex, ey, 26, 30, ec));
    else if (sp.emblem === 'shield') layers.push(mk('shield', ex, ey, 22, 26, ec));
    else if (sp.emblem === 'crescent') layers.push(mk('crescent', ex - 1, ey, 26, 26, ec), mk('star', ex + 7, ey, 10, 10, ec));
    else if (sp.emblem === 'hammer-sickle') layers.push(mk('hammer-sickle', ex, ey, 24, 24, ec));
    else if (sp.emblem === 'eagle') layers.push(mk('eagle', ex, ey, 28, 24, ec));
    return { bgColor, layers };
  }

  const FLAG_EDITOR_MODE_KEY = 'aow_flag_editor_mode';

  function openFlagEditor(cid, startIdeo = 'democratic') {
    const n = nation(cid);
    if (!n) return;
    let activeIdeo = IDEOLOGIES[startIdeo] ? startIdeo : (n.ideoStart || 'democratic');
    const savedPref = (() => {
      try { return localStorage.getItem(FLAG_EDITOR_MODE_KEY); } catch { return null; }
    })();
    let editorMode = (savedPref === 'simple' || savedPref === 'advanced')
      ? savedPref
      : (n.customSimpleSpecs?.[activeIdeo] && !n.customFlagSpecs?.[activeIdeo] ? 'simple' : 'advanced');

    const draftSpecs = {};
    const draftSimple = {};
    const dirtyMask = {};
    const modeSource = {};
    const rasterOverrides = {};

    for (const k of IDEO_ORDER) {
      const existingUrl = n.customFlags?.[k] || null;
      const existingSpec = n.customFlagSpecs?.[k];
      const existingSimple = n.customSimpleSpecs?.[k];
      draftSimple[k] = existingSimple
        ? { ...defaultSimpleSpecForIdeology(n, k), ...existingSimple }
        : defaultSimpleSpecForIdeology(n, k);

      if (existingSpec && Array.isArray(existingSpec.layers)) {
        draftSpecs[k] = JSON.parse(JSON.stringify(existingSpec));
        for (const l of draftSpecs[k].layers) if (!l.id) l.id = newFlagLayerId();
        dirtyMask[k] = true;
        modeSource[k] = 'advanced';
        rasterOverrides[k] = null;
      } else if (existingSimple) {
        draftSpecs[k] = simpleSpecToAdvancedSpec(draftSimple[k]);
        dirtyMask[k] = true;
        modeSource[k] = 'simple';
        rasterOverrides[k] = null;
      } else if (existingUrl && !existingUrl.startsWith('data:image/svg+xml')) {
        draftSpecs[k] = defaultSpecForIdeology(n, k);
        dirtyMask[k] = true;
        modeSource[k] = 'raster';
        rasterOverrides[k] = existingUrl;
      } else {
        draftSpecs[k] = defaultSpecForIdeology(n, k);
        dirtyMask[k] = !!existingUrl;
        modeSource[k] = existingUrl ? 'simple' : null;
        rasterOverrides[k] = existingUrl && existingUrl.startsWith('data:image/svg+xml') ? null : existingUrl;
      }
    }

    let selectedLayerId = draftSpecs[activeIdeo].layers.at(-1)?.id || null;

    const card = el('div', `modal-inner flag-editor-modal${editorMode === 'simple' ? ' is-simple' : ''}`);
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Custom Flag Builder</p><h3>${esc(n.name)} — All 4 Ideology Flags</h3></div>
        <div class="fe-head-tools">
          <div class="fe-mode-switch" id="feModeSwitch" role="tablist" aria-label="Flag editor mode">
            <button type="button" class="fe-mode-btn${editorMode === 'simple' ? ' active' : ''}" data-fe-mode="simple" title="Classic layouts, 3 colors, and emblem">Simple</button>
            <button type="button" class="fe-mode-btn${editorMode === 'advanced' ? ' active' : ''}" data-fe-mode="advanced" title="Freeform shapes, dragging, rotation, and layers">Advanced</button>
          </div>
          <button class="modal-x" data-close>×</button>
        </div>
      </header>
      <div class="fe-tabs" id="feTabs">
        ${IDEO_ORDER.map((k) => `<button type="button" class="fe-tab${k === activeIdeo ? ' active' : ''}" data-fe-ideo="${k}">${IDEOLOGIES[k].label}</button>`).join('')}
      </div>
      <div class="fe-simple-body" id="feSimplePane"${editorMode === 'simple' ? '' : ' hidden'}>
        <div class="fe-preview-col">
          <div class="fe-canvas-wrap"><img id="feSimplePreviewImg" alt="" /></div>
          <div style="display:flex;gap:6px;">
            <label class="btn btn-sm btn-ghost" style="cursor:pointer;flex:1 1 auto;text-align:center;">
              Upload Image
              <input id="feSimpleUploadInput" type="file" accept="image/*" hidden />
            </label>
            <button type="button" class="btn btn-sm btn-ghost" id="feSimpleResetBtn" style="flex:1 1 auto;">Reset Flag</button>
          </div>
        </div>
        <div class="fe-controls">
          <div class="fe-ctrl">
            <label>Layout</label>
            <select id="feLayout">${FLAG_SIMPLE_LAYOUTS.map((l) => `<option value="${l.id}">${l.label}</option>`).join('')}</select>
          </div>
          <div class="fe-row three">
            <div class="fe-ctrl"><label>Color 1</label><input id="feC1" type="color" /></div>
            <div class="fe-ctrl"><label>Color 2</label><input id="feC2" type="color" /></div>
            <div class="fe-ctrl"><label>Color 3</label><input id="feC3" type="color" /></div>
          </div>
          <div class="fe-row">
            <div class="fe-ctrl">
              <label>Emblem</label>
              <select id="feEmblem">${FLAG_SIMPLE_EMBLEMS.map((em) => `<option value="${em.id}">${em.label}</option>`).join('')}</select>
            </div>
            <div class="fe-ctrl">
              <label>Position</label>
              <select id="fePos">
                <option value="center">Center</option>
                <option value="canton">Canton (Top-Left)</option>
                <option value="hoist">Hoist (Left)</option>
              </select>
            </div>
          </div>
          <div class="fe-ctrl"><label>Emblem Color</label><input id="feEC" type="color" /></div>
        </div>
      </div>
      <div class="fe-workspace" id="feAdvancedPane"${editorMode === 'advanced' ? '' : ' hidden'}>
        <div class="fe-preview-col">
          <div class="fe-canvas-wrap" id="feCanvasWrap">
            <svg id="feSvgCanvas" viewBox="0 0 ${FLAG_W} ${FLAG_H}" xmlns="http://www.w3.org/2000/svg"></svg>
            <img id="feRasterImg" alt="" hidden />
          </div>
          <div class="fe-bg-bar">
            <label for="feBgColor">Background</label>
            <input id="feBgColor" type="color" />
          </div>
          <div class="fe-template-row">
            <select id="feTemplateSel">${FLAG_TEMPLATES.map((t) => `<option value="${t.id}">${t.label}</option>`).join('')}</select>
            <button type="button" class="btn btn-sm btn-ghost" id="feApplyTplBtn">Apply</button>
          </div>
          <div style="display:flex;gap:6px;">
            <label class="btn btn-sm btn-ghost" style="cursor:pointer;flex:1 1 auto;text-align:center;">
              Upload Image
              <input id="feUploadInput" type="file" accept="image/*" hidden />
            </label>
            <button type="button" class="btn btn-sm btn-ghost" id="feResetOneBtn" style="flex:1 1 auto;">Reset Flag</button>
          </div>
        </div>
        <div class="fe-shapes-section">
          <p class="fe-section-label">Add Shape or Emblem (Drag on canvas to move)</p>
          <div class="fe-shape-palette" id="feShapePalette">
            ${FLAG_SHAPE_DEFS.map((d) => `
              <button type="button" class="fe-shape-add" data-fe-add="${d.type}" title="Add ${esc(d.label)}">
                <svg viewBox="0 0 24 24" fill="currentColor">${d.icon}</svg>
                <span>${esc(d.label)}</span>
              </button>
            `).join('')}
          </div>
          <div class="fe-inspector" id="feInspector"></div>
          <p class="fe-section-label">Layers (Top drawn last)</p>
          <div class="fe-layers-list" id="feLayersList"></div>
        </div>
      </div>
      <div class="fe-actions">
        <button type="button" class="btn btn-ghost" data-close>Cancel</button>
        <div class="fe-actions-right">
          <button type="button" class="btn btn-primary" id="feSaveAllBtn">Save All 4 Flags</button>
        </div>
      </div>`;
    openModal(card);

    const simplePane = $('#feSimplePane', card);
    const advPane = $('#feAdvancedPane', card);
    const simplePreviewImg = $('#feSimplePreviewImg', card);
    const layoutSel = $('#feLayout', card);
    const c1In = $('#feC1', card);
    const c2In = $('#feC2', card);
    const c3In = $('#feC3', card);
    const embSel = $('#feEmblem', card);
    const posSel = $('#fePos', card);
    const ecIn = $('#feEC', card);

    const svgEl = $('#feSvgCanvas', card);
    const rasterImg = $('#feRasterImg', card);
    const bgIn = $('#feBgColor', card);
    const tplSel = $('#feTemplateSel', card);
    const inspEl = $('#feInspector', card);
    const layersEl = $('#feLayersList', card);

    const getSpec = () => draftSpecs[activeIdeo];
    const getSelectedLayer = () => getSpec().layers.find((l) => l.id === selectedLayerId) || null;

    const svgClientToViewBox = (clientX, clientY) => {
      const r = svgEl.getBoundingClientRect();
      if (!r.width || !r.height) return { x: 60, y: 40 };
      return {
        x: Math.max(-10, Math.min(FLAG_W + 10, ((clientX - r.left) / r.width) * FLAG_W)),
        y: Math.max(-10, Math.min(FLAG_H + 10, ((clientY - r.top) / r.height) * FLAG_H)),
      };
    };

    const previewUrlForIdeo = (k) => {
      if (rasterOverrides[k]) return rasterOverrides[k];
      if (dirtyMask[k] && modeSource[k] === 'simple') return buildSimpleFlagSvgDataUrl(draftSimple[k]);
      if (dirtyMask[k] && modeSource[k] === 'advanced') return buildFlagLayersSvgDataUrl(draftSpecs[k]);
      return n.customFlags?.[k] || nationFlagUrlForIdeo(n, k, 80);
    };

    const renderSimple = () => {
      const sp = draftSimple[activeIdeo];
      layoutSel.value = sp.layout;
      c1In.value = sp.c1;
      c2In.value = sp.c2;
      c3In.value = sp.c3;
      embSel.value = sp.emblem;
      posSel.value = sp.pos;
      ecIn.value = sp.ec;
      simplePreviewImg.src = previewUrlForIdeo(activeIdeo);
    };

    const renderCanvas = () => {
      const spec = getSpec();
      bgIn.value = spec.bgColor || '#1d4e89';
      if (rasterOverrides[activeIdeo]) {
        svgEl.setAttribute('hidden', '');
        rasterImg.hidden = false;
        rasterImg.src = rasterOverrides[activeIdeo];
        return;
      }
      rasterImg.hidden = true;
      svgEl.removeAttribute('hidden');
      const sel = getSelectedLayer();
      let selBox = '';
      if (sel) {
        const sw = Number(sel.w) || 20;
        const sh = FLAG_SHAPE_BY_TYPE[sel.type]?.twoDim ? (Number(sel.h) || sw) : sw;
        selBox = `<g transform="translate(${Number(sel.x).toFixed(2)} ${Number(sel.y).toFixed(2)}) rotate(${Number(sel.rot || 0).toFixed(1)})">
          <rect class="fe-sel-box" x="${(-sw / 2 - 2).toFixed(2)}" y="${(-sh / 2 - 2).toFixed(2)}" width="${(sw + 4).toFixed(2)}" height="${(sh + 4).toFixed(2)}"/>
        </g>`;
      }
      svgEl.innerHTML = `<rect width="${FLAG_W}" height="${FLAG_H}" fill="${esc(spec.bgColor)}"/>${spec.layers.map((l) => renderFlagLayerSvg(l, true)).join('')}${selBox}`;
    };

    const renderInspector = () => {
      const sel = getSelectedLayer();
      if (!sel) {
        inspEl.innerHTML = `<div class="empty-msg" style="margin:0;font-size:11.5px;">Select a shape on the flag or click any shape above to add one.</div>`;
        return;
      }
      const def = FLAG_SHAPE_BY_TYPE[sel.type] || { label: sel.type, twoDim: true };
      inspEl.innerHTML = `
        <div class="fe-insp-head">
          <strong>${esc(def.label)}</strong>
          <div class="fe-insp-btns">
            <button type="button" class="btn btn-sm btn-ghost" id="feLayerUp" title="Bring Forward">↑</button>
            <button type="button" class="btn btn-sm btn-ghost" id="feLayerDown" title="Send Back">↓</button>
            <button type="button" class="btn btn-sm btn-ghost" id="feLayerDup" title="Duplicate">Copy</button>
            <button type="button" class="btn btn-sm btn-danger" id="feLayerDel" title="Delete">Del</button>
          </div>
        </div>
        <div class="fe-sliders">
          <div class="fe-ctrl">
            <label>Color</label>
            <input id="feShColor" type="color" value="${esc(sel.color || '#ffffff')}" />
          </div>
          <div class="fe-ctrl">
            <label>Rotate <span id="feValRot">${Math.round(sel.rot || 0)}°</span></label>
            <input id="feShRot" type="range" min="-180" max="180" step="1" value="${Math.round(sel.rot || 0)}" />
          </div>
          <div class="fe-ctrl">
            <label>X Position <span id="feValX">${Math.round(sel.x)}</span></label>
            <input id="feShX" type="range" min="0" max="${FLAG_W}" step="0.5" value="${sel.x}" />
          </div>
          <div class="fe-ctrl">
            <label>Y Position <span id="feValY">${Math.round(sel.y)}</span></label>
            <input id="feShY" type="range" min="0" max="${FLAG_H}" step="0.5" value="${sel.y}" />
          </div>
          <div class="fe-ctrl">
            <label>${def.twoDim ? 'Width' : 'Size'} <span id="feValW">${Math.round(sel.w)}</span></label>
            <input id="feShW" type="range" min="4" max="160" step="1" value="${sel.w}" />
          </div>
          ${def.twoDim ? `
          <div class="fe-ctrl">
            <label>Height <span id="feValH">${Math.round(sel.h)}</span></label>
            <input id="feShH" type="range" min="2" max="120" step="1" value="${sel.h}" />
          </div>` : ''}
        </div>`;

      const bindRange = (id, key, valId, suffix = '') => {
        const input = $(id, inspEl);
        if (!input) return;
        input.addEventListener('input', () => {
          sel[key] = Number(input.value);
          if (!def.twoDim && key === 'w') sel.h = sel.w;
          dirtyMask[activeIdeo] = true;
          modeSource[activeIdeo] = 'advanced';
          rasterOverrides[activeIdeo] = null;
          const vEl = $(valId, inspEl);
          if (vEl) vEl.textContent = `${Math.round(sel[key])}${suffix}`;
          renderCanvas();
        });
      };
      $('#feShColor', inspEl).addEventListener('input', (e) => {
        sel.color = e.target.value;
        dirtyMask[activeIdeo] = true;
        modeSource[activeIdeo] = 'advanced';
        rasterOverrides[activeIdeo] = null;
        renderCanvas();
        renderLayers();
      });
      bindRange('#feShRot', 'rot', '#feValRot', '°');
      bindRange('#feShX', 'x', '#feValX');
      bindRange('#feShY', 'y', '#feValY');
      bindRange('#feShW', 'w', '#feValW');
      bindRange('#feShH', 'h', '#feValH');

      $('#feLayerUp', inspEl).addEventListener('click', () => {
        const arr = getSpec().layers;
        const idx = arr.findIndex((l) => l.id === sel.id);
        if (idx >= 0 && idx < arr.length - 1) {
          [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
          dirtyMask[activeIdeo] = true;
          modeSource[activeIdeo] = 'advanced';
          renderAll();
        }
      });
      $('#feLayerDown', inspEl).addEventListener('click', () => {
        const arr = getSpec().layers;
        const idx = arr.findIndex((l) => l.id === sel.id);
        if (idx > 0) {
          [arr[idx], arr[idx - 1]] = [arr[idx - 1], arr[idx]];
          dirtyMask[activeIdeo] = true;
          modeSource[activeIdeo] = 'advanced';
          renderAll();
        }
      });
      $('#feLayerDup', inspEl).addEventListener('click', () => {
        const copy = {
          ...sel,
          id: newFlagLayerId(),
          x: Math.min(FLAG_W - 4, Number(sel.x) + 6),
          y: Math.min(FLAG_H - 4, Number(sel.y) + 6),
        };
        getSpec().layers.push(copy);
        selectedLayerId = copy.id;
        dirtyMask[activeIdeo] = true;
        modeSource[activeIdeo] = 'advanced';
        rasterOverrides[activeIdeo] = null;
        renderAll();
      });
      $('#feLayerDel', inspEl).addEventListener('click', () => {
        const spec = getSpec();
        spec.layers = spec.layers.filter((l) => l.id !== sel.id);
        selectedLayerId = spec.layers.at(-1)?.id || null;
        dirtyMask[activeIdeo] = true;
        modeSource[activeIdeo] = 'advanced';
        rasterOverrides[activeIdeo] = null;
        renderAll();
      });
    };

    const renderLayers = () => {
      const layers = getSpec().layers;
      if (!layers.length) {
        layersEl.innerHTML = `<div class="empty-msg" style="margin:0;font-size:11px;">No shapes yet — click any shape button above to add one.</div>`;
        return;
      }
      layersEl.innerHTML = [...layers].reverse().map((l) => {
        const def = FLAG_SHAPE_BY_TYPE[l.type] || { label: l.type };
        const act = l.id === selectedLayerId ? ' active' : '';
        return `<div class="fe-layer-item${act}" data-fe-pick="${esc(l.id)}">
          <div class="fe-layer-left">
            <span class="swatch" style="background:${esc(l.color)};width:11px;height:11px;"></span>
            <span>${esc(def.label)}</span>
          </div>
          <span class="muted" style="font-size:10px;">${Math.round(l.x)}, ${Math.round(l.y)}</span>
        </div>`;
      }).join('');
      layersEl.querySelectorAll('[data-fe-pick]').forEach((row) => {
        row.addEventListener('click', () => {
          selectedLayerId = row.dataset.fePick;
          renderAll();
        });
      });
    };

    const renderAll = () => {
      card.classList.toggle('is-simple', editorMode === 'simple');
      card.querySelectorAll('[data-fe-mode]').forEach((b) => b.classList.toggle('active', b.dataset.feMode === editorMode));
      card.querySelectorAll('[data-fe-ideo]').forEach((b) => b.classList.toggle('active', b.dataset.feIdeo === activeIdeo));
      simplePane.hidden = editorMode !== 'simple';
      advPane.hidden = editorMode !== 'advanced';
      if (editorMode === 'simple') {
        renderSimple();
      } else {
        if (!tplSel.dataset.touched) {
          tplSel.value = activeIdeo === 'communist' ? 'soviet' : (IDEOLOGIES[activeIdeo] ? activeIdeo : 'blank');
        }
        renderCanvas();
        renderInspector();
        renderLayers();
      }
    };

    // Simple / Advanced mode toggle
    card.querySelectorAll('[data-fe-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.feMode;
        if (!nextMode || nextMode === editorMode) return;
        if (nextMode === 'advanced' && modeSource[activeIdeo] === 'simple' && dirtyMask[activeIdeo]) {
          draftSpecs[activeIdeo] = simpleSpecToAdvancedSpec(draftSimple[activeIdeo]);
          selectedLayerId = draftSpecs[activeIdeo].layers.at(-1)?.id || null;
          modeSource[activeIdeo] = 'advanced';
        }
        editorMode = nextMode;
        try { localStorage.setItem(FLAG_EDITOR_MODE_KEY, editorMode); } catch {}
        renderAll();
      });
    });

    // Simple mode handlers
    const applySimpleChange = () => {
      draftSimple[activeIdeo] = {
        layout: layoutSel.value,
        c1: c1In.value,
        c2: c2In.value,
        c3: c3In.value,
        emblem: embSel.value,
        pos: posSel.value,
        ec: ecIn.value,
      };
      dirtyMask[activeIdeo] = true;
      modeSource[activeIdeo] = 'simple';
      rasterOverrides[activeIdeo] = null;
      simplePreviewImg.src = buildSimpleFlagSvgDataUrl(draftSimple[activeIdeo]);
    };
    for (const ctrl of [layoutSel, c1In, c2In, c3In, embSel, posSel, ecIn]) {
      ctrl.addEventListener('input', applySimpleChange);
      ctrl.addEventListener('change', applySimpleChange);
    }

    // Drag shapes directly on SVG canvas (Advanced mode)
    let dragState = null;
    svgEl.addEventListener('pointerdown', (e) => {
      const g = e.target.closest?.('[data-fe-layer]');
      if (!g) {
        selectedLayerId = null;
        renderAll();
        return;
      }
      const lid = g.dataset.feLayer;
      selectedLayerId = lid;
      const sel = getSelectedLayer();
      if (!sel) return;
      const pt = svgClientToViewBox(e.clientX, e.clientY);
      dragState = { lid, startX: sel.x, startY: sel.y, ptX: pt.x, ptY: pt.y };
      svgEl.setPointerCapture?.(e.pointerId);
      renderAll();
    });
    svgEl.addEventListener('pointermove', (e) => {
      if (!dragState) return;
      const sel = getSpec().layers.find((l) => l.id === dragState.lid);
      if (!sel) return;
      const pt = svgClientToViewBox(e.clientX, e.clientY);
      sel.x = Math.max(0, Math.min(FLAG_W, dragState.startX + (pt.x - dragState.ptX)));
      sel.y = Math.max(0, Math.min(FLAG_H, dragState.startY + (pt.y - dragState.ptY)));
      dirtyMask[activeIdeo] = true;
      modeSource[activeIdeo] = 'advanced';
      rasterOverrides[activeIdeo] = null;
      renderCanvas();
      const xSlider = $('#feShX', inspEl);
      const ySlider = $('#feShY', inspEl);
      const xVal = $('#feValX', inspEl);
      const yVal = $('#feValY', inspEl);
      if (xSlider) xSlider.value = sel.x;
      if (ySlider) ySlider.value = sel.y;
      if (xVal) xVal.textContent = String(Math.round(sel.x));
      if (yVal) yVal.textContent = String(Math.round(sel.y));
    });
    const endDrag = () => {
      if (dragState) {
        dragState = null;
        renderLayers();
      }
    };
    svgEl.addEventListener('pointerup', endDrag);
    svgEl.addEventListener('pointercancel', endDrag);

    card.querySelectorAll('[data-fe-ideo]').forEach((b) => {
      b.addEventListener('click', () => {
        activeIdeo = b.dataset.feIdeo;
        selectedLayerId = getSpec().layers.at(-1)?.id || null;
        delete tplSel.dataset.touched;
        renderAll();
      });
    });

    bgIn.addEventListener('input', () => {
      getSpec().bgColor = bgIn.value;
      dirtyMask[activeIdeo] = true;
      modeSource[activeIdeo] = 'advanced';
      rasterOverrides[activeIdeo] = null;
      renderCanvas();
    });

    tplSel.addEventListener('change', () => { tplSel.dataset.touched = '1'; });
    $('#feApplyTplBtn', card).addEventListener('click', () => {
      const next = makeFlagTemplateSpec(tplSel.value, colorToHex(n.color || '#1d4e89'));
      draftSpecs[activeIdeo] = next;
      selectedLayerId = next.layers.at(-1)?.id || null;
      dirtyMask[activeIdeo] = true;
      modeSource[activeIdeo] = 'advanced';
      rasterOverrides[activeIdeo] = null;
      renderAll();
    });

    card.querySelectorAll('[data-fe-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.feAdd;
        const def = FLAG_SHAPE_BY_TYPE[type];
        if (!def) return;
        const spec = getSpec();
        const defColor = type === 'hammer-sickle' ? '#f5cf5b'
          : (spec.bgColor.toLowerCase() === '#ffffff' || spec.bgColor.toLowerCase() === '#f4f7fb' ? '#1d3557' : '#f5cf5b');
        const layer = {
          id: newFlagLayerId(),
          type,
          x: 60,
          y: 40,
          w: def.defW,
          h: def.defH,
          rot: type === 'stripe-diag' ? 33.7 : 0,
          color: defColor,
        };
        spec.layers.push(layer);
        selectedLayerId = layer.id;
        dirtyMask[activeIdeo] = true;
        modeSource[activeIdeo] = 'advanced';
        rasterOverrides[activeIdeo] = null;
        renderAll();
      });
    });

    const resetActiveFlag = () => {
      draftSpecs[activeIdeo] = defaultSpecForIdeology(n, activeIdeo);
      draftSimple[activeIdeo] = defaultSimpleSpecForIdeology(n, activeIdeo);
      selectedLayerId = draftSpecs[activeIdeo].layers.at(-1)?.id || null;
      dirtyMask[activeIdeo] = false;
      modeSource[activeIdeo] = null;
      rasterOverrides[activeIdeo] = null;
      if (n.customFlags) delete n.customFlags[activeIdeo];
      if (n.customFlagSpecs) delete n.customFlagSpecs[activeIdeo];
      if (n.customSimpleSpecs) delete n.customSimpleSpecs[activeIdeo];
      renderAll();
    };
    $('#feResetOneBtn', card).addEventListener('click', resetActiveFlag);
    $('#feSimpleResetBtn', card).addEventListener('click', resetActiveFlag);

    const handleUploadFile = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = FLAG_W;
          canvas.height = FLAG_H;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, FLAG_W, FLAG_H);
          rasterOverrides[activeIdeo] = canvas.toDataURL('image/png');
          dirtyMask[activeIdeo] = true;
          modeSource[activeIdeo] = 'raster';
          renderAll();
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    };
    $('#feUploadInput', card).addEventListener('change', handleUploadFile);
    $('#feSimpleUploadInput', card).addEventListener('change', handleUploadFile);

    $('#feSaveAllBtn', card).addEventListener('click', () => {
      const nextFlags = {};
      const nextSpecs = {};
      const nextSimpleSpecs = {};
      for (const k of IDEO_ORDER) {
        if (!dirtyMask[k]) continue;
        if (rasterOverrides[k] || modeSource[k] === 'raster') {
          if (rasterOverrides[k]) nextFlags[k] = rasterOverrides[k];
        } else if (modeSource[k] === 'simple') {
          nextFlags[k] = buildSimpleFlagSvgDataUrl(draftSimple[k]);
          nextSimpleSpecs[k] = { ...draftSimple[k] };
        } else {
          nextFlags[k] = buildFlagLayersSvgDataUrl(draftSpecs[k]);
          nextSpecs[k] = JSON.parse(JSON.stringify(draftSpecs[k]));
        }
      }
      if (Object.keys(nextFlags).length) n.customFlags = nextFlags;
      else delete n.customFlags;
      if (Object.keys(nextSpecs).length) n.customFlagSpecs = nextSpecs;
      else delete n.customFlagSpecs;
      if (Object.keys(nextSimpleSpecs).length) n.customSimpleSpecs = nextSimpleSpecs;
      else delete n.customSimpleSpecs;
      for (const k of IDEO_ORDER) ideoCache.delete(`${n.id}:${k}`);
      S.customMapActive = true;
      closeModal();
      toast(`Custom flags saved for ${n.name}`, 'ok');
      if (S.phase === 'editor') renderRail();
    });

    renderAll();
  }

  /* ---------------- Map Editor ---------------- */
  function setEditorPaintLock(on) {
    S.editorPaintLock = !!on;
    document.body.classList.toggle('paint-lock', S.editorPaintLock);
    const btn = $('#edPaintLockBtn');
    if (btn) {
      btn.textContent = S.editorPaintLock ? 'Drag Paint: On' : 'Drag Paint: Off';
      btn.classList.toggle('paint-lock-on', S.editorPaintLock);
    }
    if (S.zoom) {
      S.zoom.filter((event) => {
        if (S.phase === 'editor' && S.editorPaintLock && event.type === 'mousedown' && event.button === 0) return false;
        if (S.phase === 'editor' && S.editorPaintLock && event.type === 'touchstart') return false;
        return !event.ctrlKey && !event.button;
      });
    }
  }

  function openMapEditor(preserveCurrent = false) {
    if (!preserveCurrent) {
      // keep existing custom map if editing one, otherwise stay ready on current nations
      S.customMapActive = true;
    }
    S.phase = 'editor';
    S.player = null;
    S.pick = null;
    S.selProv = null;
    S.selArmy = null;
    S.selShip = null;
    S.selPlane = null;
    S.editorRailMode = 'search';
    if (!S.editorBrushCid && S.nations.size) {
      const firstN = S.nations.values().next().value;
      if (firstN) S.editorBrushCid = firstN.id;
    }
    $('#mainMenu').hidden = true;
    $('#multiMenu').hidden = true;
    $('#difficultyMenu').hidden = true;
    $('#communityMenu').hidden = true;
    $('#setup').hidden = true;
    document.body.classList.remove('menu-open', 'setup-open');
    document.body.classList.add('editor-open');
    setEditorMapName(S.customMapMeta?.name || 'Custom World');
    if ($('#edAuthorName')) {
      const defAuth = (S.customMapMeta?.author && S.customMapMeta.author !== 'Player')
        ? S.customMapMeta.author
        : (currentAccount?.username || S.customMapMeta?.author || 'Player');
      $('#edAuthorName').value = defAuth;
      S.customMapMeta.author = defAuth;
    }
    renderAccountChrome();
    setEditorPaintLock(false);
    $('#flagFallback').hidden = false;
    $('#flagFallback').textContent = 'ME';
    $('#flagImg').hidden = true;
    $('#nationLine').textContent = `Map Editor · ${S.customMapMeta?.name || 'Custom World'}`;
    paint();
    renderRail();
    setHint('Click a country rectangle to paint territories, or click its flag to edit country & 4 ideology flags', true);
  }

  function exitMapEditor() {
    setEditorPaintLock(false);
    S.phase = 'setup';
    document.body.classList.remove('editor-open');
    document.body.classList.add('menu-open');
    $('#mainMenu').hidden = false;
    setHint('', false);
  }

  function editorPaintProvince(p) {
    if (!p || S.phase !== 'editor') return;
    if (S.editorBrushCid === '__unclaim__') {
      p.cid = '';
      p.owner = '';
      p.annexed = false;
      p.takenFrom = null;
      S.customMapActive = true;
      paintOwner(p);
      resolveBorderRegion(p);
      rebuildBorders();
      if (S.editorRailMode === 'search') {
        const badge = $(`.ed-country-rect .ed-rect-count`);
        if (badge) renderRail();
      }
      return;
    }
    const targetCid = S.editorBrushCid;
    if (!targetCid || !S.nations.has(targetCid)) {
      toast('Select a country rectangle on the right to paint territories', 'warn');
      return;
    }
    if (p.cid === targetCid && p.owner === targetCid) return;
    p.cid = targetCid;
    p.owner = targetCid;
    p.annexed = false;
    p.takenFrom = null;
    S.customMapActive = true;
    paintOwner(p);
    resolveBorderRegion(p);
    rebuildBorders();
    recomputeCountryNb();
    renderRail();
  }

  function editorAddCountry() {
    let idx = S.nations.size + 1;
    let id = `c_${idx}`;
    while (S.nations.has(id)) { idx++; id = `c_${idx}`; }
    const palette = ['#d8a648', '#4f9d92', '#c85b4d', '#5c83c4', '#a774c9', '#77ab59', '#d97b38', '#4ab5b5'];
    const color = palette[idx % palette.length];
    const name = `New Nation ${idx}`;
    const tempN = { baseColor: color, ideoStart: 'democratic' };
    const customColors = {
      democratic: colorToHex(color),
      communist: colorToHex(ideologyColor(tempN, 'communist')),
      nationalist: colorToHex(ideologyColor(tempN, 'nationalist')),
      nonaligned: colorToHex(ideologyColor(tempN, 'nonaligned')),
    };
    const tempNameN = { id, name, baseName: name, ideoStart: 'democratic' };
    const customNames = {
      democratic: name,
      communist: nationNameForIdeo(tempNameN, 'communist'),
      nationalist: nationNameForIdeo(tempNameN, 'nationalist'),
      nonaligned: nationNameForIdeo(tempNameN, 'nonaligned'),
    };
    const specs = {
      democratic: makeFlagTemplateSpec('democratic', color),
      communist: makeFlagTemplateSpec('soviet', '#9f1d18'),
      nationalist: makeFlagTemplateSpec('nationalist', color),
      nonaligned: makeFlagTemplateSpec('nonaligned', color),
    };
    const n = {
      id,
      name,
      baseName: name,
      cca2: '',
      color,
      baseColor: color,
      ideoStart: 'democratic',
      ideo: 'democratic',
      capital: `${name} City`,
      area: 10,
      customColors,
      customNames,
      customFlagSpecs: specs,
      customFlags: {
        democratic: buildFlagLayersSvgDataUrl(specs.democratic),
        communist: buildFlagLayersSvgDataUrl(specs.communist),
        nationalist: buildFlagLayersSvgDataUrl(specs.nationalist),
        nonaligned: buildFlagLayersSvgDataUrl(specs.nonaligned),
      },
    };
    S.nations.set(id, n);
    S.customMapActive = true;
    S.editorBrushCid = id;
    S.editorEditCid = id;
    S.editorRailMode = 'country';
    paint();
    renderRail();
    toast(`${name} created`, 'ok');
  }

  function editorDeleteCountry(cid) {
    const n = nation(cid);
    if (!n) return;
    const name = n.name;
    S.nations.delete(cid);
    for (const p of S.provs) {
      if (p.cid === cid || p.owner === cid) {
        p.cid = '';
        p.owner = '';
        p.annexed = false;
        p.takenFrom = null;
        resolveBorderRegion(p);
      }
    }
    if (S.editorBrushCid === cid) S.editorBrushCid = null;
    if (S.editorEditCid === cid) S.editorEditCid = null;
    S.editorRailMode = 'search';
    S.customMapActive = true;
    recomputeCountryNb();
    paint();
    renderRail();
    toast(`Deleted ${name}`, 'warn');
  }

  function renderEditorRail(body) {
    const counts = new Map();
    for (const p of S.provs) {
      if (p.cid) counts.set(p.cid, (counts.get(p.cid) || 0) + 1);
    }

    if (S.editorRailMode === 'country' && S.editorEditCid && nation(S.editorEditCid)) {
      const n = nation(S.editorEditCid);
      const wrap = el('section', 'rail-block ed-country-menu');
      wrap.innerHTML = `
        <div class="ed-panel-head">
          <p class="eyebrow">Country Menu</p>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-mini btn-primary" id="edUseAsBrush">Paint Brush</button>
            <button type="button" class="btn btn-mini btn-ghost" id="edBackSearch">← Search</button>
          </div>
        </div>
        <div class="ed-form">
          <div class="ed-field">
            <label>Country Name</label>
            <input id="edEditName" type="text" maxlength="44" value="${esc(n.name)}" />
          </div>
          <div class="ed-field">
            <label>Capital</label>
            <input id="edEditCap" type="text" maxlength="44" value="${esc(n.capital || '')}" placeholder="Capital name…" />
          </div>
          <div class="ed-field">
            <label>Starting Ideology</label>
            <select id="edEditIdeo">
              ${IDEO_ORDER.map((k) => `<option value="${k}"${n.ideoStart === k ? ' selected' : ''}>${IDEOLOGIES[k].label}</option>`).join('')}
            </select>
          </div>
          <div class="ed-field">
            <label>Ideology Names (Per Ideology)</label>
            <div class="ed-names-grid">
              ${IDEO_ORDER.map((k) => {
                const nm = nationNameForIdeo(n, k);
                const isStart = k === n.ideoStart;
                return `
                  <div class="ed-ideo-name-card${isStart ? ' is-start' : ''}" data-ed-name-card="${k}">
                    <div class="ed-ideo-color-head">
                      <span>${IDEOLOGIES[k].label}</span>
                      ${isStart ? '<em>Start</em>' : ''}
                    </div>
                    <input type="text" data-ed-ideo-name="${k}" value="${esc(nm)}" maxlength="56" />
                  </div>`;
              }).join('')}
            </div>
          </div>
          <div class="ed-field">
            <label>Map Colors (Per Ideology)</label>
            <div class="ed-colors-grid">
              ${IDEO_ORDER.map((k) => {
                const hex = colorToHex(ideologyColor(n, k));
                const isStart = k === n.ideoStart;
                return `
                  <div class="ed-ideo-color-card${isStart ? ' is-start' : ''}" data-ed-color-card="${k}">
                    <div class="ed-ideo-color-head">
                      <span>${IDEOLOGIES[k].label}</span>
                      ${isStart ? '<em>Start</em>' : ''}
                    </div>
                    <div class="ed-ideo-color-inputs">
                      <input type="color" data-ed-ideo-color="${k}" value="${hex}" />
                      <input type="text" data-ed-ideo-hex="${k}" value="${hex}" maxlength="16" />
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </div>
          <div class="ed-field">
            <label>All 4 Ideology Flags (Click to open Flag Editor)</label>
            <div class="ed-flags-grid" id="edIdeoFlagsGrid">
              ${IDEO_ORDER.map((k) => `
                <button type="button" class="ed-ideo-flag-card" data-open-fe="${k}">
                  <div class="ed-ideo-flag-preview"><img src="${nationFlagUrlForIdeo(n, k, 80)}" alt="" /></div>
                  <span><b>${IDEOLOGIES[k].label}</b><span>Edit</span></span>
                </button>`).join('')}
            </div>
          </div>
          <div style="margin-top:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span style="font-size:11px;color:var(--muted);">Territories: ${counts.get(n.id) || 0}</span>
            <button type="button" class="btn btn-sm btn-danger" id="edDeleteCountry">Delete Country</button>
          </div>
        </div>`;
      body.appendChild(wrap);

      $('#edBackSearch', wrap).addEventListener('click', () => {
        S.editorRailMode = 'search';
        renderRail();
      });
      $('#edUseAsBrush', wrap).addEventListener('click', () => {
        S.editorBrushCid = n.id;
        S.editorRailMode = 'search';
        paint();
        renderRail();
        toast(`Brush set to ${n.name}`, 'ok');
      });
      $('#edEditName', wrap).addEventListener('input', (e) => {
        const val = e.target.value || 'Unnamed Nation';
        n.name = val;
        n.baseName = val;
        if (n.customNames) n.customNames[n.ideoStart] = val;
        for (const k of IDEO_ORDER) {
          const inp = wrap.querySelector(`[data-ed-ideo-name="${k}"]`);
          if (!inp) continue;
          if (k === n.ideoStart) inp.value = val;
          else if (!n.customNames || !n.customNames[k]) inp.value = nationNameForIdeo(n, k);
        }
        S.customMapActive = true;
      });
      $('#edEditCap', wrap).addEventListener('input', (e) => {
        n.capital = e.target.value;
        S.customMapActive = true;
      });
      wrap.querySelectorAll('[data-ed-ideo-name]').forEach((inp) => {
        const k = inp.dataset.edIdeoName;
        inp.addEventListener('input', (e) => {
          const val = e.target.value;
          if (!n.customNames) {
            n.customNames = {};
            for (const key of IDEO_ORDER) n.customNames[key] = nationNameForIdeo(n, key);
          }
          n.customNames[k] = val;
          if (k === n.ideoStart) {
            const resolved = val.trim() || 'Unnamed Nation';
            n.name = resolved;
            n.baseName = resolved;
            const mainNameIn = $('#edEditName', wrap);
            if (mainNameIn && document.activeElement !== mainNameIn) mainNameIn.value = val;
          } else if (k === (n.ideo || n.ideoStart)) {
            n.name = val.trim() || nationNameForIdeo(n, k);
          }
          S.customMapActive = true;
        });
      });
      const applyIdeoColor = (ideoKey, val) => {
        if (!n.customColors) {
          n.customColors = {};
          for (const k of IDEO_ORDER) n.customColors[k] = colorToHex(ideologyColor(n, k));
        }
        n.customColors[ideoKey] = val;
        if (ideoKey === n.ideoStart) n.baseColor = val;
        if (ideoKey === (n.ideo || n.ideoStart)) n.color = val;
        S.customMapActive = true;
        paint();
      };
      wrap.querySelectorAll('[data-ed-ideo-color]').forEach((inp) => {
        const k = inp.dataset.edIdeoColor;
        const hexInp = wrap.querySelector(`[data-ed-ideo-hex="${k}"]`);
        inp.addEventListener('input', (e) => {
          if (hexInp) hexInp.value = e.target.value;
          applyIdeoColor(k, e.target.value);
        });
      });
      wrap.querySelectorAll('[data-ed-ideo-hex]').forEach((hexInp) => {
        const k = hexInp.dataset.edIdeoHex;
        const colInp = wrap.querySelector(`[data-ed-ideo-color="${k}"]`);
        hexInp.addEventListener('change', (e) => {
          const hex = colorToHex(e.target.value);
          e.target.value = hex;
          if (colInp) colInp.value = hex;
          applyIdeoColor(k, hex);
        });
      });
      $('#edEditIdeo', wrap).addEventListener('change', (e) => {
        const nextIdeo = e.target.value;
        if (!n.customColors) {
          n.customColors = {};
          for (const k of IDEO_ORDER) n.customColors[k] = colorToHex(ideologyColor(n, k));
        }
        if (!n.customNames) {
          n.customNames = {};
          for (const k of IDEO_ORDER) n.customNames[k] = nationNameForIdeo(n, k);
        }
        n.ideoStart = nextIdeo;
        n.ideo = nextIdeo;
        n.name = n.customNames[nextIdeo] || nationNameForIdeo(n, nextIdeo);
        n.baseName = n.name;
        n.color = n.customColors[nextIdeo] || ideologyColor(n, nextIdeo);
        n.baseColor = n.color;
        S.customMapActive = true;
        paint();
        renderRail();
      });
      wrap.querySelectorAll('[data-open-fe]').forEach((btn) => {
        btn.addEventListener('click', () => openFlagEditor(n.id, btn.dataset.openFe));
      });
      $('#edDeleteCountry', wrap).addEventListener('click', () => editorDeleteCountry(n.id));
      return;
    }

    // Mode: Country Search
    const headBlock = el('section', 'rail-block');
    const brushN = S.editorBrushCid && S.editorBrushCid !== '__unclaim__' ? nation(S.editorBrushCid) : null;
    const brushLabel = S.editorBrushCid === '__unclaim__'
      ? 'Unclaim / Erase Territory'
      : brushN ? `Brush: ${brushN.name}` : 'No brush selected';
    const brushDot = S.editorBrushCid === '__unclaim__' ? '#1b2c2e' : (brushN ? brushN.color : 'transparent');

    const savedList = getAccountSavedMaps();
    headBlock.innerHTML = `
      <div class="ed-map-meta-card">
        <label>Map Name
          <input id="edRailMapName" type="text" maxlength="48" value="${esc(S.customMapMeta?.name || 'Custom World')}" placeholder="Enter map name…" />
        </label>
        ${savedList.length ? `
          <label>Select Saved Map
            <select id="edSelectSavedMap">
              <option value="">— Current / Unsaved Map —</option>
              ${savedList.map((m) => `<option value="${esc(m.id)}"${S.customMapMeta?.savedId === m.id ? ' selected' : ''}>${esc(m.name)} (${m.countryCount || 0})</option>`).join('')}
            </select>
          </label>` : ''}
      </div>
      <div class="ed-quick-save-bar">
        <button type="button" class="btn btn-sm btn-primary" id="edRailSaveBtn" title="Save map to your account">Save</button>
        <button type="button" class="btn btn-sm btn-ghost" id="edRailDlBtn" title="Download map as JSON">Download</button>
        <button type="button" class="btn btn-sm btn-ghost" id="edRailMyMapsBtn" title="Open saved maps">My Maps</button>
      </div>
      <div class="ed-panel-head">
        <p class="eyebrow">Country Search</p>
        <button type="button" class="btn btn-mini btn-primary" id="edAddCountryBtn">+ Add Country</button>
      </div>
      <div class="ed-search-controls">
        <label class="search-wrap">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m16 16 4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
          <input id="edCountrySearch" type="text" placeholder="Search countries…" value="${esc(S.editorSearch || '')}" autocomplete="off" spellcheck="false" />
        </label>
        <div class="ed-brush-bar${S.editorBrushCid ? ' active' : ''}">
          <div class="ed-brush-info">
            <span class="ed-color-dot" style="background:${brushDot}"></span>
            <span>${esc(brushLabel)}</span>
          </div>
          <button type="button" class="btn btn-mini ${S.editorBrushCid === '__unclaim__' ? 'btn-danger' : 'btn-ghost'}" id="edUnclaimBrush">Erase</button>
        </div>
      </div>
      <p class="rail-note" style="margin-bottom:8px;">Click a country rectangle to paint with its color. Click its flag to open its Country & Flag Editor menu.</p>
      <div class="ed-rect-list" id="edRectList"></div>`;
    body.appendChild(headBlock);

    $('#edRailMapName', headBlock)?.addEventListener('input', (e) => setEditorMapName(e.target.value, e.target));
    $('#edSelectSavedMap', headBlock)?.addEventListener('change', (e) => {
      const id = e.target.value;
      if (!id) {
        if (S.customMapMeta) delete S.customMapMeta.savedId;
        return;
      }
      const found = getAccountSavedMaps().find((m) => m.id === id);
      if (found) {
        try {
          applyCustomMap(found.data);
          S.customMapMeta.savedId = found.id;
          setEditorMapName(found.name);
          renderRail();
          toast(`Loaded "${found.name}"`, 'ok');
        } catch (err) { toast(err.message, 'warn'); }
      }
    });

    const listEl = $('#edRectList', headBlock);
    const fillList = (q) => {
      listEl.textContent = '';
      const f = (q || '').trim().toLowerCase();
      const sorted = [...S.nations.values()]
        .filter((n) => n.name.toLowerCase().includes(f) || (n.capital || '').toLowerCase().includes(f))
        .sort((a, b) => a.name.localeCompare(b.name));
      for (const n of sorted) {
        const rect = el('div', `ed-country-rect${S.editorBrushCid === n.id ? ' active' : ''}`);
        const flagBtn = el('button', 'ed-flag-btn');
        flagBtn.type = 'button';
        flagBtn.title = `Open ${n.name} menu & edit flags`;
        const img = el('img');
        const fb = el('span', null, (n.cca2 || n.name || '??').slice(0, 2).toUpperCase());
        setFlag(img, fb, n.cca2, n.name, nationFlagUrl(n, 40));
        flagBtn.append(img, fb);
        flagBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          S.editorEditCid = n.id;
          S.editorRailMode = 'country';
          renderRail();
        });

        const meta = el('div', 'ed-rect-meta');
        const ideoLbl = (IDEOLOGIES[n.ideoStart || n.ideo] || IDEOLOGIES.nonaligned).label;
        meta.innerHTML = `
          <div class="ed-rect-name">
            <span class="ed-color-dot" style="background:${esc(n.color)}"></span>
            <strong>${esc(n.name)}</strong>
          </div>
          <div class="ed-rect-sub">${ideoLbl}${n.capital ? ` · ${esc(n.capital)}` : ''}</div>`;

        const cnt = el('span', 'ed-rect-count', `${counts.get(n.id) || 0}`);
        rect.append(flagBtn, meta, cnt);
        rect.addEventListener('click', () => {
          S.editorBrushCid = n.id;
          paint();
          renderRail();
        });
        listEl.appendChild(rect);
      }
      if (!sorted.length) listEl.appendChild(el('p', 'empty', 'No countries match that search.'));
    };

    fillList(S.editorSearch);
    const searchInput = $('#edCountrySearch', headBlock);
    searchInput.addEventListener('input', (e) => {
      S.editorSearch = e.target.value;
      fillList(S.editorSearch);
    });
    $('#edRailSaveBtn', headBlock)?.addEventListener('click', openSaveMapModal);
    $('#edRailDlBtn', headBlock)?.addEventListener('click', exportEditorMapFile);
    $('#edRailMyMapsBtn', headBlock)?.addEventListener('click', openSavedMapsModal);
    $('#edAddCountryBtn', headBlock).addEventListener('click', editorAddCountry);
    $('#edUnclaimBrush', headBlock).addEventListener('click', () => {
      S.editorBrushCid = S.editorBrushCid === '__unclaim__' ? null : '__unclaim__';
      paint();
      renderRail();
    });
  }

  /* ---------------- Community Maps (Supabase + Local Cache + File Save/Load) ---------------- */
  function loadLocalCommunityMaps() {
    try {
      const raw = JSON.parse(localStorage.getItem(LOCAL_MAPS_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  function saveLocalCommunityMap(record) {
    const existing = loadLocalCommunityMaps().filter((m) => m.id !== record.id);
    existing.unshift(record);
    localStorage.setItem(LOCAL_MAPS_KEY, JSON.stringify(existing.slice(0, 25)));
  }

  let communityMapsCache = [];
  let communityNeedsSql = false;

  async function fetchCommunityMaps() {
    const remote = [];
    communityNeedsSql = false;
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('community_maps')
          .select('id, name, author, country_count, data, created_at')
          .order('created_at', { ascending: false })
          .limit(50);
        if (error) {
          if (error.code === 'PGRST205' || error.code === '42501' || /community_maps/i.test(error.message || '')) {
            communityNeedsSql = true;
          } else {
            toast(error.message, 'warn');
          }
        } else if (Array.isArray(data)) {
          for (const row of data) {
            remote.push({
              id: String(row.id),
              name: row.name || row.data?.name || 'Untitled Map',
              author: row.author || row.data?.author || 'Player',
              countryCount: row.country_count || row.data?.nations?.length || 0,
              createdAt: row.created_at || '',
              source: 'Supabase',
              data: row.data,
            });
          }
        }
      } catch (e) {
        console.warn('Community maps fetch:', e.message);
      }
    }
    const local = loadLocalCommunityMaps().map((r) => ({ ...r, source: 'Local' }));
    const seenIds = new Set(remote.map((m) => m.id));
    communityMapsCache = [...remote, ...local.filter((m) => !seenIds.has(m.id))];
    renderCommunityList();
  }

  function showSupabaseTableSetupModal() {
    const card = el('div', 'modal-inner');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Supabase Community Storage</p><h3>Create the community_maps table</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <p style="font-size:12.5px;color:var(--paper-dim);margin-bottom:10px;">Your map was saved locally for testing. To share maps with everyone on Supabase, run this SQL once in your Supabase SQL Editor:</p>
      <pre style="padding:10px;border:1px solid var(--line-strong);border-radius:3px;background:#040a0b;color:#9ecbb8;font-size:11px;overflow-x:auto;white-space:pre-wrap;">${esc(COMMUNITY_SQL_SNIPPET)}</pre>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
        <button type="button" class="btn btn-primary" id="copySqlBtn">Copy SQL</button>
        <button type="button" class="btn btn-ghost" data-close>Close</button>
      </div>`;
    openModal(card);
    $('#copySqlBtn', card).addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(COMMUNITY_SQL_SNIPPET);
        toast('SQL copied to clipboard', 'ok');
      } catch {
        toast('Select and copy the SQL snippet above', 'warn');
      }
    });
  }

  async function publishEditorMap() {
    const payload = serializeCurrentMap();
    if (currentAccount) {
      payload.authorProfile = {
        id: currentAccount.id,
        username: currentAccount.username,
        pfp: currentAccount.pfp || '',
        bio: currentAccount.bio || '',
      };
    }
    const countryCount = payload.nations.filter((n) => payload.provinces.some((p) => p.cid === n.id)).length;
    const localRecord = {
      id: `local_${Date.now()}`,
      name: payload.name,
      author: payload.author,
      countryCount,
      createdAt: payload.createdAt,
      data: payload,
    };
    if (!supabase) {
      saveLocalCommunityMap(localRecord);
      toast(`"${payload.name}" saved to Community (local)`, 'ok');
      return;
    }
    const btn = $('#edPublishBtn');
    if (btn) btn.disabled = true;
    try {
      const { error } = await supabase.from('community_maps').insert({
        name: payload.name,
        author: payload.author,
        country_count: countryCount,
        data: payload,
      });
      if (error) {
        saveLocalCommunityMap(localRecord);
        if (error.code === 'PGRST205' || error.code === '42501' || /community_maps/i.test(error.message || '')) {
          showSupabaseTableSetupModal();
        } else {
          toast(`Supabase upload failed (${error.message}); saved locally`, 'warn');
        }
        return;
      }
      toast(`Published "${payload.name}" to Supabase Community!`, 'ok');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function exportEditorMapFile() {
    const payload = serializeCurrentMap();
    downloadMapPayload(payload);
  }

  function launchCustomMapSingleplayer(mapData) {
    applyCustomMap(mapData);
    S.multiplayer = false;
    $('#communityMenu').hidden = true;
    $('#mainMenu').hidden = true;
    document.body.classList.remove('editor-open');
    setEditorPaintLock(false);
    chooseDifficulty(() => {
      S.phase = 'setup';
      document.body.classList.remove('menu-open');
      $('#setup').hidden = false;
      $('#setup').classList.remove('hidden');
      $('#lobbyInfo').hidden = true;
      $('#startGame').hidden = false;
      document.body.classList.add('setup-open');
      paint();
      setHint(`Playing "${S.customMapMeta.name}" — pick a nation to begin`, true);
    }, () => {
      $('#communityMenu').hidden = false;
    }, `Map: ${S.customMapMeta.name}`);
  }

  function launchCustomMapMultiplayer(mapData) {
    applyCustomMap(mapData);
    $('#communityMenu').hidden = true;
    $('#mainMenu').hidden = true;
    document.body.classList.remove('editor-open');
    setEditorPaintLock(false);
    const card = el('div', 'modal-inner');
    card.innerHTML = `
      <header class="modal-head">
        <div><p class="eyebrow">Community Multiplayer</p><h3>${esc(S.customMapMeta.name)}</h3></div>
        <button class="modal-x" data-close>×</button>
      </header>
      <p style="font-size:12.5px;color:var(--paper-dim);margin-bottom:12px;">Host a new room with this custom map so friends can join and claim nations, or join an existing room.</p>
      <div class="menu-buttons" style="margin-top:0;">
        <button type="button" class="btn btn-primary btn-wide" id="commMpCreate">Create Multiplayer Room</button>
        <button type="button" class="btn btn-ghost btn-wide" id="commMpJoin">Join Room with Code</button>
        <button type="button" class="btn btn-ghost btn-wide" data-close>Cancel</button>
      </div>`;
    openModal(card);
    $('#commMpCreate', card).addEventListener('click', () => {
      closeModal();
      $('#btnCreateRoom').click();
    });
    $('#commMpJoin', card).addEventListener('click', () => {
      closeModal();
      $('#btnJoinRoom').click();
    });
  }

  function renderCommunityList() {
    const list = $('#commList');
    const notice = $('#commNotice');
    if (!list) return;
    if (notice) {
      if (communityNeedsSql) {
        notice.hidden = false;
        notice.innerHTML = `<span>Supabase <code>community_maps</code> table not created yet — showing locally saved maps.</span>
          <button type="button" class="btn btn-mini btn-primary" id="commSqlBtn">Setup SQL</button>`;
        $('#commSqlBtn', notice).addEventListener('click', showSupabaseTableSetupModal);
      } else {
        notice.hidden = true;
      }
    }
    const q = ($('#commSearch')?.value || '').trim().toLowerCase();
    const rows = communityMapsCache.filter((m) =>
      m.name.toLowerCase().includes(q) || m.author.toLowerCase().includes(q)
    );
    list.textContent = '';
    if (!rows.length) {
      list.appendChild(el('p', 'empty', 'No published maps found yet. Open Map Editor and click Publish (or Load File) to add one!'));
      return;
    }
    for (const m of rows) {
      const row = el('div', 'comm-map-row');
      const when = m.createdAt ? new Date(m.createdAt).toLocaleDateString() : '';
      const ap = m.data?.authorProfile || { username: m.author, pfp: '', bio: '' };
      const meta = el('div', 'comm-map-meta');
      meta.innerHTML = `
        <strong>${esc(m.name)}</strong>
        <span style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:3px;">
          <button type="button" class="comm-author-btn" data-view-author>
            <span class="acct-avatar-sm">${avatarInnerHtml(ap, m.author)}</span>
            <span>${esc(m.author)}</span>
          </button>
          <span>${m.countryCount || m.data?.nations?.length || 0} countries · ${esc(m.source)}${when ? ` · ${when}` : ''}</span>
        </span>`;
      $('[data-view-author]', meta)?.addEventListener('click', () => openAuthorProfileModal(ap));
      const acts = el('div', 'comm-map-actions');
      const spBtn = el('button', 'btn btn-sm btn-primary', 'Singleplayer');
      const mpBtn = el('button', 'btn btn-sm btn-ghost', 'Multiplayer');
      const dlBtn = el('button', 'btn btn-sm btn-ghost', 'Download');
      const edBtn = el('button', 'btn btn-sm btn-ghost', 'Edit');
      spBtn.addEventListener('click', () => launchCustomMapSingleplayer(m.data));
      mpBtn.addEventListener('click', () => launchCustomMapMultiplayer(m.data));
      dlBtn.addEventListener('click', () => downloadMapPayload(m.data));
      edBtn.addEventListener('click', () => {
        try {
          applyCustomMap(m.data);
          openMapEditor(true);
        } catch (err) { toast(err.message, 'warn'); }
      });
      acts.append(spBtn, mpBtn, dlBtn, edBtn);
      row.append(meta, acts);
      list.appendChild(row);
    }
  }

  async function openCommunityMenu() {
    $('#mainMenu').hidden = true;
    $('#communityMenu').hidden = false;
    renderCommunityList();
    await fetchCommunityMaps();
  }

  /* ---------------- Latest Game Replay Recorder & Player ---------------- */
  const REPLAY_DB_NAME = 'aow_replays_v1';
  const REPLAY_STORE = 'replays';
  const REPLAY_META_KEY = 'aow_replay_meta_v1';

  const REC = {
    active: null,
    committed: false,
    hasMeaningfulAction: false,
    lastFrameAt: -99,
    lastSaveAt: 0,
    saving: false,
    playerNames: {},
    prevProvs: [],
    prevIdeo: new Map(),
    prevBuildingsSig: '',
    prevMpRels: new Map(),
    prevMpBuildings: new Map(),
    prevMpNukeIds: new Set(),
    prevMpProvOwners: new Map(),
  };

  const REP = {
    data: null,
    playing: false,
    speed: 1,
    t: 0,
    duration: 0,
    lastRaf: 0,
    rafId: 0,
    appliedFrameIdx: -1,
    checkpoints: [],
    railTab: 'chapters', // 'chapters' | 'actions' | 'standings'
    filterActor: 'all',
    filterKind: 'all',
    lastRailKey: '',
  };

  function activeReplayAccountId() {
    return currentAccount ? currentAccount.id : 'guest';
  }

  function readReplayMetaMap() {
    try { return JSON.parse(localStorage.getItem(REPLAY_META_KEY) || '{}') || {}; } catch { return {}; }
  }

  function writeReplayMetaMap(map) {
    try { localStorage.setItem(REPLAY_META_KEY, JSON.stringify(map)); } catch {}
  }

  function getReplayMetaForAccount(accountId = activeReplayAccountId()) {
    const map = readReplayMetaMap();
    return map[accountId] || null;
  }

  function openReplayDB() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB unavailable')); return; }
      const req = indexedDB.open(REPLAY_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(REPLAY_STORE)) db.createObjectStore(REPLAY_STORE, { keyPath: 'accountId' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Failed to open replay DB'));
    });
  }

  async function saveReplayToStorage(accountId, replayObj) {
    const metaMap = readReplayMetaMap();
    const warCount = (replayObj.events || []).filter((e) => e.kind === 'war').length;
    metaMap[accountId] = {
      id: replayObj.id,
      savedAt: replayObj.savedAt,
      mode: replayObj.mode,
      difficulty: replayObj.difficulty,
      playerCid: replayObj.playerCid,
      playerName: replayObj.playerName,
      durationSec: replayObj.durationSec,
      warCount,
      eventCount: (replayObj.events || []).length,
      customMapName: replayObj.init?.customMapActive ? (replayObj.init?.customMapMeta?.name || 'Custom Map') : '',
    };
    writeReplayMetaMap(metaMap);
    try {
      const db = await openReplayDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(REPLAY_STORE, 'readwrite');
        tx.objectStore(REPLAY_STORE).put({ accountId, ...replayObj });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      try { localStorage.setItem(`aow_replay_fb_${accountId}`, JSON.stringify(replayObj)); } catch {}
    }
    refreshReplayMenuUI();
  }

  async function loadReplayForAccount(accountId = activeReplayAccountId()) {
    try {
      const db = await openReplayDB();
      const res = await new Promise((resolve, reject) => {
        const tx = db.transaction(REPLAY_STORE, 'readonly');
        const req = tx.objectStore(REPLAY_STORE).get(accountId);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      if (res) return res;
    } catch {}
    try {
      const raw = localStorage.getItem(`aow_replay_fb_${accountId}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async function deleteReplayForAccount(accountId = activeReplayAccountId()) {
    const metaMap = readReplayMetaMap();
    delete metaMap[accountId];
    writeReplayMetaMap(metaMap);
    try {
      const db = await openReplayDB();
      await new Promise((resolve) => {
        const tx = db.transaction(REPLAY_STORE, 'readwrite');
        tx.objectStore(REPLAY_STORE).delete(accountId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {}
    try { localStorage.removeItem(`aow_replay_fb_${accountId}`); } catch {}
    refreshReplayMenuUI();
  }

  function refreshReplayMenuUI() {
    const btn = $('#btnReplay');
    const sub = $('#btnReplayMeta');
    if (!btn || !sub) return;
    const meta = getReplayMetaForAccount();
    if (!meta) {
      btn.disabled = true;
      sub.textContent = currentAccount
        ? `No replay saved on ${currentAccount.username} yet`
        : 'Play a match to record your latest replay';
      return;
    }
    btn.disabled = false;
    const modeLabel = meta.mode === 'multiplayer' ? 'Multiplayer' : 'Singleplayer';
    sub.textContent = `${meta.playerName || 'Match'} · ${modeLabel} · ${fmtCountdown(meta.durationSec || 0)} · ${meta.warCount || 0} wars`;
  }

  function round3(v) { return Math.round((Number(v) || 0) * 1000) / 1000; }

  function packBuildingsSnapshot() {
    const out = [];
    for (const c of S.cities) out.push([c.id, 'city', c.cid, round3(c.lon), round3(c.lat), 1, 1, c.name || '', isCoastalCity(c) ? 1 : 0, c.tradeTargetId || '']);
    for (const f of S.factories) out.push([f.id, 'factory', f.cid, round3(f.lon), round3(f.lat), f.level || 1, f.active ? 1 : 0, f.name || '', 0, '']);
    for (const u of S.universities) out.push([u.id, 'university', u.cid, round3(u.lon), round3(u.lat), u.level || 1, u.active ? 1 : 0, u.name || '', 0, '']);
    for (const d of S.docks) out.push([d.id, 'dock', d.cid, round3(d.lon), round3(d.lat), 1, 1, d.name || '', 1, '']);
    for (const ab of S.airbases) out.push([ab.id, 'airbase', ab.cid, round3(ab.lon), round3(ab.lat), 1, 1, ab.name || '', 0, '']);
    return out;
  }

  function packRelationsSnapshot() {
    const wars = [];
    const allies = [];
    for (const [k, v] of S.pairRel) {
      if (v === 'war') wars.push(k);
      else if (v === 'ally') allies.push(k);
    }
    return { wars, allies };
  }

  function initReplaySession(mode = 'singleplayer') {
    const playerNames = { ...REC.playerNames };
    if (S.player && currentAccount?.username && !playerNames[S.player]) {
      playerNames[S.player] = currentAccount.username;
    }
    const activeNations = [];
    const activeIds = new Set(S.provs.map((p) => p.cid || p.owner).filter(Boolean));
    for (const n of S.nations.values()) {
      if (!activeIds.has(n.id) && n.id !== S.player) continue;
      activeNations.push({
        id: n.id,
        name: n.name,
        baseName: n.baseName || n.name,
        cca2: n.cca2 || '',
        color: n.color,
        baseColor: n.baseColor || n.color,
        ideoStart: n.ideoStart || n.ideo || 'nonaligned',
        ideo: n.ideo || n.ideoStart || 'nonaligned',
        capital: n.capital || '',
        ...(n.customFlags && Object.keys(n.customFlags).length ? { customFlags: { ...n.customFlags } } : {}),
        ...(n.customColors && Object.keys(n.customColors).length ? { customColors: { ...n.customColors } } : {}),
        ...(n.customNames && Object.keys(n.customNames).length ? { customNames: { ...n.customNames } } : {}),
      });
    }
    const provsInit = S.provs.map((p) => [p.cid || '', p.owner || '', p.annexed ? 1 : 0, p.takenFrom || '']);
    REC.prevProvs = provsInit.map((r) => r.slice());
    REC.prevIdeo = new Map();
    for (const n of S.nations.values()) REC.prevIdeo.set(n.id, n.ideo || 'nonaligned');
    REC.prevBuildingsSig = '';
    REC.prevMpRels = new Map(S.pairRel);
    REC.prevMpBuildings = new Map();
    REC.prevMpNukeIds = new Set(S.nukes.map((x) => x.id));
    REC.prevMpProvOwners = new Map(S.provs.map((p) => [p.pid, p.owner || '']));

    const pNation = S.player ? nation(S.player) : null;
    REC.active = {
      version: 1,
      id: `rep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      ownerAccountId: activeReplayAccountId(),
      savedAt: new Date().toISOString(),
      mode,
      difficulty: S.difficulty || 'medium',
      playerCid: S.player || '',
      playerName: pNation ? pNation.name : (S.player || 'Match'),
      playerNames,
      durationSec: 0,
      init: {
        customMapActive: !!S.customMapActive,
        customMapMeta: S.customMapMeta ? { ...S.customMapMeta } : { name: 'World', author: 'Atlas of War' },
        nations: activeNations,
        provs: provsInit,
      },
      frames: [],
      events: [],
    };
    REC.committed = false;
    REC.hasMeaningfulAction = false;
    REC.lastFrameAt = -99;
    REC.lastSaveAt = 0;

    recordReplayAction('start', S.player || '', `${mode === 'multiplayer' ? 'Multiplayer' : 'Singleplayer'} match began (${pNation ? pNation.name : 'World'})`, { chapter: false, forceFrame: true });
    captureReplayKeyframe(0, true);
  }

  function actorLabelForReplay(cid) {
    if (!cid) return 'World';
    const n = nation(cid);
    const nName = n ? n.name : cid;
    const pName = REC.active?.playerNames?.[cid];
    return pName ? `${pName} (${nName})` : nName;
  }

  function recordReplayAction(kind, actorCid, text, opts = {}) {
    if (S.phase !== 'play' || !REC.active) return;
    const t = Math.max(0, Math.round(((Date.now() - (S.startedAt || Date.now())) / 1000) * 10) / 10);
    const isChapter = !!(opts.chapter || kind === 'war' || kind === 'peace' || kind === 'capitulate' || kind === 'nuke');
    const ev = {
      id: `e${REC.active.events.length + 1}`,
      t,
      kind,
      actorCid: actorCid || '',
      actorName: actorCid ? (nation(actorCid)?.name || actorCid) : 'World',
      playerName: (actorCid && REC.active.playerNames?.[actorCid]) || '',
      targetCid: opts.targetCid || '',
      lon: Number.isFinite(opts.lon) ? round3(opts.lon) : null,
      lat: Number.isFinite(opts.lat) ? round3(opts.lat) : null,
      text: String(text || ''),
      chapter: isChapter,
    };
    REC.active.events.push(ev);
    if (REC.active.events.length > 2600) {
      const idx = REC.active.events.findIndex((x) => !x.chapter);
      if (idx >= 0) REC.active.events.splice(idx, 1);
      else REC.active.events.shift();
    }
    if (kind !== 'start' && kind !== 'event') REC.hasMeaningfulAction = true;
    REC.active.durationSec = Math.max(REC.active.durationSec || 0, t);
    if (opts.forceFrame || isChapter) {
      captureReplayKeyframe(t, true);
    }
    if (isChapter) flushReplaySave(true);
  }

  function captureReplayKeyframe(tSec, force = false) {
    if (S.phase !== 'play' || !REC.active) return;
    const t = Math.max(0, Math.round(tSec * 10) / 10);
    const baseGap = REC.active.frames.length > 900 ? 6.0 : REC.active.frames.length > 450 ? 4.5 : 3.0;
    const minGap = force ? 0.65 : baseGap;
    if (t - REC.lastFrameAt < minGap && REC.active.frames.length > 0) return;
    REC.lastFrameAt = t;

    const provDiff = [];
    for (let i = 0; i < S.provs.length; i++) {
      const p = S.provs[i];
      const cid = p.cid || '';
      const owner = p.owner || '';
      const ann = p.annexed ? 1 : 0;
      const tf = p.takenFrom || '';
      const prev = REC.prevProvs[i];
      if (!prev || prev[0] !== cid || prev[1] !== owner || prev[2] !== ann || prev[3] !== tf) {
        provDiff.push([i, cid, owner, ann, tf]);
        REC.prevProvs[i] = [cid, owner, ann, tf];
      }
    }

    const ideoDiff = [];
    for (const n of S.nations.values()) {
      const ideo = n.ideo || 'nonaligned';
      if (REC.prevIdeo.get(n.id) !== ideo) {
        ideoDiff.push([n.id, ideo]);
        REC.prevIdeo.set(n.id, ideo);
      }
    }

    const bList = packBuildingsSnapshot();
    const bSig = JSON.stringify(bList);
    let buildings = null;
    if (bSig !== REC.prevBuildingsSig) {
      REC.prevBuildingsSig = bSig;
      buildings = bList;
    }

    const rels = packRelationsSnapshot();
    const armies = S.armies.map((a) => [a.id, a.cid, round3(a.lon), round3(a.lat), Math.round(a.inf || 0), a.lvl || 1, a.battling ? 1 : 0]);
    const ships = S.ships.map((sh) => [sh.id, sh.cid, round3(sh.lon), round3(sh.lat), Math.round(sh.cargo?.inf || 0), sh.battling ? 1 : 0]);
    const tradeBoats = S.tradeBoats.map((tb) => [tb.id, tb.cid, round3(tb.lon), round3(tb.lat), tb.leg || 'outbound', Math.round((tb.hp ?? CONFIG.tradeBoatMaxHits) * 10) / 10, tb.homeCityId || '', tb.targetCityId || '']);
    const planes = S.planes.map((pl) => [pl.id, pl.cid, pl.kind === 'fighter' ? 'f' : 'j', round3(pl.lon), round3(pl.lat), Math.round(pl.hp || 0), Math.round(pl.heading || 0)]);
    const missiles = S.missiles.map((m) => [m.id, m.cid, round3(m.fromLon), round3(m.fromLat), round3(m.toLon), round3(m.toLat), round3(m.lon), round3(m.lat)]);

    REC.active.frames.push({
      t,
      provDiff,
      ideoDiff,
      buildings,
      wars: rels.wars,
      allies: rels.allies,
      armies,
      ships,
      tradeBoats,
      planes,
      missiles,
      we: S.worldEvent && S.worldEvent.id !== 'none' ? S.worldEvent.id : '',
    });
    REC.active.durationSec = Math.max(REC.active.durationSec || 0, t);
  }

  function flushReplaySave(force = false) {
    if (!REC.active || REC.saving) return;
    const elapsed = Math.max(REC.active.durationSec || 0, (Date.now() - (S.startedAt || Date.now())) / 1000);
    if (!REC.committed && elapsed < 5 && !REC.hasMeaningfulAction) return;
    REC.committed = true;
    const now = Date.now();
    if (!force && now - REC.lastSaveAt < 8000) return;
    REC.lastSaveAt = now;
    REC.active.savedAt = new Date().toISOString();
    REC.active.durationSec = Math.max(REC.active.durationSec || 0, Math.round(elapsed * 10) / 10);
    REC.saving = true;
    const accountId = REC.active.ownerAccountId || activeReplayAccountId();
    const snapshot = { ...REC.active };
    saveReplayToStorage(accountId, snapshot).finally(() => { REC.saving = false; });
  }

  function recordReplayTick(nowSec) {
    if (S.phase !== 'play' || !REC.active) return;
    captureReplayKeyframe(nowSec, false);
    flushReplaySave(false);
  }

  function recordMultiplayerDiff(state) {
    if (S.phase !== 'play' || !REC.active) return;
    const tSec = Math.max(0, Number(state.tick) || (Date.now() - S.startedAt) / 1000);
    let important = false;

    // 1. Relations diffs across ALL players and AI nations
    const curRels = S.pairRel;
    for (const [k, v] of curRels) {
      const prev = REC.prevMpRels.get(k) || 'neutral';
      if (prev === v) continue;
      const [a, b] = k.split('|');
      const aLbl = actorLabelForReplay(a);
      const bLbl = actorLabelForReplay(b);
      if (v === 'war') {
        recordReplayAction('war', a, `War declared: ${aLbl} vs ${bLbl}`, { targetCid: b, chapter: true });
        important = true;
      } else if (v === 'ally') {
        recordReplayAction('ally', a, `Alliance formed: ${aLbl} & ${bLbl}`, { targetCid: b });
        important = true;
      } else if (prev === 'war' && v === 'neutral') {
        recordReplayAction('peace', a, `Peace treaty signed: ${aLbl} & ${bLbl}`, { targetCid: b, chapter: true });
        important = true;
      }
    }
    for (const [k, prev] of REC.prevMpRels) {
      if (!curRels.has(k) && prev === 'war') {
        const [a, b] = k.split('|');
        recordReplayAction('peace', a, `Peace treaty signed: ${actorLabelForReplay(a)} & ${actorLabelForReplay(b)}`, { targetCid: b, chapter: true });
        important = true;
      }
    }
    REC.prevMpRels = new Map(curRels);

    // 2. Buildings diffs across ALL players
    const nextB = new Map();
    for (const b of (state.buildings || [])) {
      nextB.set(b.id, b);
      const prev = REC.prevMpBuildings.get(b.id);
      if (!prev && REC.prevMpBuildings.size > 0) {
        recordReplayAction('build', b.nationId, `${actorLabelForReplay(b.nationId)} built ${b.kind} (${b.name || b.kind})`, { lon: b.lon, lat: b.lat });
      } else if (prev && (b.level || 1) > (prev.level || 1)) {
        recordReplayAction('build', b.nationId, `${actorLabelForReplay(b.nationId)} upgraded ${b.name || b.kind} to L${b.level}`, { lon: b.lon, lat: b.lat });
      }
    }
    REC.prevMpBuildings = nextB;

    // 3. Nukes launched
    const nextNukes = new Set();
    for (const nk of (state.nukes || [])) {
      nextNukes.add(nk.id);
    }
    for (const prevId of REC.prevMpNukeIds) {
      if (!nextNukes.has(prevId)) {
        recordReplayAction('nuke', '', 'Nuclear warhead launched in multiplayer theater', { chapter: true });
        important = true;
      }
    }
    REC.prevMpNukeIds = nextNukes;

    // 4. Province captures grouped by attacker -> defender
    const capGroups = new Map();
    for (const p of S.provs) {
      const prevOwner = REC.prevMpProvOwners.get(p.pid);
      const curOwner = p.owner || '';
      if (prevOwner != null && prevOwner !== curOwner && curOwner) {
        const key = `${curOwner}|${prevOwner}`;
        const g = capGroups.get(key) || { to: curOwner, from: prevOwner, count: 0, lon: p.center[0], lat: p.center[1], name: p.name };
        g.count++;
        capGroups.set(key, g);
      }
      REC.prevMpProvOwners.set(p.pid, curOwner);
    }
    for (const g of capGroups.values()) {
      const msg = g.count === 1
        ? `${actorLabelForReplay(g.to)} captured ${g.name} from ${actorLabelForReplay(g.from)}`
        : `${actorLabelForReplay(g.to)} captured ${g.count} territories from ${actorLabelForReplay(g.from)}`;
      recordReplayAction('capture', g.to, msg, { targetCid: g.from, lon: g.lon, lat: g.lat });
      important = true;
    }

    captureReplayKeyframe(tSec, important);
    flushReplaySave(important);
  }

  /* ---------------- Replay Playback Engine ---------------- */
  function buildReplayCheckpoints(data) {
    const frames = data.frames || [];
    const nProvs = S.provs.length;
    const provs = (data.init?.provs || []).map((r) => r.slice());
    const ideos = new Map();
    for (const mn of (data.init?.nations || [])) ideos.set(mn.id, mn.ideo || mn.ideoStart || 'nonaligned');
    let lastBuildings = frames[0]?.buildings || [];
    const checkpoints = [];
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      if (f.provDiff) {
        for (const [idx, cid, owner, ann, tf] of f.provDiff) {
          if (idx >= 0 && idx < nProvs) provs[idx] = [cid, owner, ann, tf];
        }
      }
      if (f.ideoDiff) {
        for (const [nid, ideo] of f.ideoDiff) ideos.set(nid, ideo);
      }
      if (f.buildings) lastBuildings = f.buildings;
      if (i % 25 === 0) {
        checkpoints.push({
          frameIdx: i,
          provs: provs.map((r) => r.slice()),
          ideos: new Map(ideos),
          buildings: lastBuildings,
        });
      }
    }
    return checkpoints;
  }

  function applyReplayWorldAtFrame(frameIdx) {
    const data = REP.data;
    if (!data || !data.frames?.length) return;
    const clampedIdx = clamp(frameIdx, 0, data.frames.length - 1);

    // Find nearest checkpoint <= clampedIdx
    let cp = REP.checkpoints[0];
    for (const c of REP.checkpoints) {
      if (c.frameIdx <= clampedIdx) cp = c;
      else break;
    }
    let startIdx = 0;
    const provArr = cp ? cp.provs.map((r) => r.slice()) : (data.init?.provs || []).map((r) => r.slice());
    const ideoMap = cp ? new Map(cp.ideos) : new Map((data.init?.nations || []).map((n) => [n.id, n.ideo || 'nonaligned']));
    let buildings = cp ? cp.buildings : (data.frames[0]?.buildings || []);
    startIdx = cp ? cp.frameIdx : 0;

    for (let i = startIdx; i <= clampedIdx; i++) {
      const f = data.frames[i];
      if (i > startIdx || !cp) {
        if (f.provDiff) {
          for (const [idx, cid, owner, ann, tf] of f.provDiff) {
            if (idx >= 0 && idx < S.provs.length) provArr[idx] = [cid, owner, ann, tf];
          }
        }
        if (f.ideoDiff) {
          for (const [nid, ideo] of f.ideoDiff) ideoMap.set(nid, ideo);
        }
      }
      if (f.buildings) buildings = f.buildings;
    }

    let mapChanged = false;
    for (let i = 0; i < S.provs.length && i < provArr.length; i++) {
      const p = S.provs[i];
      const [cid, owner, ann, tf] = provArr[i];
      const nextAnn = !!ann;
      const nextTf = tf || null;
      if (p.cid !== cid || p.owner !== owner || !!p.annexed !== nextAnn || (p.takenFrom || null) !== nextTf) {
        p.cid = cid;
        p.owner = owner;
        p.annexed = nextAnn;
        p.takenFrom = nextTf;
        mapChanged = true;
      }
    }

    for (const [id, ideo] of ideoMap) {
      const n = nation(id);
      if (n && n.ideo !== ideo) {
        n.ideo = ideo;
        n.name = nationNameForIdeo(n, ideo);
        n.color = ideologyColor(n, ideo);
        if (n.baseEl) {
          n.baseEl.setAttribute('fill', n.color);
          n.baseEl.setAttribute('stroke', n.color);
        }
        mapChanged = true;
      }
    }

    // Apply buildings
    S.cities = [];
    S.factories = [];
    S.universities = [];
    S.docks = [];
    S.airbases = [];
    for (const b of (buildings || [])) {
      const [id, kind, cid, lon, lat, lvl, active, name, coastal, tradeTargetId] = b;
      const obj = { id, cid, lon, lat, level: lvl, active: !!active, name: name || kind, coastal: !!coastal, tradeTargetId: tradeTargetId || null };
      if (kind === 'city') S.cities.push(obj);
      else if (kind === 'factory') S.factories.push(obj);
      else if (kind === 'university') S.universities.push(obj);
      else if (kind === 'dock') S.docks.push(obj);
      else if (kind === 'airbase') S.airbases.push(obj);
    }

    const f = data.frames[clampedIdx];
    S.pairRel = new Map();
    S.rel = new Map();
    for (const k of (f.wars || [])) {
      S.pairRel.set(k, 'war');
      const [a, b] = k.split('|');
      if (a === S.player) S.rel.set(b, 'war');
      else if (b === S.player) S.rel.set(a, 'war');
    }
    for (const k of (f.allies || [])) {
      S.pairRel.set(k, 'ally');
      const [a, b] = k.split('|');
      if (a === S.player) S.rel.set(b, 'ally');
      else if (b === S.player) S.rel.set(a, 'ally');
    }

    if (mapChanged || REP.appliedFrameIdx < 0) {
      recomputeNeighbours();
      paint();
    } else {
      rebuildOutlines();
      renderCities();
      renderFactories();
      renderUniversities();
      renderDocks();
      renderAirbases();
    }
    REP.appliedFrameIdx = clampedIdx;
  }

  function applyReplayAtTime(tSec, forceWorld = false) {
    const data = REP.data;
    if (!data || !data.frames?.length) return;
    const frames = data.frames;
    const maxT = Math.max(0.1, data.durationSec || frames[frames.length - 1].t || 0.1);
    REP.t = clamp(tSec, 0, maxT);

    // Find bracketing frame index
    let idx = 0;
    for (let i = 0; i < frames.length; i++) {
      if (frames[i].t <= REP.t) idx = i;
      else break;
    }
    if (forceWorld || idx !== REP.appliedFrameIdx) {
      applyReplayWorldAtFrame(idx);
    }

    const f0 = frames[idx];
    const f1 = frames[Math.min(frames.length - 1, idx + 1)];
    const span = f1.t > f0.t ? (REP.t - f0.t) / (f1.t - f0.t) : 0;
    const alpha = clamp(span, 0, 1);

    const interpMap = (arr, idxId = 0) => new Map((arr || []).map((x) => [x[idxId], x]));
    const a1 = interpMap(f1.armies);
    S.armies = (f0.armies || []).map((r) => {
      const nxt = a1.get(r[0]);
      return {
        id: r[0], cid: r[1],
        lon: nxt ? r[2] + (nxt[2] - r[2]) * alpha : r[2],
        lat: nxt ? r[3] + (nxt[3] - r[3]) * alpha : r[3],
        inf: nxt ? Math.round(r[4] + (nxt[4] - r[4]) * alpha) : r[4],
        lvl: r[5], battling: !!r[6],
      };
    });

    const sh1 = interpMap(f1.ships);
    S.ships = (f0.ships || []).map((r) => {
      const nxt = sh1.get(r[0]);
      const inf = nxt ? Math.round(r[4] + (nxt[4] - r[4]) * alpha) : r[4];
      return {
        id: r[0], cid: r[1],
        lon: nxt ? r[2] + (nxt[2] - r[2]) * alpha : r[2],
        lat: nxt ? r[3] + (nxt[3] - r[3]) * alpha : r[3],
        cargo: inf > 0 ? { inf, lvl: 1 } : null,
        battling: !!r[5],
      };
    });

    const tb1 = interpMap(f1.tradeBoats);
    S.tradeBoats = (f0.tradeBoats || []).map((r) => {
      const nxt = tb1.get(r[0]);
      return {
        id: r[0], cid: r[1],
        lon: nxt ? r[2] + (nxt[2] - r[2]) * alpha : r[2],
        lat: nxt ? r[3] + (nxt[3] - r[3]) * alpha : r[3],
        leg: r[4], hp: r[5], homeCityId: r[6], targetCityId: r[7],
      };
    });

    const pl1 = interpMap(f1.planes);
    S.planes = (f0.planes || []).map((r) => {
      const nxt = pl1.get(r[0]);
      return {
        id: r[0], cid: r[1], kind: r[2] === 'f' ? 'fighter' : 'jet',
        lon: nxt ? r[3] + (nxt[3] - r[3]) * alpha : r[3],
        lat: nxt ? r[4] + (nxt[4] - r[4]) * alpha : r[4],
        hp: r[5], heading: r[6],
      };
    });

    const ms1 = interpMap(f1.missiles);
    S.missiles = (f0.missiles || []).map((r) => {
      const nxt = ms1.get(r[0]);
      return {
        id: r[0], cid: r[1],
        fromLon: r[2], fromLat: r[3], toLon: r[4], toLat: r[5],
        lon: nxt ? r[6] + (nxt[6] - r[6]) * alpha : r[6],
        lat: nxt ? r[7] + (nxt[7] - r[7]) * alpha : r[7],
      };
    });

    renderArmies();
    renderShips();
    renderTradeBoats();
    renderPlanes();
    renderMissiles();

    // Sync Replay Bar UI
    if ($('#replayTime')) $('#replayTime').textContent = `${fmtCountdown(REP.t)} / ${fmtCountdown(maxT)}`;
    if ($('#replayScrub')) $('#replayScrub').value = String(Math.round((REP.t / maxT) * 1000));
    const weObj = f0.we ? WORLD_EVENTS.find((w) => w.id === f0.we) : null;
    if ($('#replayWorldEvent')) {
      $('#replayWorldEvent').textContent = weObj ? `World Event: ${weObj.name} (${weObj.desc})` : 'World Event: None';
    }
    if ($('#turnStamp')) $('#turnStamp').textContent = fmtCountdown(REP.t);

    // Update live rail summary/active event highlight cleanly
    if (REP.railTab === 'standings' && Math.floor(REP.t) !== Math.floor(REP._lastStandingSec || -1)) {
      REP._lastStandingSec = Math.floor(REP.t);
      renderRail();
    } else if (REP.railTab !== 'standings') {
      const sec = Math.floor(REP.t);
      if (sec !== REP._lastHighlightSec) {
        REP._lastHighlightSec = sec;
        const rows = document.querySelectorAll('.replay-ev-row[data-ev-t]');
        let latestPast = null;
        for (const r of rows) {
          const et = Number(r.dataset.evT);
          const isPast = et <= REP.t + 0.5;
          r.classList.toggle('active', false);
          if (isPast) latestPast = r;
        }
        if (latestPast) latestPast.classList.add('active');
      }
    }
  }

  function focusReplaySpot(lon, lat) {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return;
    const [x, y] = llXY(lon, lat);
    const k = Math.max(S.k || 1, 2.6);
    const tx = 500 - x * k;
    const ty = 276 - y * k;
    d3.select(mapSvg).transition().duration(380).call(S.zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(k));
    const ring = sEl('circle', { class: 'replay-ping', cx: x.toFixed(2), cy: y.toFixed(2), r: (14 / k).toFixed(2) });
    ghostG.appendChild(ring);
    setTimeout(() => ring.remove(), 1150);
  }

  function renderReplayMarkers() {
    const box = $('#replayMarkers');
    const data = REP.data;
    if (!box || !data) return;
    box.textContent = '';
    const maxT = Math.max(0.1, data.durationSec || 0.1);
    const chapters = (data.events || []).filter((ev) => ev.chapter);
    for (const ev of chapters.slice(0, 80)) {
      const pct = clamp((ev.t / maxT) * 100, 0, 100);
      const dot = el('button', `replay-marker ${ev.kind}`);
      dot.type = 'button';
      dot.style.left = `${pct.toFixed(2)}%`;
      dot.title = `${fmtCountdown(ev.t)} · ${ev.text}`;
      dot.addEventListener('click', (e) => {
        e.stopPropagation();
        applyReplayAtTime(Math.max(0, ev.t - 1.5), true);
        if (ev.lon != null && ev.lat != null) focusReplaySpot(ev.lon, ev.lat);
      });
      box.appendChild(dot);
    }
  }

  function renderReplayRail(body) {
    const data = REP.data;
    if (!data) return;

    const head = el('section', 'rail-block');
    head.innerHTML = `
      <p class="eyebrow">Match Replay</p>
      <div class="replay-rail-tabs">
        <button type="button" class="btn btn-mini ${REP.railTab === 'chapters' ? 'btn-primary' : 'btn-ghost'}" data-rep-tab="chapters">Wars (${(data.events || []).filter((e) => e.chapter).length})</button>
        <button type="button" class="btn btn-mini ${REP.railTab === 'actions' ? 'btn-primary' : 'btn-ghost'}" data-rep-tab="actions">Actions</button>
        <button type="button" class="btn btn-mini ${REP.railTab === 'standings' ? 'btn-primary' : 'btn-ghost'}" data-rep-tab="standings">Standings</button>
      </div>`;
    head.querySelectorAll('[data-rep-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        REP.railTab = b.dataset.repTab;
        renderRail();
      });
    });
    body.appendChild(head);

    if (REP.railTab === 'standings') {
      const sec = el('section', 'rail-block');
      sec.appendChild(el('p', 'eyebrow', `Standings at ${fmtCountdown(REP.t)}`));
      const counts = new Map();
      for (const p of S.provs) {
        if (!p.owner) continue;
        counts.set(p.owner, (counts.get(p.owner) || 0) + 1);
      }
      const list = [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 18);
      const wrap = el('div', 'asset-list');
      for (const [cid, provCnt] of list) {
        const n = nation(cid);
        const pName = data.playerNames?.[cid];
        const inf = S.armies.filter((a) => a.cid === cid).reduce((s, a) => s + (a.inf || 0), 0);
        const row = el('button', 'asset-row');
        row.innerHTML = `
          <span class="ai flag" style="background-image:url('${nationFlagUrl(n, 40)}')"></span>
          <span class="an">${esc(pName ? `${pName} (${n ? n.name : cid})` : (n ? n.name : cid))}</span>
          <span class="av">${provCnt} prov · ${fmt(inf)} inf</span>`;
        row.addEventListener('click', () => {
          const cap = S.provs.find((p) => p.owner === cid && p.capital) || S.provs.find((p) => p.owner === cid);
          if (cap) focusReplaySpot(cap.center[0], cap.center[1]);
        });
        wrap.appendChild(row);
      }
      sec.appendChild(wrap);

      const warPairs = [];
      for (const [k, v] of S.pairRel) {
        if (v === 'war') warPairs.push(k.split('|'));
      }
      const wSec = el('section', 'rail-block');
      wSec.appendChild(el('p', 'eyebrow', `Active Wars (${warPairs.length})`));
      if (!warPairs.length) {
        wSec.appendChild(el('p', 'empty', 'No active wars at this timestamp.'));
      } else {
        const wList = el('div', 'replay-ev-list');
        for (const [a, b] of warPairs.slice(0, 20)) {
          const row = el('div', 'replay-ev-row');
          row.innerHTML = `<span class="replay-ev-text">${esc(nation(a)?.name || a)} vs ${esc(nation(b)?.name || b)}</span>`;
          wList.appendChild(row);
        }
        wSec.appendChild(wList);
      }
      body.append(sec, wSec);
      return;
    }

    const filterBox = el('section', 'rail-block');
    const actors = new Map();
    for (const ev of (data.events || [])) {
      if (ev.actorCid) actors.set(ev.actorCid, ev.playerName ? `${ev.playerName} (${ev.actorName})` : ev.actorName);
    }
    const actorOpts = [...actors.entries()].sort((a, b) => a[1].localeCompare(b[1]));
    filterBox.innerHTML = `
      <div class="replay-filter-row">
        <select id="repFilterActor" aria-label="Filter by player or nation">
          <option value="all">All Players &amp; Nations</option>
          ${actorOpts.map(([cid, label]) => `<option value="${esc(cid)}"${REP.filterActor === cid ? ' selected' : ''}>${esc(label)}</option>`).join('')}
        </select>
        ${REP.railTab === 'actions' ? `
          <select id="repFilterKind" aria-label="Filter action type">
            <option value="all"${REP.filterKind === 'all' ? ' selected' : ''}>All Actions</option>
            <option value="war"${REP.filterKind === 'war' ? ' selected' : ''}>Wars</option>
            <option value="capture"${REP.filterKind === 'capture' ? ' selected' : ''}>Captures</option>
            <option value="build"${REP.filterKind === 'build' ? ' selected' : ''}>Builds</option>
            <option value="trade"${REP.filterKind === 'trade' ? ' selected' : ''}>Trading</option>
            <option value="nuke"${REP.filterKind === 'nuke' ? ' selected' : ''}>Nukes</option>
          </select>` : ''}
      </div>`;
    $('#repFilterActor', filterBox)?.addEventListener('change', (e) => { REP.filterActor = e.target.value; renderRail(); });
    $('#repFilterKind', filterBox)?.addEventListener('change', (e) => { REP.filterKind = e.target.value; renderRail(); });

    let items = (data.events || []);
    if (REP.railTab === 'chapters') items = items.filter((ev) => ev.chapter);
    else if (REP.filterKind !== 'all') items = items.filter((ev) => ev.kind === REP.filterKind);
    if (REP.filterActor !== 'all') items = items.filter((ev) => ev.actorCid === REP.filterActor || ev.targetCid === REP.filterActor);

    const list = el('div', 'replay-ev-list');
    if (!items.length) {
      list.appendChild(el('p', 'empty', REP.railTab === 'chapters' ? 'No wars or major chapters recorded.' : 'No matching player actions.'));
    } else {
      for (const ev of items) {
        const row = el('button', 'replay-ev-row');
        row.type = 'button';
        row.dataset.evT = String(ev.t);
        if (ev.t <= REP.t + 0.5 && ev.t >= REP.t - 4) row.classList.add('active');
        row.innerHTML = `
          <div class="replay-ev-top">
            <span class="replay-ev-kind ${esc(ev.kind)}">${esc(ev.kind)}</span>
            <span>${fmtCountdown(ev.t)}</span>
          </div>
          <div class="replay-ev-text">${esc(ev.text)}</div>`;
        row.addEventListener('click', () => {
          applyReplayAtTime(Math.max(0, ev.t - 1.5), true);
          if (ev.lon != null && ev.lat != null) focusReplaySpot(ev.lon, ev.lat);
        });
        list.appendChild(row);
      }
    }
    filterBox.appendChild(list);
    body.appendChild(filterBox);
  }

  function stepReplayLoop(now) {
    if (S.phase !== 'replay' || !REP.playing || !REP.data) { REP.rafId = 0; return; }
    const dt = Math.min(0.1, Math.max(0, (now - (REP.lastRaf || now)) / 1000));
    REP.lastRaf = now;
    const maxT = Math.max(0.1, REP.data.durationSec || 0.1);
    const nextT = REP.t + dt * (REP.speed || 1);
    if (nextT >= maxT) {
      applyReplayAtTime(maxT);
      REP.playing = false;
      if ($('#replayPlayBtn')) $('#replayPlayBtn').textContent = 'Play';
      REP.rafId = 0;
      return;
    }
    applyReplayAtTime(nextT);
    REP.rafId = requestAnimationFrame(stepReplayLoop);
  }

  function setReplayPlaying(play) {
    if (S.phase !== 'replay' || !REP.data) return;
    if (play && REP.t >= (REP.data.durationSec || 0) - 0.05) {
      applyReplayAtTime(0, true);
    }
    REP.playing = !!play;
    if ($('#replayPlayBtn')) $('#replayPlayBtn').textContent = REP.playing ? 'Pause' : 'Play';
    if (REP.playing) {
      REP.lastRaf = performance.now();
      if (!REP.rafId) REP.rafId = requestAnimationFrame(stepReplayLoop);
    } else if (REP.rafId) {
      cancelAnimationFrame(REP.rafId);
      REP.rafId = 0;
    }
  }

  function enterReplayMode(data) {
    if (!data || !data.frames?.length) {
      toast('No replay frames found for this match', 'warn');
      return;
    }
    mpLoopId++;
    clearTimeout(mpPollTimer);
    animRunning = false;

    S.phase = 'replay';
    S.multiplayer = false;
    S.buildKind = null;
    S.nukeMode = false;
    S.giveTo = null;
    S.selArmy = null;
    S.selShip = null;
    S.selTradeBoat = null;
    S.selPlane = null;
    S.selProv = null;
    S.selNation = null;
    S.player = data.playerCid || '';
    S.customMapActive = !!data.init?.customMapActive;
    S.customMapMeta = data.init?.customMapMeta ? { ...data.init.customMapMeta } : { name: 'World', author: 'Atlas of War' };

    // Restore nations from replay init snapshot (preserves custom flags, names, ideology colors)
    const oldBase = new Map();
    for (const n of S.nations.values()) if (n.baseEl) oldBase.set(n.id, n.baseEl);
    if (data.init?.nations?.length) {
      S.nations.clear();
      for (const mn of data.init.nations) {
        const baseEl = oldBase.get(mn.id) || baseG?.querySelector(`path[data-cid="${mn.id}"]`) || null;
        if (baseEl) {
          baseEl.setAttribute('fill', mn.color);
          baseEl.setAttribute('stroke', mn.color);
        }
        S.nations.set(mn.id, {
          ...mn,
          area: mn.area || 10,
          baseEl,
        });
      }
    }
    ideoCache.clear();
    ideoPending.clear();

    document.body.classList.remove('menu-open', 'setup-open', 'editor-open', 'giving', 'nuke-mode');
    document.body.classList.add('replay-mode');
    $('#mainMenu').hidden = true;
    $('#setup').hidden = true;
    $('#multiMenu').hidden = true;
    $('#communityMenu').hidden = true;
    $('#difficultyMenu').hidden = true;
    $('#editorHudBar').hidden = true;
    $('#replayBar').hidden = false;

    const pN = S.player ? nation(S.player) : null;
    setFlag($('#flagImg'), $('#flagFallback'), pN?.cca2 || '', pN?.name || 'Replay', pN ? nationFlagUrl(pN, 80) : '');
    if ($('#nationLine')) $('#nationLine').textContent = `Replay · ${data.mode === 'multiplayer' ? 'Multiplayer' : 'Singleplayer'}`;
    if ($('#replayTitle')) $('#replayTitle').textContent = `${data.playerName || 'Match'} (${data.mode === 'multiplayer' ? 'Multiplayer' : `Singleplayer · ${data.difficulty || 'medium'}`})`;

    REP.data = data;
    REP.duration = Math.max(0.1, data.durationSec || data.frames[data.frames.length - 1]?.t || 0.1);
    REP.t = 0;
    REP.speed = 1;
    REP.appliedFrameIdx = -1;
    REP.railTab = 'chapters';
    REP.filterActor = 'all';
    REP.filterKind = 'all';
    REP.checkpoints = buildReplayCheckpoints(data);

    for (const b of document.querySelectorAll('.replay-spd-btn')) {
      b.classList.toggle('active', Number(b.dataset.replaySpeed) === 1);
    }

    // Populate dispatch log with summary
    S.log = (data.events || []).slice(-40).reverse().map((ev) => ({
      text: `[${fmtCountdown(ev.t)}] ${ev.text}`,
      cls: ev.kind === 'war' || ev.kind === 'nuke' ? 'war' : (ev.kind === 'peace' || ev.kind === 'ally' || ev.kind === 'trade' ? 'gain' : 'diplo'),
    }));
    renderLog();
    renderReplayMarkers();
    applyReplayAtTime(0, true);
    renderRail();
    setReplayPlaying(true);
  }

  function exitReplayMode() {
    setReplayPlaying(false);
    REP.data = null;
    REP.checkpoints = [];
    REP.appliedFrameIdx = -1;
    document.body.classList.remove('replay-mode');
    $('#replayBar').hidden = true;
    S.cities = []; S.factories = []; S.universities = []; S.docks = []; S.airbases = [];
    S.armies = []; S.ships = []; S.tradeBoats = []; S.planes = []; S.nukes = []; S.missiles = []; S.blasts = [];
    S.player = null;
    S.pick = null;
    S.phase = 'setup';
    resetToDefaultWorld();
    renderHUD();
    renderRail();
    if ($('#flagFallback')) { $('#flagFallback').hidden = false; $('#flagFallback').textContent = 'AW'; }
    if ($('#flagImg')) $('#flagImg').hidden = true;
    if ($('#nationLine')) $('#nationLine').textContent = 'Choose a nation';
    if ($('#turnStamp')) $('#turnStamp').textContent = 'Live';
    document.body.classList.add('menu-open');
    $('#mainMenu').hidden = false;
    refreshReplayMenuUI();
  }

  async function openLatestReplayForCurrentAccount() {
    const meta = getReplayMetaForAccount();
    if (!meta) {
      toast('Play a match first to save a replay to your account', 'warn');
      return;
    }
    const data = await loadReplayForAccount();
    if (!data) {
      toast('Replay data could not be loaded', 'warn');
      return;
    }
    enterReplayMode(data);
  }

  /* ---------------- difficulty ---------------- */
  function syncWorldEventsToggle(val) {
    S.worldEventsEnabled = !!val;
    if ($('#worldEventsOpt')) $('#worldEventsOpt').checked = S.worldEventsEnabled;
    if ($('#setupWorldEventsOpt')) $('#setupWorldEventsOpt').checked = S.worldEventsEnabled;
  }

  function chooseDifficulty(onPick, onBack, note = '') {
    const menu = $('#difficultyMenu');
    menu.hidden = false;
    $('#difficultyNote').textContent = note;
    $('#difficultyBack').hidden = !onBack;
    syncWorldEventsToggle(S.worldEventsEnabled);
    $('#difficultyBack').onclick = () => { menu.hidden = true; onBack(); };
    for (const b of menu.querySelectorAll('[data-difficulty]')) {
      b.onclick = () => {
        S.difficulty = b.dataset.difficulty;
        const opt = $('#worldEventsOpt');
        if (opt) syncWorldEventsToggle(opt.checked);
        menu.hidden = true;
        onPick();
      };
    }
  }

  /* ---------------- visual themes & settings ---------------- */
  const THEME_KEY = 'aow_theme_v1';
  const THEME_DEFS = [
    {
      id: 'classic',
      name: 'Classic',
      tag: 'Default',
      desc: 'Dark teal oceans · gold borders',
      seaFill: 'url(#seaGlow)',
    },
    {
      id: 'hoi4',
      name: 'Imperial Theme',
      tag: 'Grand Strategy',
      desc: 'Steel brass HUD · 3D relief · border ribbons',
      seaFill: 'url(#hoi4SeaGlow)',
    },
    {
      id: 'realistic',
      name: 'Realistic',
      tag: 'Terrain Textures',
      desc: 'Satellite relief · bathymetric oceans',
      seaFill: 'url(#realisticSeaGlow)',
    },
    {
      id: 'antique',
      name: 'Antique Atlas',
      tag: 'Cartography',
      desc: 'Aged parchment · sepia ink · mahogany',
      seaFill: 'url(#antiqueSeaGlow)',
    },
    {
      id: 'arctic',
      name: 'Arctic Command',
      tag: 'Polar Frost',
      desc: 'Glacial terrain · frost shelves · titanium',
      seaFill: 'url(#arcticSeaGlow)',
    },
    {
      id: 'tactical',
      name: 'War Room CRT',
      tag: 'Radar Ops',
      desc: 'Phosphor grid · vector coastlines',
      seaFill: 'url(#tacticalSeaGlow)',
    },
  ];
  const VALID_THEMES = new Set(THEME_DEFS.map((t) => t.id));
  const normalizeThemeId = (id) => (VALID_THEMES.has(id) ? id : 'classic');
  const getThemeDef = (id) => THEME_DEFS.find((t) => t.id === normalizeThemeId(id)) || THEME_DEFS[0];

  function applyTheme(themeId, persist = true) {
    const id = normalizeThemeId(themeId);
    const def = getThemeDef(id);
    S.theme = id;
    for (const tid of VALID_THEMES) document.body.classList.remove(`theme-${tid}`);
    document.body.classList.add(`theme-${id}`);
    if (seaRect) seaRect.setAttribute('fill', def.seaFill);
    if (earthOceanBase) {
      const src = id === 'realistic'
        ? './src/assets/images/earth_realistic_naturalearth.jpg'
        : id === 'arctic'
          ? './src/assets/images/earth_arctic_naturalearth.jpg'
          : id === 'hoi4'
            ? './src/assets/images/earth_hoi4_terrain.jpg'
            : '';
      if (earthOceanBase.getAttribute('href') !== src) earthOceanBase.setAttribute('href', src);
    }
    if (S.provs && S.provs.length) paint();
    if (persist) {
      try { localStorage.setItem(THEME_KEY, id); } catch {}
    }
  }

  function buildThemePreviewHtml(t, active) {
    const id = t.id;
    const isHoi = id === 'hoi4';
    const isReal = id === 'realistic';
    const isAnt = id === 'antique';
    const isArc = id === 'arctic';
    const isTac = id === 'tactical';

    const seaBg = isReal
      ? `<rect width="180" height="92" fill="#09243d"/>
         <image href="./src/assets/images/earth_realistic_naturalearth.jpg" x="-175" y="-12" width="380" height="210" preserveAspectRatio="xMidYMid slice"/>`
      : isHoi
        ? `<rect width="180" height="92" fill="#172430"/>
           <image href="./src/assets/images/earth_hoi4_terrain.jpg" x="-175" y="-12" width="380" height="210" preserveAspectRatio="xMidYMid slice" opacity="0.82"/>`
        : isAnt
          ? `<rect width="180" height="92" fill="#cfb989"/>
             <image href="./src/assets/images/antique_parchment_tex_1796046247763.jpg" x="0" y="0" width="180" height="92" preserveAspectRatio="xMidYMid slice" opacity="0.76" style="mix-blend-mode:multiply"/>`
          : isArc
            ? `<rect width="180" height="92" fill="#11283b"/>
               <image href="./src/assets/images/earth_arctic_naturalearth.jpg" x="-175" y="-12" width="380" height="210" preserveAspectRatio="xMidYMid slice"/>`
            : isTac
              ? `<rect width="180" height="92" fill="#030b09"/>`
              : `<rect width="180" height="92" fill="#0a1517"/>`;

    const gridColor = isReal ? 'rgba(125,188,232,0.16)'
      : isHoi ? 'rgba(14,24,36,0.48)'
      : isAnt ? 'rgba(88,58,32,0.32)'
      : isArc ? 'rgba(164,218,252,0.18)'
      : isTac ? 'rgba(46,232,162,0.2)'
      : '#173034';

    const c1 = isHoi ? '#252b32' : isReal ? '#4a7a56' : isAnt ? '#8fa176' : isArc ? '#5f8a99' : isTac ? '#1a5a44' : '#3d705d';
    const c2 = isHoi ? '#9e5d7a' : isReal ? '#8b7341' : isAnt ? '#c39758' : isArc ? '#7896b2' : isTac ? '#635328' : '#8e6d37';
    const c3 = isHoi ? '#9e7d47' : isReal ? '#874c45' : isAnt ? '#a35d4c' : isArc ? '#8e6274' : isTac ? '#642c33' : '#834541';

    const borderStroke = isHoi ? '#0b0e12'
      : isReal ? '#0b1216'
      : isAnt ? '#2a190d'
      : isArc ? '#0e1b26'
      : isTac ? '#34e09e'
      : '#04100f';
    const borderW = isHoi ? '1.35' : isAnt ? '1.3' : isReal ? '1.05' : isTac ? '0.85' : '1.0';
    const ownGlow = isHoi ? '#e8be66' : isAnt ? '#b54524' : isArc ? '#8cd8ff' : isTac ? '#f0b347' : '#ffe588';

    const clipId = `tpClip_${id}`;
    const c2ClipId = `tpC2_${id}`;
    const c3ClipId = `tpC3_${id}`;
    const landFillOpacity = isTac ? '0.68' : (isReal || isArc) ? '0.32' : '0.84';

    const landShapes = isHoi
      ? `
        <path d="M16,12 L68,9 L84,26 L73,53 L34,60 L14,40 Z" fill="#232930" fill-opacity="0.72"/>
        <g clip-path="url(#${c2ClipId})">
          <path d="M68,9 L126,11 L134,35 L108,61 L73,53 L84,26 Z" fill="${c2}" fill-opacity="0.44"/>
          <path d="M68,9 L126,11 L134,35 L108,61 L73,53 L84,26 Z" fill="none" stroke="#c9729a" stroke-width="8" stroke-opacity="0.48" stroke-linejoin="round"/>
          <path d="M68,9 L126,11 L134,35 L108,61 L73,53 L84,26 Z" fill="none" stroke="#ea9ec1" stroke-width="2.2" stroke-opacity="0.9" stroke-linejoin="round"/>
        </g>
        <g clip-path="url(#${c3ClipId})">
          <path d="M126,11 L166,18 L160,54 L128,63 L108,61 L134,35 Z" fill="${c3}" fill-opacity="0.44"/>
          <path d="M126,11 L166,18 L160,54 L128,63 L108,61 L134,35 Z" fill="none" stroke="#c7a05a" stroke-width="8" stroke-opacity="0.48" stroke-linejoin="round"/>
          <path d="M126,11 L166,18 L160,54 L128,63 L108,61 L134,35 Z" fill="none" stroke="#e8c37d" stroke-width="2.2" stroke-opacity="0.9" stroke-linejoin="round"/>
        </g>
      `
      : `
        <path d="M16,12 L68,9 L84,26 L73,53 L34,60 L14,40 Z" fill="${c1}" fill-opacity="${landFillOpacity}"/>
        <path d="M68,9 L126,11 L134,35 L108,61 L73,53 L84,26 Z" fill="${c2}" fill-opacity="${landFillOpacity}"/>
        <path d="M126,11 L166,18 L160,54 L128,63 L108,61 L134,35 Z" fill="${c3}" fill-opacity="${landFillOpacity}"/>
      `;

    const landTexOverlay = isReal
      ? `<g clip-path="url(#${clipId})">
           <image href="./src/assets/images/earth_realistic_hillshade.jpg" x="-175" y="-12" width="380" height="210" preserveAspectRatio="xMidYMid slice" opacity="0.54" style="mix-blend-mode:multiply"/>
         </g>`
      : isAnt
        ? `<g clip-path="url(#${clipId})">
             <image href="./src/assets/images/antique_parchment_tex_1796046247763.jpg" x="0" y="0" width="180" height="92" preserveAspectRatio="xMidYMid slice" opacity="0.46" style="mix-blend-mode:multiply"/>
           </g>`
        : isArc
          ? `<g clip-path="url(#${clipId})">
               <image href="./src/assets/images/earth_realistic_hillshade.jpg" x="-175" y="-12" width="380" height="210" preserveAspectRatio="xMidYMid slice" opacity="0.48" style="mix-blend-mode:multiply"/>
             </g>`
          : isTac
            ? `<g clip-path="url(#${clipId})">
                 <path d="M0,18 H180 M0,36 H180 M0,54 H180 M0,72 H180 M36,0 V92 M72,0 V92 M108,0 V92 M144,0 V92" stroke="rgba(46,232,162,0.16)" stroke-width="0.5"/>
               </g>`
            : '';

    const coastGlowColor = isReal ? 'rgba(82,206,245,0.42)'
      : isHoi ? 'rgba(92,152,202,0.34)'
      : isAnt ? 'rgba(94,62,34,0.28)'
      : isArc ? 'rgba(182,232,255,0.46)'
      : isTac ? 'rgba(46,232,162,0.48)'
      : '';
    const coastGlow = coastGlowColor
      ? `<path d="M16,12 L68,9 L126,11 L166,18 L160,54 L128,63 L108,61 L73,53 L34,60 L14,40 Z" fill="none" stroke="${coastGlowColor}" stroke-width="3.2" stroke-linejoin="round"/>`
      : '';

    const hoi4Labels = isHoi
      ? `<text x="103" y="34" text-anchor="middle" font-size="8.2" font-family="Cinzel, Georgia, serif" font-weight="700" letter-spacing="1.2" fill="rgba(255,255,255,0.74)" stroke="rgba(8,12,16,0.78)" stroke-width="1.2" paint-order="stroke fill" transform="rotate(-11 103 34)">POLAND</text>
         <text x="144" y="40" text-anchor="middle" font-size="5.4" font-family="Cinzel, Georgia, serif" font-weight="700" letter-spacing="0.8" fill="rgba(255,255,255,0.72)" stroke="rgba(8,12,16,0.78)" stroke-width="0.9" paint-order="stroke fill" transform="rotate(14 144 40)">ROMANIA</text>`
      : '';

    const hudRight = isHoi
      ? `<span class="tp-hud-stats"><span class="tp-hud-gold">240</span><span style="background:#3e6e36;border:1px solid #6ea362;color:#f1f6ec;padding:1px 4px;border-radius:1px;">Build</span></span>`
      : `<span class="tp-hud-gold">240 Res</span>`;

    const unitCounter = isHoi
      ? `<g>
           <rect x="40" y="29" width="22" height="11" rx="0.5" fill="#18231a" stroke="#d8b25c" stroke-width="1"/>
           <rect x="41.2" y="30.2" width="2" height="8.6" fill="#5da668"/>
           <text x="52" y="37" text-anchor="middle" font-size="6.4" font-family="IBM Plex Mono, monospace" font-weight="600" fill="#f4efe4">12k</text>
         </g>`
      : `<g>
           <rect x="97" y="35" width="22" height="12" rx="2" fill="${isAnt ? '#24160d' : isTac ? '#04120c' : '#050c0d'}" stroke="${ownGlow}" stroke-width="1"/>
           <text x="108" y="43.5" text-anchor="middle" font-size="6.8" font-family="IBM Plex Mono, monospace" font-weight="600" fill="#ece5d5">12k</text>
         </g>`;

    return `
      <div class="theme-preview-box">
        <div class="tp-hud ${id}">
          <span>Atlas of War</span>
          ${hudRight}
        </div>
        <div class="tp-map">
          <svg viewBox="0 0 180 92" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <clipPath id="${clipId}">
                <path d="M16,12 L68,9 L126,11 L166,18 L160,54 L128,63 L108,61 L73,53 L34,60 L14,40 Z"/>
              </clipPath>
              ${isHoi ? `
              <clipPath id="${c2ClipId}">
                <path d="M68,9 L126,11 L134,35 L108,61 L73,53 L84,26 Z"/>
              </clipPath>
              <clipPath id="${c3ClipId}">
                <path d="M126,11 L166,18 L160,54 L128,63 L108,61 L134,35 Z"/>
              </clipPath>` : ''}
            </defs>
            ${seaBg}
            <path d="M0,23 H180 M0,46 H180 M0,69 H180 M45,0 V92 M90,0 V92 M135,0 V92" stroke="${gridColor}" stroke-width="0.5" fill="none"/>
            ${coastGlow}
            ${landShapes}
            ${landTexOverlay}
            <path d="M16,12 L68,9 L126,11 L166,18 L160,54 L128,63 L108,61 L73,53 L34,60 L14,40 Z M68,9 L84,26 L73,53 M126,11 L134,35 L108,61" fill="none" stroke="${borderStroke}" stroke-width="${borderW}" stroke-linejoin="round"/>
            ${isHoi ? `<path d="M16,12 L68,9 L84,26 L73,53 L34,60 L14,40 Z" fill="none" stroke="${ownGlow}" stroke-width="1.2" stroke-linejoin="round"/>` : `<path d="M68,9 L126,11 L134,35 L108,61 L73,53 L84,26 Z" fill="none" stroke="${ownGlow}" stroke-width="1.3" stroke-linejoin="round"/>`}
            ${hoi4Labels}
            <circle cx="${isHoi ? '106' : '96'}" cy="${isHoi ? '24' : '27'}" r="2.6" fill="#fff8e6" stroke="${ownGlow}" stroke-width="0.9"/>
            ${unitCounter}
          </svg>
        </div>
        <div class="theme-card-scrim">
          <div class="theme-card-head">
            <span class="theme-card-title">${esc(t.name)}</span>
            <span class="theme-card-state">${active ? 'Active' : esc(t.tag)}</span>
          </div>
          <span class="theme-card-sub">${esc(t.desc)}</span>
        </div>
      </div>`;
  }

  function openSettingsModal() {
    const card = el('div', 'modal-card settings-card');
    card.innerHTML = `
      <div class="mc-head">
        <div>
          <h2>Settings</h2>
          <p>Visual themes, map textures &amp; audio preferences</p>
        </div>
        <button type="button" class="mc-close" data-close aria-label="Close">×</button>
      </div>
      <div class="mc-body">
        <div class="settings-section">
          <span class="settings-label">Game Theme</span>
          <p class="settings-sub">Select any theme preview to change the map, borders, HUD, and counters live.</p>
          <div class="theme-grid" id="themeGrid"></div>
        </div>
        <div class="settings-section">
          <span class="settings-label">Audio</span>
          <div class="settings-row">
            <div class="settings-row-info">
              <strong>Sound Effects</strong>
              <span id="settingsSfxDesc">${S.soundMuted ? 'Muted — silent UI & combat' : 'On — combat, trade, diplomacy & UI audio'}</span>
            </div>
            <button type="button" class="btn btn-sm" id="settingsSfxBtn">${S.soundMuted ? 'Sound: Off' : 'Sound: On'}</button>
          </div>
        </div>
      </div>
      <div class="mc-actions">
        <button type="button" class="btn btn-ghost" id="settingsResetThemeBtn">Reset Classic</button>
        <button type="button" class="btn btn-primary" data-close>Done</button>
      </div>
    `;

    const grid = card.querySelector('#themeGrid');
    const renderCards = () => {
      grid.textContent = '';
      for (const t of THEME_DEFS) {
        const active = S.theme === t.id;
        const btn = el('button', `theme-card${active ? ' active' : ''}`);
        btn.type = 'button';
        btn.dataset.themeId = t.id;
        btn.innerHTML = buildThemePreviewHtml(t, active);
        btn.addEventListener('click', () => {
          applyTheme(t.id, true);
          SFX.click();
          renderCards();
          toast(`Theme: ${t.name}`, 'ok');
        });
        grid.appendChild(btn);
      }
      const resetBtn = card.querySelector('#settingsResetThemeBtn');
      if (resetBtn) resetBtn.disabled = S.theme === 'classic';
    };
    renderCards();

    const sfxBtn = card.querySelector('#settingsSfxBtn');
    const sfxDesc = card.querySelector('#settingsSfxDesc');
    sfxBtn?.addEventListener('click', () => {
      toggleSoundMute();
      sfxBtn.textContent = S.soundMuted ? 'Sound: Off' : 'Sound: On';
      if (sfxDesc) sfxDesc.textContent = S.soundMuted ? 'Muted — silent UI & combat' : 'On — combat, trade, diplomacy & UI audio';
      if (!S.soundMuted) SFX.click();
    });

    card.querySelector('#settingsResetThemeBtn')?.addEventListener('click', () => {
      applyTheme('classic', true);
      SFX.click();
      renderCards();
      toast('Theme reset to Classic', 'ok');
    });

    openModal(card);
  }

  /* ---------------- boot ---------------- */
  function boot() {
    initData();
    initMap();
    recomputeCountryNb();
    applyTheme(S.theme, false);
    // Main menu first — fully cover the screen
    document.body.classList.add('menu-open');
    document.body.classList.remove('setup-open');
    $('#setup').hidden = true;
    $('#mainMenu').hidden = false;
    $('#multiMenu').hidden = true;
    $('#communityMenu').hidden = true;
    renderCountryList('');
    paint();
    renderHUD();
    syncSoundButton();
    syncWorldEventsToggle(S.worldEventsEnabled);
    refreshReplayMenuUI();
    $('#settingsHudBtn')?.addEventListener('click', () => { SFX.click(); openSettingsModal(); });
    $('#btnSettings')?.addEventListener('click', () => { SFX.click(); openSettingsModal(); });
    $('#soundBtn')?.addEventListener('click', toggleSoundMute);
    $('#worldEventsOpt')?.addEventListener('change', (e) => syncWorldEventsToggle(e.target.checked));
    $('#setupWorldEventsOpt')?.addEventListener('change', (e) => syncWorldEventsToggle(e.target.checked));

    $('#btnReplay')?.addEventListener('click', openLatestReplayForCurrentAccount);
    $('#replayPlayBtn')?.addEventListener('click', () => setReplayPlaying(!REP.playing));
    $('#replayExitBtn')?.addEventListener('click', exitReplayMode);
    $('#replayScrub')?.addEventListener('input', (e) => {
      if (S.phase !== 'replay' || !REP.data) return;
      const frac = Number(e.target.value) / 1000;
      applyReplayAtTime(frac * (REP.duration || 0.1));
    });
    document.querySelectorAll('.replay-spd-btn').forEach((b) => {
      b.addEventListener('click', () => {
        REP.speed = Number(b.dataset.replaySpeed) || 1;
        document.querySelectorAll('.replay-spd-btn').forEach((x) => x.classList.toggle('active', x === b));
      });
    });
    window.addEventListener('pagehide', () => { if (S.phase === 'play' && REC.active) flushReplaySave(true); });

    // Menu handlers
    $('#btnSingle').addEventListener('click', () => {
      if (S.customMapActive) resetToDefaultWorld();
      S.multiplayer = false;
      $('#mainMenu').hidden = true;
      chooseDifficulty(() => {
        S.phase = 'setup';
        document.body.classList.remove('menu-open');
        $('#setup').hidden = false;
        $('#setup').classList.remove('hidden');
        $('#lobbyInfo').hidden = true;
        $('#startGame').hidden = false;
        document.body.classList.add('setup-open');
        setHint('Pick a nation to begin — click the map or the list', true);
      }, () => { $('#mainMenu').hidden = false; });
    });
    $('#btnMulti').addEventListener('click', () => {
      if (S.customMapActive) resetToDefaultWorld();
      $('#mainMenu').hidden = true;
      $('#multiMenu').hidden = false;
    });
    $('#btnCommunity')?.addEventListener('click', openCommunityMenu);
    $('#btnEditor')?.addEventListener('click', () => openMapEditor(true));
    $('#commBackBtn')?.addEventListener('click', () => {
      $('#communityMenu').hidden = true;
      $('#mainMenu').hidden = false;
    });
    $('#commRefreshBtn')?.addEventListener('click', fetchCommunityMaps);
    $('#commSearch')?.addEventListener('input', renderCommunityList);
    $('#commImportFileBtn')?.addEventListener('click', () => $('#commFileInput')?.click());
    $('#commFileInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const parsed = JSON.parse(String(r.result || '{}'));
          const rec = {
            id: `file_${Date.now()}`,
            name: parsed.name || file.name.replace(/\.json$/i, ''),
            author: parsed.author || 'File',
            countryCount: Array.isArray(parsed.nations) ? parsed.nations.length : 0,
            createdAt: new Date().toISOString(),
            data: parsed,
          };
          saveLocalCommunityMap(rec);
          fetchCommunityMaps();
          toast(`Loaded "${rec.name}"`, 'ok');
        } catch (err) { toast('Invalid map JSON file', 'warn'); }
      };
      r.readAsText(file);
      e.target.value = '';
    });

    // Account & Editor HUD handlers
    loadAccountSession();
    $('#edAccountBtn')?.addEventListener('click', () => openAccountModal());
    $('#commAccountBtn')?.addEventListener('click', () => openAccountModal());
    $('#edMapName')?.addEventListener('input', (e) => setEditorMapName(e.target.value, e.target));
    $('#edAuthorName')?.addEventListener('input', (e) => { S.customMapMeta.author = e.target.value; });
    $('#edPaintLockBtn')?.addEventListener('click', () => setEditorPaintLock(!S.editorPaintLock));
    $('#edSaveBtn')?.addEventListener('click', openSaveMapModal);
    $('#edMyMapsBtn')?.addEventListener('click', openSavedMapsModal);
    $('#edImportBtn')?.addEventListener('click', () => $('#edFileInput')?.click());
    $('#edFileInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const parsed = JSON.parse(String(r.result || '{}'));
          applyCustomMap(parsed);
          renderRail();
          toast(`Loaded map "${S.customMapMeta.name}"`, 'ok');
        } catch (err) { toast(err.message || 'Could not load map file', 'warn'); }
      };
      r.readAsText(file);
      e.target.value = '';
    });
    $('#edExportBtn')?.addEventListener('click', exportEditorMapFile);
    $('#edPublishBtn')?.addEventListener('click', publishEditorMap);
    $('#edPlayBtn')?.addEventListener('click', () => {
      const data = serializeCurrentMap();
      const card = el('div', 'modal-inner');
      card.innerHTML = `
        <header class="modal-head">
          <div><p class="eyebrow">Play Custom Map</p><h3>${esc(data.name)}</h3></div>
          <button class="modal-x" data-close>×</button>
        </header>
        <p style="font-size:12.5px;color:var(--paper-dim);margin-bottom:12px;">Choose how you want to play this map.</p>
        <div class="menu-buttons" style="margin-top:0;">
          <button type="button" class="btn btn-primary btn-wide" id="edPlaySingle">Singleplayer</button>
          <button type="button" class="btn btn-ghost btn-wide" id="edPlayMulti">Multiplayer</button>
          <button type="button" class="btn btn-ghost btn-wide" data-close>Back to Editor</button>
        </div>`;
      openModal(card);
      $('#edPlaySingle', card).addEventListener('click', () => { closeModal(); launchCustomMapSingleplayer(data); });
      $('#edPlayMulti', card).addEventListener('click', () => { closeModal(); launchCustomMapMultiplayer(data); });
    });
    $('#edExitBtn')?.addEventListener('click', exitMapEditor);

    // Drag-to-paint in Map Editor when Drag Paint lock is enabled
    let edDragging = false;
    mapSvg.addEventListener('pointerdown', (e) => {
      if (e.button === 2) e.preventDefault();
      if (S.phase === 'editor' && S.editorPaintLock && e.button === 0) {
        edDragging = true;
        const ll = screenLL(e);
        const p = ll ? landAt(ll[0], ll[1]) : null;
        if (p) editorPaintProvince(p);
      }
    });
    window.addEventListener('pointerup', () => { edDragging = false; });
    mapSvg.addEventListener('pointermove', (e) => {
      if (edDragging && S.phase === 'editor' && S.editorPaintLock) {
        const ll = screenLL(e);
        const p = ll ? landAt(ll[0], ll[1]) : null;
        if (p) editorPaintProvince(p);
      }
    });

    $('#btnBackMenu').addEventListener('click', () => {
      $('#multiMenu').hidden = true;
      $('#mainMenu').hidden = false;
    });
    $('#btnCreateRoom').addEventListener('click', async () => {
      if (!supabase) { alert('Supabase client not loaded'); return; }
      try {
        const created = await mpRequest("create", { name: currentAccount?.username || "Player" });
        mpSessionToken = created.token; mpRoomId = created.roomId;
        S.roomCode = created.code; S.multiplayer = true;
        $('#roomCode').textContent = created.code; $('#roomInfo').hidden = false;
        $('#multiMenu').hidden = true;
        $('#setup').classList.remove('hidden');
        chooseDifficulty(() => joinRoom(created.code, true), null, `Room code: ${created.code}`);
      } catch (e) { alert(e.message); }
    });
    $('#btnJoinRoom').addEventListener('click', async () => {
      if (!supabase) { alert('Supabase client not loaded'); return; }
      const code = prompt('Enter room code:');
      if (!code) return;
      try {
        const joined = await mpRequest("join", { code: code.toUpperCase(), name: currentAccount?.username || "Player" });
        mpSessionToken = joined.token; mpRoomId = joined.roomId;
        S.roomCode = joined.code; S.multiplayer = true;
        $('#roomCode').textContent = joined.code; $('#roomInfo').hidden = false;
        $('#setup').classList.remove('hidden');
        await joinRoom(joined.code, false);
      } catch (e) { alert(e.message); }
    });

    $('#countrySearch').addEventListener('input', (e) => renderCountryList(e.target.value));
    $('#randomPick').addEventListener('click', () => {
      const pool = playableNations();
      if (pool.length) selectNation(pool[Math.floor(Math.random() * pool.length)].id);
    });
    $('#startGame').addEventListener('click', startGame);
    $('#hostStartBtn')?.addEventListener('click', startServerGame);
    $('#buildBtn').addEventListener('click', openBuild);
    $('#researchBtn')?.addEventListener('click', openResearchTree);
    $('#nukeBtn')?.addEventListener('click', toggleNukeMode);
    $('#flagWrap').addEventListener('click', () => { if (S.phase === 'play') selfRail(); });
    mapSvg.addEventListener('click', onMapClick);
    mapSvg.addEventListener('contextmenu', onMapContext);
    mapSvg.addEventListener('pointermove', updateDockGhost);
    $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (S.giveTo) cancelGive();
        else if (S.nukeMode) cancelNuke();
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

    // everything happens live: factories, political power, research, battles, AI, political choices, rebellions
    setInterval(() => {
      if (S.phase !== 'play' || S.multiplayer) return;
      const nowSec = (Date.now() - S.startedAt) / 1000;
      const pMult = prodMult();
      let gained = 0;
      for (const f of S.factories) {
        if (!f.active || !buildingState(f).usable) continue;
        const amt = rateOf(f);
        if (f.cid === S.player) {
          gained += amt;
        } else {
          const ai = S.ai.get(f.cid);
          if (ai) ai.res += (amt / 10) * aiLevel().income;
        }
        f.acc = (f.acc || 0) + 1;
        if (f.acc >= 10) {
          f.acc = 0;
          if (f.cid === S.player) {
            const realAmt = Math.round(amt * pMult * 10) / 10;
            if (realAmt > 0) fxGain(f.lon, f.lat, `+${realAmt}`);
          }
        }
      }
      if (gained) S.res += (gained * pMult) / 10;

      for (const u of S.universities) {
        if (!u.active || !buildingState(u).usable) continue;
        u.acc = (u.acc || 0) + 1;
        if (u.acc >= CONFIG.uniEvery) {
          u.acc = 0;
          const amt = uniRateOf(u);
          if (u.cid === S.player) {
            S.rp += amt;
            fxGain(u.lon, u.lat, `+${amt} RP`);
          } else {
            const ai = S.ai.get(u.cid);
            if (ai) ai.rp += amt * aiLevel().research;
          }
        }
      }

      S.ppAcc += 1;
      while (S.ppAcc >= CONFIG.ppEvery) { S.ppAcc -= CONFIG.ppEvery; S.pp += 1; }

      if (nowSec >= (S.choicesRefreshAt || 0)) {
        refreshPoliticalChoices(nowSec);
      } else {
        const tm = $('#choicesTimer');
        if (tm) tm.textContent = `Refreshes in ${fmtCountdown(Math.ceil((S.choicesRefreshAt || 0) - nowSec))}`;
      }

      // Every human player owns their own rebellion/economic decisions.
      // The host alone runs shared AI decisions and resolves combat outcomes.
      // Rebellion ownership changes are included in that player's next province snapshot.
      if (!S.multiplayer || S.isHost) {
        tickAI();
        resolveBattles();
      }
      tickWorldEvents(nowSec);
      tickRebellions(nowSec);
      recordReplayTick(nowSec);
      renderHUD();
      updateClock();
    }, 1000);

    // Network snapshots run independently of the one-second economy/AI tick.
    // 500ms keeps remote world changes responsive without flooding Realtime.
    setInterval(() => {
      // Multiplayer state is read from the Supabase-authoritative world poll above.
    }, 500);

    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.protocol === 'file:') {
      window.__AOW = {
        S, CONFIG, IDEOLOGIES, POLITICAL_CHOICES, RESEARCH_TREE, TREATIES, WORLD_EVENTS, SFX, ideoAffinity, ideologyColor, nationFlagUrl, nationFlagUrlForIdeo, nationNameForIdeo,
        landAt, findPath, findSeaPath, findNearestOwnedCoast, openBuild, openResearchTree, openFactory, openUniversity, openCity, openDock, openAirbase,
        buildingProv, buildingState, syncBuildingsInProvince, hasResearch, unlockResearch, uniRateOf, totalRPRate,
        militaryStrengthOf, nationStateSummary, warCondition,
        startGame, selectNation, march, sailShip, orderMove, orderAttackArmy, orderAttackShip, orderAttackTradeBoat, orderEmbark,
        orderShipToLand, orderPlaneFly, orderAttackWithPlane, spawnPlane, toggleNukeMode, cancelNuke, launchNuke, onNukeImpact,
        isCoastalCity, eligibleTradeCities, setCityTradeRoute, spawnTradeBoat, selectTradeBoat,
        geoDistDeg, tradeRouteBaseReward, tradeRoutePayout,
        enterReplayMode, exitReplayMode, loadReplayForAccount, getReplayMetaForAccount,
        eventTradeMult, eventSpeedMult, eventCostMult, eventDamageMult, tickWorldEvents, rollNextWorldEvent, renderWorldEventBanner,
        toggleSoundMute, syncSoundButton,
        renderHUD, paint, selectArmy, selectShip, selectPlane, selectProvince, openNationRail, homeRail,
        selfRail, setIdeology, openTreaty, startGive, giveProvince, capitulate, homeLeft, claimProvince,
        endWar, returnLand, resolveBattles, spawnInfantry, spawnShip, armyProv, renderRail, rebuildBorders,
        rebuildOutlines, notifyAllyWarDeclaration, callDefensiveAllies,
        applyProductivity, refreshPoliticalChoices, declareWarAsPlayer, triggerRebellion, tickRebellions,
        pushAlert, dismissAlert, renderAlerts,
        openMapEditor, exitMapEditor, editorAddCountry, editorDeleteCountry, editorPaintProvince,
        openFlagEditor, serializeCurrentMap, applyCustomMap, resetToDefaultWorld,
        openCommunityMenu, fetchCommunityMaps, publishEditorMap,
        openAccountModal, openSavedMapsModal, saveEditorMapToAccount, exportEditorMapFile,
        THEME_DEFS, applyTheme, openSettingsModal,
      };
    }
  }

  boot();
})();
