export const CompassRose = ({ className = "w-16 h-16" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 100 100" fill="none">
    {/* Cardinal points */}
    <g stroke="#0077B6" strokeWidth="2" fill="#F4E8C1">
      <path d="M 50 10 L 55 40 L 50 35 L 45 40 Z" />
      <path d="M 90 50 L 60 55 L 65 50 L 60 45 Z" />
      <path d="M 50 90 L 45 60 L 50 65 L 55 60 Z" />
      <path d="M 10 50 L 40 45 L 35 50 L 40 55 Z" />
    </g>
    {/* Center circle */}
    <circle cx="50" cy="50" r="8" fill="#F7931E" stroke="#0077B6" strokeWidth="2" />
  </svg>
);
