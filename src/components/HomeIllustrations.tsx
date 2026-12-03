export function HighlightUnderlineSvg() {
  return (
    <svg
      viewBox="0 0 110 18"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute -bottom-1 left-0 h-3.5 w-full -z-10"
    >
      <path
        d="M3 12.5C28 7.5 72 6 106 10.5"
        stroke="#FFD84D"
        strokeWidth="10"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CheckMessageIllustration() {
  return (
    <svg
      viewBox="0 0 160 112"
      fill="none"
      aria-hidden="true"
      className="h-24 w-36 shrink-0"
    >
      <rect x="8" y="8" width="144" height="96" rx="16" fill="#FAF7F2" stroke="#E8E1D6" />
      {/* Phone body */}
      <rect
        x="38"
        y="14"
        width="56"
        height="84"
        rx="10"
        fill="#FFFFFF"
        stroke="#1C1917"
        strokeWidth="2"
      />
      <line x1="60" y1="21" x2="72" y2="21" stroke="#6B645C" strokeWidth="2" strokeLinecap="round" />
      {/* Text lines inside phone */}
      <line x1="47" y1="34" x2="82" y2="34" stroke="#E8E1D6" strokeWidth="4" strokeLinecap="round" />
      {/* Highlighted suspicious line */}
      <rect x="45" y="42" width="42" height="10" rx="3" fill="#FFD84D" />
      <line x1="48" y1="47" x2="83" y2="47" stroke="#1C1917" strokeWidth="2" strokeLinecap="round" />
      <line x1="47" y1="60" x2="76" y2="60" stroke="#E8E1D6" strokeWidth="4" strokeLinecap="round" />
      <line x1="47" y1="70" x2="68" y2="70" stroke="#E8E1D6" strokeWidth="4" strokeLinecap="round" />
      {/* Magnifier */}
      <circle
        cx="104"
        cy="54"
        r="16"
        fill="#FFFFFF"
        fillOpacity="0.92"
        stroke="#1C1917"
        strokeWidth="2.2"
      />
      <circle cx="104" cy="54" r="9" fill="#FFD84D" fillOpacity="0.45" />
      <line
        x1="116"
        y1="66"
        x2="128"
        y2="78"
        stroke="#1C1917"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SafeWayRoadIllustration() {
  return (
    <svg
      viewBox="0 0 160 112"
      fill="none"
      aria-hidden="true"
      className="h-24 w-36 shrink-0"
    >
      <rect x="8" y="8" width="144" height="96" rx="16" fill="#FAF7F2" stroke="#E8E1D6" />
      {/* Winding road */}
      <path
        d="M34 94C42 74 72 78 82 58C92 38 112 44 122 24"
        stroke="#1C1917"
        strokeWidth="16"
        strokeLinecap="round"
      />
      <path
        d="M34 94C42 74 72 78 82 58C92 38 112 44 122 24"
        stroke="#FFFFFF"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M34 94C42 74 72 78 82 58C92 38 112 44 122 24"
        stroke="#6B645C"
        strokeWidth="2"
        strokeDasharray="5 5"
        strokeLinecap="round"
      />
      {/* Flag at top of road */}
      <line x1="122" y1="26" x2="122" y2="54" stroke="#1C1917" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M122 25L140 31L122 38V25Z"
        fill="#FFD84D"
        stroke="#1C1917"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Milestone marker */}
      <circle cx="82" cy="58" r="6" fill="#FFD84D" stroke="#1C1917" strokeWidth="2" />
    </svg>
  );
}
