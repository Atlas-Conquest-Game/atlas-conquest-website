/* Card Creator: draws an Atlas Conquest card, its board token and a crop guide on canvases.
 *
 * Positions come from assets/creator/layout.json, dumped from the game's card prefabs: every
 * rect is in card units on the 200x280 card, y down. The frame sprites are the game's own
 * (scripts/build_card_creator.py). Text follows the game's rules (Util.BoldKeywords, TMP
 * autosizing between the prefab's min and max size, inline sprite icons at 1.38 em).
 */
(() => {
  'use strict';

  const ROOT = 'assets/creator/';
  const CARD_W = 200;
  const CARD_H = 280;
  // The border sprite (1200x1575) keeps its aspect inside the 200x280 rect, so the card's real
  // edge is 262.5 units tall, centred.
  const FRAME_H = CARD_W * 1575 / 1200;
  const FRAME_Y = (CARD_H - FRAME_H) / 2;
  const EXPORT_SCALE = 6; // 1200 x 1575, the border sprite's native size

  const PREFAB = { Minion: 'MinionCard', Spell: 'SpellCard', Weapon: 'WeaponCard', Commander: 'Commander' };
  const STATS = {
    Minion: [['Attack', 'AttackText', 'power'], ['Speed', 'SpeedText', 'speed'], ['Health', 'HealthText', 'health']],
    Weapon: [['Power', 'PowerText', 'power'], ['Speed', 'SpeedText', 'speed'], ['Durability', 'DurabilityText', 'durability']],
    Commander: [['Dominion', 'DominionText', 'dominion'], ['Intellect', 'IntellectText', 'intellect'],
      ['Speed', 'SpeedText', 'speed'], ['Health', 'HealthText', 'health']],
    Spell: [],
  };

  // Constants.Keywords in the game.
  const KEYWORDS = new Set(['Trample', 'Haste', 'Arrival', 'Goblin-Deploy', 'Commander-Deploy', 'Deploy',
    'Legendary', 'Range', 'Radius', 'Cooldown', 'Mana', 'Regenerate', 'Spellcaster', 'Flying', 'Postmortem',
    'Silence', 'Stun', 'Teleport', 'Ethereal', 'Lifelink', 'Shield', 'Spell-Damage', 'Realmbound', 'Warmup',
    'Fatal', 'Frail', 'Reveal', 'Doom', 'Poison', 'Sacrifice', 'uncontested', 'Veiled', 'Taunt', 'Weapon',
    'Offensive', 'Defensive', 'Durability']);

  // Font face metrics from the game's TMP font assets (ascent, descent, line height in em).
  const BODY = { family: '"AC Card Body"', asc: 68.992 / 77, desc: 18.403 / 77, lh: 89.32 / 77 };
  const DISPLAY = { family: 'OptimusPrinceps', asc: 67.792 / 76, desc: 15.2 / 76, lh: 89.224 / 76 };
  const ICON_EM = 1.38; // CardTextIcons glyph scale
  const TEXT_COLOR = '#231f20';

  // Board token, in world units (BaseCharacter prefab).
  const TOKEN = { view: 2.56, art: 2.212193, ringMask: 2.195071, ring: 2.56, arch: 2.5, archMask: 2.5 };
  const RING_TINT = { friendly: [0, 1, 0], enemy: [139 / 255, 0, 0], neutral: [1, 1, 1] };

  const $ = (id) => document.getElementById(id);
  const els = {
    form: $('cc-form'), search: $('cc-search'), list: $('cc-card-list'), load: $('cc-load'), status: $('cc-load-status'),
    file: $('cc-file'), fileBtn: $('cc-file-btn'), drop: $('cc-drop'), artName: $('cc-art-name'), artWarn: $('cc-art-warn'),
    zoom: $('cc-zoom'), panx: $('cc-panx'), pany: $('cc-pany'), artReset: $('cc-art-reset'), artClear: $('cc-art-clear'),
    patron: $('cc-patron'), name: $('cc-name'), cost: $('cc-cost'), text: $('cc-text'), subtype: $('cc-subtype'),
    icons: $('cc-icons'),
    card: $('cc-card-canvas'), token: $('cc-token-canvas'), tokenCaption: $('cc-token-caption'), guide: $('cc-guide-canvas'),
    dlCard: $('cc-dl-card'), dlToken: $('cc-dl-token'), dlGuide: $('cc-dl-guide'),
  };
  const STAT_FIELDS = ['power', 'speed', 'health', 'durability', 'dominion', 'intellect'];
  STAT_FIELDS.forEach((k) => { els[k] = $('cc-' + k); });

  const state = {
    type: 'Minion', patron: 'Neutral', name: 'Card Name', cost: '3', text: '', subtype: '',
    power: '2', speed: '2', health: '3', durability: '2', dominion: '5', intellect: '7',
    ring: 'friendly', guide: 'card', zoom: 1, panx: 0, pany: 0,
    art: null, artLabel: '', artSlug: '', mentions: [],
  };

  let layout = null;
  let iconMeta = {};
  let artManifest = new Set();
  let catalog = new Map(); // lower-case name -> entry
  const images = new Map();

  // ── Assets ────────────────────────────────────────────────────────────

  function loadImage(src) {
    if (images.has(src)) return images.get(src);
    const p = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not load ' + src));
      img.src = src;
    });
    images.set(src, p);
    return p;
  }
  const frame = (name) => loadImage(ROOT + 'frames/' + name + '.webp');
  const icon = (name) => loadImage('assets/icons/text/' + name + '.png');
  const getJson = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.json(); });

  const slugify = (name) => name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // ── Card text ─────────────────────────────────────────────────────────

  /** Util.BoldKeywords, one line at a time (the game's own pass folds a newline into the next word). */
  function boldKeywords(line) {
    let lastWasKeyword = false;
    let inBrackets = false;
    return line.split(' ').map((word) => {
      const stripped = (word.match(/[^\p{L}\p{N}]*([\p{L}\p{N}-]*)/u) || ['', ''])[1];
      let bold = false;
      if (KEYWORDS.has(stripped)) {
        bold = true;
        lastWasKeyword = true;
      } else if (lastWasKeyword) {
        if (/^\d+$/.test(stripped.replace(/[+-]/g, '')) && stripped.replace(/[+-]/g, '') !== '') bold = true;
        lastWasKeyword = false;
      }
      if (word.includes('[')) inBrackets = true;
      if (inBrackets) bold = true;
      if (word.includes(']')) inBrackets = false;
      return bold && word ? `<b>${word}</b>` : word;
    }).join(' ');
  }

  /** Raw card text -> styled runs: {text, b, i, sc, color} or {icon}. */
  function parseCardText(raw, names) {
    let text = raw.replace(/\r/g, '').replace(/<sprite\s+name\s*=\s*"?([\w]+)"?\s*\/?>/gi, '{$1}');
    const masked = [];
    for (const name of names) {
      if (!name || KEYWORDS.has(name)) continue;
      const re = new RegExp('(?<![\\p{L}\\p{N}])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:e?s)?(?![\\p{L}\\p{N}])', 'gu');
      text = text.replace(re, (m) => { masked.push(m); return `\u0001${masked.length - 1}\u0001`; });
    }
    text = text.split('\n').map(boldKeywords).join('\n');
    text = text.replace(/\u0001(\d+)\u0001/g, (_, i) => `<sc>${masked[+i]}</sc>`);

    const runs = [];
    const style = { b: 0, i: 0, sc: 0, colors: [] };
    const re = /<(\/?)(b|i|sc|color)(?:=([^>]*))?>|\{((?:mana|power|speed|health|durability|intellect|dominion)(?:_(?:\d+|X))?)\}/gi;
    let last = 0;
    let m;
    const pushText = (s) => {
      if (!s) return;
      runs.push({ text: s, b: style.b > 0, i: style.i > 0, sc: style.sc > 0, color: style.colors[style.colors.length - 1] || null });
    };
    while ((m = re.exec(text))) {
      pushText(text.slice(last, m.index));
      last = re.lastIndex;
      if (m[4]) { runs.push({ icon: m[4].replace(/_X$/i, '_X') }); continue; }
      const tag = m[2].toLowerCase();
      if (tag === 'color') {
        if (m[1]) style.colors.pop(); else style.colors.push((m[3] || '').replace(/"/g, '').trim());
      } else {
        style[tag] = Math.max(0, style[tag] + (m[1] ? -1 : 1));
      }
    }
    pushText(text.slice(last));
    return runs;
  }

  function bodyFont(run, size) {
    return `${run.i ? 'italic ' : ''}${run.sc ? 'small-caps ' : ''}${run.b ? 700 : 400} ${size}px ${BODY.family}`;
  }

  // Titillium stands in for Amelia. Spacing evens out the advance widths, measured over every
  // card's text: regular runs 0.33% em wide per letter; TMP's faux bold adds 0.03 em a letter
  // (boldSpacing 3) where Titillium Bold adds less. Spaces are Amelia's 0.21 em.
  const SPACING = { regular: -0.0033, bold: 0.0099, space: 0.21 };
  const HAS_LETTER_SPACING = 'letterSpacing' in CanvasRenderingContext2D.prototype;
  function setBody(ctx, run, size) {
    ctx.font = bodyFont(run, size);
    if (HAS_LETTER_SPACING) ctx.letterSpacing = `${(run.b ? SPACING.bold : SPACING.regular) * size}px`;
  }

  function iconBox(name, size) {
    const meta = iconMeta[name] || iconMeta[name.split('_')[0]] || { w: 72, h: 72, drop: 0.262 };
    const h = size * ICON_EM;
    return { w: h * meta.w / meta.h, h, asc: h * (1 - meta.drop), desc: h * meta.drop };
  }

  /** Splits runs into words (pieces between spaces) and newlines. */
  function toWords(runs) {
    const words = [];
    let cur = [];
    const flush = () => { if (cur.length) words.push({ pieces: cur }); cur = []; };
    for (const run of runs) {
      if (run.icon) { cur.push(run); continue; }
      const parts = run.text.split(/(\n| )/);
      for (const part of parts) {
        if (part === '\n') { flush(); words.push({ br: true }); } else if (part === ' ') { flush(); } else if (part) cur.push({ ...run, text: part });
      }
    }
    flush();
    return words;
  }

  /** Lays out words at a size; returns lines with metrics, or null if a word overflows. */
  function layoutText(ctx, words, size, width) {
    const space = SPACING.space * size;
    const lines = [];
    let line = { items: [], w: 0 };
    let overflow = false;
    const measure = (word) => {
      let w = 0;
      for (const p of word.pieces) {
        if (p.icon) { p.box = iconBox(p.icon, size); p.w = p.box.w; } else { setBody(ctx, p, size); p.w = ctx.measureText(p.text).width; }
        w += p.w;
      }
      return w;
    };
    for (const word of words) {
      if (word.br) { lines.push(line); line = { items: [], w: 0 }; continue; }
      const w = measure(word);
      if (w > width + 0.01) overflow = true;
      const add = line.items.length ? space + w : w;
      if (line.items.length && line.w + add > width + 0.01) { lines.push(line); line = { items: [], w: 0 }; }
      line.w += line.items.length ? space + w : w;
      line.items.push({ word, w });
    }
    lines.push(line);
    const gap = (BODY.lh - BODY.asc - BODY.desc) * size;
    let y = 0;
    lines.forEach((ln, i) => {
      ln.asc = BODY.asc * size;
      ln.desc = BODY.desc * size;
      for (const it of ln.items) for (const p of it.word.pieces) if (p.box) { ln.asc = Math.max(ln.asc, p.box.asc); ln.desc = Math.max(ln.desc, p.box.desc); }
      if (i === 0) y = ln.asc;
      else y += Math.max(BODY.lh * size, lines[i - 1].desc + ln.asc + gap);
      ln.baseline = y;
    });
    const last = lines[lines.length - 1];
    return { lines, height: last.baseline + last.desc, space, overflow };
  }

  async function drawBodyText(ctx, rect, raw, names) {
    const margin = rect.margin || [0, 0, 0, 0];
    const box = { x: rect.x + margin[0], y: rect.y + margin[1], w: rect.w - margin[0] - margin[2], h: rect.h - margin[1] - margin[3] };
    const words = toWords(parseCardText(raw, names));
    if (!words.length) return;
    const fits = (s) => { const l = layoutText(ctx, words, s, box.w); return !l.overflow && l.height <= box.h ? l : null; };
    let result = fits(rect.max);
    let size = rect.max;
    if (!result) {
      let lo = rect.min;
      let hi = rect.max;
      for (let k = 0; k < 18; k++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
      size = lo;
      result = layoutText(ctx, words, size, box.w);
    }
    const top = box.y + (box.h - result.height) / 2;
    const iconImgs = {};
    for (const ln of result.lines) for (const it of ln.items) for (const p of it.word.pieces) if (p.icon) iconImgs[p.icon] = null;
    await Promise.all(Object.keys(iconImgs).map(async (n) => { iconImgs[n] = await icon(n).catch(() => null); }));
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    for (const ln of result.lines) {
      let x = box.x + (box.w - ln.w) / 2;
      const base = top + ln.baseline;
      ln.items.forEach((it, idx) => {
        if (idx) x += result.space;
        for (const p of it.word.pieces) {
          if (p.icon) {
            const img = iconImgs[p.icon];
            if (img) ctx.drawImage(img, x, base - p.box.asc, p.box.w, p.box.h);
          } else {
            setBody(ctx, p, size);
            ctx.fillStyle = p.color || TEXT_COLOR;
            ctx.fillText(p.text, x, base);
          }
          x += p.w;
        }
      });
    }
  }

  /** A single line in OptimusPrinceps, centred in its rect, autosized like TMP when the prefab asks. */
  function drawDisplayText(ctx, rect, text, { color, auto, size, min, max, spacing = 0 }) {
    if (text === '' || text == null) return;
    const fontAt = (s) => `400 ${s}px ${DISPLAY.family}`;
    if (HAS_LETTER_SPACING) ctx.letterSpacing = '0px';
    const widthAt = (s) => { ctx.font = fontAt(s); return ctx.measureText(text).width + spacing * s * Math.max(0, text.length - 1); };
    let s = size;
    if (auto) {
      const fit = (v) => widthAt(v) <= rect.w + 0.01 && (DISPLAY.asc + DISPLAY.desc) * v <= rect.h + 0.01;
      if (fit(max)) s = max;
      else {
        let lo = min;
        let hi = max;
        for (let k = 0; k < 18; k++) { const mid = (lo + hi) / 2; if (fit(mid)) lo = mid; else hi = mid; }
        s = lo;
      }
    }
    ctx.font = fontAt(s);
    ctx.fillStyle = color;
    ctx.textBaseline = 'alphabetic';
    const w = widthAt(s);
    const base = rect.y + rect.h / 2 + (DISPLAY.asc - DISPLAY.desc) / 2 * s;
    if (!spacing) {
      ctx.textAlign = 'center';
      ctx.fillText(text, rect.x + rect.w / 2, base);
      return;
    }
    ctx.textAlign = 'left';
    let x = rect.x + (rect.w - w) / 2;
    for (const ch of text) { ctx.fillText(ch, x, base); x += ctx.measureText(ch).width + spacing * s; }
  }

  const rgb = (c) => `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;

  // ── Drawing ───────────────────────────────────────────────────────────

  function artCrop(img) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const side = Math.min(w, h) / state.zoom;
    return { sx: (w - side) / 2 + state.panx * (w - side) / 2, sy: (h - side) / 2 + state.pany * (h - side) / 2, side };
  }

  function drawArtInto(ctx, x, y, size) {
    if (!state.art) {
      const g = ctx.createLinearGradient(x, y, x, y + size);
      g.addColorStop(0, '#2b3446');
      g.addColorStop(1, '#141a25');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, size, size);
      return;
    }
    const c = artCrop(state.art);
    ctx.drawImage(state.art, c.sx, c.sy, c.side, c.side, x, y, size, size);
  }

  function offscreen(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  /** An image's alpha filled with one colour. */
  function silhouette(img, w, h, color) {
    const c = offscreen(w, h);
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  /** A sprite multiplied by a colour, as Unity's SpriteRenderer tint. */
  function tinted(img, w, h, tint) {
    const c = offscreen(w, h);
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = rgb(tint);
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  const num = (v) => String(v ?? '').trim();

  async function renderCard(canvas, scale) {
    const L = layout[PREFAB[state.type]];
    canvas.width = Math.round(CARD_W * scale);
    canvas.height = Math.round(FRAME_H * scale);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, -FRAME_Y * scale);
    ctx.imageSmoothingQuality = 'high';

    const statImgs = await Promise.all(STATS[state.type].map(([plate]) => frame(L[plate].sprite)));
    const [border, gem, spellIcon] = await Promise.all([
      frame('border-' + state.patron.toLowerCase()), frame('gem-cost'),
      state.type === 'Spell' ? frame('spell-icon') : null,
    ]);

    const back = L.ArtworkBack;
    ctx.fillStyle = '#fff';
    ctx.fillRect(back.x, back.y, back.w, back.h);
    const art = L.Artwork;
    drawArtInto(ctx, art.x, art.y, art.w);

    // UI Shadow on the border: a 50% black copy 3 units right and down, under the border.
    ctx.drawImage(silhouette(border, border.naturalWidth / 2, border.naturalHeight / 2, 'rgba(0,0,0,0.5)'), 3, FRAME_Y + 3, CARD_W, FRAME_H);
    ctx.drawImage(border, 0, FRAME_Y, CARD_W, FRAME_H);

    const N = L.NameText;
    drawDisplayText(ctx, N, N.style === 'UpperCase' ? state.name.toUpperCase() : state.name, { color: rgb(N.color), auto: N.auto, size: N.size, min: N.min, max: N.max, spacing: N.cs / 100 });

    const names = [state.name, ...state.mentions];
    await drawBodyText(ctx, L.TextBoxText, state.text, names);

    if (state.subtype.trim()) {
      const T = L.SubtypeText;
      const bg = L.SubtypeBackground;
      setBody(ctx, {}, T.size);
      const tw = ctx.measureText(state.subtype.trim()).width;
      const th = (BODY.asc + BODY.desc) * T.size;
      // Layout padding (left, right, top, bottom); the sliced plate adds about 3 units a side.
      const pad = [bg.pad[0] + 3, bg.pad[1] + 3, bg.pad[2], bg.pad[3]];
      const pw = tw + pad[0] + pad[1];
      const ph = th + pad[2] + pad[3];
      const px = bg.x - pw / 2;
      const py = bg.y - ph / 2;
      ctx.fillStyle = `rgba(${bg.color.slice(0, 3).map((v) => Math.round(v * 255)).join(',')},0.7)`;
      roundRect(ctx, px, py, pw, ph, 1.6);
      ctx.fill();
      ctx.fillStyle = rgb(T.color);
      ctx.textAlign = 'left';
      ctx.fillText(state.subtype.trim(), px + pad[0], py + pad[2] + BODY.asc * T.size);
    }

    if (state.type !== 'Commander') {
      const G = L.ManaGem;
      ctx.drawImage(gem, G.x, G.y, G.w, G.h);
      const C = L.CostText;
      drawDisplayText(ctx, C, num(state.cost), { color: rgb(C.color), size: C.size, auto: C.auto, min: C.min, max: C.max });
    }
    if (spellIcon) {
      const I = L.Image;
      ctx.drawImage(spellIcon, I.x, I.y, I.w, I.h);
    }
    STATS[state.type].forEach(([plate, label, key], i) => {
      const P = L[plate];
      ctx.drawImage(statImgs[i], P.x, P.y, P.w, P.h);
      const T = L[label];
      drawDisplayText(ctx, T, num(state[key]), { color: rgb(T.color), size: T.size, auto: T.auto, min: T.min, max: T.max });
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  async function tokenParts(kind) {
    const commander = kind === 'commander';
    const [ring, mask] = await Promise.all([
      frame(commander ? 'token-commander' : 'token-ring'),
      frame(commander ? 'token-commander-mask' : 'token-ring-mask'),
    ]);
    return { ring, mask, ringSize: commander ? TOKEN.arch : TOKEN.ring, maskSize: commander ? TOKEN.archMask : TOKEN.ringMask };
  }

  async function renderToken(canvas, size, kind) {
    const parts = await tokenParts(kind);
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);
    const u = size / TOKEN.view;
    const c = size / 2;
    const portrait = offscreen(size, size);
    const pg = portrait.getContext('2d');
    pg.imageSmoothingQuality = 'high';
    const a = TOKEN.art * u;
    drawArtInto(pg, c - a / 2, c - a / 2, a);
    pg.globalCompositeOperation = 'destination-in';
    const m = parts.maskSize * u;
    pg.drawImage(parts.mask, c - m / 2, c - m / 2, m, m);
    ctx.drawImage(portrait, 0, 0);
    const r = parts.ringSize * u;
    ctx.drawImage(tinted(parts.ring, r, r, RING_TINT[state.ring]), c - r / 2, c - r / 2, r, r);
  }

  /** The full square, with everything the chosen frame covers shaded. */
  async function renderGuide(canvas, size) {
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    drawArtInto(ctx, 0, 0, size);
    const visible = offscreen(size, size);
    const vg = visible.getContext('2d');
    if (state.guide === 'card') {
      const L = layout[PREFAB[state.type]];
      const art = L.Artwork;
      const k = size / art.w;
      const border = await frame('border-' + state.patron.toLowerCase());
      vg.fillStyle = '#fff';
      vg.fillRect(0, 0, size, size);
      vg.globalCompositeOperation = 'destination-out';
      vg.drawImage(border, -art.x * k, (FRAME_Y - art.y) * k, CARD_W * k, FRAME_H * k);
    } else {
      const parts = await tokenParts(state.guide);
      const k = size / TOKEN.art;
      const m = parts.maskSize * k;
      const r = parts.ringSize * k;
      vg.drawImage(parts.mask, (size - m) / 2, (size - m) / 2, m, m);
      vg.globalCompositeOperation = 'destination-out';
      vg.drawImage(parts.ring, (size - r) / 2, (size - r) / 2, r, r);
    }
    const veil = offscreen(size, size);
    const wg = veil.getContext('2d');
    wg.fillStyle = 'rgba(6, 8, 13, 0.82)';
    wg.fillRect(0, 0, size, size);
    wg.globalCompositeOperation = 'destination-out';
    wg.drawImage(visible, 0, 0);
    ctx.drawImage(veil, 0, 0);
    // A thin gold edge where the visible window ends.
    const edge = offscreen(size, size);
    const eg = edge.getContext('2d');
    const w = Math.max(1, size / 240);
    for (const [dx, dy] of [[w, 0], [-w, 0], [0, w], [0, -w]]) eg.drawImage(visible, dx, dy);
    eg.globalCompositeOperation = 'destination-out';
    eg.drawImage(visible, 0, 0);
    eg.globalCompositeOperation = 'source-in';
    eg.fillStyle = 'rgba(247, 220, 154, 0.9)';
    eg.fillRect(0, 0, size, size);
    ctx.drawImage(edge, 0, 0);
  }

  // ── Render loop ───────────────────────────────────────────────────────

  let pending = false;
  let rendering = Promise.resolve();
  function scheduleRender() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      rendering = rendering.then(renderAll).catch((e) => console.error(e));
    });
  }

  async function renderAll() {
    if (!layout) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cardScale = Math.min(EXPORT_SCALE, Math.max(2, (els.card.clientWidth || 400) * dpr / CARD_W));
    const kind = state.type === 'Commander' ? 'commander' : 'unit';
    els.tokenCaption.textContent = kind === 'commander' ? 'On the board (commander frame)' : 'On the board';
    const side = Math.round(Math.max(240, (els.token.clientWidth || 240) * dpr));
    await Promise.all([
      renderCard(els.card, cardScale),
      renderToken(els.token, side, kind),
      renderGuide(els.guide, side),
    ]);
    save();
  }

  // ── Form <-> state ────────────────────────────────────────────────────

  function syncForm() {
    els.form.querySelector(`input[name="type"][value="${state.type}"]`).checked = true;
    els.form.querySelector(`input[name="ring"][value="${state.ring}"]`).checked = true;
    const g = document.querySelector(`input[name="guide"][value="${state.guide}"]`);
    if (g) g.checked = true;
    els.patron.value = state.patron;
    for (const k of ['name', 'cost', 'text', 'subtype', ...STAT_FIELDS]) els[k].value = state[k];
    els.zoom.value = state.zoom;
    els.panx.value = state.panx;
    els.pany.value = state.pany;
    els.artName.textContent = state.artLabel || 'No artwork';
    showFieldsForType();
  }

  function showFieldsForType() {
    document.querySelectorAll('.cc-stats [data-for]').forEach((el) => {
      el.hidden = !el.dataset.for.split(' ').includes(state.type);
    });
  }

  function readForm(e) {
    const t = e && e.target;
    if (t && t.name === 'type') state.type = t.value;
    if (t && t.name === 'ring') state.ring = t.value;
    if (t && t.name === 'guide') state.guide = t.value;
    state.patron = els.patron.value;
    for (const k of ['name', 'cost', 'text', 'subtype', ...STAT_FIELDS]) state[k] = els[k].value;
    state.zoom = +els.zoom.value;
    state.panx = +els.panx.value;
    state.pany = +els.pany.value;
    if (t === els.name) state.mentions = [];
    showFieldsForType();
    scheduleRender();
  }

  const SAVE_KEY = 'ac-card-creator';
  function save() {
    const { art, ...rest } = state;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ ...rest, art: undefined, artLabel: state.artSlug ? state.artLabel : '' })); } catch { /* private mode */ }
  }
  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (saved) Object.assign(state, saved, { art: null });
    } catch { /* ignore */ }
  }

  // ── Artwork ───────────────────────────────────────────────────────────

  function setArt(img, label, slug = '') {
    state.art = img;
    state.artLabel = label;
    state.artSlug = slug;
    els.artName.textContent = label || 'No artwork';
    const w = img ? img.naturalWidth || img.width : 0;
    const h = img ? img.naturalHeight || img.height : 0;
    const warn = [];
    if (img && !slug && w !== h) warn.push(`This image is ${w} × ${h}. The game shows a square, so only its centre is used here.`);
    else if (img && !slug && w < 2048) warn.push(`This image is ${w} px wide. Commissioned art should be at least 2048 px.`);
    els.artWarn.textContent = warn.join(' ');
    els.artWarn.hidden = !warn.length;
    scheduleRender();
  }

  async function artFromFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = url;
      });
      setArt(img, file.name || 'Pasted image');
    } catch {
      els.artWarn.textContent = 'That file could not be read as an image.';
      els.artWarn.hidden = false;
    }
  }

  async function artFromSlug(slug, label) {
    if (!artManifest.has(slug)) { setArt(null, ''); return; }
    try { setArt(await loadImage(ROOT + 'art/' + slug + '.webp'), label + ' (game art)', slug); } catch { setArt(null, ''); }
  }

  // ── Game cards ────────────────────────────────────────────────────────

  async function loadCatalog() {
    const [cards, commanders] = await Promise.all([
      getJson('data/cards.json').catch(() => []),
      getJson('data/commanders.json').catch(() => []),
    ]);
    for (const c of cards) catalog.set(c.name.toLowerCase(), { ...c, kind: c.type });
    for (const c of commanders) catalog.set(c.name.toLowerCase(), { ...c, kind: 'Commander' });
    const frag = document.createDocumentFragment();
    [...catalog.values()].sort((a, b) => a.name.localeCompare(b.name)).forEach((c) => {
      const o = document.createElement('option');
      o.value = c.name;
      o.label = c.kind === 'Commander' ? 'Commander' : `${c.kind}${c.token ? ' · token' : ''}`;
      frag.appendChild(o);
    });
    els.list.appendChild(frag);
  }

  async function loadGameCard(name) {
    const card = catalog.get(String(name || '').trim().toLowerCase());
    if (!card) {
      els.status.textContent = name ? `No card called "${name}".` : 'Type a card name first.';
      return;
    }
    const str = (v) => (v == null ? '' : String(v));
    // The export strips formatting the game adds back on the card face: the newline after a
    // weapon's "Weapon" header, and the italics of a reminder ("  (...)" after a lone keyword).
    let text = str(card.text).replace(/ {2}\(([^()]*)\)/g, '  <i>($1)</i>');
    if (card.kind === 'Weapon') text = text.replace(/^Weapon\s+/, 'Weapon\n');
    Object.assign(state, {
      type: card.kind === 'Commander' ? 'Commander' : card.kind,
      patron: card.patron || 'Neutral',
      name: card.name,
      text,
      subtype: card.subtype && card.subtype !== 'None' ? card.subtype : '',
      cost: str(card.cost),
      mentions: card.mentions || [],
      zoom: 1, panx: 0, pany: 0,
    });
    if (card.kind === 'Commander') Object.assign(state, { dominion: str(card.dominion), intellect: str(card.intellect), speed: str(card.speed), health: str(card.health) });
    else if (card.kind === 'Weapon') Object.assign(state, { power: str(card.attack), speed: str(card.speed), durability: str(card.health) });
    else Object.assign(state, { power: str(card.attack), speed: str(card.speed), health: str(card.health) });
    els.status.textContent = `Loaded ${card.name}.`;
    syncForm();
    // The art file can keep an old name after a card is renamed; the export says which file it is.
    await artFromSlug(slugify(card.artwork || card.name), card.name);
    const url = new URL(location.href);
    url.searchParams.set('card', card.name);
    history.replaceState(null, '', url);
  }

  // ── Downloads ─────────────────────────────────────────────────────────

  function download(canvas, filename) {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/png');
  }
  const fileBase = () => slugify(state.name) || 'card';

  // ── Icon buttons ──────────────────────────────────────────────────────

  function buildIconButtons() {
    for (const name of ['power', 'speed', 'health', 'mana', 'durability', 'dominion', 'intellect']) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cc-icon-btn';
      b.title = `Insert a ${name} icon`;
      const sample = name === 'intellect' ? 'intellect' : name + '_1';
      b.innerHTML = `<img src="assets/icons/text/${sample}.png" alt="${name}" height="24">`;
      b.addEventListener('click', () => {
        const ta = els.text;
        const token = name === 'intellect' ? '{intellect}' : `{${name}_1}`;
        const start = ta.selectionStart ?? ta.value.length;
        const end = ta.selectionEnd ?? start;
        ta.value = ta.value.slice(0, start) + token + ta.value.slice(end);
        ta.focus();
        const digit = start + token.length - 2;
        if (name !== 'intellect') ta.setSelectionRange(digit, digit + 1); else ta.setSelectionRange(start + token.length, start + token.length);
        readForm({ target: ta });
      });
      els.icons.appendChild(b);
    }
  }

  // ── Wiring ────────────────────────────────────────────────────────────

  function wire() {
    els.form.addEventListener('input', readForm);
    els.form.addEventListener('change', readForm);
    document.querySelectorAll('input[name="guide"]').forEach((r) => r.addEventListener('change', readForm));
    els.load.addEventListener('click', () => loadGameCard(els.search.value));
    els.search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); loadGameCard(els.search.value); } });
    els.search.addEventListener('change', () => { if (catalog.has(els.search.value.trim().toLowerCase())) loadGameCard(els.search.value); });
    els.fileBtn.addEventListener('click', () => els.file.click());
    els.file.addEventListener('change', () => { artFromFile(els.file.files[0]); els.file.value = ''; });
    els.drop.addEventListener('dragover', (e) => { e.preventDefault(); els.drop.classList.add('is-over'); });
    els.drop.addEventListener('dragleave', () => els.drop.classList.remove('is-over'));
    els.drop.addEventListener('drop', (e) => { e.preventDefault(); els.drop.classList.remove('is-over'); artFromFile(e.dataTransfer.files[0]); });
    // Dropping anywhere on the preview works too.
    for (const el of [els.card, els.token, els.guide]) {
      el.addEventListener('dragover', (e) => e.preventDefault());
      el.addEventListener('drop', (e) => { e.preventDefault(); artFromFile(e.dataTransfer.files[0]); });
    }
    document.addEventListener('paste', (e) => {
      const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
      if (item) { e.preventDefault(); artFromFile(item.getAsFile()); }
    });
    els.artReset.addEventListener('click', () => { Object.assign(state, { zoom: 1, panx: 0, pany: 0 }); syncForm(); scheduleRender(); });
    els.artClear.addEventListener('click', () => setArt(null, ''));
    els.dlCard.addEventListener('click', async () => {
      const c = offscreen(1, 1);
      await renderCard(c, EXPORT_SCALE);
      download(c, fileBase() + '.png');
    });
    els.dlToken.addEventListener('click', async () => {
      const c = offscreen(1, 1);
      await renderToken(c, 1024, state.type === 'Commander' ? 'commander' : 'unit');
      download(c, fileBase() + '-unit.png');
    });
    els.dlGuide.addEventListener('click', async () => {
      const c = offscreen(1, 1);
      const native = state.art ? Math.min(state.art.naturalWidth || 2048, state.art.naturalHeight || 2048) / state.zoom : 1024;
      await renderGuide(c, Math.round(Math.min(2048, Math.max(1024, native))));
      download(c, `${fileBase()}-${state.guide}-crop-guide.png`);
    });
    window.addEventListener('resize', scheduleRender);
  }

  /** The card fonts, retried: a card drawn in a fallback font would download looking wrong. */
  const FONTS = [
    ['AC Card Body', ROOT + 'fonts/TitilliumWeb-Regular.woff', '400'],
    ['AC Card Body', ROOT + 'fonts/TitilliumWeb-Bold.woff', '700'],
    ['OptimusPrinceps', 'assets/media/fonts/OptimusPrincepsSemiBold.woff', '400'],
  ];
  async function loadFonts() {
    await Promise.all(FONTS.map(async ([family, url, weight]) => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          document.fonts.add(await new FontFace(family, `url(${url}) format("woff")`, { weight }).load());
          return;
        } catch { await new Promise((r) => setTimeout(r, 400 * (attempt + 1))); }
      }
      els.status.textContent = 'A card font did not load, so text may look different. Reload the page before downloading.';
    }));
  }

  async function init() {
    buildIconButtons();
    restore();
    syncForm();
    wire();
    const [lay, icons, manifest] = await Promise.all([
      getJson(ROOT + 'layout.json'),
      getJson('assets/icons/text/icons.json').catch(() => ({})),
      getJson(ROOT + 'art/manifest.json').catch(() => []),
      loadFonts(),
    ]);
    layout = lay;
    iconMeta = icons;
    artManifest = new Set(manifest);
    await loadCatalog();
    const wanted = new URLSearchParams(location.search).get('card');
    if (wanted) {
      els.search.value = wanted;
      await loadGameCard(wanted);
    } else if (state.artSlug) {
      await artFromSlug(state.artSlug, state.name);
    } else if (!localStorage.getItem(SAVE_KEY)) {
      await loadGameCard('Acrid Potion');
      history.replaceState(null, '', location.pathname);
    }
    scheduleRender();
  }

  init().catch((e) => {
    console.error(e);
    els.status.textContent = 'The card creator could not load its frames. Try reloading the page.';
  });
})();
