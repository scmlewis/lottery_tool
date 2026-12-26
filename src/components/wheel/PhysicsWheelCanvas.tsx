import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { AppMood, WheelTheme } from '../../types';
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
  mood?: AppMood;
  isSpinning: boolean;
  onSpinStart: () => void;
  onPegCross: (speedNorm: number) => void;
  onTelemetry?: (rpm: number, activeName: string) => void;
  onSpinComplete: (winner: WheelSegment) => void;
}

interface SliceStyle {
  fill: string;
  text: string;
  indexText: string;
}

interface CanvasThemePalette {
  slices: SliceStyle[];
  stroke: string;
  outerRing: string;
  bezelBg: string;
  peg: string;
  accent: string;
}

const CANVAS_THEMES: Record<WheelTheme, CanvasThemePalette> = {
  // Bauhaus / Swiss Poster — bold high-contrast Chalk, Obsidian, Electric Vermilion & Warm Stone
  obsidian: {
    slices: [
      { fill: '#f4f1ea', text: '#0b0b0c', indexText: 'rgba(11, 11, 12, 0.42)' },
      { fill: '#121214', text: '#f4f1ea', indexText: 'rgba(244, 241, 234, 0.38)' },
      { fill: '#ff4d2e', text: '#ffffff', indexText: 'rgba(255, 255, 255, 0.65)' },
      { fill: '#ddd4c5', text: '#0b0b0c', indexText: 'rgba(11, 11, 12, 0.45)' },
      { fill: '#1e1e22', text: '#f4f1ea', indexText: 'rgba(244, 241, 234, 0.38)' },
    ],
    stroke: '#090909',
    outerRing: '#f4f1ea',
    bezelBg: '#0e0e10',
    peg: '#090909',
    accent: '#ff4d2e',
  },
  carnival: {
    slices: [
      { fill: '#c2410c', text: '#ffffff', indexText: 'rgba(255, 255, 255, 0.55)' },
      { fill: '#0f766e', text: '#ffffff', indexText: 'rgba(255, 255, 255, 0.55)' },
      { fill: '#be123c', text: '#ffffff', indexText: 'rgba(255, 255, 255, 0.55)' },
      { fill: '#1d4ed8', text: '#ffffff', indexText: 'rgba(255, 255, 255, 0.55)' },
      { fill: '#eab308', text: '#090909', indexText: 'rgba(9, 9, 9, 0.5)' },
    ],
    stroke: '#09090b',
    outerRing: '#fde68a',
    bezelBg: '#121214',
    peg: '#fefce8',
    accent: '#facc15',
  },
  contrast: {
    slices: [
      { fill: '#ffffff', text: '#090909', indexText: 'rgba(9, 9, 9, 0.45)' },
      { fill: '#090909', text: '#ffffff', indexText: 'rgba(255, 255, 255, 0.45)' },
      { fill: '#facc15', text: '#090909', indexText: 'rgba(9, 9, 9, 0.5)' },
      { fill: '#2563eb', text: '#ffffff', indexText: 'rgba(255, 255, 255, 0.55)' },
    ],
    stroke: '#090909',
    outerRing: '#ffffff',
    bezelBg: '#090909',
    peg: '#ff4d2e',
    accent: '#ff4d2e',
  },
};

const MOOD_DEFAULT_PALETTES: Record<AppMood, CanvasThemePalette> = {
  // Editorial Noir — Bauhaus Chalk, Obsidian, Electric Vermilion & Warm Stone
  noir: CANVAS_THEMES.obsidian,
  // Festive Gala — Deep Velvet Crimson, Champagne Gold, Ruby & Warm Ivory
  festive: {
    slices: [
      { fill: '#8f1d24', text: '#fef6e8', indexText: 'rgba(254, 246, 232, 0.5)' },
      { fill: '#f5c451', text: '#1c070a', indexText: 'rgba(28, 7, 10, 0.5)' },
      { fill: '#4a0f14', text: '#fef6e8', indexText: 'rgba(254, 246, 232, 0.45)' },
      { fill: '#fef3d8', text: '#1c070a', indexText: 'rgba(28, 7, 10, 0.45)' },
      { fill: '#b8252f', text: '#fef6e8', indexText: 'rgba(254, 246, 232, 0.5)' },
    ],
    stroke: '#24070a',
    outerRing: '#f5c451',
    bezelBg: '#24070a',
    peg: '#f5c451',
    accent: '#f5c451',
  },
  // Daylight Team — Bright Coral, Cobalt, Emerald, Marigold & Crisp White
  daylight: {
    slices: [
      { fill: '#ffffff', text: '#14161c', indexText: 'rgba(20, 22, 28, 0.42)' },
      { fill: '#f05236', text: '#ffffff', indexText: 'rgba(255, 255, 255, 0.6)' },
      { fill: '#2563eb', text: '#ffffff', indexText: 'rgba(255, 255, 255, 0.6)' },
      { fill: '#fbbf24', text: '#14161c', indexText: 'rgba(20, 22, 28, 0.5)' },
      { fill: '#10b981', text: '#ffffff', indexText: 'rgba(255, 255, 255, 0.6)' },
    ],
    stroke: '#14161c',
    outerRing: '#14161c',
    bezelBg: '#ffffff',
    peg: '#14161c',
    accent: '#f05236',
  },
};

