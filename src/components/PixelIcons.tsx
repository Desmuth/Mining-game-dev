import React from 'react';

export function ForgeCrestSvg({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      {/* Dark shield outline */}
      <path
        d="M5 4h22v12c0 6-11 12-11 12S5 22 5 16V4z"
        fill="#241c24"
        stroke="#f59e0b"
        strokeWidth="2"
      />
      {/* Ember glow behind anvil */}
      <circle cx="16" cy="14" r="7" fill="#ea580c" opacity="0.28" />
      {/* Pixel Anvil */}
      <path
        d="M8 12h16v3h-3v2h-3v3h3v2H11v-2h3v-3h-3v-2H8v-3z"
        fill="#cbd5e1"
        stroke="#0f0c12"
        strokeWidth="1"
      />
      {/* Crossed Hammer */}
      <path d="M13 6h6v3h-2v4h-2V9h-2V6z" fill="#fbbf24" stroke="#0f0c12" strokeWidth="1" />
    </svg>
  );
}

export function SwordIcon({
  color = '#cbd5e1',
  accent = '#f8fafc',
  className = 'w-6 h-6',
}: {
  color?: string;
  accent?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {/* Tapered blade with sharp point, crossguard & grip */}
      <path
        d="M21 3l-4.5 1.2L9 11.7l-1.8-1.8-1.6 1.6 1.9 1.9-3.5 3.5 2.1 2.1 3.5-3.5 1.9 1.9 1.6-1.6-1.8-1.8 7.5-7.5L21 3z"
        fill={color}
        stroke="#120d10"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Metallic edge bevel up to the sharp point */}
      <path d="M19.8 4.2L10.5 13.5" stroke={accent} strokeWidth="1.4" strokeLinecap="round" />
      {/* Glint star near blade point */}
      <path d="M17.5 3.5v3M16 5h3" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function GreatAxeIcon({
  color = '#cbd5e1',
  accent = '#f8fafc',
  className = 'w-6 h-6',
}: {
  color?: string;
  accent?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {/* Wood haft & pommel */}
      <path d="M12 22.2V5.6" stroke="#120d10" strokeWidth="4.1" strokeLinecap="round" />
      <path d="M12 22.2V5.6" stroke="#78350f" strokeWidth="2.3" strokeLinecap="round" />
      <path d="M12 21.5v-3.5" stroke="#a16207" strokeWidth="2.3" strokeLinecap="round" />
      <rect x="10.2" y="21" width="3.6" height="1.8" rx="0.6" fill="#27272a" stroke="#120d10" strokeWidth="0.9" />
      {/* Top spear spike finial */}
      <path d="M12 1.2L13.8 5.8H10.2L12 1.2z" fill={color} stroke="#120d10" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M12 2.2L12.7 5.2H11.3L12 2.2z" fill={accent} />
      {/* Left curved crescent blade */}
      <path
        d="M10.4 7.4C7.8 6.8 5.3 5.2 3.3 3.4C1.7 5.8 1.7 11.4 3.3 13.8C5.3 12 7.8 10.4 10.4 9.8V7.4z"
        fill={color}
        stroke="#120d10"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      {/* Right curved crescent blade */}
      <path
        d="M13.6 7.4C16.2 6.8 18.7 5.2 20.7 3.4C22.3 5.8 22.3 11.4 20.7 13.8C18.7 12 16.2 10.4 13.6 9.8V7.4z"
        fill={color}
        stroke="#120d10"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      {/* Sharpened edge bevel highlights */}
      <path d="M3.7 4.4C2.4 6.6 2.4 10.6 3.7 12.8" stroke={accent} strokeWidth="1.25" strokeLinecap="round" fill="none" />
      <path d="M20.3 4.4C21.6 6.6 21.6 10.6 20.3 12.8" stroke={accent} strokeWidth="1.25" strokeLinecap="round" fill="none" />
      {/* Central forged iron collar & rivets */}
      <rect x="9.7" y="6.6" width="4.6" height="4" rx="0.7" fill="#3f3f46" stroke="#120d10" strokeWidth="1.15" />
      <circle cx="12" cy="8.6" r="0.9" fill={accent} />
      {/* Metallic glint */}
      <path d="M5.4 4.2v2.2M4.3 5.3h2.2" stroke="#ffffff" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export function KatanaIcon({
  color = '#cbd5e1',
  accent = '#f8fafc',
  className = 'w-6 h-6',
}: {
  color?: string;
  accent?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M21.2 2.8c-4.5 1.6-9 5.5-12.6 10.6L6.9 11.7l-1.5 1.5 1.7 1.7L3 19l2 2 4.1-4.1 1.7 1.7 1.5-1.5-1.7-1.7C15.7 11.8 19.6 7.3 21.2 2.8z"
        fill={color}
        stroke="#120d10"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M19.8 4.2c-3.8 1.8-7.4 5-10.3 9" stroke={accent} strokeWidth="1.3" strokeLinecap="round" fill="none" />
      <path d="M7 11.8l5.2 5.2" stroke="#fbbf24" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function DaggerIcon({
  color = '#cbd5e1',
  accent = '#f8fafc',
  className = 'w-6 h-6',
}: {
  color?: string;
  accent?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M18.2 5.8l-3.6.9-4.5 4.5-1.8-1.8-1.5 1.5 1.8 1.8-3 3 2.4 2.4 3-3 1.8 1.8 1.5-1.5-1.8-1.8 4.5-4.5.9-3.6z"
        fill={color}
        stroke="#120d10"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M17.2 6.8l-5.6 5.6" stroke={accent} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M16 6.2v2.4M14.8 7.4h2.4" stroke="#ffffff" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
}

export function WeaponIcon({
  weaponType = 'sword',
  color = '#cbd5e1',
  accent = '#f8fafc',
  className = 'w-6 h-6',
}: {
  weaponType?: 'sword' | 'greataxe' | 'katana' | 'dagger' | 'master';
  color?: string;
  accent?: string;
  className?: string;
}) {
  if (weaponType === 'greataxe') {
    return <GreatAxeIcon color={color} accent={accent} className={className} />;
  }
  if (weaponType === 'katana') {
    return <KatanaIcon color={color} accent={accent} className={className} />;
  }
  if (weaponType === 'dagger') {
    return <DaggerIcon color={color} accent={accent} className={className} />;
  }
  if (weaponType === 'master') {
    return <SwordIcon color="#facc15" accent="#fef9c3" className={className} />;
  }
  return <SwordIcon color={color} accent={accent} className={className} />;
}

export function PickaxeIcon({
  color = '#94a3b8',
  accent = '#e2e8f0',
  className = 'w-6 h-6',
}: {
  color?: string;
  accent?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {/* Wooden handle */}
      <path
        d="M4.2 19.8L14.5 9.5"
        stroke="#78350f"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M4.8 19.2L14 10"
        stroke="#b45309"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Curved double-pointed crescent pickaxe head */}
      <path
        d="M6.2 4.6C11.2 4.3 15.8 6.4 19.4 10.6L19.8 17.8C17.8 14.3 15.5 11.9 12.6 10.2C10.2 8.7 7.8 7.8 5.2 7.5L6.2 4.6Z"
        fill={color}
        stroke="#120d10"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Sharp curved outer bevel */}
      <path
        d="M7.2 5.4C11.4 5.5 15.2 7.6 18.2 11.6L19.1 15.8"
        stroke={accent}
        strokeWidth="1.3"
        strokeLinecap="round"
        fill="none"
      />
      {/* Iron haft collar */}
      <rect
        x="11.8"
        y="7.4"
        width="3.6"
        height="3.6"
        rx="0.5"
        fill="#475569"
        stroke="#120d10"
        strokeWidth="1"
      />
      {/* Glint star near front point */}
      <path d="M18.6 6.2v3M17.1 7.7h3" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function ArmorIcon({
  color = '#7c4d34',
  accent = '#f59e0b',
  className = 'w-6 h-6',
}: {
  color?: string;
  accent?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M7 4l5 2 5-2 3 4-2 3v9H6v-9L4 8l3-4z"
        fill={color}
        stroke="#120d10"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.3" fill={accent} stroke="#120d10" strokeWidth="1" />
    </svg>
  );
}

export function OreGemIcon({
  color,
  highlight,
  className = 'w-4 h-4',
}: {
  color: string;
  highlight: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <polygon
        points="5,2 11,2 14,6 12,13 4,13 2,6"
        fill={color}
        stroke="#120d10"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <polygon points="5,3 9,3 7,7 4,6" fill={highlight} />
    </svg>
  );
}

export function AlloyIngotIcon({
  color,
  highlight,
  className = 'w-4 h-4',
}: {
  color: string;
  highlight: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <polygon
        points="2,9 5,4 13,4 14,9 11,13 3,13"
        fill={color}
        stroke="#120d10"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <polygon points="5,5 12,5 11,8 4,8" fill={highlight} />
    </svg>
  );
}

export function ElementGemIcon({
  color,
  highlight,
  evolved = false,
  className = 'w-5 h-5',
}: {
  color: string;
  highlight: string;
  evolved?: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      {evolved && (
        <>
          <polygon
            points="8,0 15.5,6 8,16 0.5,6"
            fill="none"
            stroke="#fef08a"
            strokeWidth="1.2"
          />
          <rect x="7" y="0" width="2" height="2" fill="#ffffff" />
          <rect x="0" y="5" width="2" height="2" fill="#fef08a" />
          <rect x="14" y="5" width="2" height="2" fill="#fef08a" />
        </>
      )}
      <polygon
        points="8,1 14,6 8,15 2,6"
        fill={color}
        stroke="#120d10"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <polygon points="8,2 11,6 8,9 5,6" fill={highlight} />
    </svg>
  );
}

export function EssenceOrbIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <circle
        cx="8"
        cy="8"
        r="5.5"
        fill="#a855f7"
        stroke="#120d10"
        strokeWidth="1.5"
      />
      <circle cx="6.5" cy="6.5" r="2" fill="#f0abfc" />
    </svg>
  );
}

export function HeartPixelIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <path
        d="M4.5 2.5C2.6 2.5 1.5 4 1.5 5.8c0 3.3 6.5 7.7 6.5 7.7s6.5-4.4 6.5-7.7c0-1.8-1.1-3.3-3-3.3-1.4 0-2.7.8-3.5 2-.8-1.2-2.1-2-3.5-2z"
        fill="#ef4444"
        stroke="#120d10"
        strokeWidth="1.4"
      />
      <rect x="4" y="4.5" width="2" height="2" fill="#fca5a5" />
    </svg>
  );
}
