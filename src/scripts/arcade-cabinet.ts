import { getFavorites } from './site-ui';
import { matchesSearch, normalizeSearch } from '../lib/search';
import './cyber-webgl';

type ArcadeGame = {
  id: string;
  slot: string;
  code: string;
  title: string;
  thaiTitle: string;
  cover: string;
  shots: string[];
  href: string;
  version: string;
  date: string;
  gameBuild: string;
  description: string;
  tags: string[];
  genres: string[];
  search: string;
  isNew: boolean;
  isReady: boolean;
  c0: string;
  c1: string;
};

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(pointer: fine)').matches;

/* Optional synthesized Web Audio arcade SFX */
let audioCtx: AudioContext | null = null;
let sfxEnabled = false;

function playTone(freq: number, duration = 0.06, type: OscillatorType = 'square', volume = 0.045) {
  if (!sfxEnabled) return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  } catch {
    /* audio blocked */
  }
}

function triggerWarp(color: string, boost = 5.5) {
  document.dispatchEvent(new CustomEvent('cyber-warp', { detail: { color, boost } }));
}

document.querySelectorAll<HTMLElement>('[data-arcade-cabinet]').forEach(root => {
  let roster: ArcadeGame[] = [];
  try {
    roster = JSON.parse(root.dataset.roster || '[]');
  } catch {
    return;
  }
  if (!roster.length) return;

  const byId = new Map(roster.map(item => [item.id, item]));
  const bgImg = root.querySelector<HTMLImageElement>('[data-arc-bg]');
  const monitor = root.querySelector<HTMLElement>('[data-arc-monitor]');
  const bezel = root.querySelector<HTMLElement>('[data-arc-bezel]');
  const monImg = root.querySelector<HTMLImageElement>('[data-arc-img]');
  const shotsWrap = root.querySelector<HTMLElement>('[data-arc-shots]');
  const slotEl = root.querySelector<HTMLElement>('[data-arc-slot]');
  const codeEl = root.querySelector<HTMLElement>('[data-arc-code]');
  const railCodeEl = root.querySelector<HTMLElement>('[data-arc-rail-code]');
  const comboEl = root.querySelector<HTMLElement>('[data-arc-combo]');
  const comboPop = root.querySelector<HTMLElement>('[data-arc-combo-pop]');
  const thaiEl = root.querySelector<HTMLElement>('[data-arc-thai]');
  const enEl = root.querySelector<HTMLElement>('[data-arc-en]');
  const verEl = root.querySelector<HTMLElement>('[data-arc-ver]');
  const buildEl = root.querySelector<HTMLElement>('[data-arc-build]');
  const dateEl = root.querySelector<HTMLElement>('[data-arc-date]');
  const descEl = root.querySelector<HTMLElement>('[data-arc-desc]');
  const tagsEl = root.querySelector<HTMLElement>('[data-arc-tags]');
  const startLink = root.querySelector<HTMLAnchorElement>('[data-arc-start]');
  const randomBtn = root.querySelector<HTMLButtonElement>('[data-arc-random]');
  const favBtn = root.querySelector<HTMLButtonElement>('[data-arc-fav]');
  const countEl = root.querySelector<HTMLElement>('[data-arc-count]');
  const savedCountEl = root.querySelector<HTMLElement>('[data-arc-saved-count]');
  const emptyEl = root.querySelector<HTMLElement>('[data-arc-empty]');
  const sfxBtn = root.querySelector<HTMLButtonElement>('[data-arc-sfx]');
  const sfxLabel = root.querySelector<HTMLElement>('[data-arc-sfx-label]');
  const searchInput = root.querySelector<HTMLInputElement>('[data-arc-search]');
  const searchClear = root.querySelector<HTMLButtonElement>('[data-arc-search-clear]');

  const channelBtns = [...root.querySelectorAll<HTMLButtonElement>('[data-arc-channel]')];
  const tiles = [...root.querySelectorAll<HTMLButtonElement>('[data-arc-tile]')];

  let activeId = roster[0].id;
  let activeChannel = 'all';
  let spinning = false;
  let comboCount = 1;
  let comboHideTimer = 0;

  /* 3D Perspective Tilt on Center Monitor */
  if (monitor && finePointer && !reducedMotion) {
    monitor.addEventListener('pointermove', e => {
      const r = monitor.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      monitor.style.transform = `perspective(1100px) rotateY(${(nx * 5).toFixed(2)}deg) rotateX(${(-ny * 4).toFixed(2)}deg)`;
    });
    monitor.addEventListener('pointerleave', () => {
      monitor.style.transform = '';
    });
  }

  const bumpCombo = () => {
    comboCount++;
    if (comboEl) comboEl.textContent = `x${String(comboCount).padStart(2, '0')}`;
    if (comboPop && comboCount >= 2) {
      comboPop.textContent = `COMBO x${comboCount}!`;
      comboPop.classList.add('is-hot');
      clearTimeout(comboHideTimer);
      comboHideTimer = window.setTimeout(() => comboPop.classList.remove('is-hot'), 1600);
    }
  };

  const syncSavedBadge = () => {
    const favs = getFavorites();
    if (savedCountEl) savedCountEl.textContent = String(favs.length);
    if (favBtn) {
      const isFav = favs.includes(activeId);
      favBtn.dataset.favorite = activeId;
      favBtn.setAttribute('aria-pressed', String(isFav));
      const game = byId.get(activeId);
      if (game) favBtn.setAttribute('aria-label', `${isFav ? 'นำออกจากรายการบันทึก' : 'บันทึก'} ${game.title}`);
    }
  };

  function bindShotStrip(shots: string[]) {
    if (!shotsWrap) return;
    shotsWrap.replaceChildren(
      ...shots.map((src, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `monitor-shot-btn${i === 0 ? ' is-active' : ''}`;
        btn.setAttribute('aria-label', `ดูภาพตัวอย่างที่ ${i + 1}`);
        const img = document.createElement('img');
        img.src = src;
        img.alt = '';
        img.width = 240;
        img.height = 135;
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        btn.append(img);
        btn.addEventListener('click', () => {
          if (monImg) monImg.src = src;
          shotsWrap.querySelectorAll('.monitor-shot-btn').forEach(b => b.classList.toggle('is-active', b === btn));
          playTone(740, 0.04, 'triangle', 0.035);
        });
        return btn;
      }),
    );
  }

  // Bind initial SSR shot buttons
  shotsWrap?.querySelectorAll<HTMLButtonElement>('[data-arc-shot]').forEach(btn => {
    btn.addEventListener('click', () => {
      const src = btn.dataset.arcShot;
      if (src && monImg) monImg.src = src;
      shotsWrap.querySelectorAll('.monitor-shot-btn').forEach(b => b.classList.toggle('is-active', b === btn));
      playTone(740, 0.04, 'triangle', 0.035);
    });
  });

  function selectGame(id: string, opts: { sound?: boolean; warp?: number; countCombo?: boolean } = {}) {
    const { sound = true, warp = 4.5, countCombo = true } = opts;
    const game = byId.get(id);
    if (!game) return;
    const changed = activeId !== id;
    activeId = id;

    root.style.setProperty('--c0', game.c0);
    root.style.setProperty('--c1', game.c1);
    if (warp > 0) triggerWarp(game.c1 || '#00f0ff', warp);

    if (bgImg) bgImg.src = game.cover;
    if (monImg) {
      monImg.src = game.cover;
      monImg.alt = `ภาพปก ${game.title}`;
    }
    if (bezel && !reducedMotion) {
      bezel.classList.remove('is-switching');
      void bezel.offsetWidth;
      bezel.classList.add('is-switching');
    }
    if (slotEl) slotEl.textContent = `SLOT #${game.slot} · LOCKED`;
    if (codeEl) codeEl.textContent = game.code;
    if (railCodeEl) railCodeEl.textContent = game.code;
    if (thaiEl) thaiEl.textContent = game.thaiTitle;
    if (enEl) enEl.textContent = game.title;
    if (verEl) verEl.textContent = game.version;
    if (buildEl) buildEl.textContent = game.gameBuild;
    if (dateEl) dateEl.textContent = game.date;
    if (descEl) descEl.textContent = game.description;
    if (tagsEl) {
      tagsEl.replaceChildren(
        ...game.tags.map(tag => {
          const span = document.createElement('span');
          span.textContent = tag;
          return span;
        }),
      );
    }
    if (startLink) startLink.href = game.href;
    bindShotStrip(game.shots);

    tiles.forEach(tile => {
      const isSel = tile.dataset.arcTile === id;
      tile.classList.toggle('is-selected', isSel);
      tile.setAttribute('aria-selected', String(isSel));
    });

    syncSavedBadge();
    if (changed && countCombo) bumpCombo();
    if (sound) playTone(587.33, 0.055, 'square', 0.04);
  }

  function getVisibleTiles() {
    return tiles.filter(t => !t.hidden);
  }

  function applyFilters(selectFirstIfMissing = true) {
    const favs = getFavorites();
    const q = normalizeSearch(searchInput?.value || '');
    if (searchClear) searchClear.hidden = !q;

    let visibleCount = 0;
    tiles.forEach(tile => {
      const id = tile.dataset.arcTile || '';
      const genres = (tile.dataset.genres || '').split(' ').filter(Boolean);
      const isNew = tile.dataset.isNew === '1';
      let matchChannel = true;
      if (activeChannel === 'new') matchChannel = isNew;
      else if (activeChannel === 'saved') matchChannel = favs.includes(id);
      else if (activeChannel !== 'all') matchChannel = genres.includes(activeChannel);

      const matchQuery = !q || matchesSearch(tile.dataset.search || '', q);
      const match = matchChannel && matchQuery;

      tile.hidden = !match;
      if (match) visibleCount++;
    });

    if (countEl) countEl.textContent = `${visibleCount} TITLES`;
    if (emptyEl) emptyEl.hidden = visibleCount > 0;

    if (selectFirstIfMissing) {
      const visible = getVisibleTiles();
      if (visible.length && !visible.some(t => t.dataset.arcTile === activeId)) {
        selectGame(visible[0].dataset.arcTile!, { sound: false, warp: 3, countCombo: false });
      }
    }
  }

  function runArcadeRandom() {
    if (spinning) return;
    const visible = getVisibleTiles();
    const pool = visible.length ? visible : tiles;
    if (!pool.length) return;

    const candidates = pool.length > 1 ? pool.filter(t => t.dataset.arcTile !== activeId) : pool;
    const targetTile = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
    const targetId = targetTile.dataset.arcTile!;

    if (reducedMotion) {
      selectGame(targetId, { sound: true, warp: 0 });
      targetTile.scrollIntoView({ block: 'nearest' });
      return;
    }

    spinning = true;
    if (randomBtn) randomBtn.disabled = true;
    triggerWarp('#ff1278', 12); // HYPERDRIVE SURGE!

    let step = 0;
    const maxSteps = 12;
    let lastLit: HTMLButtonElement | null = null;

    const timer = window.setInterval(() => {
      if (lastLit) lastLit.classList.remove('is-roulette');
      step++;
      const hop = step < maxSteps ? pool[Math.floor(Math.random() * pool.length)] : targetTile;
      hop.classList.add('is-roulette');
      lastLit = hop;
      selectGame(hop.dataset.arcTile!, { sound: false, warp: step === maxSteps ? 9 : 0, countCombo: step === maxSteps });
      playTone(320 + step * 44, 0.045, 'square', 0.035);

      if (step >= maxSteps) {
        clearInterval(timer);
        window.setTimeout(() => {
          hop.classList.remove('is-roulette');
          hop.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          playTone(880, 0.14, 'triangle', 0.06);
          if (randomBtn) randomBtn.disabled = false;
          spinning = false;
        }, 120);
      }
    }, 66);
  }

  tiles.forEach(tile => {
    tile.addEventListener('click', () => {
      if (spinning) return;
      selectGame(tile.dataset.arcTile!, { sound: true, warp: 5 });
    });
    tile.addEventListener('dblclick', () => {
      const game = byId.get(tile.dataset.arcTile || '');
      if (game) location.href = game.href;
    });
  });

  channelBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      activeChannel = btn.dataset.arcChannel || 'all';
      channelBtns.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      applyFilters(true);
      playTone(440, 0.05, 'triangle', 0.04);
    });
  });

  searchInput?.addEventListener('input', () => applyFilters(true));
  searchClear?.addEventListener('click', () => {
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus();
    }
    applyFilters(true);
  });

  randomBtn?.addEventListener('click', runArcadeRandom);

  document.querySelectorAll<HTMLElement>('[data-jump-random]').forEach(el => {
    el.addEventListener('click', () => {
      window.setTimeout(runArcadeRandom, 180);
    });
  });

  sfxBtn?.addEventListener('click', () => {
    sfxEnabled = !sfxEnabled;
    sfxBtn.setAttribute('aria-pressed', String(sfxEnabled));
    if (sfxLabel) sfxLabel.textContent = sfxEnabled ? '🔊 SFX: ON' : '🔇 SFX: OFF';
    if (sfxEnabled) playTone(660, 0.09, 'square', 0.05);
  });

  document.addEventListener('keydown', event => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || document.querySelector('dialog[open]')) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const visible = getVisibleTiles();
    if (!visible.length) return;
    const idx = visible.findIndex(t => t.dataset.arcTile === activeId);

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = visible[(idx + 1) % visible.length];
      selectGame(next.dataset.arcTile!, { sound: true, warp: 4 });
      next.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = visible[(idx - 1 + visible.length) % visible.length];
      selectGame(prev.dataset.arcTile!, { sound: true, warp: 4 });
      prev.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
    } else if (event.key.toLowerCase() === 'r') {
      event.preventDefault();
      runArcadeRandom();
    } else if (event.key === 'Enter' && tag === 'body') {
      const game = byId.get(activeId);
      if (game) location.href = game.href;
    }
  });

  document.addEventListener('favorites-change', () => {
    syncSavedBadge();
    if (activeChannel === 'saved') applyFilters(true);
  });

  // Initial sync of Three.js color to first game
  triggerWarp(roster[0].c1 || '#00f0ff', 2.2);
  syncSavedBadge();
});