function getSliceStyle(index: number, count: number, palette: CanvasThemePalette): SliceStyle {
  const n = palette.slices.length;
  let colorIdx = index % n;
  // Prevent the final slice from matching slice 0 at the 12 o'clock seam
  if (count > 1 && index === count - 1 && colorIdx === 0) {
    colorIdx = count % 2 === 1 ? 1 : Math.min(3, n - 1);
  }
  return palette.slices[colorIdx];
}

function drawWheel(
  ctx: CanvasRenderingContext2D,
  size: number,
  segments: readonly WheelSegment[],
  physics: WheelPhysicsState,
  theme: WheelTheme,
  mood: AppMood,
  hubHovered: boolean,
  isSpinning: boolean
) {
  const palette =
    theme === 'obsidian'
      ? MOOD_DEFAULT_PALETTES[mood] ?? CANVAS_THEMES.obsidian
      : CANVAS_THEMES[theme] ?? CANVAS_THEMES.obsidian;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.462;
  const wheelR = size * 0.422;
  const hubR = size * 0.11;

  const activeSeg = getSegmentAtRotation(physics.angle, segments);
  const speedNorm = Math.min(1, Math.abs(physics.velocity) / 1400);

  ctx.clearRect(0, 0, size, size);

  // 0. Deep sculptural drop shadow grounding the Bauhaus disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.shadowColor = isSpinning ? 'rgba(255, 77, 46, 0.25)' : 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = isSpinning ? 46 : 36;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = palette.bezelBg;
  ctx.fill();
  ctx.restore();

  // 1. Sculptural Architectural Outer Frame
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fillStyle = palette.bezelBg;
  ctx.fill();

  // Crisp Swiss chalk outer stroke
  ctx.lineWidth = 2;
  ctx.strokeStyle = palette.outerRing;
  ctx.stroke();

  // Geometric precision ticks around the outer track
  for (let i = 0; i < 60; i++) {
    const a = (i * 6 * Math.PI) / 180 - Math.PI / 2;
    const isCardinal = i % 15 === 0;
    const isMajor = i % 5 === 0;
    const r0 = outerR - (isCardinal ? 11 : isMajor ? 7.5 : 4.5);
    const r1 = outerR - 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + r0 * Math.cos(a), cy + r0 * Math.sin(a));
    ctx.lineTo(cx + r1 * Math.cos(a), cy + r1 * Math.sin(a));
    ctx.strokeStyle = isCardinal
      ? palette.accent
      : isMajor
        ? 'rgba(244, 241, 234, 0.55)'
        : 'rgba(244, 241, 234, 0.16)';
    ctx.lineWidth = isCardinal ? 2.5 : isMajor ? 1.25 : 0.85;
    ctx.stroke();
  }

  // Velocity arc along outer perimeter when spinning fast
  if (speedNorm > 0.08) {
    const sweep = speedNorm * Math.PI * 1.35;
    const leadAngle = ((physics.angle - 90) * Math.PI) / 180;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, leadAngle - sweep, leadAngle);
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();

  // 2. Rotating Bauhaus Poster Wheel Disc
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((physics.angle * Math.PI) / 180);

  if (segments.length === 0) {
    ctx.beginPath();
    ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
    ctx.fillStyle = '#141416';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(244, 241, 234, 0.15)';
    ctx.stroke();
  } else {
    segments.forEach((seg, index) => {
      const style = getSliceStyle(index, segments.length, palette);
      const isActive = activeSeg?.id === seg.id;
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
      ctx.fillStyle = style.fill;
      ctx.fill();

      // Bold Bauhaus print divider lines
      ctx.lineWidth = segments.length > 20 ? 1.5 : 2.5;
      ctx.strokeStyle = palette.stroke;
      ctx.stroke();

      // Active wedge subtle outer vermilion/chalk band
      if (isActive && segments.length > 1) {
        ctx.beginPath();
        ctx.arc(0, 0, wheelR - 3, startRad + 0.01, endRad - 0.01);
        ctx.lineWidth = 5;
        ctx.strokeStyle = style.fill === '#ff4d2e' ? '#090909' : palette.accent;
        ctx.stroke();
      }

      // Bold Swiss radial typography — strictly measured to fit between hub and outer rim
      if (seg.sweepAngle >= 7) {
        const midRad = ((seg.midAngle - 90) * Math.PI) / 180;
        const innerPad = hubR + size * 0.045;
        const outerPad = wheelR - size * 0.055;
        const maxTextWidth = Math.max(24, outerPad - innerPad);

        // Cap font size by wedge height near the inner hub so text never touches divider lines
        const sweepRad = (seg.sweepAngle * Math.PI) / 180;
        const innerChord = 2 * (innerPad + maxTextWidth * 0.25) * Math.sin(Math.min(sweepRad, Math.PI / 2) / 2);
        const maxFontByChord = Math.max(9, Math.floor(innerChord * 0.56));
        const baseFont = Math.min(Math.round(size * 0.032), maxFontByChord);
        const minFont = Math.max(9, Math.round(size * 0.019));

        const rawLabel = seg.name.trim().toUpperCase();
        let fontSize = baseFont;
        ctx.save();
        ctx.rotate(midRad);
        ctx.fillStyle = style.text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.font = `700 ${fontSize}px "Geist Variable", sans-serif`;
        let measured = ctx.measureText(rawLabel).width;

        // First shrink font smoothly if name is slightly wider than the radial corridor
        if (measured > maxTextWidth && fontSize > minFont) {
          fontSize = Math.max(minFont, Math.floor((fontSize * maxTextWidth) / measured));
          ctx.font = `700 ${fontSize}px "Geist Variable", sans-serif`;
          measured = ctx.measureText(rawLabel).width;
        }

        // Only truncate with ellipsis if it still exceeds maxTextWidth at minFont
        let finalLabel = rawLabel;
        if (measured > maxTextWidth) {
          let end = rawLabel.length;
          while (end > 1 && ctx.measureText(`${rawLabel.slice(0, end)}…`).width > maxTextWidth) {
            end -= 1;
          }
          finalLabel = `${rawLabel.slice(0, end).trimEnd()}…`;
        }

        const centerX = innerPad + maxTextWidth / 2;
        ctx.fillText(finalLabel, centerX, 0);
        ctx.restore();
      }
    });

    // Crisp architectural boundary pins
    if (segments.length > 1) {
      segments.forEach((seg) => {
        const pegRad = ((seg.startAngle - 90) * Math.PI) / 180;
        const px = (wheelR - 10) * Math.cos(pegRad);
        const py = (wheelR - 10) * Math.sin(pegRad);

        ctx.beginPath();
        ctx.arc(px, py, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = '#f4f1ea';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#090909';
        ctx.stroke();
      });
    }
  }

  // Crisp inner black perimeter border
  ctx.beginPath();
  ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#090909';
  ctx.stroke();

  ctx.restore();

  // 3. Subtle studio paper/matte sheen (keeps colors vivid while adding physical depth)
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, wheelR, 0, Math.PI * 2);
  ctx.clip();
  const sheenGrad = ctx.createLinearGradient(
    cx - wheelR,
    cy - wheelR,
    cx + wheelR * 0.6,
    cy + wheelR * 0.6
  );
  sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0.07)');
  sheenGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  sheenGrad.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(cx - wheelR, cy - wheelR, wheelR * 2, wheelR * 2);
  ctx.restore();

  // 4. Bold Bauhaus Center Medallion ("SPIN" push button)
  ctx.save();
  ctx.translate(cx, cy);

  // Crisp outer isolation ring
  ctx.beginPath();
  ctx.arc(0, 0, hubR + 4, 0, Math.PI * 2);
  ctx.fillStyle = '#090909';
  ctx.fill();

  const isHoverActive = hubHovered && !isSpinning && segments.length > 0;
  ctx.beginPath();
  ctx.arc(0, 0, hubR, 0, Math.PI * 2);
  ctx.fillStyle = isHoverActive ? '#ff4d2e' : '#0e0e10';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = isHoverActive ? '#ffffff' : '#f4f1ea';
  ctx.stroke();

  // Bold SPIN label
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(size * 0.029)}px "Geist Mono Variable", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isSpinning ? '···' : 'SPIN', 0, 1);
  ctx.restore();

  // 5. High-Contrast Architectural Pointer Assembly at 12 o'clock
  ctx.save();
  const pivotX = cx;
  const pivotY = cy - outerR + 6;

  // Fixed mounting collar
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#090909';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#f4f1ea';
  ctx.stroke();

  // Rotating spring-loaded Bauhaus pointer blade
  ctx.translate(pivotX, pivotY);
  ctx.rotate((physics.flapperAngle * Math.PI) / 180);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  ctx.beginPath();
  ctx.moveTo(0, 38);
  ctx.lineTo(-10, 4);
  ctx.arc(0, 0, 10, Math.PI * 0.88, Math.PI * 0.12, false);
  ctx.closePath();
  ctx.fillStyle = '#ff4d2e';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#090909';
  ctx.stroke();

  // Crisp chalk center pin
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = '#f4f1ea';
  ctx.fill();
  ctx.restore();
}

