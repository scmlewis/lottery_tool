interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  life: number;
  maxLife: number;
}

const PALETTE = ['#f2ca50', '#d4af37', '#ea6b2a', '#fde68a', '#34d399', '#60a5fa', '#fb7185'];

let canvasEl: HTMLCanvasElement | null = null;
let rafId: number | null = null;
let particles: Particle[] = [];

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function ensureCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!canvasEl || !document.body.contains(canvasEl)) {
    canvasEl = document.createElement('canvas');
    canvasEl.id = 'confetti-canvas';
    canvasEl.setAttribute('aria-hidden', 'true');
    Object.assign(canvasEl.style, {
      position: 'fixed',
      inset: '0',
      width: '100vw',
      height: '100vh',
      pointerEvents: 'none',
      zIndex: '9999',
    });
    document.body.appendChild(canvasEl);
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvasEl.width = Math.floor(window.innerWidth * dpr);
  canvasEl.height = Math.floor(window.innerHeight * dpr);
  return canvasEl;
}

function step() {
  if (!canvasEl) {
    rafId = null;
    return;
  }
  const ctx = canvasEl.getContext('2d');
  if (!ctx) {
    clearConfettiCanvas();
    return;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  particles = particles.filter((p) => p.life < p.maxLife);

  for (const p of particles) {
    p.life += 1;
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.16; // gravity
    p.vx *= 0.99;
    p.rotation += p.vRot;

    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
    ctx.restore();
  }

  if (particles.length > 0) {
    rafId = requestAnimationFrame(step);
  } else {
    clearConfettiCanvas();
  }
}

export function launchConfettiBurst(count = 90): void {
  if (prefersReducedMotion()) return;
  const canvas = ensureCanvas();
  if (!canvas) return;

  const w = window.innerWidth;
  const h = window.innerHeight;

  for (let i = 0; i < count; i++) {
    const fromCenter = i < count * 0.6;
    const angle = fromCenter
      ? -Math.PI / 2 + (Math.random() - 0.5) * 1.4
      : Math.PI / 2 + (Math.random() - 0.5) * 0.5;
    const speed = fromCenter ? 6 + Math.random() * 9 : 2 + Math.random() * 4;

    particles.push({
      x: fromCenter ? w / 2 + (Math.random() - 0.5) * 80 : Math.random() * w,
      y: fromCenter ? h * 0.48 : -10 - Math.random() * 40,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (fromCenter ? 2 : 0),
      size: 6 + Math.random() * 6,
      color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.25,
      life: 0,
      maxLife: 90 + Math.floor(Math.random() * 60),
    });
  }

  if (rafId === null) {
    rafId = requestAnimationFrame(step);
  }
}

export function clearConfettiCanvas(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  particles = [];
  if (canvasEl) {
    canvasEl.remove();
    canvasEl = null;
  }
}
