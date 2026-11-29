/* Atlas Conquest — homepage (from concepts/trailer-cut-d, Layout D)
   Plain JS, no dependencies.
   Motion budget: the hero loop is the only autoplaying video. Section clips play
   only on hover (mouse) or tap / Enter (their button), one at a time. The finale
   coverflow makes one pass through the cards and stops. Reduced motion: stills only. */

/* =========================================================================
   CONFIG — every outbound link lives here. Change a value, reload, done.
   ========================================================================= */
const CONFIG = {
  primaryCta: 'steam',       // 'steam' = Wishlist on Steam leads everywhere. 'discord' flips the roles (Join the Beta leads).
  steam: 'https://store.steampowered.com/app/5537460/Atlas_Conquest/', // Steam store URL. Empty = Steam buttons stay in place; a click shows a short "coming soon" note.
                             // Once set, every Steam link gets ?utm_source=website&utm_medium=referral&utm_campaign=wishlist
                             // &utm_content=home-<nav|hero|finale|footer> (from its data-placement), so Steam's UTM
                             // report can attribute wishlists to the site and to the button.
  discord: 'https://discord.gg/7QaEY4yJH5',
  youtubeTrailerId: '',                 // YouTube video id, English page only. Empty = play trailerWeb in the modal.
  trailerWeb: 'https://cards.atlas-conquest.com/trailer/web/AtlasConquest_Trailer_v50_',  // + <locale>_<1080|720>.mp4: v50 web encodes on the card host
  youtube: 'https://www.youtube.com/@atlasconquest',
  instagram: 'https://www.instagram.com/atlasconquest/',
  facebook: 'https://www.facebook.com/atlasconquest',
  tiktok: 'https://www.tiktok.com/@atlas.conquest',
  twitch: 'https://www.twitch.tv/atlas_conquest',
  x: 'https://x.com/Atlas_Conquest',
  press: 'press.html',
};