const PhysicsWheelCanvas = forwardRef<PhysicsWheelHandle, PhysicsWheelCanvasProps>(
  function PhysicsWheelCanvas(
    { segments, theme, mood = 'noir', isSpinning, onSpinStart, onPegCross, onTelemetry, onSpinComplete },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const physicsRef = useRef<WheelPhysicsState>(createInitialPhysics(0, segments));
    const spinningRef = useRef(false);
    const draggingRef = useRef(false);
    const hubHoveredRef = useRef(false);
    const pointerDownInHubRef = useRef(false);
    const lastPointerAngleRef = useRef(0);
    const dragVelocityRef = useRef(0);
    const lastDragTimeRef = useRef(0);
    const rafRef = useRef<number | null>(null);
    const lastFrameRef = useRef<number>(0);

    const segmentsRef = useRef(segments);
    const themeRef = useRef(theme);
    const moodRef = useRef(mood);
    const onPegCrossRef = useRef(onPegCross);
    const onTelemetryRef = useRef(onTelemetry);
    const onSpinCompleteRef = useRef(onSpinComplete);
    const onSpinStartRef = useRef(onSpinStart);

    useEffect(() => {
      segmentsRef.current = segments;
      themeRef.current = theme;
      moodRef.current = mood;
      onPegCrossRef.current = onPegCross;
      onTelemetryRef.current = onTelemetry;
      onSpinCompleteRef.current = onSpinComplete;
      onSpinStartRef.current = onSpinStart;
    });

    const isInsideHub = (clientX: number, clientY: number): boolean => {
      const canvas = canvasRef.current;
      if (!canvas) return false;
      const rect = canvas.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dist = Math.hypot(clientX - cx, clientY - cy);
      return dist <= rect.width * 0.12;
    };

    const renderFrame = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const rect = canvas.getBoundingClientRect();
      const size = Math.max(240, Math.round(rect.width || 480));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetPx = Math.round(size * dpr);

      if (canvas.width !== targetPx || canvas.height !== targetPx) {
        canvas.width = targetPx;
        canvas.height = targetPx;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawWheel(
        ctx,
        size,
        segmentsRef.current,
        physicsRef.current,
        themeRef.current,
        moodRef.current,
        hubHoveredRef.current,
        spinningRef.current
      );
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
          renderFrame();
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

    const launchRandomSpin = useCallback(() => {
      const velocity = 1100 + secureRandomFloat() * 620;
      launchWithVelocity(velocity);
    }, [launchWithVelocity]);

    useImperativeHandle(
      ref,
      () => ({
        launchSpin: launchRandomSpin,
      }),
      [launchRandomSpin]
    );

    useEffect(() => {
      renderFrame();
      const seg = getSegmentAtRotation(physicsRef.current.angle, segments);
      onTelemetryRef.current?.(0, seg?.name ?? '—');
    }, [segments, theme, mood, renderFrame]);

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

      if (isInsideHub(e.clientX, e.clientY)) {
        pointerDownInHubRef.current = true;
        return;
      }

      pointerDownInHubRef.current = false;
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
      const overHub = isInsideHub(e.clientX, e.clientY);
      if (overHub !== hubHoveredRef.current) {
        hubHoveredRef.current = overHub;
        if (!spinningRef.current && !draggingRef.current) {
          renderFrame();
        }
      }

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
      if (pointerDownInHubRef.current) {
        pointerDownInHubRef.current = false;
        if (isInsideHub(e.clientX, e.clientY)) {
          launchRandomSpin();
        }
        return;
      }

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

    const handlePointerLeave = () => {
      if (hubHoveredRef.current) {
        hubHoveredRef.current = false;
        if (!spinningRef.current && !draggingRef.current) {
          renderFrame();
        }
      }
    };

    return (
      <div className="display-wheel-canvas relative w-full max-w-[500px] aspect-square flex items-center justify-center select-none">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Interactive physics lottery wheel with ${segments.length} entries. Click center hub to spin or drag rim to flick-spin.`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          className={`w-full h-full touch-none ${
            segments.length > 0 && !isSpinning ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
          }`}
        />
      </div>
    );
  }
);

export default PhysicsWheelCanvas;
