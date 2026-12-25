// The snow on Home: falling flakes, piles on the big cards and along the
// bottom of the screen, and brushing the piles off with the cursor or a finger.
//
// The flakes are on one canvas fixed over the page. Each pile is its own small
// canvas inside the page, so it scrolls with its card and never lags behind.
// Nothing here takes clicks: every canvas is pointer-events-none.

/** The cards that can hold snow (as in RiseOnScroll: the site's paper cards). */
const CARD = "main .bg-surface-container-lowest.border:is(.rounded-lg, .rounded-xl, .rounded-2xl):not(.absolute)";
const NOT_INSIDE = ":is(.bg-surface-container-lowest.border, [role='dialog'], dialog, .fixed, [data-no-snow]) *";
const MIN_WIDTH = 260;
const MIN_HEIGHT = 60;
const MAX_PILES = 14;

/** Pixels per column of a pile. */
const COL = 3;
/** Snow settling by itself, px a second: the flakes alone would take many minutes. */
const SETTLE = 0.13;
/** Piles change this often (ms); a brushed pile redraws on the next frame. */
const TICK = 100;
const MAX_POWDER = 260;

type Flake = { x: number; y: number; r: number; speed: number; sway: number; phase: number; alpha: number };
type Powder = { x: number; y: number; vx: number; vy: number; r: number; age: number; life: number };

type Pile = {
  /** Null for the one along the bottom of the screen. */
  card: HTMLElement | null;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  cap: number;
  radius: number;
  heights: Float32Array;
  /** The most each column can hold: uneven, and thinner towards the corners. */
  caps: Float32Array;
  /** Where the snow sits, in the viewport: its left end, and the card's top edge. */
  x: number;
  y: number;
  w: number;
  /** The card's bottom edge, so flakes pass behind the card. */
  bottom: number;
  /** Where the canvas was last put, to skip writing the same style. */
  placed: string;
  dirty: boolean;
  ticks: number;
  shown: boolean;
};

const PALETTE = {
  // Soft blue-grey on the light theme: white flakes would vanish.
  light: { flake: "143,167,207", powder: "150,174,213", top: "#f7faff", base: "#d3dff1", edge: "rgba(132,158,200,0.75)" },
  dark: { flake: "233,240,255", powder: "240,245,255", top: "#f1f5ff", base: "#b9c8e4", edge: "rgba(255,255,255,0.55)" },
};

const rand = (min: number, max: number) => min + Math.random() * (max - min);

