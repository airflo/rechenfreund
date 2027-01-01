import { useEffect, useRef } from 'react';

interface FireworksOverlayProps {
  /** Incrementing trigger number launches a gentle pastel burst */
  burstKey: number;
  intensity?: 'small' | 'celebration';
  disabled?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  shape: 'circle' | 'star';
}

const PASTEL_COLORS = ['#3F8E67', '#E5A93B', '#4E89BE', '#E07A47', '#C96F8B', '#7D6BB3'];

export function FireworksOverlay({
  burstKey,
  intensity = 'small',
  disabled = false,
}: FireworksOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (burstKey === 0 || disabled) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const particles: Particle[] = [];
    const bursts = intensity === 'celebration' ? 3 : 1;
    const perBurst = intensity === 'celebration' ? 28 : 18;

    for (let b = 0; b < bursts; b++) {
      const cx = width * (0.28 + b * 0.22 + (Math.random() - 0.5) * 0.08);
      const cy = height * (0.24 + (b % 2) * 0.1);
      for (let i = 0; i < perBurst; i++) {
        const angle = (Math.PI * 2 * i) / perBurst + (Math.random() - 0.5) * 0.3;
        const speed = 1.6 + Math.random() * (intensity === 'celebration' ? 4.2 : 3.2);
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.2,
          size: 4 + Math.random() * 4,
          color: PASTEL_COLORS[i % PASTEL_COLORS.length],
          alpha: 0.95,
          decay: 0.015 + Math.random() * 0.012,
          shape: i % 3 === 0 ? 'star' : 'circle',
        });
      }
    }

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      let alive = false;

      for (const p of particles) {
        if (p.alpha <= 0.02) continue;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.08; // gentle gravity
        p.vx *= 0.985;
        p.alpha -= p.decay;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        if (p.shape === 'star') {
          drawMiniStar(ctx, p.x, p.y, p.size);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (alive) {
        rafId = requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [burstKey, intensity, disabled]);

  if (disabled) return null;
  return <canvas ref={canvasRef} className="fireworks-canvas" aria-hidden="true" />;
}

function drawMiniStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const outer = (i * 2 * Math.PI) / 5 - Math.PI / 2;
    const inner = outer + Math.PI / 5;
    ctx.lineTo(x + Math.cos(outer) * r, y + Math.sin(outer) * r);
    ctx.lineTo(x + Math.cos(inner) * (r * 0.45), y + Math.sin(inner) * (r * 0.45));
  }
  ctx.closePath();
  ctx.fill();
}
