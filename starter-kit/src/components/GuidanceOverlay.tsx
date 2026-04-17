"use client";

import React, { useRef, useEffect, useCallback, useState } from "react";

// ── Types ─────────────────────────────────────────────────────────────────────

type QualityState = "checking" | "unstable" | "almost" | "stable";

const BADGE: Record<QualityState, { color: string; label: string; bg: string }> = {
  checking: { color: "#6b7280", label: "Initializing…",              bg: "rgba(107,114,128,0.15)" },
  unstable: { color: "#ef4444", label: "Hold still",                 bg: "rgba(239,68,68,0.15)"   },
  almost:   { color: "#f59e0b", label: "Almost there…",              bg: "rgba(245,158,11,0.15)"  },
  stable:   { color: "#22c55e", label: "Ready — tap to capture",     bg: "rgba(34,197,94,0.15)"   },
};

const ELLIPSES = [
  { cx: 150, cy: 185, rx: 100, ry: 132 }, // Front View
  { cx: 150, cy: 185, rx: 100, ry: 132 }, // Left View
  { cx: 150, cy: 185, rx: 100, ry: 132 }, // Right View
  { cx: 150, cy: 185, rx: 100, ry: 132 }, // Upper Teeth
  { cx: 150, cy: 185, rx: 100, ry: 132 }, // Lower Teeth
];

function ellipsePerimeter(rx: number, ry: number) {
  const h = Math.pow((rx - ry) / (rx + ry), 2);
  return Math.PI * (rx + ry) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface GuidanceOverlayProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  currentStep: number;
  onQualityChange?: (q: QualityState) => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function GuidanceOverlay({ videoRef, currentStep, onQualityChange }: GuidanceOverlayProps) {
  const [quality, setQuality] = useState<QualityState>("checking");

  const analysisCanvas = useRef<HTMLCanvasElement | null>(null);
  const prevFrame      = useRef<Uint8ClampedArray | null>(null);
  const deltaHist      = useRef<number[]>([]);
  const lastQRef       = useRef<QualityState>("checking");
  const rafId          = useRef<number>(0);

  // ── Motion analysis (~10 fps via rAF) ──────────────────────────────────────
  const analyzeMotion = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;

    if (!analysisCanvas.current) {
      analysisCanvas.current = document.createElement("canvas");
      analysisCanvas.current.width  = 64;
      analysisCanvas.current.height = 64;
    }
    const ctx = analysisCanvas.current.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, 64, 64);
    const { data } = ctx.getImageData(0, 0, 64, 64);

    if (prevFrame.current) {
      let total = 0;
      for (let i = 0; i < data.length; i += 4) {
        total += Math.abs(data[i] - prevFrame.current[i]);
      }
      deltaHist.current.push(total / (64 * 64));
      if (deltaHist.current.length > 20) deltaHist.current.shift();

      const smoothed = deltaHist.current.reduce((a, b) => a + b, 0) / deltaHist.current.length;
      const next: QualityState =
        smoothed < 2.7 ? "stable" : smoothed < 5.5 ? "almost" : "unstable";

      if (next !== lastQRef.current) {
        lastQRef.current = next;
        setQuality(next);
        onQualityChange?.(next);
      }
    }
    prevFrame.current = new Uint8ClampedArray(data);
  }, [videoRef, onQualityChange]);

  useEffect(() => {
    let last = 0;
    const loop = (ts: number) => {
      rafId.current = requestAnimationFrame(loop);
      if (ts - last > 90) { analyzeMotion(); last = ts; }
    };
    rafId.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId.current);
  }, [analyzeMotion]);

  // ── Reset on step change ───────────────────────────────────────────────────
  useEffect(() => {
    lastQRef.current = "checking";
    setQuality("checking");
    prevFrame.current = null;
    deltaHist.current = [];
  }, [currentStep]);

  const cfg      = BADGE[quality];
  const ellipse  = ELLIPSES[currentStep] ?? ELLIPSES[0];
  const perim    = ellipsePerimeter(ellipse.rx, ellipse.ry);
  const isStable = quality === "stable";

  return (
    <div className="absolute inset-0 pointer-events-none">

      {/* Quality badge */}
      <div
        className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium backdrop-blur-sm border"
        style={{
          borderColor:     cfg.color,
          color:           cfg.color,
          backgroundColor: cfg.bg,
          transition: "border-color 0.35s ease, color 0.35s ease, background-color 0.35s ease",
        }}
      >
        <span
          className="inline-block w-2 h-2 rounded-full shrink-0"
          style={{
            backgroundColor: cfg.color,
            animation: isStable ? "guidance-ping 1.2s ease-out infinite" : "none",
            transition: "background-color 0.35s ease",
          }}
        />
        {cfg.label}
      </div>

      {/* SVG guide ring + vignette */}
      <svg
        width="100%" height="100%"
        viewBox="0 0 300 400"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <defs>
          <mask id="guidance-cutout">
            <rect width="300" height="400" fill="white" />
            <ellipse cx={ellipse.cx} cy={ellipse.cy} rx={ellipse.rx} ry={ellipse.ry} fill="black" />
          </mask>
          <filter id="guidance-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect width="300" height="400" fill="rgba(0,0,0,0.45)" mask="url(#guidance-cutout)" />

        <ellipse
          cx={ellipse.cx} cy={ellipse.cy}
          rx={ellipse.rx} ry={ellipse.ry}
          fill="none"
          stroke={cfg.color}
          strokeWidth="2.5"
          filter="url(#guidance-glow)"
          strokeDasharray={isStable ? `${perim}` : "8 6"}
          style={{ transition: "stroke 0.35s ease, stroke-dasharray 0.35s ease" }}
        />

        {[
          [ellipse.cx,                   ellipse.cy - ellipse.ry - 14, ellipse.cx,                   ellipse.cy - ellipse.ry - 2 ],
          [ellipse.cx,                   ellipse.cy + ellipse.ry + 2,  ellipse.cx,                   ellipse.cy + ellipse.ry + 14],
          [ellipse.cx - ellipse.rx - 14, ellipse.cy,                   ellipse.cx - ellipse.rx - 2,  ellipse.cy                  ],
          [ellipse.cx + ellipse.rx + 2,  ellipse.cy,                   ellipse.cx + ellipse.rx + 14, ellipse.cy                  ],
        ].map(([x1, y1, x2, y2], i) => (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
            stroke={cfg.color} strokeWidth="1.5" strokeLinecap="round" opacity="0.7"
            style={{ transition: "stroke 0.35s ease" }}
          />
        ))}
      </svg>

      <style>{`
        @keyframes guidance-ping {
          0%   { box-shadow: 0 0 0 0   #22c55e99; }
          70%  { box-shadow: 0 0 0 6px #22c55e00; }
          100% { box-shadow: 0 0 0 0   #22c55e00; }
        }
      `}</style>
    </div>
  );
}

export type { QualityState };