(() => {
  'use strict';

  // Translations: localized copies of this page (site/<lang>/) carry window.AC_I18N, written by
  // scripts/build_i18n.py. t() returns the English when there is no translation; ROOT makes
  // asset paths work from /<lang>/. build_i18n.py collects the string literal of every t() call.
  const I18N = window.AC_I18N || {};
  const ROOT = I18N.root || '';
  const t = (s, ...args) => ((I18N.strings || {})[s] || s).replace(/\{(\d+)\}/g, (_, i) => args[i]);

  // The trailer in this page's language (each localized page has its own cut). 720p unless the
  // screen can really show 1080p. YouTube, when set, is the English cut, so only English uses it.
  const TRAILER_LANG = I18N.locale || 'en';
  const TRAILER_YT = TRAILER_LANG === 'en' ? CONFIG.youtubeTrailerId : '';
  const TRAILER_SHARP = window.screen && (window.screen.width * (window.devicePixelRatio || 1)) >= 2200 &&
    matchMedia('(min-width: 1200px)').matches;
  const TRAILER_SRC = CONFIG.trailerWeb + TRAILER_LANG + (TRAILER_SHARP ? '_1080.mp4' : '_720.mp4');
  const TRAILER_POSTER = ROOT + 'assets/media/stills/t62_5.webp';
  const DISCORD_CACHE_KEY = 'ac:discord-counts';
  const DISCORD_CACHE_MS = 10 * 60 * 1000;

  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const safePlay = (v) => { try { const p = v.play(); if (p && p.catch) p.catch(() => {}); } catch (_) { /* ignore */ } };
  // With sound if the browser allows it here (it may refuse a play that no click started, like the
  // next story beat on iOS); otherwise muted, and onMuted lets the caller show that sound is off.
  const playWithSound = (v, onMuted) => {
    try {
      const p = v.play();
      if (!p || !p.catch) return;
      p.catch(() => {
        if (v.muted) return;
        v.muted = true;
        if (onMuted) onMuted();
        safePlay(v);
      });
    } catch (_) { /* ignore */ }
  };
  const fmt = (n) => Math.round(n).toLocaleString(I18N.locale || 'en-US');

  let modalOpen = false;
  let clipPlaying = false;   // a section clip is playing: the hero loop waits (one video at a time)
  let heroCtl = null;
  let clipsCtl = null;
  let flowCtl = null;
  let storyCtl = null;

  root.classList.add('js');

  /* ---------------- Links + which call to action leads ----------------
     Steam is the primary CTA by default. With a store URL, each Steam link is tagged with
     its placement (utm_source=atlas-website, utm_medium=nav|hero|finale). Without one yet,
     the buttons stay put and a click shows a short polite note beside the button. */
  const SOON_MSG = t('Steam page coming soon. Join the beta on Discord meanwhile.');

  function tagged(url, placement) {
    try {
      const u = new URL(url, location.href);
      u.searchParams.set('utm_source', 'website');
      u.searchParams.set('utm_medium', 'referral');
      u.searchParams.set('utm_campaign', 'wishlist');
      u.searchParams.set('utm_content', 'home-' + (placement || 'page'));
      return u.toString();
    } catch (_) { return url; }
  }

  // One shared live region, placed next to whichever Steam button was clicked.
  let soon = null;
  function soonNote() {
    if (soon) return soon;
    const el = document.createElement('p');
    el.className = 'soon-note';
    el.setAttribute('role', 'status'); // polite: announced without stealing focus
    document.body.appendChild(el);
    let anchor = null; let timer = 0; let raf = 0;
    const place = () => {
      raf = 0;
      if (!anchor || !el.classList.contains('is-shown')) return;
      let r = anchor.getBoundingClientRect();
      if (!r.width) r = { left: innerWidth / 2, width: 0, top: 0, bottom: $('[data-nav]').getBoundingClientRect().bottom };
      const w = el.offsetWidth; const h = el.offsetHeight;
      const x = clamp(r.left + r.width / 2 - w / 2, 12, innerWidth - w - 12);
      // Above the button by default, so it never covers the Discord link beside or below it;
      // below when there is no room (the nav button).
      const navBottom = $('[data-nav]').getBoundingClientRect().bottom;
      let y = r.top - h - 10;
      if (y < navBottom + 8) y = r.bottom + 10;
      el.style.left = Math.round(x) + 'px';
      el.style.top = Math.round(y) + 'px';
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(place); };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    const hide = () => { el.classList.remove('is-shown'); el.textContent = ''; anchor = null; };
    soon = {
      show(a) {
        clearTimeout(timer);
        anchor = a;
        el.textContent = '';
        requestAnimationFrame(() => {
          el.textContent = SOON_MSG;
          el.classList.add('is-shown');
          place();
        });
        timer = setTimeout(hide, 4200);
      },
    };
    return soon;
  }

  function applyLinks() {
    root.classList.toggle('primary-discord', CONFIG.primaryCta === 'discord');
    $$('[data-link]').forEach((a) => {
      const key = a.dataset.link;
      const url = CONFIG[key];
      if (key === 'steam') {
        if (url) { a.href = tagged(url, a.dataset.placement); return; }
        a.href = '#';
        a.removeAttribute('target');
        a.removeAttribute('rel');
        soonNote(); // create the live region up front, so its first message is announced
        a.addEventListener('click', (e) => { e.preventDefault(); soonNote().show(a); });
        return;
      }
      if (url) a.href = url;
      else (a.closest('li') || a).hidden = true;
    });
  }

  /* ---------------- Nav ---------------- */
  function setupNav() {
    const nav = $('[data-nav]');
    const burger = $('.nav__burger');
    const menu = $('#nav-menu');
    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 24);
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    const setOpen = (open) => {
      nav.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? t('Close menu') : t('Open menu'));
    };
    burger.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
    menu.addEventListener('click', (e) => { if (e.target.closest('a, button')) setOpen(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); burger.focus(); }
    });
    document.addEventListener('click', (e) => {
      if (nav.classList.contains('is-open') && !nav.contains(e.target)) setOpen(false);
    });
    matchMedia('(min-width: 961px)').addEventListener('change', (e) => { if (e.matches) setOpen(false); });
  }

  /* ---------------- Smooth in-page anchors ---------------- */
  function setupAnchors() {
    $$('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', (e) => {
        const id = a.getAttribute('href').slice(1);
        const target = id && document.getElementById(id);
        if (!target) return;
        e.preventDefault();
        window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY, behavior: reduced ? 'auto' : 'smooth' });
        if (id === 'main') { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }
      });
    });
  }

  /* ---------------- Hero video (unchanged from Layout A) ----------------
     Phones in portrait get a purpose-cut 9:16 edit that follows the action;
     everything else gets the smallest landscape encode that still looks sharp under the scrim. */
  function setupHero() {
    const v = $('[data-hero-video]');
    const btn = $('[data-hero-pause]');
    const label = $('[data-hero-pause-label]');
    if (!v) return;
    const d = v.dataset;
    const w = innerWidth;
    const portrait = innerHeight > w && w <= 640;
    v.poster = portrait ? d.heroPosterPortrait : d.heroPoster;
    if (reduced) { root.classList.add('no-hero-video'); return; } // poster only
    const conn = navigator.connection;
    const lean = conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ''));
    v.src = portrait ? d.srcPortrait : (w <= 1024 || lean) ? d.srcMd : w <= 1600 ? d.srcLg : d.srcXl;
    v.preload = 'metadata';
    v.muted = true;
    let userPaused = false;
    let inView = true;
    const hero = v.closest('.hero');
    const update = () => {
      if (!userPaused && inView && !modalOpen && !clipPlaying && !document.hidden) safePlay(v);
      else v.pause();
    };
    // The pause button stills everything decorative in the hero, not just the video
    // (embers, the scroll cue, the "rec" blink): WCAG 2.2.2 pause/stop/hide.
    btn.addEventListener('click', () => {
      userPaused = !userPaused;
      btn.setAttribute('aria-pressed', String(userPaused));
      label.textContent = userPaused ? t('Play background motion') : t('Pause background motion');
      hero.classList.toggle('is-still', userPaused);
      update();
    });
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; update(); }, { threshold: 0.02 }).observe(hero);
    document.addEventListener('visibilitychange', update);
    heroCtl = { update };
    update();

    // gentle push-in as the hero scrolls away
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const k = clamp(window.scrollY / window.innerHeight, 0, 1);
        hero.style.setProperty('--hy', k.toFixed(3));
      });
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------------- Embers (hero only) ---------------- */
  function setupEmbers() {
    if (reduced) return;
    $$('[data-embers]').forEach((box) => {
      const n = +box.dataset.embers || 16;
      const h = box.getBoundingClientRect().height || window.innerHeight;
      const frag = document.createDocumentFragment();
      for (let i = 0; i < n; i++) {
        const s = document.createElement('span');
        const size = 2 + Math.random() * 4;
        s.style.cssText =
          '--x:' + (Math.random() * 100).toFixed(2) + '%;' +
          '--s:' + size.toFixed(1) + 'px;' +
          '--d:' + (10 + Math.random() * 12).toFixed(1) + 's;' +
          '--delay:' + (-Math.random() * 22).toFixed(1) + 's;' +
          '--o:' + (0.3 + Math.random() * 0.6).toFixed(2) + ';' +
          '--dx:' + (Math.random() * 160 - 80).toFixed(0) + 'px;' +
          '--rise:' + (h * (0.55 + Math.random() * 0.5)).toFixed(0) + 'px';
        frag.appendChild(s);
      }
      box.appendChild(frag);
    });
  }

  /* ---------------- Stills for the clip boxes ----------------
     They sit just below the hero, close enough that native lazy-loading would fetch
     them with the first view. Load each one only as it nears the viewport, so the
     first view on a phone stays at the hero (≈2.5 MB, most of it the hero loop). */
  function setupStills() {
    const imgs = $$('img[data-src]');
    const load = (img) => {
      if (img.dataset.srcset) img.srcset = img.dataset.srcset;
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
    };
    if (!('IntersectionObserver' in window)) { imgs.forEach(load); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); load(e.target); } });
    }, { rootMargin: '0px 0px 15% 0px' });
    imgs.forEach((img) => io.observe(img));
  }

  /* ---------------- Clips on request (Gameplay cards) ----------------
     Each [data-clip] box rests on a still <img>. Its <video> is only created the first
     time someone asks for it: mouse hover (after a short intent delay) or the box's
     button (tap, click, Enter/Space). One clip plays at a time across the page; a clip
     stops when its card is left, scrolled away, the tab is hidden or the trailer opens.
     data-mode="once" skips the close-in opening of a pull-back, runs at ONCE_RATE and settles
     on the still (no section uses it now that the maps open in the viewer instead).
     While any clip plays the hero loop waits.
     Reduced motion: nothing here runs. */
  function setupClips() {
    const boxes = $$('[data-clip]');
    if (!boxes.length || reduced) return;
    let current = null;
    const HOVER_DELAY = 140;
    const ONCE_START = 0.44; // fraction of the pull-back to skip (the close-up opening)
    const ONCE_RATE = 2;

    const setClipPlaying = (on) => {
      if (clipPlaying === on) return;
      clipPlaying = on;
      if (heroCtl) heroCtl.update();
    };

    const hostOf = (box) => box.closest('[data-clip-host]') || box;
    const btnOf = (box) => $('[data-clip-btn]', box);

    function videoFor(box) {
      let v = $('video', box);
      if (v) return v;
      v = document.createElement('video');
      v.muted = true;
      v.defaultMuted = true;
      v.playsInline = true;
      v.setAttribute('muted', '');
      v.setAttribute('playsinline', '');
      v.setAttribute('aria-hidden', 'true');
      v.disablePictureInPicture = true;
      v.preload = 'auto';
      v.loop = box.dataset.mode !== 'once';
      if (box.dataset.mode === 'once') { v.defaultPlaybackRate = ONCE_RATE; v.playbackRate = ONCE_RATE; }
      v.src = box.dataset.src;
      v.addEventListener('playing', () => { if (box.classList.contains('is-on')) box.classList.add('is-live'); });
      v.addEventListener('ended', () => stop(box));
      v.addEventListener('error', () => stop(box));
      $('.clip__still', box).after(v);
      return v;
    }

    function setPressed(box, on) {
      const b = btnOf(box);
      if (!b) return;
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/^(Play|Pause)/, on ? 'Pause' : 'Play'));
    }

    function play(box) {
      if (modalOpen) return;
      if (current && current !== box) stop(current, true);
      current = box;
      setClipPlaying(true);
      const v = videoFor(box);
      box.classList.add('is-on');
      hostOf(box).classList.add('is-playing');
      setPressed(box, true);
      if (box.dataset.mode !== 'once') { safePlay(v); return; }
      const go = () => {
        if (current !== box) return;
        try { v.currentTime = (v.duration || 0) * ONCE_START; } catch (_) { /* ignore */ }
        v.playbackRate = ONCE_RATE;
        safePlay(v);
      };
      if (v.readyState >= 1) go();
      else v.addEventListener('loadedmetadata', go, { once: true });
    }

    function stop(box, switching) {
      const v = $('video', box);
      box.classList.remove('is-on', 'is-live');
      hostOf(box).classList.remove('is-playing');
      setPressed(box, false);
      if (current === box) current = null;
      if (!switching) setClipPlaying(false);
      if (!v) return;
      if (!v.paused) v.pause();
      // rewind once the clip has faded back to the still, so the next play starts at the top
      if (box.dataset.mode === 'once') return; // the maps seek on every play instead
      setTimeout(() => {
        if (box.classList.contains('is-on')) return;
        try { if (v.currentTime > 0) v.currentTime = 0; } catch (_) { /* ignore */ }
      }, 450);
    }

    const toggle = (box) => (box.classList.contains('is-on') ? stop(box) : play(box));

    boxes.forEach((box) => {
      const host = hostOf(box);
      const btn = btnOf(box);
      if (btn) {
        btn.hidden = false;
        btn.addEventListener('click', () => toggle(box));
      }
      let t = 0;
      host.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return;
        clearTimeout(t);
        t = setTimeout(() => play(box), HOVER_DELAY);
      });
      host.addEventListener('pointerleave', (e) => {
        if (e.pointerType !== 'mouse') return;
        clearTimeout(t);
        if (box.classList.contains('is-on')) stop(box);
      });
    });

    // Scrolled out of view (e.g. a tapped clip on a phone): stop it.
    const io = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => { if (!isIntersecting && target.classList.contains('is-on')) stop(target); });
    }, { threshold: 0 });
    boxes.forEach((b) => io.observe(b));
    document.addEventListener('visibilitychange', () => { if (document.hidden && current) stop(current); });

    clipsCtl = { stopAll() { if (current) stop(current); } };
  }

  /* ---------------- Patron gods: ARIA tabs ----------------
     Roving tabindex; Left/Right move (and select), Home/End jump. Static panels. */
  function setupGods() {
    const list = $('[data-gods-tabs]');
    if (!list) return;
    const tabs = $$('[role="tab"]', list);
    const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
    const n = tabs.length;

    function select(i, focus) {
      tabs.forEach((t, k) => {
        const on = k === i;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        panels[k].hidden = !on;
      });
      if (focus) tabs[i].focus();
    }
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(i, false));
      t.addEventListener('keydown', (e) => {
        let j = null;
        if (e.key === 'ArrowRight') j = (i + 1) % n;
        else if (e.key === 'ArrowLeft') j = (i - 1 + n) % n;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = n - 1;
        if (j === null) return;
        e.preventDefault();
        select(j, true);
      });
    });
    const start = Math.max(0, tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'));
    select(start, false);
  }

  /* ---------------- Finale coverflow (the trailer's end slide) ----------------
     Like the trailer: cards sit side by side and overlap a little, the centre card is
     clearly the biggest, neighbours turn gently away and shrink toward both edges, and
     each card glides to the centre, grows, rests there a moment, then makes way for the
     next. It never reads as a wheel because the cards fade out before they wrap around.
     Pauses on hover, focus,
     the pause button, a hidden tab, off-screen or the trailer. Drag/swipe scrubs it,
     clicking a card glides it to the centre, arrow keys step. Reduced motion: static. */
  function setupFlow() {
    const flow = $('[data-flow]');
    if (!flow) return;
    const cards = $$('.flow__card', flow);
    const toggle = $('[data-flow-toggle]', flow);
    const n = cards.length;
    const HALF = n / 2;
    const FADE_FROM = 3.6;        // |offset| where cards start to fade
    const FADE_TO = 4.6;          // fully gone (well before the wrap at n/2)
    let pos = 0;                  // continuous index of the card in the centre
    let hover = false; let focused = false; let userPaused = false; let inView = false;
    let dragX = null; let dragPos = 0; let moved = false;
    flow.classList.add('is-ready', 'is-live');

    const wrapD = (i) => { let d = i - pos; d -= Math.round(d / n) * n; return d; };

    function layout() {
      const cw = cards[0].offsetWidth;
      const P = cw * 8;
      let centre = -1; let best = 9;
      cards.forEach((c, i) => {
        const d = wrapD(i);
        const ad = Math.abs(d);
        const sg = Math.sign(d);
        const near = Math.min(ad, 1);
        const far = Math.max(0, ad - 1);
        const x = sg * cw * (0.98 * near + 0.78 * far - 0.035 * far * far);
        const scale = 1.22 - 0.22 * near - 0.055 * far;
        const rot = sg * (14 * near + 5 * far);          // degrees: a slight wheel, never a ring
        const z = -(0.18 * near + 0.1 * far) * cw;
        const op = ad <= FADE_FROM ? 1 : Math.max(0, 1 - (ad - FADE_FROM) / (FADE_TO - FADE_FROM));
        c.style.transform = 'perspective(' + P.toFixed(0) + 'px) translate3d(' + x.toFixed(1) + 'px,0,' + z.toFixed(1) + 'px) rotateY(' + rot.toFixed(2) + 'deg) scale(' + scale.toFixed(3) + ')';
        c.style.zIndex = String(100 - Math.round(ad * 10));
        c.style.opacity = op.toFixed(3);
        c.style.setProperty('--lit', Math.max(0.55, 1 - 0.13 * ad).toFixed(3));
        c.setAttribute('aria-hidden', ad > 2.5 ? 'true' : 'false');
        if (ad < best) { best = ad; centre = i; }
      });
      cards.forEach((c, i) => c.classList.toggle('is-center', i === centre && best < 0.35));
    }

    // Rhythm like the trailer: a card glides to the centre (and grows), holds there for a
    // moment, then shrinks as the next one slides in. Dragging scrubs; letting go snaps.
    const HOLD = 1800;            // ms a card rests in the centre
    const GLIDE = 900;            // ms to slide one card over
    const IDLE_AFTER_TOUCH = 5000;
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    let anim = null;              // { from, to, start, dur }
    let nextAt = performance.now() + HOLD;
    const canAuto = () => !reduced && !hover && !focused && !userPaused && inView && !document.hidden && !modalOpen && dragX === null;
    function animateTo(to, dur) {
      anim = { from: pos, to, start: performance.now(), dur };
    }
    function frame(now) {
      if (anim) {
        const t = Math.min(1, (now - anim.start) / anim.dur);
        pos = anim.from + (anim.to - anim.from) * ease(t);
        layout();
        if (t >= 1) { anim = null; pos = Math.round(pos); nextAt = Math.max(nextAt, now + HOLD); }
      } else if (dragX === null && canAuto() && now >= nextAt) {
        animateTo(Math.round(pos) + 1, GLIDE);
      }
      if (pos > n * 1000) pos -= n * 1000;
      requestAnimationFrame(frame);
    }

    function glideBy(k) {
      const base = anim ? anim.to : Math.round(pos);
      animateTo(base + k, Math.min(1400, 420 + 260 * Math.abs(k)));
      nextAt = performance.now() + IDLE_AFTER_TOUCH;
    }

    new IntersectionObserver(([e]) => { inView = e.isIntersecting; }, { threshold: 0.2 }).observe(flow);
    flow.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hover = true; });
    flow.addEventListener('pointerleave', () => { hover = false; });
    flow.addEventListener('focusin', () => { focused = true; });
    flow.addEventListener('focusout', (e) => { if (!flow.contains(e.relatedTarget)) focused = false; });

    if (!reduced && toggle) {
      toggle.hidden = false;
      toggle.addEventListener('click', () => {
        userPaused = !userPaused;
        toggle.setAttribute('aria-pressed', String(userPaused));
        toggle.setAttribute('aria-label', userPaused ? t('Play cards') : t('Pause cards'));
      });
    } else if (toggle) toggle.hidden = true;

    // Drag / swipe scrubs the row (touch keeps vertical page scrolling via touch-action: pan-y).
    flow.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button')) return;
      dragX = e.clientX; dragPos = pos; moved = false; anim = null;
    });
    flow.addEventListener('pointermove', (e) => {
      if (dragX === null) return;
      const dx = e.clientX - dragX;
      if (Math.abs(dx) > 6) moved = true;
      pos = dragPos - dx / (cards[0].offsetWidth * 0.9);
      layout();
    });
    const endDrag = () => {
      if (dragX === null) return;
      dragX = null;
      if (moved) { animateTo(Math.round(pos), 380); nextAt = performance.now() + IDLE_AFTER_TOUCH; }
    };
    flow.addEventListener('pointerup', endDrag);
    flow.addEventListener('pointercancel', endDrag);
    cards.forEach((c, i) => c.addEventListener('click', () => {
      if (moved) return;
      const d = Math.round(wrapD(i));
      if (d) glideBy(d);
    }));
    flow.addEventListener('keydown', (e) => {
      if (e.target.closest('button')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); glideBy(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); glideBy(-1); }
    });

    layout();
    addEventListener('resize', layout);
    if (!reduced) requestAnimationFrame(frame);
    flowCtl = { resume: () => {} };
  }

  /* ---------------- Trailer modal ---------------- */
  function setupModal() {
    const dlg = $('[data-modal]');
    const frame = $('[data-modal-frame]');
    const closeBtn = $('[data-modal-close]');
    if (!dlg || typeof dlg.showModal !== 'function') {
      // Very old browsers: just open the file.
      $$('[data-trailer]').forEach((b) => b.addEventListener('click', () => {
        window.open(TRAILER_YT ? 'https://www.youtube.com/watch?v=' + TRAILER_YT : TRAILER_SRC, '_blank', 'noopener');
      }));
      return;
    }
    let opener = null;

    function open(e) {
      opener = e.currentTarget;
      frame.textContent = '';
      if (TRAILER_YT) {
        const f = document.createElement('iframe');
        f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(TRAILER_YT) + '?autoplay=1&rel=0&modestbranding=1';
        f.title = t('Atlas Conquest trailer');
        f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        f.allowFullscreen = true;
        f.referrerPolicy = 'strict-origin-when-cross-origin';
        frame.appendChild(f);
      } else {
        const v = document.createElement('video');
        v.controls = true;
        v.playsInline = true;
        v.preload = 'auto';
        v.poster = TRAILER_POSTER;
        v.setAttribute('aria-label', t('Atlas Conquest trailer, with sound'));
        v.src = TRAILER_SRC;
        frame.appendChild(v);
      }
      modalOpen = true;
      if (heroCtl) heroCtl.update();
      if (clipsCtl) clipsCtl.stopAll();
      if (storyCtl) storyCtl.stopAll();
      dlg.showModal();
      closeBtn.focus();
      const v = $('video', frame);
      if (v) safePlay(v);
    }
    function teardown() {
      const v = $('video', frame);
      if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
      frame.textContent = '';
      modalOpen = false;
      if (heroCtl) heroCtl.update();
      if (flowCtl) flowCtl.resume();
      if (opener && document.contains(opener)) opener.focus();
    }
    $$('[data-trailer]').forEach((b) => b.addEventListener('click', open));
    closeBtn.addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', teardown);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    // focus trap: wrap Tab at both ends of the dialog
    $('[data-sentinel="start"]', dlg).addEventListener('focus', () => { ($('video, iframe', frame) || closeBtn).focus(); });
    $('[data-sentinel="end"]', dlg).addEventListener('focus', () => closeBtn.focus());
  }

  /* ---------------- Media viewer (click to expand) ----------------
     Any [data-view] element opens the shared <dialog data-viewer>. Items in the same
     data-view-group step with the arrows, the arrow keys or a swipe. Videos are muted,
     play at normal speed (once, or looped with data-view-loop) and pause on a click;
     a play-once clip holds its last frame with a Replay button. Delegated, so markup
     added later (e.g. by a section script) works too. Reduced motion: posters only. */
  function setupViewer() {
    const dlg = $('[data-viewer]');
    if (!dlg || typeof dlg.showModal !== 'function') return;
    const stage = $('[data-viewer-stage]', dlg);
    const cap = $('[data-viewer-cap]', dlg);
    const count = $('[data-viewer-count]', dlg);
    const replay = $('[data-viewer-replay]', dlg);
    const soundBtn = $('[data-viewer-sound]', dlg);
    let sound = true; // a clip opened full screen plays with sound (data-view-sound) until muted here
    let items = [];
    let i = 0;
    let opener = null;

    function media() { return $('video, img', stage); }
    function clear() {
      const m = media();
      if (m && m.tagName === 'VIDEO') { m.pause(); m.removeAttribute('src'); m.load(); }
      if (m) m.remove();
      const chap = $('.viewer__chapter', stage); if (chap) chap.remove();
      replay.hidden = true;
      if (soundBtn) soundBtn.hidden = true;
    }
    const setSoundBtn = () => { if (soundBtn) soundBtn.setAttribute('aria-pressed', String(sound)); };
    function show(k) {
      i = (k + items.length) % items.length;
      const el = items[i];
      const d = el.dataset;
      clear();
      cap.textContent = d.viewCaption || '';
      count.textContent = items.length > 1 ? (i + 1) + ' / ' + items.length : '';
      if (d.viewVideo && !reduced) {
        const v = document.createElement('video');
        v.muted = true; v.defaultMuted = true; v.playsInline = true;
        v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
        v.disablePictureInPicture = true;
        v.preload = 'auto';
        v.loop = 'viewLoop' in d;
        if (d.viewPoster) v.poster = d.viewPoster;
        v.src = d.viewVideo;
        v.setAttribute('aria-label', d.viewCaption || t('Gameplay clip'));
        const audible = 'viewSound' in d && sound;
        if (audible) { v.muted = false; v.defaultMuted = false; v.removeAttribute('muted'); }
        if (soundBtn) { soundBtn.hidden = !('viewSound' in d); setSoundBtn(); }
        const start = parseFloat(d.viewStart || '0');
        const at = parseFloat(d.viewAt || '0'); // seconds into the clip (data-view-at)
        const go = () => {
          if (start > 0) { try { v.currentTime = (v.duration || 0) * start; } catch (_) { /* ignore */ } }
          else if (at > 0) { try { v.currentTime = at; } catch (_) { /* ignore */ } }
          if (audible) playWithSound(v, () => { sound = false; setSoundBtn(); }); else safePlay(v);
        };
        if (v.readyState >= 1) go(); else v.addEventListener('loadedmetadata', go, { once: true });
        v.addEventListener('ended', () => { replay.hidden = false; });
        if (d.viewChapters) { // a big chapter title on the video follows the clip: "t:Word · line|..."
          const ch = d.viewChapters.split('|').map((p) => { const k = p.indexOf(':'); return [parseFloat(p.slice(0, k)), p.slice(k + 1)]; });
          const card = document.createElement('div');
          card.className = 'viewer__chapter';
          card.innerHTML = '<span class="viewer__chapter-word"></span><span class="viewer__chapter-line"></span>';
          stage.append(card);
          let shown = '';
          const paint = () => {
            let txt = ch[0][1];
            ch.forEach(([t, s]) => { if (v.currentTime >= t - 0.05) txt = s; });
            if (txt === shown) return;
            shown = txt;
            const [word, line] = txt.split(' · ');
            card.classList.remove('is-in'); void card.offsetWidth;
            $('.viewer__chapter-word', card).textContent = word;
            $('.viewer__chapter-line', card).textContent = line || '';
            card.classList.add('is-in');
            cap.textContent = txt;
          };
          v.addEventListener('timeupdate', paint);
          v.addEventListener('seeked', paint);
          paint();
        }
        v.addEventListener('click', () => { if (v.paused) { replay.hidden = true; safePlay(v); } else v.pause(); });
        stage.prepend(v);
      } else {
        const img = document.createElement('img');
        img.src = d.viewImage || d.viewPoster || '';
        img.alt = d.viewAlt || d.viewCaption || '';
        img.decoding = 'async';
        stage.prepend(img);
      }
    }
    function open(el) {
      const g = el.dataset.viewGroup;
      items = g ? $$('[data-view][data-view-group="' + g + '"]') : [el];
      opener = el;
      dlg.classList.toggle('is-single', items.length < 2);
      dlg.classList.toggle('has-chapters', 'viewChapters' in el.dataset);
      modalOpen = true;
      if (heroCtl) heroCtl.update();
      if (clipsCtl) clipsCtl.stopAll();
      if (storyCtl) storyCtl.stopAll();
      dlg.showModal();
      show(Math.max(0, items.indexOf(el)));
      $('[data-viewer-close]', dlg).focus();
    }

    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-view]');
      if (!el || dlg.contains(el)) return;
      e.preventDefault();
      open(el);
    });
    replay.addEventListener('click', () => {
      const v = media();
      if (!v || v.tagName !== 'VIDEO') return;
      replay.hidden = true;
      const start = parseFloat(items[i].dataset.viewStart || '0');
      try { v.currentTime = (v.duration || 0) * start; } catch (_) { /* ignore */ }
      safePlay(v);
    });
    if (soundBtn) soundBtn.addEventListener('click', () => {
      sound = !sound;
      setSoundBtn();
      const v = media();
      if (v && v.tagName === 'VIDEO') v.muted = !sound;
    });
    $('[data-viewer-prev]', dlg).addEventListener('click', () => show(i - 1));
    $('[data-viewer-next]', dlg).addEventListener('click', () => show(i + 1));
    $('[data-viewer-close]', dlg).addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('keydown', (e) => {
      if (items.length < 2) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); show(i + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(i - 1); }
    });
    let sx = null;
    stage.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') sx = e.clientX; });
    stage.addEventListener('pointerup', (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx; sx = null;
      if (items.length > 1 && Math.abs(dx) > 48) show(i + (dx < 0 ? 1 : -1));
    });
    dlg.addEventListener('close', () => {
      clear();
      modalOpen = false;
      if (heroCtl) heroCtl.update();
      if (flowCtl) flowCtl.resume();
      if (opener && document.contains(opener)) opener.focus();
    });
  }

  /* ---------------- The story beats (play, claim, strike) ----------------
     Three clips cut from one take. The first time the story is mostly on screen it rolls
     through once on its own, muted (browsers only autoplay muted video). Pressing a beat plays
     it with sound, and each beat rolls into the next, so one press watches the rest of the
     turn. Hover never starts anything. Only one video on the page plays at a time.
     Reduced motion: no autoplay. */
  function setupStory() {
    const beats = $$('[data-beat]');
    if (!beats.length) return;
    let cur = -1;
    let raf = 0;
    let withSound = false; // the beat playing now (and the ones it rolls into) has sound
    const vid = (b) => {
      let v = $('video', b);
      if (v) return v;
      v = document.createElement('video');
      v.muted = true; v.defaultMuted = true; v.playsInline = true;
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.preload = 'auto'; v.disablePictureInPicture = true;
      v.setAttribute('aria-hidden', 'true');
      v.src = b.dataset.src;
      v.addEventListener('playing', () => b.classList.add('is-live'));
      v.addEventListener('ended', () => { const n = beats.indexOf(b) + 1; stop(b); if (n < beats.length) start(n); });
      $('.beat__still', b).after(v);
      return v;
    };
    const bar = (b) => $('.beat__bar i', b);
    function tick() {
      const b = beats[cur];
      if (!b) return;
      const v = $('video', b);
      if (v && v.duration) bar(b).style.width = (100 * v.currentTime / v.duration) + '%';
      raf = requestAnimationFrame(tick);
    }
    function stop(b) {
      const v = $('video', b);
      b.classList.remove('is-on', 'is-live');
      $('[data-beat-play]', b).setAttribute('aria-pressed', 'false');
      if (v && !v.paused) v.pause();
      if (beats[cur] === b) { cur = -1; cancelAnimationFrame(raf); clipPlaying = false; if (heroCtl) heroCtl.update(); }
    }
    // pressed: a click started it, so it plays with sound. Otherwise it keeps the sound of the
    // beat before it (rolling on), or is muted (autoplay).
    function start(i, pressed) {
      if (modalOpen) return;
      if (clipsCtl) clipsCtl.stopAll();
      if (cur >= 0 && cur !== i) stop(beats[cur]);
      if (pressed) withSound = true;
      beats.forEach((b, k) => { if (k >= i) bar(b).style.width = '0%'; });
      cur = i;
      const b = beats[i];
      const v = vid(b);
      b.classList.add('is-on');
      $('[data-beat-play]', b).setAttribute('aria-pressed', 'true');
      clipPlaying = true; if (heroCtl) heroCtl.update();
      try { v.currentTime = 0; } catch (_) { /* ignore */ }
      v.muted = !withSound;
      if (withSound) playWithSound(v, () => { withSound = false; }); else safePlay(v);
      cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
    }
    beats.forEach((b, i) => {
      $('[data-beat-play]', b).addEventListener('click', () => (cur === i ? stop(b) : start(i, true)));
    });
    let autoplayed = reduced;
    new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting && cur >= 0) stop(beats[cur]);
      if (e.isIntersecting && e.intersectionRatio >= 0.6 && !autoplayed && cur < 0 && !modalOpen && !document.hidden) {
        autoplayed = true;
        withSound = false;
        start(0, false);
      }
    }), { threshold: [0, 0.6] }).observe($('[data-story]'));
    document.addEventListener('visibilitychange', () => { if (document.hidden && cur >= 0) stop(beats[cur]); });
    storyCtl = { stopAll() { if (cur >= 0) stop(beats[cur]); } };
  }

  /* ---------------- Upcoming events ----------------
     data/events.json is hand-edited (docs/DATA_MODEL.md "events.json"); the game client reads it
     too. Lists what hasn't ended yet, in the visitor's own time zone. The section stays hidden
     when nothing is upcoming or the file can't be loaded. */
  function setupEvents() {
    const sec = $('[data-events]');
    const list = $('[data-events-list]', sec || document);
    if (!sec || !list || !window.fetch) return;
    const LOCALE = I18N.locale || 'en-US';
    const TYPES = { playtest: t('Playtest'), tournament: t('Tournament'), other: t('Event') };
    const dtf = (opts) => { try { return new Intl.DateTimeFormat(LOCALE, opts); } catch (_) { return new Intl.DateTimeFormat('en-US', opts); } };
    const dayFmt = dtf({ weekday: 'short', month: 'short', day: 'numeric' });
    const monthFmt = dtf({ month: 'short' });
    const dateFmt = dtf({ day: 'numeric' });
    const timeFmt = dtf({ hour: 'numeric', minute: '2-digit' });
    const timeTzFmt = dtf({ hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
    const when = (iso) => { const d = new Date(iso); return isNaN(d) ? null : d; };
    const safeUrl = (u) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : '');
    const node = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    };
    const discordIcon = () => {
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'icon');
      svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(NS, 'use');
      use.setAttribute('href', '#i-discord');
      svg.appendChild(use);
      return svg;
    };

    function card(ev, start, end, now) {
      const li = node('li', 'event');
      const badge = node('div', 'event__date');
      badge.setAttribute('aria-hidden', 'true');
      badge.append(node('span', 'event__month', monthFmt.format(start)), node('span', 'event__day', dateFmt.format(start)));

      const body = node('div', 'event__body');
      const meta = node('p', 'event__meta');
      meta.appendChild(node('span', 'event__type', TYPES[ev.type] || TYPES.other));
      if (start <= now) meta.appendChild(node('span', 'event__live', t('Live now')));
      const time = node('time', null, dayFmt.format(start) + ' · ' +
        (end ? timeFmt.format(start) + ' – ' + timeTzFmt.format(end) : timeTzFmt.format(start)));
      time.dateTime = ev.starts_at;
      const whenP = node('p', 'event__when');
      whenP.appendChild(time);
      body.append(meta, node('h3', 'event__title', ev.title));
      body.appendChild(whenP);
      if (ev.summary) body.appendChild(node('p', 'event__summary', ev.summary));
      li.append(badge, body);

      const url = ev.cta && safeUrl(ev.cta.url);
      if (url) {
        const a = node('a', 'btn btn--discord btn--sm event__cta');
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener';
        if (/discord\.(gg|com)\//.test(url)) a.appendChild(discordIcon());
        a.appendChild(node('span', 'btn__label', ev.cta.label || t('Learn more')));
        a.appendChild(node('span', 'visually-hidden', ' ' + t('(opens in a new tab)')));
        li.appendChild(a);
      }
      return li;
    }

    fetch(ROOT + 'data/events.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const now = new Date();
        const upcoming = ((data && data.events) || [])
          .map((ev) => ({ ev, start: ev && when(ev.starts_at), end: ev && ev.ends_at ? when(ev.ends_at) : null }))
          .filter((x) => x.start && x.ev.title && (x.end || x.start) > now)
          .sort((a, b) => a.start - b.start);
        if (!upcoming.length) return;
        list.replaceChildren(...upcoming.map((x) => card(x.ev, x.start, x.end, now)));
        sec.hidden = false;
      })
      .catch(() => { /* no events file: the section stays hidden */ });
  }

  /* ---------------- Latest video ----------------
     data/videos.json is refreshed daily by scripts/fetch_latest_video.py (docs/DATA_MODEL.md
     "videos.json"); the game client reads it too. The thumbnail is a button: the YouTube player
     (nocookie) loads only once it is clicked. Hidden when the file or its "latest" is missing. */
  function setupVideo() {
    const sec = $('[data-video]');
    if (!sec || !window.fetch) return;
    const media = $('[data-video-media]', sec);
    const play = $('[data-video-play]', sec);
    const thumb = $('[data-video-thumb]', sec);
    if (!media || !play || !thumb) return;
    const LOCALE = I18N.locale || 'en-US';
    const DATE_OPTS = { year: 'numeric', month: 'long', day: 'numeric' };
    let dateFmt;
    try { dateFmt = new Intl.DateTimeFormat(LOCALE, DATE_OPTS); } catch (_) { dateFmt = new Intl.DateTimeFormat('en-US', DATE_OPTS); }

    fetch(ROOT + 'data/videos.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const v = data && data.latest;
        const id = v && typeof v.id === 'string' && /^[\w-]{6,20}$/.test(v.id) ? v.id : '';
        if (!id || !v.title) return;
        const thumbUrl = typeof v.thumbnail === 'string' && /^https:\/\/i\.ytimg\.com\//.test(v.thumbnail)
          ? v.thumbnail : 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
        const watchUrl = typeof v.url === 'string' && /^https:\/\/(www\.)?youtube\.com\//.test(v.url)
          ? v.url : 'https://www.youtube.com/watch?v=' + id;

        thumb.src = thumbUrl;
        play.setAttribute('aria-label', t('Play video') + ': ' + v.title);
        $('[data-video-name]', sec).textContent = v.title;
        const summary = $('[data-video-summary]', sec);
        if (v.summary) summary.textContent = v.summary; else summary.remove();
        const time = $('[data-video-date]', sec);
        const d = new Date(v.published);
        if (!isNaN(d)) { time.textContent = dateFmt.format(d); time.dateTime = v.published; } else time.parentNode.remove();
        $('[data-video-link]', sec).href = watchUrl;

        play.addEventListener('click', () => {
          const f = document.createElement('iframe');
          f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0&modestbranding=1';
          f.title = v.title;
          f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
          f.referrerPolicy = 'strict-origin-when-cross-origin';
          media.replaceChildren(f);
          media.classList.add('is-playing');
          f.focus();
        }, { once: true });
        sec.hidden = false;
      })
      .catch(() => { /* no videos file: the section stays hidden */ });
  }

  /* Review helper: ?art=grutali | dyana | pilot swaps the facts band art (eagle-king by default). */
  function setupArtSwitch() {
    const img = $('[data-glance-art]');
    const pick = new URLSearchParams(location.search).get('art');
    if (!img || !pick) return;
    const map = { grutali: ROOT + 'home/media/glance-grutali', dyana: ROOT + 'home/media/glance-dyana', pilot: ROOT + 'assets/media/keyart/pilot' };
    if (!map[pick]) return;
    img.src = map[pick] + '-1200.webp';
    img.srcset = map[pick] + '-1200.webp 1200w, ' + map[pick] + '-2400.webp 2400w';
    img.style.objectPosition = { grutali: '60% 45%', dyana: '50% 0%', pilot: '50% 30%' }[pick];
  }

  /* Language menu: a click anywhere else closes it. */
  document.addEventListener('click', (e) => {
    $$('.lang-switch[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; });
  });

  /* ---------------- Boot ---------------- */
  applyLinks();
  setupNav();
  setupAnchors();
  setupHero();
  setupEmbers();
  setupStills();
  setupClips();
  setupStory();
  setupGods();
  setupFlow();
  setupModal();
  setupViewer();
  setupEvents();
  setupVideo();
  setupArtSwitch();
})();
