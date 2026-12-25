import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { WheelTheme } from '../../types';
import { WheelSegment, getSegmentAtRotation } from '../../lib/wheelMath';
import {
  WheelPhysicsState,
  computePointerAngleDeg,
  createInitialPhysics,
  shortestAngleDelta,
  stepWheelPhysics,
} from '../../lib/wheelPhysics';
import { secureRandomFloat } from '../../lib/random';
import { prefersReducedMotion } from '../../utils';

export interface PhysicsWheelHandle {
  launchSpin: () => void;
}

interface PhysicsWheelCanvasProps {
  segments: WheelSegment[];
  theme: WheelTheme;
  isSpinning: boolean;
  onSpinStart: () => void;
  onPegCross: (speedNorm: number) => void;
  onTelemetry?: (rpm: number, activeName: string) => void;
  onSpinComplete: (winner: WheelSegment) => void;
}

const CANVAS_THEMES: Record<
  WheelTheme,
  { fills: string[]; text: string; lightText: string; stroke: string; peg: string }
> = {
  obsidian: {
    fills: ['#131315', '#1d1d21', '#17171a', '#242429'],
    text: '#f5f3ef',
    lightText: '#090909',
    stroke: '#090909',
    peg: '#f5f3ef',
  },
  carnival: {
    fills: ['#9a3412', '#115e59', '#9f1239', '#1e40af', '#854d0e', '#5b21b6'],
    text: '#fefce8',
    lightText: '#111112',
    stroke: '#111112',
    peg: '#fde68a',
  },
  contrast: {
    fills: ['#111827', '#facc15', '#1d4ed8', '#f8fafc'],
    text: '#f8fafc',
    lightText: '#111112',
    stroke: '#09090b',
    peg: '#e8522e',
  },
};

