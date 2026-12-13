interface SauMentorAvatarProps {
  className?: string;
}

export function SauMentorAvatar({ className = 'w-10 h-10' }: SauMentorAvatarProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Graduation Cap Mortarboard */}
      <path d="M32 6L52 14L32 22L12 14L32 6Z" fill="#6D1A24" stroke="#F2C14E" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M22 18V23C22 25.2 26.5 27 32 27C37.5 27 42 25.2 42 23V18" fill="#7A212C" stroke="#F2C14E" strokeWidth="1.5" />
      <path d="M48 16V25" stroke="#F2C14E" strokeWidth="2" strokeLinecap="round" />
      <circle cx="48" cy="26.5" r="2.2" fill="#F2C14E" />

      {/* Robot Head Shell */}
      <rect x="14" y="25" width="36" height="26" rx="11" fill="#FFF9F5" stroke="#6D1A24" strokeWidth="2.4" />
      {/* Side Ear Antennas */}
      <rect x="8.5" y="33" width="5.5" height="10" rx="2.75" fill="#1F5E3B" stroke="#F2C14E" strokeWidth="1.4" />
      <rect x="50" y="33" width="5.5" height="10" rx="2.75" fill="#1F5E3B" stroke="#F2C14E" strokeWidth="1.4" />

      {/* Visor Screen */}
      <rect x="19" y="30" width="26" height="14" rx="7" fill="#6D1A24" />
      {/* Friendly Eyes */}
      <circle cx="26.5" cy="37" r="2.7" fill="#F2C14E" />
      <circle cx="37.5" cy="37" r="2.7" fill="#F2C14E" />
      <circle cx="27.3" cy="36.2" r="0.9" fill="#FFF9F5" />
      <circle cx="38.3" cy="36.2" r="0.9" fill="#FFF9F5" />

      {/* Friendly Smile */}
      <path d="M27.5 46.5C29.5 48.2 34.5 48.2 36.5 46.5" stroke="#1F5E3B" strokeWidth="2" strokeLinecap="round" />

      {/* Collar / Academic Accent */}
      <path d="M22 51.5C24.5 55.2 39.5 55.2 42 51.5" stroke="#1F5E3B" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="54.5" r="2.5" fill="#F2C14E" />
    </svg>
  );
}
