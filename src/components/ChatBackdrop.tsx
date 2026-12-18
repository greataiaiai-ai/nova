export function ChatBackdrop() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Ambient soft radial corner glows */}
      <div
        className="absolute -top-32 -left-24 w-96 h-96 rounded-full blur-3xl opacity-[0.12]"
        style={{ background: 'radial-gradient(circle, #9147FF 0%, transparent 70%)' }}
      />
      <div
        className="absolute -bottom-32 -right-24 w-96 h-96 rounded-full blur-3xl opacity-[0.1]"
        style={{ background: 'radial-gradient(circle, #FF55C8 0%, transparent 70%)' }}
      />

      {/* Subtle repeating line-art pattern: headphones, microphones, stars, messages */}
      <svg className="w-full h-full opacity-[0.055]" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="nova-chat-pattern" width="220" height="220" patternUnits="userSpaceOnUse">
            {/* Headphones */}
            <g transform="translate(22 24) rotate(-12)" stroke="#9147FF" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 16v-3a11 11 0 0 1 22 0v3" />
              <rect x="2" y="15" width="5" height="9" rx="2.5" />
              <rect x="23" y="15" width="5" height="9" rx="2.5" />
            </g>

            {/* 4-point Star */}
            <path
              d="M112 22 L114.8 31.2 L124 34 L114.8 36.8 L112 46 L109.2 36.8 L100 34 L109.2 31.2 Z"
              stroke="#FF55C8"
              strokeWidth="1.5"
              fill="none"
              strokeLinejoin="round"
            />

            {/* Microphone */}
            <g transform="translate(166 28) rotate(14)" stroke="#C084FC" strokeWidth="1.6" fill="none" strokeLinecap="round">
              <rect x="6" y="2" width="8" height="14" rx="4" />
              <path d="M2 12a8 8 0 0 0 16 0" />
              <path d="M10 20v5M6 25h8" />
            </g>

            {/* Message Bubble */}
            <g transform="translate(30 120) rotate(8)" stroke="#FF55C8" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 6a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H9l-5 4v-4H6a4 4 0 0 1-4-4V6z" />
              <path d="M8 9h10M8 13h6" />
            </g>

            {/* Small sparkles */}
            <circle cx="96" cy="116" r="2" fill="#9147FF" />
            <circle cx="192" cy="108" r="1.5" fill="#FF55C8" />
            <path
              d="M142 132 L144 137 L149 139 L144 141 L142 146 L140 141 L135 139 L140 137 Z"
              stroke="#9147FF"
              strokeWidth="1.4"
              fill="none"
            />

            {/* Secondary Headphones + Bubble */}
            <g transform="translate(160 166) rotate(-14)" stroke="#9147FF" strokeWidth="1.5" fill="none" strokeLinecap="round">
              <path d="M3 12a9 9 0 0 1 18 0" />
              <rect x="1" y="12" width="4" height="7" rx="2" />
              <rect x="19" y="12" width="4" height="7" rx="2" />
            </g>

            <g transform="translate(86 172) rotate(-6)" stroke="#C084FC" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="2" width="18" height="13" rx="4" />
              <path d="M6 15l-3 4v-4" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#nova-chat-pattern)" />
      </svg>
    </div>
  );
}