function drawWheel(
  ctx: CanvasRenderingContext2D,
  size: number,
  segments: readonly WheelSegment[],
  physics: WheelPhysicsState,
  theme: WheelTheme
) {
  const palette = CANVAS_THEMES[theme] ?? CANVAS_THEMES.obsidian;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.455;
  const wheelR = size * 0.415;
  const hubR = size * 0.088;

  ctx.clearRect(0, 0, size, size);

  // 1. Machined outer anodized bezel
  ctx.save();
  const bezelGrad = ctx.createLinearGradient(0, cy - outerR, 0, cy + outerR);
  bezelGrad.addColorStop(0, '#2c2c31');
  bezelGrad.addColorStop(0.5, '#171719');
  bezelGrad.addColorStop(1, '#0b0b0c');
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fillStyle = bezelGrad;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.stroke();

  // 60 precision degree ticks around bezel
  for (let i = 0; i < 60; i++) {
    const a = (i * 6 * Math.PI) / 180 - Math.PI / 2;
    const isMajor = i % 5 === 0;
    const r0 = outerR - (isMajor ? 10 : 6);
    const r1 = outerR - 2;
    ctx.beginPath();
    ctx.moveTo(cx + r0 * Math.cos(a), cy + r0 * Math.sin(a));
    ctx.lineTo(cx + r1 * Math.cos(a), cy + r1 * Math.sin(a));
    ctx.strokeStyle = isMajor ? 'rgba(240, 200, 80, 0.55)' : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = isMajor ? 1.5 : 1;
    ctx.stroke();
  }
  ctx.restore();

  // 2. Rotating wheel body
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((physics.angle * Math.PI) / 180);

  if (segments.length === 0) {
    ctx.beginPath();
    ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
    ctx.fillStyle = '#151517';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#9a978f';
    ctx.font = `500 ${Math.round(size * 0.03)}px "Geist Mono Variable", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ADD ENTRIES TO SPIN', 0, 0);
  } else {
    segments.forEach((seg, index) => {
      const fill = palette.fills[index % palette.fills.length];
      const startRad = ((seg.startAngle - 90) * Math.PI) / 180;
      const endRad = ((seg.endAngle - 90) * Math.PI) / 180;

      ctx.beginPath();
      if (segments.length === 1) {
        ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
      } else {
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, wheelR, startRad, endRad);
        ctx.closePath();
      }
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = palette.stroke;
      ctx.stroke();

      // Radial label
      if (seg.sweepAngle >= 7) {
        const midRad = ((seg.midAngle - 90) * Math.PI) / 180;
        ctx.save();
        ctx.rotate(midRad);
        const isLightSlice = fill === '#facc15' || fill === '#f8fafc';
        ctx.fillStyle = isLightSlice ? palette.lightText : palette.text;
        const fontSize =
          segments.length > 16
            ? Math.round(size * 0.022)
            : segments.length > 10
              ? Math.round(size * 0.026)
              : Math.round(size * 0.031);
        ctx.font = `600 ${fontSize}px "Geist Variable", sans-serif`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        const maxChars = segments.length > 12 ? 11 : 14;
        const label =
          seg.name.length > maxChars ? `${seg.name.slice(0, maxChars - 1)}…` : seg.name;
        ctx.fillText(label.toUpperCase(), wheelR - size * 0.055, 0);
        ctx.restore();
      }
    });

    // Metallic perimeter pegs at each segment boundary
    if (segments.length > 1) {
      segments.forEach((seg) => {
        const pegRad = ((seg.startAngle - 90) * Math.PI) / 180;
        const px = (wheelR - 7) * Math.cos(pegRad);
        const py = (wheelR - 7) * Math.sin(pegRad);
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = palette.peg;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#09090b';
        ctx.stroke();
      });
    }
  }

  // Subtle recessed inner ring
  ctx.beginPath();
  ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.stroke();

  // Machined center hub cap
  const hubGrad = ctx.createRadialGradient(-hubR * 0.3, -hubR * 0.3, 2, 0, 0, hubR);
  hubGrad.addColorStop(0, '#36363c');
  hubGrad.addColorStop(1, '#121214');
  ctx.beginPath();
  ctx.arc(0, 0, hubR, 0, Math.PI * 2);
  ctx.fillStyle = hubGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(240, 200, 80, 0.45)';
  ctx.stroke();

  // Gold center spindle dot
  ctx.beginPath();
  ctx.arc(0, 0, hubR * 0.38, 0, Math.PI * 2);
  ctx.fillStyle = '#f0c850';
  ctx.fill();

  ctx.restore();

  // 3. Spring-loaded vermilion flapper needle at 12 o'clock
  ctx.save();
  const pivotX = cx;
  const pivotY = cy - outerR + 6;
  ctx.translate(pivotX, pivotY);
  ctx.rotate((physics.flapperAngle * Math.PI) / 180);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  ctx.beginPath();
  ctx.moveTo(0, 32);
  ctx.lineTo(-9, 2);
  ctx.arc(0, 0, 9, Math.PI, 0, false);
  ctx.closePath();
  ctx.fillStyle = '#e8522e';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#111112';
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = '#f0c850';
  ctx.fill();
  ctx.restore();
}

const PhysicsWheelCanvas = forwardRef<PhysicsWheelHandle, PhysicsWheelCanvasProps>(
  function PhysicsWheelCanvas(
    { segments, theme, isSpinning, onSpinStart, onPegCross, onTelemetry, onSpinComplete },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const physicsRef = useRef<WheelPhysicsState>(createInitialPhysics(0, segments));
    const spinningRef = useRef(false);
    const draggingRef = useRef(false);
    const lastPointerAngleRef = useRef(0);
    const dragVelocityRef = useRef(0);
    const lastDragTimeRef = useRef(0);
    const rafRef = useRef<number | null>(null);
    const lastFrameRef = useRef<number>(0);

    const segmentsRef = useRef(segments);
    const themeRef = useRef(theme);
    const onPegCrossRef = useRef(onPegCross);
    const onTelemetryRef = useRef(onTelemetry);
    const onSpinCompleteRef = useRef(onSpinComplete);
    const onSpinStartRef = useRef(onSpinStart);

    useEffect(() => {
      segmentsRef.current = segments;
      themeRef.current = theme;
      onPegCrossRef.current = onPegCross;
      onTelemetryRef.current = onTelemetry;
      onSpinCompleteRef.current = onSpinComplete;
      onSpinStartRef.current = onSpinStart;
    });

    const renderFrame = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const rect = canvas.getBoundingClientRect();
      const size = Math.max(240, Math.round(rect.width || 420));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetPx = Math.round(size * dpr);

      if (canvas.width !== targetPx || canvas.height !== targetPx) {
        canvas.width = targetPx;
        canvas.height = targetPx;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawWheel(ctx, size, segmentsRef.current, physicsRef.current, themeRef.current);
    }, []);

    const startLoop = useCallback(() => {
      if (rafRef.current !== null) return;
      lastFrameRef.current = performance.now();

      const loop = (now: number) => {
        const dt = (now - lastFrameRef.current) / 1000;
        lastFrameRef.current = now;

        const step = stepWheelPhysics(
          physicsRef.current,
          dt,
          segmentsRef.current,
          spinningRef.current
        );
        physicsRef.current = step.state;

        if (step.crossedPeg) {
          const speedNorm = Math.min(1, Math.abs(step.state.velocity) / 900);
          onPegCrossRef.current(speedNorm);
        }

        const rpm = Math.round((Math.abs(step.state.velocity) / 360) * 60);
        onTelemetryRef.current?.(rpm, step.activeSegment?.name ?? '—');

        renderFrame();

        if (step.settled && spinningRef.current) {
          spinningRef.current = false;
          const winner = getSegmentAtRotation(step.state.angle, segmentsRef.current);
          if (winner) {
            onSpinCompleteRef.current(winner);
          }
        }

        const needsMoreFrames =
          spinningRef.current ||
          draggingRef.current ||
          Math.abs(step.state.flapperAngle) > 0.05 ||
          Math.abs(step.state.flapperVelocity) > 0.5;

        if (needsMoreFrames) {
          rafRef.current = requestAnimationFrame(loop);
        } else {
          rafRef.current = null;
        }
      };

      rafRef.current = requestAnimationFrame(loop);
    }, [renderFrame]);

    const launchWithVelocity = useCallback(
      (initialVelocity: number) => {
        if (spinningRef.current || segmentsRef.current.length === 0) return;

        if (prefersReducedMotion()) {
          const randomAngle = secureRandomFloat() * 360;
          physicsRef.current = createInitialPhysics(
            physicsRef.current.angle + 360 + randomAngle,
            segmentsRef.current
          );
          renderFrame();
          const winner = getSegmentAtRotation(physicsRef.current.angle, segmentsRef.current);
          onSpinStartRef.current();
          if (winner) {
            onTelemetryRef.current?.(0, winner.name);
            onSpinCompleteRef.current(winner);
          }
          return;
        }

        spinningRef.current = true;
        physicsRef.current = {
          ...physicsRef.current,
          velocity: initialVelocity,
        };
        onSpinStartRef.current();
        startLoop();
      },
      [renderFrame, startLoop]
    );

    useImperativeHandle(
      ref,
      () => ({
        launchSpin: () => {
          const velocity = 1050 + secureRandomFloat() * 600;
          launchWithVelocity(velocity);
        },
      }),
      [launchWithVelocity]
    );

    useEffect(() => {
      renderFrame();
      const seg = getSegmentAtRotation(physicsRef.current.angle, segments);
      onTelemetryRef.current?.(0, seg?.name ?? '—');
    }, [segments, theme, renderFrame]);

    useEffect(() => {
      const handleResize = () => renderFrame();
      window.addEventListener('resize', handleResize);
      let observer: ResizeObserver | null = null;
      if (canvasRef.current && typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(() => renderFrame());
        observer.observe(canvasRef.current);
      }
      return () => {
        window.removeEventListener('resize', handleResize);
        observer?.disconnect();
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      };
    }, [renderFrame]);

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (spinningRef.current || segmentsRef.current.length === 0) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      draggingRef.current = true;
      dragVelocityRef.current = 0;
      lastDragTimeRef.current = performance.now();
      lastPointerAngleRef.current = computePointerAngleDeg(
        e.clientX,
        e.clientY,
        rect.left + rect.width / 2,
        rect.top + rect.height / 2
      );
      canvas.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!draggingRef.current) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const nextAngle = computePointerAngleDeg(
        e.clientX,
        e.clientY,
        rect.left + rect.width / 2,
        rect.top + rect.height / 2
      );
      const delta = shortestAngleDelta(lastPointerAngleRef.current, nextAngle);
      const now = performance.now();
      const dt = Math.max(0.004, (now - lastDragTimeRef.current) / 1000);

      lastPointerAngleRef.current = nextAngle;
      lastDragTimeRef.current = now;

      const instantVel = delta / dt;
      dragVelocityRef.current = dragVelocityRef.current * 0.65 + instantVel * 0.35;

      const prevSegId = physicsRef.current.lastSegmentId;
      const updatedAngle = physicsRef.current.angle + delta;
      const activeSeg = getSegmentAtRotation(updatedAngle, segmentsRef.current);
      const crossed =
        activeSeg &&
        prevSegId !== null &&
        activeSeg.id !== prevSegId &&
        segmentsRef.current.length > 1;

      physicsRef.current = {
        ...physicsRef.current,
        angle: updatedAngle,
        lastSegmentId: activeSeg?.id ?? prevSegId,
        flapperAngle: crossed ? (delta >= 0 ? -18 : 18) : physicsRef.current.flapperAngle * 0.8,
      };

      if (crossed) {
        onPegCrossRef.current(0.25);
      }

      onTelemetryRef.current?.(
        Math.round((Math.abs(dragVelocityRef.current) / 360) * 60),
        activeSeg?.name ?? '—'
      );
      renderFrame();
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      canvasRef.current?.releasePointerCapture(e.pointerId);

      const flickVel = dragVelocityRef.current;
      if (Math.abs(flickVel) >= 160) {
        const clamped =
          Math.sign(flickVel) * Math.min(2000, Math.max(480, Math.abs(flickVel) * 1.15));
        launchWithVelocity(clamped);
      } else {
        startLoop();
      }
    };

    return (
      <div className="display-wheel-canvas relative w-full max-w-[460px] aspect-square flex items-center justify-center select-none">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Interactive physics lottery wheel with ${segments.length} entries. Drag to flick-spin or use the Spin button.`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-full h-full touch-none ${
            segments.length > 0 && !isSpinning ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
          }`}
        />
      </div>
    );
  }
);

export default PhysicsWheelCanvas;
