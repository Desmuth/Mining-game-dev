import React, { useEffect, useRef } from 'react';
import { getStrikeFxConfig } from '../game/logic';
import type { ForgeHitGrade, ForgeStrikeResult, GearCategory } from '../game/types';

interface StageParticle {
  kind: 'spark' | 'smoke' | 'mote';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

interface AnvilForgeStageProps {
  mode: 'setup' | 'minigame';
  template: GearCategory;
  workpieceColor: string;
  workpieceHighlight: string;
  strikeCount: number;
  lastStrike: ForgeStrikeResult | null;
  slowMoActive: boolean;
  goldenHammer?: boolean;
  onStrike?: () => void;
}

const CANVAS_W = 280;
const CANVAS_H = 112;
const ANVIL_X = 132;
const ANVIL_BASE_Y = 82;

export const AnvilForgeStage: React.FC<AnvilForgeStageProps> = ({
  mode,
  template,
  workpieceColor,
  workpieceHighlight,
  strikeCount,
  lastStrike,
  slowMoActive,
  goldenHammer = false,
  onStrike,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<StageParticle[]>([]);

  // Hammer animation state: phase 'idle' -> 'down' (fast slam) -> 'impact' -> 'rebound'
  const hammerAnimRef = useRef<{
    active: boolean;
    phase: 'idle' | 'down' | 'rebound';
    timer: number;
    angle: number;
    pendingGrade: ForgeHitGrade | null;
  }>({
    active: false,
    phase: 'idle',
    timer: 0,
    angle: 0.58,
    pendingGrade: null,
  });

  const fxStateRef = useRef<{
    anvilRecoil: number;
    impactFlash: number;
    holyRayTimer: number;
    holyRayMax: number;
    slowMoTimer: number;
    slowMoScale: number;
    gradeBanner: { text: string; color: string; timer: number } | null;
  }>({
    anvilRecoil: 0,
    impactFlash: 0,
    holyRayTimer: 0,
    holyRayMax: 0.85,
    slowMoTimer: 0,
    slowMoScale: 1,
    gradeBanner: null,
  });

  const prevStrikeCountRef = useRef(strikeCount);
  const propsRef = useRef({
    mode,
    template,
    workpieceColor,
    workpieceHighlight,
    strikeCount,
    goldenHammer,
  });
  propsRef.current = {
    mode,
    template,
    workpieceColor,
    workpieceHighlight,
    strikeCount,
    goldenHammer,
  };

  // Trigger hammer downward swing whenever a new strike occurs
  useEffect(() => {
    if (strikeCount <= prevStrikeCountRef.current) {
      prevStrikeCountRef.current = strikeCount;
      return;
    }
    prevStrikeCountRef.current = strikeCount;

    const grade = lastStrike?.grade ?? 'ok';
    const anim = hammerAnimRef.current;
    anim.active = true;
    anim.phase = 'down';
    anim.timer = 0;
    anim.angle = 0.62;
    anim.pendingGrade = grade;

    if (lastStrike) {
      fxStateRef.current.gradeBanner = {
        text: lastStrike.label,
        color: lastStrike.color,
        timer: grade === 'perfect' || grade === 'god' ? 0.95 : 0.6,
      };
    }
  }, [strikeCount, lastStrike]);

  // Reset stage state when switching back into setup/new minigame
  useEffect(() => {
    if (strikeCount === 0) {
      particlesRef.current = [];
      hammerAnimRef.current = {
        active: false,
        phase: 'idle',
        timer: 0,
        angle: 0.58,
        pendingGrade: null,
      };
      fxStateRef.current = {
        anvilRecoil: 0,
        impactFlash: 0,
        holyRayTimer: 0,
        holyRayMax: 0.85,
        slowMoTimer: 0,
        slowMoScale: 1,
        gradeBanner: null,
      };
    }
  }, [strikeCount, mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const spawnImpactFx = (grade: ForgeHitGrade) => {
      const cfg = getStrikeFxConfig(grade);
      const fx = fxStateRef.current;
      const impactX = ANVIL_X;
      const impactY = ANVIL_BASE_Y - 13;

      fx.anvilRecoil = grade === 'bad' ? 1.5 : grade === 'ok' ? 2 : 3.2;
      if (grade !== 'bad' && grade !== 'ok') {
        fx.impactFlash = grade === 'perfect' || grade === 'god' ? 1 : 0.6;
      }

      if (cfg.slowMotionMs > 0) {
        fx.slowMoTimer = cfg.slowMotionMs / 1000;
        fx.slowMoScale = cfg.slowMotionScale;
      }

      if (cfg.holyLight) {
        fx.holyRayTimer = 0.92;
        fx.holyRayMax = 0.92;
      }

      // Bad hit: puff of dark gray smoke billowing upward
      for (let i = 0; i < cfg.smokeCount; i++) {
        const spread = (Math.random() - 0.5) * 26;
        particlesRef.current.push({
          kind: 'smoke',
          x: impactX + (Math.random() - 0.5) * 14,
          y: impactY - Math.random() * 4,
          vx: spread,
          vy: -18 - Math.random() * 28,
          size: 4 + Math.floor(Math.random() * 5),
          color: i % 3 === 0 ? '#6b7280' : i % 3 === 1 ? '#4b5563' : '#9ca3af',
          life: 0.65 + Math.random() * 0.35,
          maxLife: 0.95,
          gravity: -12,
        });
      }

      // Good / Great / Perfect / God Hit: bright pixel sparks
      const isShower = grade === 'perfect' || grade === 'god';
      for (let i = 0; i < cfg.sparkCount; i++) {
        const angle = -Math.PI + Math.random() * Math.PI; // upward hemisphere
        const speed = isShower
          ? 70 + Math.random() * 145
          : grade === 'great'
            ? 50 + Math.random() * 95
            : 35 + Math.random() * 58;
        const palette =
          grade === 'god'
            ? ['#ffffff', '#fef08a', '#fbbf24', '#fde047']
            : grade === 'perfect'
              ? ['#ffffff', '#fef08a', '#fb923c', '#f59e0b']
              : ['#fde047', '#fb923c', '#f97316'];
        particlesRef.current.push({
          kind: 'spark',
          x: impactX + (Math.random() - 0.5) * 8,
          y: impactY,
          vx: Math.cos(angle) * speed * (isShower ? 1.15 : 1),
          vy: Math.sin(angle) * speed - (isShower ? 26 : 6),
          size: isShower && Math.random() < 0.35 ? 3 : 2,
          color: palette[i % palette.length],
          life: isShower ? 0.75 + Math.random() * 0.45 : 0.35 + Math.random() * 0.28,
          maxLife: isShower ? 1.15 : 0.6,
          gravity: isShower ? 210 : 185,
        });
      }

      // God Hit ascending golden motes inside the holy ray
      if (cfg.holyLight) {
        for (let i = 0; i < 18; i++) {
          particlesRef.current.push({
            kind: 'mote',
            x: impactX + (Math.random() - 0.5) * 34,
            y: 12 + Math.random() * (impactY - 12),
            vx: (Math.random() - 0.5) * 8,
            vy: -16 - Math.random() * 24,
            size: Math.random() < 0.5 ? 2 : 3,
            color: i % 2 === 0 ? '#fef9c3' : '#fde047',
            life: 0.75 + Math.random() * 0.3,
            maxLife: 1.0,
            gravity: -6,
          });
        }
      }
    };

    const drawPixelAnvil = (recoilY: number, flashAlpha: number) => {
      const yOff = Math.round(recoilY);
      const ax = ANVIL_X;
      const ay = ANVIL_BASE_Y + yOff;

      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(ax - 38, ANVIL_BASE_Y + 20, 76, 5);

      // Wooden anvil block stump
      ctx.fillStyle = '#452719';
      ctx.fillRect(ax - 24, ay + 12, 48, 10);
      ctx.fillStyle = '#633824';
      ctx.fillRect(ax - 22, ay + 12, 44, 4);

      // Anvil base feet
      ctx.fillStyle = '#18181b';
      ctx.fillRect(ax - 26, ay + 8, 52, 6);
      ctx.fillStyle = '#475569';
      ctx.fillRect(ax - 24, ay + 9, 48, 4);

      // Anvil waist
      ctx.fillStyle = '#18181b';
      ctx.fillRect(ax - 14, ay - 2, 28, 11);
      ctx.fillStyle = '#334155';
      ctx.fillRect(ax - 12, ay - 1, 24, 9);

      // Anvil horn (left) + broad top table + heel (right)
      ctx.fillStyle = '#18181b';
      ctx.fillRect(ax - 34, ay - 12, 68, 11);
      ctx.fillRect(ax - 42, ay - 10, 10, 6);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(ax - 32, ay - 11, 64, 9);
      ctx.fillRect(ax - 40, ay - 9, 9, 4);
      // Top bevel highlight
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ax - 31, ay - 11, 62, 3);
      ctx.fillRect(ax - 39, ay - 9, 8, 2);

      if (flashAlpha > 0.02) {
        ctx.globalAlpha = flashAlpha * 0.65;
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(ax - 32, ay - 12, 64, 10);
        ctx.globalAlpha = 1;
      }
    };

    const drawWorkpiece = (recoilY: number) => {
      const { template: tpl, workpieceColor: col, workpieceHighlight: hi, strikeCount: sCount } =
        propsRef.current;
      const wx = ANVIL_X;
      const wy = ANVIL_BASE_Y - 15 + Math.round(recoilY);

      // Hot forge glow underneath workpiece
      ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
      ctx.fillRect(wx - 16, wy - 1, 32, 6);

      ctx.fillStyle = '#120d10';
      if (tpl === 'weapon') {
        const len = 18 + Math.min(3, sCount) * 4;
        ctx.fillRect(wx - Math.floor(len / 2) - 1, wy - 4, len + 2, 6);
        ctx.fillStyle = col;
        ctx.fillRect(wx - Math.floor(len / 2), wy - 3, len, 4);
        ctx.fillStyle = hi;
        ctx.fillRect(wx - Math.floor(len / 2) + 1, wy - 2, len - 2, 2);
      } else if (tpl === 'pickaxe') {
        ctx.fillRect(wx - 15, wy - 5, 30, 6);
        ctx.fillStyle = col;
        ctx.fillRect(wx - 14, wy - 4, 28, 4);
        ctx.fillStyle = hi;
        ctx.fillRect(wx - 12, wy - 3, 24, 2);
      } else {
        ctx.fillRect(wx - 13, wy - 6, 26, 7);
        ctx.fillStyle = col;
        ctx.fillRect(wx - 12, wy - 5, 24, 5);
        ctx.fillStyle = hi;
        ctx.fillRect(wx - 10, wy - 4, 20, 2);
      }
    };

    const drawHammer = (angle: number) => {
      // Pivot right of anvil so head arcs directly onto (ANVIL_X, ANVIL_BASE_Y - 14)
      const pivotX = ANVIL_X + 54;
      const pivotY = ANVIL_BASE_Y - 14;
      const isGolden = propsRef.current.goldenHammer;

      ctx.save();
      ctx.translate(pivotX, pivotY);
      ctx.rotate(angle);

      // Subtle celestial aura around golden hammer when SMACK is enabled
      if (isGolden) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
        ctx.fillRect(-66, -17, 26, 32);
      }

      // Wooden handle extending left toward anvil (trimmed with gold pommel if SMACK is on)
      ctx.fillStyle = '#18120e';
      ctx.fillRect(-52, -3, 52, 6);
      ctx.fillStyle = isGolden ? '#78350f' : '#92400e';
      ctx.fillRect(-50, -2, 48, 4);
      ctx.fillStyle = isGolden ? '#facc15' : '#b45309';
      ctx.fillRect(-48, -2, isGolden ? 10 : 44, 2);
      if (isGolden) {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-5, -2, 4, 4);
      }

      // Heavy hammer head at tip (-54)
      if (isGolden) {
        ctx.fillStyle = '#422006';
        ctx.fillRect(-62, -13, 18, 24);
        ctx.fillStyle = '#ca8a04';
        ctx.fillRect(-60, -11, 14, 20);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-60, -11, 11, 18);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-60, -11, 5, 16);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-59, -10, 2, 7);
        // Radiant striking face
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(-57, 7, 10, 2);
      } else {
        ctx.fillStyle = '#111318';
        ctx.fillRect(-62, -13, 18, 24);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-60, -11, 14, 20);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-60, -11, 5, 18);
        // Striking face accent
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-56, 7, 10, 2);
      }

      ctx.restore();
    };

    const drawHolyRay = (timer: number, maxTime: number) => {
      if (timer <= 0) return;
      const p = timer / maxTime;
      const alpha = Math.min(1, p * 1.6);
      const beamX = ANVIL_X;
      const bottomY = ANVIL_BASE_Y - 10;

      ctx.save();
      // Wide outer celestial shaft
      ctx.globalAlpha = alpha * 0.36;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(beamX - 24, 0);
      ctx.lineTo(beamX + 24, 0);
      ctx.lineTo(beamX + 54, bottomY + 14);
      ctx.lineTo(beamX - 54, bottomY + 14);
      ctx.closePath();
      ctx.fill();

      // Middle sacred shaft
      ctx.globalAlpha = alpha * 0.58;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(beamX - 13, 0);
      ctx.lineTo(beamX + 13, 0);
      ctx.lineTo(beamX + 30, bottomY + 8);
      ctx.lineTo(beamX - 30, bottomY + 8);
      ctx.closePath();
      ctx.fill();

      // Crisp inner pixel core
      ctx.globalAlpha = alpha * 0.92;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(beamX - 6, 0, 12, bottomY);

      // Side light shafts
      ctx.globalAlpha = alpha * 0.45;
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(beamX - 18, 0, 3, bottomY - 4);
      ctx.fillRect(beamX + 15, 0, 3, bottomY - 4);

      // Radiant ground/anvil halo
      ctx.globalAlpha = alpha * 0.72;
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.ellipse(beamX, bottomY, 42, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const tick = (now: number) => {
      const realDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += realDt;

      const fx = fxStateRef.current;
      const anim = hammerAnimRef.current;

      if (fx.slowMoTimer > 0) {
        fx.slowMoTimer = Math.max(0, fx.slowMoTimer - realDt);
        if (fx.slowMoTimer <= 0) {
          fx.slowMoScale = 1;
        }
      }
      const simDt = realDt * fx.slowMoScale;

      // Update Hammer swing state machine
      if (anim.phase === 'down') {
        // Fast authoritative downswing (uses realDt so the strike feels crisp!)
        anim.timer += realDt;
        const t = Math.min(1, anim.timer / 0.055);
        const eased = t * t;
        anim.angle = 0.62 + (-0.02 - 0.62) * eased;
        if (t >= 1) {
          anim.phase = 'rebound';
          anim.timer = 0;
          if (anim.pendingGrade) {
            spawnImpactFx(anim.pendingGrade);
            anim.pendingGrade = null;
          }
        }
      } else if (anim.phase === 'rebound') {
        // Rebound runs in simDt so dramatic slow-mo stretches the follow-through!
        anim.timer += simDt;
        const t = Math.min(1, anim.timer / 0.28);
        const eased = 1 - Math.pow(1 - t, 3);
        anim.angle = -0.02 + (0.58 - -0.02) * eased;
        if (t >= 1) {
          anim.phase = 'idle';
          anim.active = false;
          anim.angle = 0.58;
        }
      } else {
        // Subtle blacksmith breathing bob when idle
        anim.angle = 0.58 + Math.sin(elapsed * 2.8) * 0.035;
      }

      // Decay anvil recoil, flash, holy ray, and banner
      fx.anvilRecoil = Math.max(0, fx.anvilRecoil - realDt * 18);
      fx.impactFlash = Math.max(0, fx.impactFlash - realDt * 3.4);
      if (fx.holyRayTimer > 0) {
        fx.holyRayTimer = Math.max(0, fx.holyRayTimer - realDt);
      }
      if (fx.gradeBanner) {
        fx.gradeBanner.timer -= realDt;
        if (fx.gradeBanner.timer <= 0) fx.gradeBanner = null;
      }

      // Update particles in dilated simDt!
      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const pt = list[i];
        pt.life -= simDt;
        if (pt.life <= 0) {
          list.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * simDt;
        pt.y += pt.vy * simDt;
        pt.vy += pt.gravity * simDt;

        // Bounce sparks lightly off the forge floor / anvil top
        if (pt.kind === 'spark' && pt.y > ANVIL_BASE_Y + 18) {
          pt.y = ANVIL_BASE_Y + 18;
          pt.vy *= -0.35;
          pt.vx *= 0.72;
        }
      }

      // Render crisp pixel scene
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#151018';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Subtle brick wall pattern & warm forge hearth glow
      ctx.fillStyle = '#1d1620';
      for (let y = 8; y < 74; y += 16) {
        for (let x = (y % 32 === 8 ? 6 : 22); x < CANVAS_W; x += 36) {
          ctx.fillRect(x, y, 28, 10);
        }
      }
      // Forge hearth window glow on the far left
      const hearthGrad = ctx.createRadialGradient(26, 76, 4, 26, 76, 62);
      hearthGrad.addColorStop(0, 'rgba(234, 88, 12, 0.34)');
      hearthGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = hearthGrad;
      ctx.fillRect(0, 12, 95, 96);

      // Cobble forge floor
      ctx.fillStyle = '#251e26';
      ctx.fillRect(0, ANVIL_BASE_Y + 16, CANVAS_W, CANVAS_H - (ANVIL_BASE_Y + 16));
      ctx.fillStyle = '#332933';
      ctx.fillRect(0, ANVIL_BASE_Y + 16, CANVAS_W, 2);

      // Holy Ray behind/around anvil when triggered
      drawHolyRay(fx.holyRayTimer, fx.holyRayMax);

      // Anvil + Hot Metal Workpiece + Hammer
      drawPixelAnvil(fx.anvilRecoil, fx.impactFlash);
      drawWorkpiece(fx.anvilRecoil);
      drawHammer(anim.angle);

      // Smoke, sparks, and celestial motes
      for (const pt of list) {
        const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
        ctx.globalAlpha = pt.kind === 'smoke' ? alpha * 0.72 : alpha;
        ctx.fillStyle = pt.color;
        const sz =
          pt.kind === 'smoke'
            ? Math.round(pt.size + (1 - alpha) * 4)
            : pt.size;
        ctx.fillRect(Math.round(pt.x - sz / 2), Math.round(pt.y - sz / 2), sz, sz);
      }
      ctx.globalAlpha = 1;

      // Floating hit callout on canvas
      if (fx.gradeBanner) {
        const a = Math.min(1, fx.gradeBanner.timer * 2.5);
        ctx.globalAlpha = a;
        ctx.font = 'bold 10px Silkscreen, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#09070a';
        ctx.fillText(fx.gradeBanner.text, ANVIL_X + 1, 23);
        ctx.fillStyle = fx.gradeBanner.color;
        ctx.fillText(fx.gradeBanner.text, ANVIL_X, 22);
        ctx.globalAlpha = 1;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  if (mode === 'setup') {
    return (
      <div
        data-testid="forge-anvil-stage"
        data-golden-hammer={goldenHammer ? 'true' : 'false'}
        className={`relative h-24 w-full border-2 bg-[#151018] overflow-hidden ${
          goldenHammer ? 'border-[#facc15]' : 'border-[#4d3f39]'
        }`}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="w-full h-full pixel-canvas block"
          aria-label="Blacksmith anvil and hammer workbench"
        />
        <div
          className={`pointer-events-none absolute top-1.5 right-2.5 text-[10px] font-pixel ${
            goldenHammer ? 'text-[#fef08a]' : 'text-[#d6cec4]/80'
          }`}
        >
          {goldenHammer ? 'Golden Hammer Ready' : 'Anvil & Hammer Ready'}
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      data-testid="forge-anvil-stage"
      data-golden-hammer={goldenHammer ? 'true' : 'false'}
      data-last-grade={lastStrike?.grade ?? ''}
      data-slowmo={slowMoActive ? 'true' : 'false'}
      onPointerDown={(e) => {
        e.preventDefault();
        onStrike?.();
      }}
      onKeyDown={(e) => {
        if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
          e.preventDefault();
          onStrike?.();
        }
      }}
      aria-label="Strike the anvil with your hammer"
      className={`relative block h-40 sm:h-44 w-full border-2 overflow-hidden cursor-pointer select-none transition-transform duration-150 ${
        slowMoActive
          ? 'border-[#fef08a] scale-[1.015] shadow-[0_0_24px_rgba(254,240,138,0.28)]'
          : goldenHammer
            ? 'border-[#facc15] hover:border-[#fef08a]'
            : 'border-[#594a42] hover:border-[#f59e0b]'
      }`}
    >
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="w-full h-full pixel-canvas block"
      />
      {slowMoActive && (
        <div
          data-testid="forge-slowmo-overlay"
          className="pointer-events-none absolute inset-0 shadow-[inset_0_0_38px_rgba(12,8,16,0.75)]"
        />
      )}
      {lastStrike?.grade === 'god' && slowMoActive && (
        <span data-testid="forge-holy-ray" className="sr-only">
          Ray of Holy Light Active
        </span>
      )}
      <div className="pointer-events-none absolute bottom-1.5 right-2.5 text-[10px] font-pixel text-[#fde68a]/75">
        Click Anvil or Bar to Strike
      </div>
    </button>
  );
};