export function startSnow({ sky, layer, ground }: { sky: HTMLCanvasElement; layer: HTMLElement; ground: HTMLCanvasElement }): () => void {
  const skyCtx = sky.getContext("2d");
  const groundCtx = ground.getContext("2d");
  if (!skyCtx || !groundCtx) return () => {};

  const phone = window.matchMedia("(max-width: 767px)").matches;
  const cap = phone ? 11 : 16;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  // Soft dots don't need a sharp canvas, and this one covers the whole screen.
  const skyDpr = 1;

  let width = 0;
  let height = 0;
  const flakes: Flake[] = [];
  let powder: Powder[] = [];
  let piles: Pile[] = [];
  let frame = 0;
  let last = performance.now();
  let lastTick = 0;
  let lastScan = -Infinity;
  let scrollY = window.scrollY;
  let lastScroll = -Infinity;

  const colours = () => PALETTE[document.documentElement.dataset.theme === "light" || !document.documentElement.dataset.theme ? "light" : "dark"];

  // ── Falling flakes ────────────────────────────────────────────────────
  const newFlake = (y: number): Flake => {
    const near = Math.random();
    return {
      x: rand(-20, width + 20),
      y,
      r: 0.9 + near * 1.7,
      speed: 22 + near * 38,
      sway: rand(6, 18),
      phase: rand(0, Math.PI * 2),
      alpha: 0.35 + near * 0.45,
    };
  };

  const resizeSky = () => {
    width = document.documentElement.clientWidth;
    height = window.innerHeight;
    sky.width = Math.round(width * skyDpr);
    sky.height = Math.round(height * skyDpr);
    const count = Math.round(Math.min(phone ? 34 : 90, (width * height) / 14_000));
    while (flakes.length < count) flakes.push(newFlake(rand(-height * 0.2, height)));
    flakes.length = count;
  };

  // ── Piles ─────────────────────────────────────────────────────────────
  const shapePile = (p: Pile, w: number) => {
    const cols = Math.max(2, Math.ceil(w / COL) + 1);
    const heights = new Float32Array(cols);
    const caps = new Float32Array(cols);
    const [a, b, c] = [rand(0, 9), rand(0, 9), rand(0, 9)];
    for (let i = 0; i < cols; i++) {
      const x = i * COL;
      const bumps = (Math.sin(x / 71 + a) + Math.sin(x / 33 + b) * 0.6 + Math.sin(x / 13 + c) * 0.22) / 1.82;
      const fromEnd = Math.min(x, w - x);
      const taper = p.card ? Math.sqrt(Math.max(0, Math.min(1, fromEnd / 34))) : 1;
      caps[i] = p.cap * (0.7 + 0.3 * bumps) * taper;
      // Keeps what had settled when a card changes width; a new pile starts with a dusting.
      heights[i] = i < p.heights.length ? Math.min(p.heights[i], caps[i]) : caps[i] * 0.16;
    }
    p.heights = heights;
    p.caps = caps;
    p.w = w;
    p.canvas.width = Math.round(w * dpr);
    p.canvas.height = Math.round((p.cap + 3 + p.radius) * dpr);
    p.dirty = true;
  };

  const makePile = (card: HTMLElement | null, canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): Pile => ({
    card, canvas, ctx,
    // Something right above the card (tabs): it asks for a thinner pile.
    cap: Math.min(cap, Number(card?.dataset.snowCap) || cap),
    radius: card ? Math.min(20, parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0) : 0,
    heights: new Float32Array(0), caps: new Float32Array(0),
    x: 0, y: 0, w: 0, bottom: 0, placed: "", dirty: true, ticks: 0, shown: !card,
  });

  const holdsSnow = (el: HTMLElement) => {
    if (el.matches(NOT_INSIDE)) return false;
    const r = el.getBoundingClientRect();
    // Not in anything that scrolls sideways or cuts its content off: the pile
    // isn't inside it, so it would show where the card doesn't.
    for (let up = el.parentElement; up && up.tagName !== "MAIN"; up = up.parentElement) {
      const clips = getComputedStyle(up).overflowX;
      if (clips !== "visible" && !(clips === "clip" && up.offsetWidth >= width - 1)) return false;
    }
    // offsetWidth ignores transforms: a tilted sheet's box is wider than it is.
    return r.width >= MIN_WIDTH && r.height >= MIN_HEIGHT && Math.abs(r.width - el.offsetWidth) < 1.5;
  };

  /** New cards (Home streams in) get a pile, removed ones lose theirs. */
  const scan = () => {
    piles = piles.filter((p) => {
      if (!p.card || (p.card.isConnected && p.card.offsetWidth >= MIN_WIDTH)) return true;
      p.canvas.remove();
      return false;
    });
    const have = new Set(piles.map((p) => p.card));
    for (const el of document.querySelectorAll<HTMLElement>(CARD)) {
      if (piles.length > MAX_PILES) break;
      if (have.has(el) || !holdsSnow(el)) continue;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      // Hidden until its card first comes into view: cards fade in as they rise.
      canvas.style.cssText = "position:absolute;left:0;top:0;opacity:0;transition:opacity 900ms ease 250ms;pointer-events:none";
      layer.append(canvas);
      piles.push(makePile(el, canvas, ctx));
    }
  };

  /** Follows the cards: all reads first, then the writes. */
  const place = () => {
    const origin = layer.getBoundingClientRect();
    const rects = piles.map((p) => (p.card ?? p.canvas).getBoundingClientRect());
    piles.forEach((p, i) => {
      const r = rects[i];
      p.x = r.left;
      p.y = p.card ? r.top : r.bottom;
      p.bottom = r.bottom;
      const w = p.card ? r.width : width;
      if (Math.abs(w - p.w) > 0.5) {
        shapePile(p, w);
        p.canvas.style.width = `${w}px`;
        p.canvas.style.height = `${p.cap + 3 + p.radius}px`;
      }
      if (!p.card) return;
      const at = `translate(${(r.left - origin.left).toFixed(1)}px, ${(r.top - origin.top - p.cap - 3).toFixed(1)}px)`;
      if (at !== p.placed) {
        p.placed = at;
        p.canvas.style.transform = at;
      }
      if (!p.shown && r.top < height && r.bottom > 0) {
        p.shown = true;
        p.canvas.style.opacity = "1";
      }
    });
  };

  const onScreen = (p: Pile) => p.y > -p.radius && p.y - p.cap < height;

  /** Snow settles, and steep sides slump, like the real thing. */
  const settle = (p: Pile, dt: number) => {
    const { heights: h, caps } = p;
    let changed = false;
    for (let i = 0; i < h.length; i++) {
      // Slower as it fills up, so it eases into its final shape.
      if (h[i] >= caps[i]) continue;
      h[i] = Math.min(caps[i], h[i] + SETTLE * dt * (0.35 + 1.3 * (1 - h[i] / caps[i])));
      changed = true;
    }
    for (let i = 1; i < h.length; i++) {
      const diff = h[i] - h[i - 1];
      if (Math.abs(diff) > 1.6) {
        const move = (diff - Math.sign(diff) * 1.6) * 0.3;
        h[i] -= move;
        h[i - 1] += move;
        changed = true;
      }
    }
    // Growing is slow: a redraw every fifth tick is plenty, and a full pile needs none.
    if (changed && ++p.ticks % 5 === 0) p.dirty = true;
  };

  const land = (p: Pile, x: number, size: number) => {
    const mid = Math.round((x - p.x) / COL);
    for (let i = Math.max(0, mid - 3); i <= Math.min(p.heights.length - 1, mid + 3); i++) {
      p.heights[i] = Math.min(p.caps[i], p.heights[i] + size * 0.45 * (1 - Math.abs(i - mid) / 4));
    }
  };

  const drawPile = (p: Pile) => {
    const { ctx, heights: h, radius: R, w } = p;
    const c = colours();
    const base = p.cap + 3;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, base + R);
    // The card's top edge, down round its corners.
    const edge = (x: number) => {
      const d = Math.min(x, w - x);
      return d >= R ? base + 0.5 : base + R - Math.sqrt(Math.max(0, R * R - (R - d) * (R - d)));
    };
    const fill = ctx.createLinearGradient(0, 0, 0, base);
    fill.addColorStop(0, c.top);
    fill.addColorStop(1, c.base);
    ctx.fillStyle = fill;
    ctx.strokeStyle = c.edge;
    ctx.lineWidth = 1;
    // Each run of columns that has snow is its own shape: brushed gaps stay clean.
    let i = 0;
    while (i < h.length) {
      if (h[i] < 0.25) {
        i++;
        continue;
      }
      const from = i;
      while (i < h.length && h[i] >= 0.25) i++;
      const to = i - 1;
      if (to - from < 2) continue;
      const X = (k: number) => Math.min(w, k * COL);
      const Y = (k: number) => edge(X(k)) - h[k];
      const surface = () => {
        for (let k = from + 1; k < to; k++) ctx.quadraticCurveTo(X(k), Y(k), (X(k) + X(k + 1)) / 2, (Y(k) + Y(k + 1)) / 2);
        ctx.lineTo(X(to), edge(X(to)));
      };
      ctx.beginPath();
      ctx.moveTo(X(from), edge(X(from)));
      surface();
      for (let k = to; k >= from; k--) ctx.lineTo(X(k), edge(X(k)));
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(X(from), edge(X(from)));
      surface();
      ctx.stroke();
    }
    p.dirty = false;
  };

  // ── Brushing it off ───────────────────────────────────────────────────
  let hand: { x: number; y: number; t: number } | null = null;

  const brush = (x: number, y: number, t: number) => {
    const from = hand;
    hand = { x, y, t };
    if (!from || t - from.t > 250) return;
    const ms = Math.max(4, t - from.t);
    const [dx, dy] = [x - from.x, y - from.y];
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return;
    // A faster swipe clears a wider path and throws the snow further.
    const speed = dist / ms;
    const r = 10 + Math.min(16, speed * 7);
    const vx = Math.max(-420, Math.min(420, (dx / ms) * 260));
    const vy = Math.max(-260, Math.min(160, (dy / ms) * 160));
    const steps = Math.ceil(dist / 5);

    for (const p of piles) {
      const top = p.y - p.cap - r;
      if (Math.max(y, from.y) < top || Math.min(y, from.y) > p.y + r) continue;
      if (Math.max(x, from.x) < p.x - r || Math.min(x, from.x) > p.x + p.w + r) continue;
      for (let s = 1; s <= steps; s++) {
        const px = from.x + (dx * s) / steps;
        const py = from.y + (dy * s) / steps;
        const first = Math.max(0, Math.ceil((px - r - p.x) / COL));
        const end = Math.min(p.heights.length - 1, Math.floor((px + r - p.x) / COL));
        let gone = 0;
        for (let i = first; i <= end; i++) {
          const off = p.x + i * COL - px;
          const reach = Math.sqrt(Math.max(0, r * r - off * off));
          if (py - reach > p.y || py + reach < p.y - p.heights[i]) continue;
          // Snow under the hand's lowest point stays.
          const left = Math.max(0, p.y - (py + reach));
          if (left >= p.heights[i]) continue;
          gone += (p.heights[i] - left) * COL;
          p.heights[i] = left;
        }
        if (!gone) continue;
        p.dirty = true;
        const puffs = Math.min(9, Math.ceil(gone / 13));
        for (let k = 0; k < puffs && powder.length < MAX_POWDER; k++) {
          powder.push({
            x: px + rand(-r, r) * 0.7,
            y: p.y - rand(1, p.cap * 0.7),
            vx: vx * rand(0.3, 1) + rand(-35, 35),
            vy: vy * rand(0.2, 0.8) - rand(20, 110),
            r: rand(0.8, 2.6),
            age: 0,
            life: rand(0.6, 1.3),
          });
        }
      }
    }
  };

  const onPointer = (e: PointerEvent) => {
    // Fingers come through touchmove, which carries on when the browser starts a scroll.
    if (e.pointerType !== "touch") brush(e.clientX, e.clientY, e.timeStamp);
  };
  const onTouch = (e: TouchEvent) => {
    const t = e.touches[0];
    if (t) brush(t.clientX, t.clientY, e.timeStamp);
  };
  const letGo = () => {
    hand = null;
  };

  // ── Every frame ───────────────────────────────────────────────────────
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    // While the page scrolls, everything that can wait does.
    const scrolled = window.scrollY - scrollY;
    scrollY = window.scrollY;
    if (scrolled) lastScroll = now;
    const scrolling = now - lastScroll < 150;

    if (now - lastScan > (scrolling ? 3000 : 1000)) {
      lastScan = now;
      scan();
    }
    place();

    if (!scrolling && now - lastTick > TICK) {
      const since = Math.min(0.5, (now - lastTick) / 1000);
      lastTick = now;
      for (const p of piles) settle(p, since);
    }

    const visible = piles.filter(onScreen);
    const c = colours();
    skyCtx.setTransform(skyDpr, 0, 0, skyDpr, 0, 0);
    skyCtx.clearRect(0, 0, width, height);
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      const before = f.y;
      f.phase += dt * 0.9;
      f.x += Math.sin(f.phase) * f.sway * dt;
      f.y += f.speed * dt;
      let landed = false;
      let behind = false;
      for (const p of visible) {
        if (f.x < p.x || f.x > p.x + p.w) continue;
        const surface = p.y - p.heights[Math.min(p.heights.length - 1, Math.round((f.x - p.x) / COL))];
        if (before < surface + 2 && f.y >= surface) {
          land(p, f.x, f.r);
          landed = true;
          break;
        }
        if (p.card && f.y > p.y && f.y < p.bottom) behind = true;
      }
      // Flakes belong to the page more than the screen, so scrolling carries them.
      f.y -= scrolled;
      if (f.y < -height * 0.3) f.y += height * 1.3;
      if (landed || f.y > height + 10) {
        flakes[i] = newFlake(rand(-40, -5));
        continue;
      }
      // They pass behind the cards, so what's written on them stays clear.
      if (behind) continue;
      skyCtx.fillStyle = `rgba(${c.flake},${f.alpha})`;
      skyCtx.beginPath();
      skyCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      skyCtx.fill();
    }

    if (powder.length) {
      const drag = Math.exp(-2.4 * dt);
      powder = powder.filter((q) => (q.age += dt) < q.life);
      for (const q of powder) {
        q.vx *= drag;
        q.vy = q.vy * drag + 420 * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt - scrolled;
        skyCtx.fillStyle = `rgba(${c.powder},${0.9 * (1 - q.age / q.life)})`;
        skyCtx.beginPath();
        skyCtx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
        skyCtx.fill();
      }
    }

    for (const p of visible) if (p.dirty) drawPile(p);
  };

  piles.push(makePile(null, ground, groundCtx));
  resizeSky();
  window.addEventListener("resize", resizeSky);
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("touchmove", onTouch, { passive: true });
  window.addEventListener("touchend", letGo, { passive: true });
  window.addEventListener("touchcancel", letGo, { passive: true });
  frame = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resizeSky);
    window.removeEventListener("pointermove", onPointer);
    window.removeEventListener("touchmove", onTouch);
    window.removeEventListener("touchend", letGo);
    window.removeEventListener("touchcancel", letGo);
    layer.replaceChildren();
  };
}
