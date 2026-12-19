import React, { useEffect, useRef } from 'react';

interface HearthParticle {
  kind: 'air' | 'ember' | 'smoke';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface BellowsHearthStageProps {
  heatLevel: number; // 0..1
  pumpPulse: number; // increments on each pump click
  workpieceColor: string;
  workpieceHighlight: string;
  onPump: () => void;
}

const CANVAS_W = 280;
const CANVAS_H = 120;

export const BellowsHearthStage: React.FC<BellowsHearthStageProps> = ({
  heatLevel,
  pumpPulse,
  workpieceColor,
  workpieceHighlight,
  onPump,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<HearthParticle[]>([]);
  const squeezeRef = useRef(0);
  const prevPulseRef = useRef(pumpPulse);
  const propsRef = useRef({ heatLevel, workpieceColor, workpieceHighlight });
  propsRef.current = { heatLevel, workpieceColor, workpieceHighlight };

  useEffect(() => {
    if (pumpPulse <= prevPulseRef.current) {
      prevPulseRef.current = pumpPulse;
      return;
    }
    prevPulseRef.current = pumpPulse;
    squeezeRef.current = 1;

    // Gust of wind streaks from bellows nozzle (x=130, y=82) into the coal bed (x=150..215)
    for (let i = 0; i < 6; i++) {
      particlesRef.current.push({
        kind: 'air',
        x: 128 + Math.random() * 6,
        y: 80 + (Math.random() - 0.5) * 8,
        vx: 95 + Math.random() * 65,
        vy: (Math.random() - 0.5) * 18,
        size: 3,
        color: i % 2 === 0 ? '#bae6fd' : '#e2e8f0',
        life: 0.22 + Math.random() * 0.14,
        maxLife: 0.36,
      });
    }

    // Burst of hearth embers rising through the heated metal
    const heat = propsRef.current.heatLevel;
    const emberCount = 8 + Math.round(heat * 10);
    for (let i = 0; i < emberCount; i++) {
      particlesRef.current.push({
        kind: 'ember',
        x: 165 + Math.random() * 58,
        y: 86 + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.35) * 44,
        vy: -38 - Math.random() * (45 + heat * 60),
        size: heat > 0.7 ? 3 : 2,
        color:
          heat > 0.82
            ? i % 2 === 0
              ? '#fef08a'
              : '#ef4444'
            : i % 2 === 0
              ? '#fb923c'
              : '#fde047',
        life: 0.4 + Math.random() * 0.4,
        maxLife: 0.8,
      });
    }
  }, [pumpPulse]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      squeezeRef.current = Math.max(0, squeezeRef.current - dt * 5.2);
      const { heatLevel: heat, workpieceColor: wpCol, workpieceHighlight: wpHi } = propsRef.current;

      // Ambient rising sparks / overheat smoke
      if (Math.random() < (0.15 + heat * 0.55) * dt * 60) {
        particlesRef.current.push({
          kind: heat > 0.9 && Math.random() < 0.45 ? 'smoke' : 'ember',
          x: 168 + Math.random() * 54,
          y: 84,
          vx: (Math.random() - 0.5) * 18,
          vy: -22 - heat * 45 - Math.random() * 20,
          size: heat > 0.9 ? 4 : 2,
          color: heat > 0.9 ? '#fca5a5' : heat > 0.45 ? '#fde047' : '#f97316',
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
        });
      }

      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const pt = list[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          list.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }

      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#151018';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Stone forge wall bricks
      ctx.fillStyle = '#1e1722';
      for (let y = 8; y < 90; y += 16) {
        for (let x = (y % 32 === 8 ? 6 : 22); x < CANVAS_W; x += 36) {
          ctx.fillRect(x, y, 28, 10);
        }
      }

      // Radiant hearth glow behind coal pit
      const glowRadius = 38 + heat * 62;
      const glow = ctx.createRadialGradient(196, 80, 6, 196, 80, glowRadius);
      glow.addColorStop(
        0,
        heat > 0.88
          ? `rgba(239, 68, 68, ${0.45 + heat * 0.45})`
          : heat > 0.4
            ? `rgba(251, 191, 36, ${0.28 + heat * 0.42})`
            : `rgba(234, 88, 12, ${0.18 + heat * 0.35})`,
      );
      glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(110, 4, 170, 108);

      // Cobble stone floor
      ctx.fillStyle = '#251e26';
      ctx.fillRect(0, 96, CANVAS_W, CANVAS_H - 96);
      ctx.fillStyle = '#382d39';
      ctx.fillRect(0, 96, CANVAS_W, 2);

      // Stone Forge Furnace Basin (right side)
      ctx.fillStyle = '#29222b';
      ctx.fillRect(146, 68, 106, 30);
      ctx.fillStyle = '#473c4a';
      ctx.fillRect(144, 68, 110, 5);
      ctx.fillStyle = '#18131a';
      ctx.fillRect(156, 74, 86, 18);

      // Coal bed inside basin (brightens with heat)
      const coalBase = heat > 0.78 ? '#fef08a' : heat > 0.42 ? '#f97316' : '#9a3412';
      ctx.fillStyle = '#451a03';
      ctx.fillRect(158, 82, 82, 10);
      for (let cx = 160; cx < 236; cx += 9) {
        const pulse = Math.sin(elapsed * (5 + heat * 10) + cx) * 0.5 + 0.5;
        ctx.fillStyle = pulse > 0.5 - heat * 0.4 ? coalBase : '#dc2626';
        ctx.fillRect(cx, 83 + (cx % 2), 7, 6);
      }

      // Heated Metal Billet / Crucible Bar hovering in the forge coals
      const tremorX = heat > 0.82 ? Math.round((Math.random() - 0.5) * 3) : 0;
      const tremorY = heat > 0.82 ? Math.round((Math.random() - 0.5) * 2) : 0;
      const bx = 176 + tremorX;
      const by = 69 + tremorY;

      // Iron tongs holding metal from the right edge
      ctx.fillStyle = '#64748b';
      ctx.fillRect(bx + 34, by + 2, 40, 3);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(bx + 34, by + 2, 36, 1);

      ctx.fillStyle = '#120d10';
      ctx.fillRect(bx - 1, by - 1, 42, 11);
      ctx.fillStyle = wpCol;
      ctx.fillRect(bx, by, 40, 9);
      ctx.fillStyle = wpHi;
      ctx.fillRect(bx + 2, by + 2, 36, 4);

      // Incandescent heat overlay over the metal billet
      if (heat > 0.08) {
        ctx.globalAlpha = Math.min(0.92, heat * 0.95);
        ctx.fillStyle =
          heat > 0.88
            ? '#ffffff'
            : heat > 0.45 && heat < 0.62
              ? '#fef08a'
              : heat > 0.62
                ? '#fca5a5'
                : '#fb923c';
        ctx.fillRect(bx, by, 40, 9);
        ctx.globalAlpha = 1;
      }

      // Leather & Wood Bellows Pump (left side)
      const squeeze = squeezeRef.current; // 0 (open) -> 1 (compressed)
      const spreadPx = Math.round((1 - squeeze) * 14);
      const bxBase = 24;
      const byMid = 72;

      // Bellows stand
      ctx.fillStyle = '#451a03';
      ctx.fillRect(bxBase + 46, byMid + 12, 8, 14);
      ctx.fillRect(bxBase + 16, byMid + 12, 8, 14);

      // Iron nozzle pointing into coal pit
      ctx.fillStyle = '#334155';
      ctx.fillRect(bxBase + 78, byMid + 5, 34, 8);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(bxBase + 78, byMid + 6, 32, 3);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bxBase + 110, byMid + 6, 4, 6);

      // Leather bellows pleats between top & bottom boards
      const topY = byMid - 10 - spreadPx;
      const botY = byMid + 10 + Math.round(spreadPx * 0.2);
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.moveTo(bxBase + 18, topY + 4);
      ctx.lineTo(bxBase + 78, byMid + 2);
      ctx.lineTo(bxBase + 78, byMid + 10);
      ctx.lineTo(bxBase + 18, botY);
      ctx.closePath();
      ctx.fill();

      // Accordion pleat ribs
      ctx.fillStyle = '#431407';
      for (let p = 28; p <= 68; p += 10) {
        const t = (p - 18) / 60;
        const y0 = (topY + 4) * (1 - t) + (byMid + 2) * t;
        const y1 = botY * (1 - t) + (byMid + 10) * t;
        ctx.fillRect(bxBase + p, Math.round(y0), 2, Math.max(2, Math.round(y1 - y0)));
      }

      // Top & bottom wooden paddle handles
      ctx.fillStyle = '#92400e';
      ctx.fillRect(bxBase, topY, 24, 5);
      ctx.fillRect(bxBase + 16, topY, 64, 5);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(bxBase + 2, topY + 1, 18, 2);

      ctx.fillStyle = '#78350f';
      ctx.fillRect(bxBase, botY, 24, 5);
      ctx.fillRect(bxBase + 16, botY, 64, 5);

      // Particles (air streams, embers, overheat smoke)
      for (const pt of list) {
        const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
        ctx.globalAlpha = pt.kind === 'smoke' ? alpha * 0.7 : alpha;
        ctx.fillStyle = pt.color;
        if (pt.kind === 'air') {
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 6, 2);
        } else {
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
        }
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <button
      type="button"
      data-testid="forge-bellows-stage"
      onPointerDown={(e) => {
        e.preventDefault();
        onPump();
      }}
      onKeyDown={(e) => {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          onPump();
        }
      }}
      aria-label="Forge hearth and bellows — tap rapidly to pump heat"
      className={`relative block h-40 sm:h-44 w-full border-2 overflow-hidden cursor-pointer select-none ${
        heatLevel >= 0.88
          ? 'border-[#ef4444] shadow-[0_0_20px_rgba(239,68,68,0.45)]'
          : heatLevel >= 0.44 && heatLevel <= 0.56
            ? 'border-[#fef08a] shadow-[0_0_18px_rgba(254,240,138,0.28)]'
            : 'border-[#594a42] hover:border-[#f59e0b]'
      }`}
    >
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="w-full h-full pixel-canvas block"
      />
      <div className="pointer-events-none absolute top-2 left-2.5 px-2 py-0.5 bg-[#140e12]/80 border border-[#594a42] font-pixel text-[10px] text-[#fde68a]">
        TAP BELLOWS OR PUMP BUTTON!
      </div>
    </button>
  );
};
