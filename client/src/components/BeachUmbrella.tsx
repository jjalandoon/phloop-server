export const BeachUmbrella = ({ className = "w-20 h-24" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 100 120" fill="none">
    <defs>
      <pattern id="stripes" patternUnits="userSpaceOnUse" width="20" height="100">
        <rect width="10" height="100" fill="#E74C3C" />
        <rect x="10" width="10" height="100" fill="#FFFFFF" />
      </pattern>
    </defs>
    {/* Umbrella canopy */}
    <path
      d="M 50 30 Q 20 40, 20 60 L 50 50 L 80 60 Q 80 40, 50 30 Z"
      fill="url(#stripes)"
      stroke="#8B4513"
      strokeWidth="1.5"
    />
    {/* Pole */}
    <line x1="50" y1="50" x2="50" y2="110" stroke="#8B4513" strokeWidth="3" />
    {/* Base */}
    <circle cx="50" cy="110" r="5" fill="#F4E4C1" stroke="#8B4513" strokeWidth="1.5" />
  </svg>
);
