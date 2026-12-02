"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  Tilt 3D au survol                                                   */
/* ------------------------------------------------------------------ */

export function Tilt3D({
  children,
  className,
  max = 9,
  glare = true,
}: {
  children: React.ReactNode;
  className?: string;
  max?: number;
  glare?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<React.CSSProperties>({});
  const [glarePos, setGlarePos] = useState({ x: 50, y: 0, opacity: 0 });

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    function onMove(event: MouseEvent) {
      const rect = node!.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      setStyle({
        transform: `perspective(1100px) rotateX(${(0.5 - py) * max * 2}deg) rotateY(${(px - 0.5) * max * 2}deg) translateZ(0)`,
      });
      setGlarePos({ x: px * 100, y: py * 100, opacity: 0.22 });
    }
    function onLeave() {
      setStyle({ transform: "perspective(1100px) rotateX(0deg) rotateY(0deg)" });
      setGlarePos((g) => ({ ...g, opacity: 0 }));
    }
    node.addEventListener("mousemove", onMove);
    node.addEventListener("mouseleave", onLeave);
    return () => {
      node.removeEventListener("mousemove", onMove);
      node.removeEventListener("mouseleave", onLeave);
    };
  }, [max]);

  return (
    <div ref={ref} className={cn("relative transition-transform duration-300 ease-out", className)} style={style}>
      {children}
      {glare && (
        <span
          className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
          style={{
            opacity: glarePos.opacity,
            background: `radial-gradient(320px circle at ${glarePos.x}% ${glarePos.y}%, rgba(255,255,255,.85), transparent 65%)`,
          }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Carrousel 3D de logos (anneau rotatif)                              */
/* ------------------------------------------------------------------ */

export type CarouselItem = {
  key: string;
  label: string;
  sub: string;
  href: string;
  node: React.ReactNode;
};

export function LogoCarousel3D({ items, radius = 300 }: { items: CarouselItem[]; radius?: number }) {
  const router = useRouter();
  const [angle, setAngle] = useState(0);
  const [paused, setPaused] = useState(false);
  const step = 360 / Math.max(1, items.length);

  useEffect(() => {
    if (paused) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const id = window.setInterval(() => setAngle((a) => a - 0.22), 32);
    return () => window.clearInterval(id);
  }, [paused]);

  return (
    <div
      className="relative select-none"
      style={{ perspective: "1400px" }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className="relative mx-auto h-[240px] w-full max-w-[820px]"
        style={{ transformStyle: "preserve-3d" }}
      >
        <div
          className="absolute inset-0"
          style={{ transform: `rotateX(-8deg) rotateY(${angle}deg)`, transformStyle: "preserve-3d", transition: "transform .12s linear" }}
        >
          {items.map((item, index) => (
            <button
              key={item.key}
              type="button"
              onClick={() => router.push(item.href)}
              className="group absolute left-1/2 top-1/2 w-[190px] -translate-x-1/2 -translate-y-1/2 cursor-pointer"
              style={{ transform: `rotateY(${index * step}deg) translateZ(${radius}px)` }}
            >
              <span className="flex flex-col items-center gap-2 rounded-[22px] border border-ink/10 bg-paper/95 px-4 py-4 shadow-[0_26px_50px_-30px_rgba(20,32,26,.8)] backdrop-blur transition group-hover:border-orange/50">
                {item.node}
                <span className="text-center font-display text-xs font-extrabold leading-tight text-ink">{item.label}</span>
                <span className="text-center text-[10px] font-semibold uppercase tracking-wide text-ink-soft">{item.sub}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto h-16 w-[70%] rounded-[50%] bg-ink/12 blur-2xl" />

      <div className="mt-2 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setAngle((a) => a + step)}
          className="grid h-9 w-9 place-items-center rounded-full border border-ink/15 bg-paper text-ink-soft transition hover:border-orange hover:text-orange"
          aria-label="Logo précédent"
        >
          ‹
        </button>
        <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">
          {paused ? "anneau arrêté · cliquez pour ouvrir" : "anneau en rotation"}
        </span>
        <button
          type="button"
          onClick={() => setAngle((a) => a - step)}
          className="grid h-9 w-9 place-items-center rounded-full border border-ink/15 bg-paper text-ink-soft transition hover:border-orange hover:text-orange"
          aria-label="Logo suivant"
        >
          ›
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Dessin réel du bus — vue de profil                                  */
/* ------------------------------------------------------------------ */

export function BusSideView({
  color = "#FF6E00",
  plate = "CE 4821 B",
  sign = "DOUALA → YAOUNDÉ",
  className,
}: {
  color?: string;
  plate?: string;
  sign?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 660 230" className={cn("w-full", className)} role="img" aria-label={`Autocar ${sign}, plaque ${plate}`}>
      <defs>
        <linearGradient id="busBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#f2ede4" />
          <stop offset="100%" stopColor="#d9d2c5" />
        </linearGradient>
        <linearGradient id="busGlass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#26333a" />
          <stop offset="45%" stopColor="#4d6470" />
          <stop offset="100%" stopColor="#1b262c" />
        </linearGradient>
        <linearGradient id="busShadow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(20,32,26,.35)" />
          <stop offset="100%" stopColor="rgba(20,32,26,0)" />
        </linearGradient>
      </defs>

      <ellipse cx="330" cy="205" rx="300" ry="16" fill="url(#busShadow)" />

      {/* caisse */}
      <path
        d="M40 168V92c0-26 18-44 44-46l330-14c60-2 120 4 168 20 26 9 40 22 42 40l6 60c1 14-8 24-22 24H62c-12 0-22-4-22-8z"
        fill="url(#busBody)"
        stroke="#14201a"
        strokeWidth="3"
      />
      {/* bande livrée */}
      <path d="M46 150h572v16H46z" fill={color} opacity=".92" />
      <path d="M46 138h572v6H46z" fill="#14201a" opacity=".18" />

      {/* baie vitrée avant */}
      <path d="M556 74c18 6 30 14 34 26l8 34h-46V74z" fill="url(#busGlass)" stroke="#14201a" strokeWidth="2.4" />
      {/* vitres passagers */}
      {[70, 156, 242, 328, 414, 496].map((x, index) => (
        <g key={x}>
          <rect x={x} y={62} width={index === 5 ? 62 : 74} height={52} rx="9" fill="url(#busGlass)" stroke="#14201a" strokeWidth="2.4" />
          <path d={`M${x + 8} 108l${index === 5 ? 40 : 52} -40`} stroke="rgba(255,255,255,.28)" strokeWidth="7" strokeLinecap="round" />
        </g>
      ))}

      {/* girouette */}
      <rect x="392" y="34" width="196" height="24" rx="7" fill="#14201a" />
      <text x="490" y="51" textAnchor="middle" fontFamily="Nunito, sans-serif" fontSize="13" fontWeight="700" fill="#FFD9A8">
        {sign}
      </text>

      {/* clim de toit */}
      <rect x="150" y="26" width="200" height="14" rx="6" fill="#cfc7b8" stroke="#14201a" strokeWidth="2" />

      {/* porte */}
      <rect x="586" y="80" width="34" height="82" rx="6" fill="#e7e0d3" stroke="#14201a" strokeWidth="2.4" />
      <path d="M603 82v78" stroke="#14201a" strokeWidth="2" strokeDasharray="5 5" />

      {/* phare + rétro */}
      <circle cx="628" cy="146" r="9" fill="#FFD9A8" stroke="#14201a" strokeWidth="2.2" />
      <path d="M636 96l18-10v14l-16 6z" fill="#14201a" />

      {/* roues */}
      {[140, 470].map((x) => (
        <g key={x}>
          <circle cx={x} cy="176" r="30" fill="#1b262c" stroke="#14201a" strokeWidth="3" />
          <circle cx={x} cy="176" r="14" fill="#cfc7b8" stroke="#14201a" strokeWidth="2.4" />
          <circle cx={x} cy="176" r="4" fill="#14201a" />
        </g>
      ))}

      {/* soutes */}
      <rect x="196" y="150" width="120" height="26" rx="6" fill="#e7e0d3" stroke="#14201a" strokeWidth="2" />
      <text x="256" y="168" textAnchor="middle" fontFamily="Nunito, sans-serif" fontSize="11" fontWeight="800" fill="#3c4b43">
        SOUTES 30 kg
      </text>

      {/* plaque */}
      <rect x="352" y="152" width="112" height="22" rx="5" fill="#fffdf9" stroke="#14201a" strokeWidth="2.2" />
      <text x="408" y="168" textAnchor="middle" fontFamily="monospace" fontSize="13" fontWeight="700" fill="#14201a">
        {plate}
      </text>

      {/* route animée */}
      <path d="M0 214h660" stroke="rgba(20,32,26,.25)" strokeWidth="3" strokeDasharray="26 22" className="[animation:var(--animate-dash)]" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Plan de sièges 3D (dessin technique + perspective)                  */
/* ------------------------------------------------------------------ */

export type Seat3D = {
  label: string;
  row: number;
  col: number;
  zone: string;
  premium: boolean;
  side: string;
  status: string;
};

export function BusPlan3D({
  seats,
  columns,
  selected,
  onToggle,
  color = "#FF6E00",
  plate = "CE 0000 A",
  zoneFilter = null,
}: {
  seats: Seat3D[];
  columns: number;
  selected: string[];
  onToggle: (label: string) => void;
  color?: string;
  plate?: string;
  zoneFilter?: string | null;
}) {
  const [tilt, setTilt] = useState(true);
  const rows = Math.max(...seats.map((s) => s.row), 1);
  const seatW = 52;
  const seatH = 44;
  const gap = 10;
  const aisle = columns === 4 ? 34 : 22;
  const rowWidth = columns * seatW + (columns - 1) * gap + (columns === 4 ? aisle : 0);
  const bodyW = rowWidth + 68;
  const bodyH = rows * (seatH + gap) + 200;
  const startX = (bodyW - rowWidth) / 2;
  const startY = 132;

  const fillFor = (seat: Seat3D) => {
    if (selected.includes(seat.label)) return color;
    if (seat.status !== "free") return "#D9432F";
    if (seat.premium) return "#F2A93B";
    return "#116530";
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">
          Dessin du bus · plan technique {columns === 4 ? "2+2" : "2+1"}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTilt(true)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition",
              tilt ? "border-ink bg-ink text-paper" : "border-ink/15 bg-paper text-ink-soft hover:border-ink/40",
            )}
          >
            Vue 3D
          </button>
          <button
            type="button"
            onClick={() => setTilt(false)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition",
              !tilt ? "border-ink bg-ink text-paper" : "border-ink/15 bg-paper text-ink-soft hover:border-ink/40",
            )}
          >
            Vue plane
          </button>
        </div>
      </div>

      <div style={{ perspective: "1500px" }} className="overflow-x-auto thin-scroll">
        <div
          className="mx-auto w-fit transition-transform duration-700 ease-out"
          style={{
            transform: tilt ? "rotateX(52deg) rotateZ(0deg) scale(.92)" : "rotateX(0deg) scale(1)",
            transformStyle: "preserve-3d",
          }}
        >
          <svg
            width={bodyW}
            height={bodyH}
            viewBox={`0 0 ${bodyW} ${bodyH}`}
            className="overflow-visible"
            style={{ filter: tilt ? "drop-shadow(0 40px 34px rgba(20,32,26,.35))" : "none" }}
          >
            <defs>
              <linearGradient id="planBody" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#fffdf9" />
                <stop offset="50%" stopColor="#f6f1e8" />
                <stop offset="100%" stopColor="#eae3d6" />
              </linearGradient>
              <linearGradient id="planGlass" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#5c7480" />
                <stop offset="100%" stopColor="#26333a" />
              </linearGradient>
            </defs>

            {/* roues */}
            {[startY + 40, bodyH - 120].map((y, index) => (
              <g key={index}>
                <rect x={2} y={y} width={20} height={54} rx="9" fill="#1b262c" />
                <rect x={bodyW - 22} y={y} width={20} height={54} rx="9" fill="#1b262c" />
              </g>
            ))}

            {/* caisse */}
            <path
              d={`M34 26 Q34 8 58 8 H${bodyW - 58} Q${bodyW - 34} 8 ${bodyW - 34} 26 V${bodyH - 46} Q${bodyW - 34} ${bodyH - 12} ${bodyW - 68} ${bodyH - 12} H68 Q34 ${bodyH - 12} 34 ${bodyH - 46} Z`}
              fill="url(#planBody)"
              stroke="#14201a"
              strokeWidth="3.4"
            />
            {/* bande de livrée */}
            <rect x="34" y="60" width={bodyW - 68} height="7" fill={color} opacity=".85" />
            <rect x="34" y={bodyH - 74} width={bodyW - 68} height="7" fill={color} opacity=".85" />

            {/* pare-brise */}
            <path d={`M48 34 Q48 18 70 18 H${bodyW - 70} Q${bodyW - 48} 18 ${bodyW - 48} 34 V52 H48 Z`} fill="url(#planGlass)" opacity=".9" />

            {/* poste de conduite */}
            <g>
              <rect x={startX - 4} y={72} width={seatW} height={seatH} rx="10" fill="#14201a" opacity=".82" />
              <text x={startX + seatW / 2 - 4} y={99} textAnchor="middle" fontFamily="Nunito" fontSize="11" fontWeight="800" fill="#F7F3EC">
                CHAUFFEUR
              </text>
              <circle cx={startX + rowWidth - 6} cy={94} r="17" fill="none" stroke="#14201a" strokeWidth="4" />
              <circle cx={startX + rowWidth - 6} cy={94} r="4" fill="#14201a" />
            </g>

            {/* porte */}
            <g>
              <rect x={bodyW - 56} y={70} width={22} height={bodyH - 150} rx="8" fill="#e7e0d3" stroke="#14201a" strokeWidth="2.2" />
              <path d={`M${bodyW - 45} 76 V${bodyH - 86}`} stroke="#14201a" strokeWidth="2" strokeDasharray="6 6" />
              <text x={bodyW - 45} y={bodyH - 92} textAnchor="middle" fontFamily="Nunito" fontSize="9" fontWeight="800" fill="#3c4b43">
                PORTE
              </text>
            </g>

            {/* sièges */}
            {seats.map((seat) => {
              const rowIndex = seat.row - 1;
              const y = startY + rowIndex * (seatH + gap);
              const colIndex = seat.col - 1;
              const x = startX + colIndex * (seatW + gap) + (columns === 4 && colIndex >= 2 ? aisle : 0);
              const isSelected = selected.includes(seat.label);
              const free = seat.status === "free";
              return (
                <g
                  key={seat.label}
                  onClick={() => free && onToggle(seat.label)}
                  style={{ cursor: free ? "pointer" : "not-allowed" }}
                  transform={isSelected ? "translate(0,-6)" : undefined}
                  opacity={zoneFilter && zoneFilter !== seat.zone ? 0.16 : 1}
                >
                  <rect
                    x={x}
                    y={y}
                    width={seatW}
                    height={seatH}
                    rx="11"
                    fill={fillFor(seat)}
                    fillOpacity={free || isSelected ? (isSelected ? 1 : 0.22) : 0.72}
                    stroke={fillFor(seat)}
                    strokeWidth={isSelected ? 3.4 : 2}
                  />
                  <rect x={x + 7} y={y + 5} width={seatW - 14} height={9} rx="4" fill={fillFor(seat)} fillOpacity={free ? 0.5 : 0.9} />
                  <text
                    x={x + seatW / 2}
                    y={y + 33}
                    textAnchor="middle"
                    fontFamily="Nunito, sans-serif"
                    fontSize="12"
                    fontWeight="800"
                    fill={isSelected || !free ? "#fffdf9" : "#14201a"}
                  >
                    {seat.label}
                  </text>
                </g>
              );
            })}

            {/* soutes arrière */}
            <g>
              <rect x={startX} y={bodyH - 62} width={rowWidth} height={30} rx="9" fill="#e7e0d3" stroke="#14201a" strokeWidth="2.2" />
              <text x={startX + rowWidth / 2} y={bodyH - 42} textAnchor="middle" fontFamily="Nunito" fontSize="11" fontWeight="800" fill="#3c4b43">
                SOUTES À BAGAGES
              </text>
              <text x={bodyW / 2} y={bodyH + 4} textAnchor="middle" fontFamily="monospace" fontSize="12" fontWeight="700" fill="#3c4b43">
                {plate}
              </text>
            </g>
          </svg>
        </div>
      </div>

      <p className="mt-3 text-center text-[11px] font-semibold text-ink-soft">
        {tilt ? "Vue 3D : cliquez sur un siège pour le sélectionner. Basculez en vue plane pour plus de précision." : "Vue plane : sélection au clic, les sièges pris sont rouges."}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Carte de destination 3D (couverture en relief)                      */
/* ------------------------------------------------------------------ */

export function Depth3DCard({
  image,
  title,
  subtitle,
  href,
  badge,
}: {
  image: string;
  title: string;
  subtitle: string;
  href: string;
  badge?: string;
}) {
  return (
    <Tilt3D className="h-full" max={7}>
      <Link href={href} className="group relative block h-full overflow-hidden rounded-[26px] border border-ink/12 bg-ink">
        <img
          src={image}
          alt={title}
          loading="lazy"
          className="h-56 w-full object-cover opacity-90 transition duration-[1.4s] group-hover:scale-110 group-hover:opacity-100"
        />
        <span className="absolute inset-0 bg-gradient-to-t from-ink via-ink/35 to-transparent" />
        {badge && (
          <span className="absolute left-4 top-4 rounded-full bg-paper/90 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-ink">
            {badge}
          </span>
        )}
        <span className="absolute inset-x-0 bottom-0 p-5">
          <span className="block font-display text-xl font-extrabold text-paper">{title}</span>
          <span className="mt-1 block text-xs text-sand/70">{subtitle}</span>
        </span>
      </Link>
    </Tilt3D>
  );
}
