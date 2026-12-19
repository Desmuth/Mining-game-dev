import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sound } from '../game/audio';
import {
  QUENCH_BARREL_HALF_W,
  QUENCH_BARREL_RIM_Y,
  QUENCH_BARREL_X,
  QUENCH_CANVAS_H,
  QUENCH_CANVAS_W,
  QUENCH_GRAVITY,
  QUENCH_GROUND_Y,
  QUENCH_LAUNCH_X,
  QUENCH_LAUNCH_Y,
  getQuenchAimState,
  stepQuenchProjectile,
} from '../game/logic';
import type { QuenchProjectileState } from '../game/logic';
import type { GearCategory, QuenchResult } from '../game/types';

interface QuenchStageProps {
  template: GearCategory;
  workpieceColor: string;
  workpieceHighlight: string;
  autoBullseyeQuench?: boolean;
  onCompleteQuench: (result: QuenchResult) => void;
}

interface QuenchParticle {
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

type QuenchPhase = 'aiming' | 'flying' | 'resolved';

export const QuenchStage: React.FC<QuenchStageProps> = ({
  template,
  workpieceColor,
  workpieceHighlight,
  autoBullseyeQuench = false,
  onCompleteQuench,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<QuenchPhase>('aiming');
  const [outcomeBanner, setOutcomeBanner] = useState<QuenchResult | null>(null);

  const phaseRef = useRef<QuenchPhase>('aiming');
  const aimTimeRef = useRef(0);
  const projRef = useRef<QuenchProjectileState>({
    x: QUENCH_LAUNCH_X,
    y: QUENCH_LAUNCH_Y,
    vx: 0,
    vy: 0,
    prevX: QUENCH_LAUNCH_X,
    prevY: QUENCH_LAUNCH_Y,
    rotation: 0,
  });
  const resolvedRef = useRef<{
    result: QuenchResult;
    timer: number;
    starX: number;
    starY: number;
  } | null>(null);
  const particlesRef = useRef<QuenchParticle[]>([]);
  const notifyTimerRef = useRef<number | null>(null);
  const propsRef = useRef({
    template,
    workpieceColor,
    workpieceHighlight,
    autoBullseyeQuench,
    onCompleteQuench,
  });
  propsRef.current = {
    template,
    workpieceColor,
    workpieceHighlight,
    autoBullseyeQuench,
    onCompleteQuench,
  };

  useEffect(() => {
    return () => {
      if (notifyTimerRef.current !== null) {
        window.clearTimeout(notifyTimerRef.current);
      }
    };
  }, []);

  const handleLaunch = useCallback(() => {
    if (phaseRef.current !== 'aiming') return;
    const aim = getQuenchAimState(
      aimTimeRef.current,
      Boolean(propsRef.current.autoBullseyeQuench),
    );
    projRef.current = {
      x: QUENCH_LAUNCH_X,
      y: QUENCH_LAUNCH_Y,
      vx: aim.vx,
      vy: aim.vy,
      prevX: QUENCH_LAUNCH_X,
      prevY: QUENCH_LAUNCH_Y,
      rotation: 0,
    };
    phaseRef.current = 'flying';
    setPhase('flying');
    sound.playQuenchLaunch();

    for (let i = 0; i < 10; i++) {
      particlesRef.current.push({
        x: QUENCH_LAUNCH_X,
        y: QUENCH_LAUNCH_Y,
        vx: (Math.random() - 0.3) * 85,
        vy: -25 - Math.random() * 65,
        size: 3,
        color: i % 2 === 0 ? '#fef08a' : '#fb923c',
        life: 0.32 + Math.random() * 0.25,
        maxLife: 0.57,
        gravity: 120,
      });
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        if (phaseRef.current === 'aiming') {
          e.preventDefault();
          e.stopPropagation();
          handleLaunch();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [handleLaunch]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const drawWorkpiece = (
      cx: number,
      cy: number,
      rot: number,
      scale: number,
      cooled: boolean,
    ) => {
      const { template: tmpl, workpieceColor: col, workpieceHighlight: hi } = propsRef.current;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      const fill = cooled ? col : '#fb923c';
      const edge = cooled ? hi : '#fef08a';

      if (tmpl === 'weapon') {
        // Guard & hilt + pointed hot blade
        ctx.fillStyle = '#475569';
        ctx.fillRect(-16, -2, 8, 4);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-8, -5, 3, 10);
        ctx.fillStyle = fill;
        ctx.fillRect(-5, -3, 18, 6);
        ctx.fillStyle = edge;
        ctx.fillRect(-5, -3, 18, 2);
        // Pointed tip
        ctx.beginPath();
        ctx.moveTo(13, -3);
        ctx.lineTo(22, 0);
        ctx.lineTo(13, 3);
        ctx.closePath();
        ctx.fillStyle = edge;
        ctx.fill();
      } else if (tmpl === 'pickaxe') {
        // Handle + curved crescent double-pointed head
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-2, -3, 4, 17);
        ctx.beginPath();
        ctx.moveTo(-16, 4);
        ctx.quadraticCurveTo(0, -10, 16, 4);
        ctx.quadraticCurveTo(0, -2, -16, 4);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = edge;
        ctx.stroke();
      } else {
        // Armor plate
        ctx.fillStyle = fill;
        ctx.fillRect(-11, -10, 22, 20);
        ctx.fillStyle = edge;
        ctx.fillRect(-11, -10, 22, 3);
        ctx.fillRect(-4, -3, 8, 8);
      }
      ctx.restore();
    };

    const drawBarrel = (splashProgress: number) => {
      const bx = QUENCH_BARREL_X;
      const hw = QUENCH_BARREL_HALF_W;
      const rimY = QUENCH_BARREL_RIM_Y;
      const baseY = QUENCH_GROUND_Y;

      // Water interior rim + center target band
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(bx - hw, rimY, hw * 2, 12);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(bx - hw + 2, rimY + 2, hw * 2 - 4, 8);
      // Shimmer waves
      const waveShift = Math.sin(elapsed * 4.5) * 4;
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(bx - 22 + waveShift, rimY + 3, 14, 2);
      ctx.fillRect(bx + 6 - waveShift, rimY + 4, 12, 2);
      // Bullseye center marker on water surface
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(bx - 5, rimY + 1, 10, 3);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(bx - 2, rimY - 2, 4, 2);

      // Wooden barrel body in front
      ctx.fillStyle = '#78350f';
      ctx.fillRect(bx - hw - 3, rimY + 8, (hw + 3) * 2, baseY - rimY - 8);
      // Vertical staves
      ctx.fillStyle = '#92400e';
      for (let sx = bx - hw + 4; sx < bx + hw - 2; sx += 11) {
        ctx.fillRect(sx, rimY + 9, 7, baseY - rimY - 10);
      }
      // Barrel rim lip + iron hoops
      ctx.fillStyle = '#b45309';
      ctx.fillRect(bx - hw - 4, rimY + 5, (hw + 4) * 2, 5);
      ctx.fillStyle = '#475569';
      ctx.fillRect(bx - hw - 4, rimY + 14, (hw + 4) * 2, 4);
      ctx.fillRect(bx - hw - 4, baseY - 10, (hw + 4) * 2, 4);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(bx - hw - 4, rimY + 14, (hw + 4) * 2, 1);

      // Splash ripple ring when hitting barrel
      if (splashProgress > 0 && splashProgress < 1) {
        const radius = 8 + splashProgress * 28;
        ctx.save();
        ctx.strokeStyle = `rgba(186, 230, 253, ${1 - splashProgress})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(bx, rimY + 3, radius, 4 + splashProgress * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    };

    const drawCartoonStar = (sx: number, sy: number, age: number) => {
      // Classic cartoon glint / Team-Rocket star flash
      const pulse = age < 0.35 ? age / 0.35 : Math.max(0, 1 - (age - 0.35) / 0.75);
      const outer = 28 * pulse + Math.sin(age * 28) * 3;
      const inner = outer * 0.22;

      ctx.save();
      ctx.translate(sx, sy);

      // Radial glow aura
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, outer * 1.4);
      grad.addColorStop(0, `rgba(254, 249, 195, ${0.95 * pulse})`);
      grad.addColorStop(0.5, `rgba(253, 224, 71, ${0.55 * pulse})`);
      grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, outer * 1.4, 0, Math.PI * 2);
      ctx.fill();

      // 4-point cartoon sparkle star
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? outer : inner;
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fde047';
      ctx.stroke();

      // "BLING!" text beside star
      if (age > 0.1) {
        ctx.font = 'bold 12px monospace';
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'left';
        ctx.fillText('BLING!', 16, 4);
      }
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (phaseRef.current === 'aiming') {
        aimTimeRef.current += dt;
      } else if (phaseRef.current === 'flying') {
        // Substep projectile cleanly
        const step = stepQuenchProjectile(projRef.current, dt);
        projRef.current = step.next;

        // Ember trail while flying
        if (Math.random() < 0.75) {
          particlesRef.current.push({
            x: step.next.x + (Math.random() - 0.5) * 6,
            y: step.next.y + (Math.random() - 0.5) * 6,
            vx: -step.next.vx * 0.12 + (Math.random() - 0.5) * 30,
            vy: -step.next.vy * 0.1 + (Math.random() - 0.5) * 30,
            size: 2.5,
            color: Math.random() < 0.5 ? '#fef08a' : '#f97316',
            life: 0.25,
            maxLife: 0.25,
            gravity: 60,
          });
        }

        if (step.result) {
          const res = step.result;
          phaseRef.current = 'resolved';
          setPhase('resolved');
          setOutcomeBanner(res);

          const starX =
            res.landingX < 60
              ? 46
              : res.landingX > QUENCH_CANVAS_W - 60
                ? QUENCH_CANVAS_W - 54
                : res.landingX;
          const starY = 34;

          resolvedRef.current = {
            result: res,
            timer: 0,
            starX,
            starY,
          };

          if (res.outcome === 'barrel') {
            sound.playQuenchSplash(res.points);
            // Water droplets + rising white steam
            for (let i = 0; i < 24; i++) {
              const isSteam = i >= 12;
              particlesRef.current.push({
                x: res.landingX + (Math.random() - 0.5) * 20,
                y: QUENCH_BARREL_RIM_Y + 2,
                vx: (Math.random() - 0.5) * (isSteam ? 50 : 120),
                vy: isSteam ? -45 - Math.random() * 65 : -85 - Math.random() * 115,
                size: isSteam ? 4.5 : 3,
                color: isSteam ? '#f8fafc' : i % 2 === 0 ? '#7dd3fc' : '#38bdf8',
                life: isSteam ? 0.7 : 0.55,
                maxLife: 0.7,
                gravity: isSteam ? -20 : 320,
              });
            }
          } else if (res.outcome === 'dirt') {
            sound.playQuenchDirt();
            for (let i = 0; i < 16; i++) {
              particlesRef.current.push({
                x: res.landingX + (Math.random() - 0.5) * 14,
                y: QUENCH_GROUND_Y - 2,
                vx: (Math.random() - 0.5) * 110,
                vy: -40 - Math.random() * 85,
                size: 3,
                color: i % 2 === 0 ? '#78350f' : '#a16207',
                life: 0.48,
                maxLife: 0.48,
                gravity: 260,
              });
            }
          } else {
            sound.playAtmosphereBling();
          }

          const delayMs = res.outcome === 'atmosphere' ? 1150 : 950;
          notifyTimerRef.current = window.setTimeout(() => {
            propsRef.current.onCompleteQuench(res);
          }, delayMs);
        }
      } else if (resolvedRef.current) {
        resolvedRef.current.timer += dt;
      }

      // Update particles
      const alive: QuenchParticle[] = [];
      for (const p of particlesRef.current) {
        p.life -= dt;
        if (p.life <= 0) continue;
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        alive.push(p);
      }
      particlesRef.current = alive;

      // Render Scene
      ctx.clearRect(0, 0, QUENCH_CANVAS_W, QUENCH_CANVAS_H);

      // Sky gradient (shifts toward starry space if metal flew out of atmosphere!)
      const isAtmo = resolvedRef.current?.result.outcome === 'atmosphere';
      const skyGrad = ctx.createLinearGradient(0, 0, 0, QUENCH_GROUND_Y);
      if (isAtmo) {
        skyGrad.addColorStop(0, '#040615');
        skyGrad.addColorStop(0.55, '#0f172a');
        skyGrad.addColorStop(1, '#1e1b2e');
      } else {
        skyGrad.addColorStop(0, '#130e18');
        skyGrad.addColorStop(0.65, '#22171d');
        skyGrad.addColorStop(1, '#2f1e1a');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, QUENCH_CANVAS_W, QUENCH_GROUND_Y);

      // Subtle atmosphere stars when blasting out of atmosphere (or high upper haze)
      ctx.fillStyle = isAtmo ? 'rgba(255,255,255,0.85)' : 'rgba(253,230,138,0.22)';
      const stars = [
        [36, 22],
        [94, 42],
        [176, 18],
        [244, 34],
        [330, 16],
        [412, 28],
        [478, 44],
        [62, 68],
        [292, 56],
      ];
      for (const [sx, sy] of stars) {
        ctx.fillRect(sx, sy, isAtmo ? 2 : 1.5, isAtmo ? 2 : 1.5);
      }

      // Subtle upper-atmosphere boundary line so players can read overshoot height
      ctx.save();
      ctx.strokeStyle = isAtmo ? 'rgba(147, 197, 253, 0.35)' : 'rgba(253, 230, 138, 0.14)';
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(12, 12);
      ctx.lineTo(QUENCH_CANVAS_W - 12, 12);
      ctx.stroke();
      ctx.restore();

      // Workshop stone wall silhouette behind hearth
      ctx.fillStyle = '#1b1419';
      for (let bx = 0; bx < QUENCH_CANVAS_W; bx += 44) {
        ctx.fillRect(bx, QUENCH_GROUND_Y - 38, 41, 38);
      }

      // Ground Dirt Floor
      ctx.fillStyle = '#45281c';
      ctx.fillRect(0, QUENCH_GROUND_Y, QUENCH_CANVAS_W, QUENCH_CANVAS_H - QUENCH_GROUND_Y);
      ctx.fillStyle = '#6b4228';
      ctx.fillRect(0, QUENCH_GROUND_Y, QUENCH_CANVAS_W, 4);
      // Dirt pebbles tucked cleanly below the floor labels
      ctx.fillStyle = '#7c4d2e';
      for (let gx = 18; gx < QUENCH_CANVAS_W; gx += 34) {
        ctx.fillRect(gx, QUENCH_GROUND_Y + 30 + ((gx * 7) % 8), 5, 3);
      }

      // Dirt hazard hint label on courtyard ground between barrel and right platform
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = 'rgba(251, 146, 60, 0.72)';
      ctx.textAlign = 'center';
      ctx.fillText('DIRT (-5 PTS)', 268, QUENCH_GROUND_Y + 21);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.9)';
      ctx.fillText('QUENCH BARREL', QUENCH_BARREL_X, QUENCH_GROUND_Y + 21);

      // Quench Barrel on Left
      const splashProg =
        resolvedRef.current?.result.outcome === 'barrel'
          ? Math.min(1, resolvedRef.current.timer / 0.55)
          : 0;
      drawBarrel(splashProg);

      // Tongs Launch Rest on Right
      ctx.fillStyle = '#334155';
      ctx.fillRect(QUENCH_LAUNCH_X - 10, QUENCH_LAUNCH_Y + 10, 20, QUENCH_GROUND_Y - QUENCH_LAUNCH_Y - 10);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(QUENCH_LAUNCH_X - 16, QUENCH_LAUNCH_Y + 6, 32, 5);
      ctx.fillStyle = '#475569';
      ctx.fillRect(QUENCH_LAUNCH_X - 18, QUENCH_GROUND_Y - 4, 36, 4);

      // Aiming Phase: draw resting hot metal on right + wobbly trajectory arrow
      if (phaseRef.current === 'aiming') {
        const aim = getQuenchAimState(
          aimTimeRef.current,
          Boolean(propsRef.current.autoBullseyeQuench),
        );

        // Dotted parabolic preview + wobbly trajectory arrow
        for (let stepIdx = 1; stepIdx <= 8; stepIdx++) {
          const t = stepIdx * 0.068;
          const px = QUENCH_LAUNCH_X + aim.vx * t;
          const py = QUENCH_LAUNCH_Y + aim.vy * t + 0.5 * QUENCH_GRAVITY * t * t;
          const alpha = 1 - stepIdx * 0.095;
          ctx.fillStyle = `rgba(254, 240, 138, ${alpha})`;
          ctx.beginPath();
          ctx.arc(px, py, stepIdx === 8 ? 3.5 : 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Solid wobbly aiming arrow shaft + arrowhead near the metal
        const arrowLen = 46 + Math.sin(aimTimeRef.current * 9) * 4;
        const dirX = aim.vx / aim.speed;
        const dirY = aim.vy / aim.speed;
        const startX = QUENCH_LAUNCH_X + dirX * 14;
        const startY = QUENCH_LAUNCH_Y + dirY * 14;
        const tipX = QUENCH_LAUNCH_X + dirX * (14 + arrowLen);
        const tipY = QUENCH_LAUNCH_Y + dirY * (14 + arrowLen);

        ctx.save();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();

        const ang = Math.atan2(dirY, dirX);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(tipX - Math.cos(ang - 0.5) * 11, tipY - Math.sin(ang - 0.5) * 11);
        ctx.lineTo(tipX - Math.cos(ang + 0.5) * 11, tipY - Math.sin(ang + 0.5) * 11);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        drawWorkpiece(QUENCH_LAUNCH_X, QUENCH_LAUNCH_Y, 0.15, 1.15, false);
      } else if (phaseRef.current === 'flying') {
        const p = projRef.current;
        drawWorkpiece(p.x, p.y, p.rotation, 1.15, false);
      } else if (resolvedRef.current) {
        const r = resolvedRef.current;
        if (r.result.outcome === 'barrel') {
          const sinkY = Math.min(QUENCH_BARREL_RIM_Y + 14, QUENCH_BARREL_RIM_Y + r.timer * 32);
          if (r.timer < 0.35) {
            drawWorkpiece(r.result.landingX, sinkY, 0.9, 1.0, true);
          }
        } else if (r.result.outcome === 'dirt') {
          drawWorkpiece(r.result.landingX, QUENCH_GROUND_Y - 5, 0.2, 1.08, false);
        } else {
          // Atmosphere ejection: streak flying out + big cartoon star twinkle!
          if (r.timer < 0.32) {
            const frac = r.timer / 0.32;
            const fx = r.starX + (1 - frac) * 45;
            const fy = r.starY + (1 - frac) * 35;
            drawWorkpiece(fx, fy, r.timer * 14, Math.max(0.15, 1 - frac * 0.85), false);
          }
          drawCartoonStar(r.starX, r.starY, r.timer);
        }

        // Result callout inside canvas
        ctx.save();
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0f0a0c';
        ctx.fillText(
          r.result.label,
          QUENCH_CANVAS_W / 2 + 1,
          36,
        );
        ctx.fillStyle = r.result.color;
        ctx.fillText(r.result.label, QUENCH_CANVAS_W / 2, 35);
        ctx.restore();
      }

      // Draw particles
      for (const p of particlesRef.current) {
        const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="space-y-4" data-testid="forge-quench-stage">
      <div
        role="button"
        tabIndex={0}
        data-testid="quench-canvas-wrap"
        aria-label="Quench launch arena — click to launch hot metal toward the barrel"
        onPointerDown={(e) => {
          e.preventDefault();
          handleLaunch();
        }}
        onKeyDown={(e) => {
          if (e.code === 'Space' || e.code === 'Enter') {
            e.preventDefault();
            handleLaunch();
          }
        }}
        className="w-full border-2 border-[#594a42] bg-[#120e14] overflow-hidden cursor-pointer select-none"
      >
        <canvas
          ref={canvasRef}
          width={QUENCH_CANVAS_W}
          height={QUENCH_CANVAS_H}
          data-testid="quench-canvas"
          className="w-full h-56 sm:h-64 block pixel-canvas"
        />
      </div>

      {/* Quench Legend & Launch Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 hearth-slot px-4 py-3">
        <div className="text-xs text-[#d6cec4] leading-relaxed flex flex-wrap items-center gap-2">
          {autoBullseyeQuench && (
            <span
              data-testid="splash-active-badge"
              className="px-2 py-0.5 border border-[#7dd3fc] bg-[#0c4a6e] font-pixel text-[10px] text-[#e0f2fe]"
            >
              SPLASH: AUTO BULLSEYE
            </span>
          )}
          {phase === 'aiming' && (
            <span>
              Time the <span className="text-[#fde047] font-semibold">wobbly arrow</span>! Center
              barrel splash gives up to <span className="text-[#4ade80] font-mono-num">+30 pts</span>,
              dirt loses <span className="text-[#f97316] font-mono-num">-5 pts</span>, and overshooting blasts it out of the atmosphere!
            </span>
          )}
          {phase === 'flying' && (
            <span className="text-[#fde68a]">Hot metal launched — watch the arc!</span>
          )}
          {phase === 'resolved' && outcomeBanner && (
            <span style={{ color: outcomeBanner.color }} className="font-semibold">
              {outcomeBanner.label}{' '}
              {outcomeBanner.outcome !== 'atmosphere' && (
                <span className="font-mono-num">
                  ({outcomeBanner.points >= 0 ? `+${outcomeBanner.points}` : outcomeBanner.points} pts)
                </span>
              )}
            </span>
          )}
        </div>

        <button
          type="button"
          data-testid="quench-launch-btn"
          disabled={phase !== 'aiming'}
          onPointerDown={(e) => {
            e.preventDefault();
            handleLaunch();
          }}
          className="px-6 py-2.5 bg-[#0284c7] hover:bg-[#0ea5e9] active:translate-y-0.5 text-[#f8fafc] font-pixel text-xs font-bold border-2 border-[#bae6fd] cursor-pointer disabled:opacity-50 select-none whitespace-nowrap"
        >
          {phase === 'aiming'
            ? 'Launch to Quench! (Space)'
            : phase === 'flying'
              ? 'Launching...'
              : outcomeBanner?.outcome === 'atmosphere'
                ? 'Vanished!'
                : outcomeBanner?.outcome === 'dirt'
                  ? 'Missed!'
                  : 'Quenched!'}
        </button>
      </div>
    </div>
  );
};
