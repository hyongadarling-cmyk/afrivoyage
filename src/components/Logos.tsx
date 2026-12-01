import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  Logos dessinés à la main (SVG) — un marquage distinct par agence     */
/* ------------------------------------------------------------------ */

type LogoProps = { className?: string; color?: string; initials?: string };

function Frame({
  children,
  className,
  color = "#14201a",
  rounded = "rounded-2xl",
}: {
  children: React.ReactNode;
  className?: string;
  color?: string;
  rounded?: string;
}) {
  return (
    <span
      className={cn("relative grid shrink-0 place-items-center overflow-hidden", rounded, className)}
      style={{ backgroundColor: color }}
    >
      <span
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{ backgroundImage: "radial-gradient(120% 100% at 20% 0%, rgba(255,255,255,.55) 0%, transparent 60%)" }}
      />
      <svg viewBox="0 0 48 48" className="relative h-[74%] w-[74%]" aria-hidden="true">
        {children}
      </svg>
    </span>
  );
}

const ink = "#fffdf9";

export function AgencyLogo({ slug, className, color = "#14201a", initials = "AV" }: LogoProps & { slug: string }) {
  switch (slug) {
    case "general-express":
      return (
        <Frame className={className} color={color}>
          <path d="M8 34h32" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M12 28l12-14 12 14" fill="none" stroke={ink} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
          <path d="M18 28l6-7 6 7" fill="none" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" opacity=".75" />
          <circle cx="24" cy="38" r="2" fill={ink} />
        </Frame>
      );
    case "finex-voyages":
      return (
        <Frame className={className} color={color}>
          <circle cx="24" cy="24" r="15" fill="none" stroke={ink} strokeWidth="2.2" opacity=".55" />
          <path d="M9 30c6-8 10 4 15-4s9 4 15-4" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M24 9v6" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M20 13l4-4 4 4" fill="none" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
        </Frame>
      );
    case "aurore-premium":
      return (
        <Frame className={className} color={color}>
          <circle cx="24" cy="26" r="7" fill={ink} />
          {Array.from({ length: 8 }).map((_, index) => {
            const angle = (index * Math.PI) / 4;
            const x1 = 24 + Math.cos(angle) * 11;
            const y1 = 26 + Math.sin(angle) * 11;
            const x2 = 24 + Math.cos(angle) * 16;
            const y2 = 26 + Math.sin(angle) * 16;
            return <path key={index} d={`M${x1} ${y1}L${x2} ${y2}`} stroke={ink} strokeWidth="2.2" strokeLinecap="round" opacity=".85" />;
          })}
          <path d="M16 12l4 4 4-6 4 6 4-4" fill="none" stroke={ink} strokeWidth="2" strokeLinejoin="round" opacity=".7" />
        </Frame>
      );
    case "touristique-express":
      return (
        <Frame className={className} color={color}>
          <path d="M24 40V20" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M24 20c-6-6-12-5-14-1 4-1 8 1 14 1z" fill={ink} opacity=".9" />
          <path d="M24 20c6-6 12-5 14-1-4-1-8 1-14 1z" fill={ink} opacity=".9" />
          <path d="M24 17c-2-6 1-10 5-11-2 4-2 8-5 11z" fill={ink} opacity=".75" />
          <circle cx="24" cy="24" r="15" fill="none" stroke={ink} strokeWidth="1.6" opacity=".35" />
        </Frame>
      );
    case "buca-voyages":
      return (
        <Frame className={className} color={color}>
          <path d="M24 8l14 8v16l-14 8-14-8V16z" fill="none" stroke={ink} strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="18" cy="30" r="3" fill={ink} />
          <circle cx="30" cy="30" r="3" fill={ink} />
          <path d="M14 22h20" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
        </Frame>
      );
    case "etoile-du-nord":
      return (
        <Frame className={className} color={color}>
          <path d="M24 8l4.6 10.4L40 20l-8.6 6.6L34 38l-10-6-10 6 2.6-11.4L8 20l11.4-1.6z" fill={ink} />
          <path d="M8 40h32" stroke={ink} strokeWidth="2" strokeLinecap="round" opacity=".6" />
        </Frame>
      );
    default:
      return (
        <Frame className={className} color={color}>
          <text
            x="24"
            y="30"
            textAnchor="middle"
            fontFamily="Sora, sans-serif"
            fontSize="16"
            fontWeight="800"
            fill={ink}
          >
            {initials}
          </text>
        </Frame>
      );
  }
}

