export default function Logo({ size = 36, showText = true, className = '' }) {
  // Professional mark: shield-like rounded square with magnifier + person silhouette
  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'center', gap: showText ? '0.65rem' : 0 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <defs>
          <linearGradient id="logo-grad" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#4F46E5" />
            <stop offset="1" stopColor="#06B6D4" />
          </linearGradient>
          <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="10" floodColor="#0b1220" floodOpacity="0.25" />
          </filter>
        </defs>

        <rect x="4" y="4" width="56" height="56" rx="12" fill="url(#logo-grad)" filter="url(#soft)" />

        {/* magnifier lens */}
        <g transform="translate(12,12)">
          <circle cx="18" cy="18" r="10" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
          <path d="M28 28 L36 36" stroke="rgba(255,255,255,0.88)" strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* person silhouette inside lens */}
        <g transform="translate(12,12)">
          <circle cx="18" cy="16" r="3.6" fill="white" opacity="0.95" />
          <path d="M13 28c1.8-4 8-4 10 0" fill="white" opacity="0.95" />
        </g>
      </svg>

      {showText && (
        <span style={{ fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)', display: 'inline-flex', alignItems: 'baseline', gap: 6 }}>
          <span style={{ fontSize: 18 }}>Recruit</span>
          <span style={{ color: 'var(--accent)', fontSize: 16 }}>AI</span>
        </span>
      )}
    </span>
  );
}