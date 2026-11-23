import { useEffect, useRef, useState, type CSSProperties } from "react";

/**
 * Fires a one-time rocket-trail particle burst from the sidebar logo
 * on the first page load of each browser session. Uses sessionStorage so
 * it re-launches when the user returns in a new session.
 */
const SESSION_KEY = "rocketledger-launch-fired";

const PARTICLES = 18;

export function LaunchTrail() {
  const [bursts, setBursts] = useState<
    Array<{
      id: number;
      dx: number;
      dy: number;
      delay: number;
      hue: string;
    }>
  >([]);
  const [visible, setVisible] = useState(false);
  const firedRef = useRef(false);

  useEffect(() => {
    if (firedRef.current) return;
    firedRef.current = true;

    let already = false;
    try {
      already = sessionStorage.getItem(SESSION_KEY) === "1";
    } catch {
      already = false;
    }
    if (already) return;

    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // ignore
    }

    const colors = ["var(--color-primary)", "var(--color-info)", "var(--color-chart-2)"];
    const next = Array.from({ length: PARTICLES }, (_, i) => {
      // Spray upward-and-slightly-outward like a rocket exhaust plume
      const spread = (i / PARTICLES) * 120 - 60; // -60deg .. +60deg from vertical
      const dist = 90 + Math.random() * 60;
      const rad = (spread * Math.PI) / 180;
      return {
        id: i,
        dx: Math.sin(rad) * dist,
        dy: -Math.cos(rad) * dist,
        delay: Math.random() * 0.28,
        hue: colors[i % colors.length] ?? "var(--color-primary)",
      };
    });
    setBursts(next);
    setVisible(true);

    const t = setTimeout(() => setVisible(false), 2200);
    return () => clearTimeout(t);
  }, []);

  if (!visible) return null;

  return (
    <div
      className="pointer-events-none absolute right-1 top-1/2 z-50 h-0 w-0 overflow-visible"
      aria-hidden="true"
    >
      {/* Soft expanding glow burst */}
      <span
        className="launch-burst absolute h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background: "radial-gradient(circle, var(--color-primary) 0%, transparent 70%)",
        }}
      />
      {bursts.map((p) => (
        <span
          key={p.id}
          className="trail-particle absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={
            {
              backgroundColor: p.hue,
              boxShadow: `0 0 6px ${p.hue}`,
              animationDelay: `${p.delay}s`,
              "--rl-dx": `${p.dx}px`,
              "--rl-dy": `${p.dy}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