export function PartnerLogo({
  kind,
  className,
  color = "#116530",
}: {
  kind: string;
  className?: string;
  color?: string;
}) {
  if (kind === "hotel") {
    return (
      <Frame className={className} color={color} rounded="rounded-xl">
        <path d="M12 40V16l12-7 12 7v24" fill="none" stroke={ink} strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M18 40v-8h5v8M27 20h4v4h-4z" fill="none" stroke={ink} strokeWidth="2" strokeLinejoin="round" />
        <circle cx="24" cy="24" r="2" fill={ink} />
      </Frame>
    );
  }
  if (kind === "restaurant") {
    return (
      <Frame className={className} color={color} rounded="rounded-xl">
        <path d="M17 9v12a3 3 0 0 0 6 0V9M20 21v18" fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M31 9c-2 3-3 6-3 9 0 2.6 1.3 4 3 4.4V39" fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
      </Frame>
    );
  }
  return (
    <Frame className={className} color={color} rounded="rounded-xl">
      <path d="M9 18h30v5a3 3 0 0 0 0 6v5H9v-5a3 3 0 0 0 0-6z" fill="none" stroke={ink} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M20 18v20" stroke={ink} strokeWidth="2" strokeDasharray="3 3" />
    </Frame>
  );
}

export function ProviderMark({ provider, className }: { provider: string; className?: string }) {
  const common = { viewBox: "0 0 24 24", className: cn("h-5 w-5", className), "aria-hidden": true as const };
  if (provider === "google") {
    return (
      <svg {...common}>
        <path fill="#4285F4" d="M23 12.2c0-.8-.1-1.6-.2-2.3H12v4.5h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.6z" />
        <path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3A11.5 11.5 0 0 0 12 23.5z" />
        <path fill="#FBBC05" d="M5.6 14.2a6.9 6.9 0 0 1 0-4.4v-3H1.8a11.5 11.5 0 0 0 0 10.4l3.8-3z" />
        <path fill="#EA4335" d="M12 4.6c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3C6.5 7.1 9 4.6 12 4.6z" />
      </svg>
    );
  }
  if (provider === "apple") {
    return (
      <svg {...common} fill="currentColor">
        <path d="M16.4 12.7c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.9-1.5-.1-2.8.8-3.6.8-.7 0-1.9-.8-3.1-.8-1.6 0-3.1.9-3.9 2.4-1.7 2.9-.4 7.2 1.2 9.5.8 1.1 1.7 2.4 3 2.4 1.2 0 1.6-.8 3.1-.8s1.8.8 3.1.7c1.3 0 2.1-1.1 2.9-2.3.9-1.3 1.3-2.6 1.3-2.7-.1 0-2.6-1-2.6-3.8zM14 5.9c.7-.8 1.1-1.9 1-3-.9 0-2.1.6-2.8 1.4-.6.7-1.1 1.8-1 2.9 1 0 2.1-.5 2.8-1.3z" />
      </svg>
    );
  }
  if (provider === "facebook") {
    return (
      <svg {...common} fill="#1877F2">
        <path d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.6 4.5-4.6 1.3 0 2.6.2 2.6.2v2.9h-1.5c-1.5 0-1.9.9-1.9 1.8V12h3.3l-.5 3.5h-2.8v8.4A12 12 0 0 0 24 12z" />
      </svg>
    );
  }
  return (
    <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <rect x="7" y="2.5" width="10" height="19" rx="2.4" />
      <path d="M11 18.6h2" />
    </svg>
  );
}
