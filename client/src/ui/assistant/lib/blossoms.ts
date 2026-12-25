const svg = (body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100">${body}</svg>`)}")`;

// Red leather cricket ball with stitched white seam
const RED_BALL = svg(
  `<circle r="38" fill="#b91c1c" stroke="#7f1d1d" stroke-width="3"/>` +
    `<path d="M-24 -28 C -6 -8 -6 8 -24 28" fill="none" stroke="#fef3c7" stroke-width="3.5" stroke-dasharray="4 4" stroke-linecap="round"/>` +
    `<path d="M24 -28 C 6 -8 6 8 24 28" fill="none" stroke="#fef3c7" stroke-width="3.5" stroke-dasharray="4 4" stroke-linecap="round"/>` +
    `<circle cx="-12" cy="-14" r="7" fill="#ef4444" opacity="0.45"/>`,
);

// White T20 cricket ball
const WHITE_BALL = svg(
  `<circle r="38" fill="#f8fafc" stroke="#cbd5e1" stroke-width="3"/>` +
    `<path d="M-22 -28 C -5 -8 -5 8 -22 28" fill="none" stroke="#0f766e" stroke-width="3.5" stroke-dasharray="4 4" stroke-linecap="round"/>` +
    `<path d="M22 -28 C 5 -8 5 8 22 28" fill="none" stroke="#0f766e" stroke-width="3.5" stroke-dasharray="4 4" stroke-linecap="round"/>`,
);

// Cricket bat
const BAT = svg(
  `<g transform="rotate(30)">` +
    `<rect x="-6" y="-44" width="12" height="24" rx="4" fill="#1f2937"/>` +
    `<rect x="-13" y="-20" width="26" height="58" rx="6" fill="#eab308" stroke="#a16207" stroke-width="2.5"/>` +
    `<line x1="0" y1="-16" x2="0" y2="34" stroke="#ca8a04" stroke-width="2"/>` +
    `</g>`,
);

// Cricket stumps with bails
const STUMPS = svg(
  `<rect x="-22" y="-26" width="8" height="62" rx="3" fill="#f59e0b" stroke="#b45309" stroke-width="2"/>` +
    `<rect x="-4" y="-26" width="8" height="62" rx="3" fill="#f59e0b" stroke="#b45309" stroke-width="2"/>` +
    `<rect x="14" y="-26" width="8" height="62" rx="3" fill="#f59e0b" stroke="#b45309" stroke-width="2"/>` +
    `<rect x="-24" y="-32" width="22" height="5" rx="2.5" fill="#fde047" stroke="#b45309" stroke-width="1.5"/>` +
    `<rect x="2" y="-32" width="22" height="5" rx="2.5" fill="#fde047" stroke="#b45309" stroke-width="1.5"/>`,
);

// Championship trophy
const TROPHY = svg(
  `<path d="M-22 -30 H 22 V -6 C 22 10 10 18 0 18 C -10 18 -22 10 -22 -6 Z" fill="#facc15" stroke="#b45309" stroke-width="2.5"/>` +
    `<path d="M-22 -24 H -32 C -32 -8 -24 -4 -18 -4" fill="none" stroke="#ca8a04" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M22 -24 H 32 C 32 -8 24 -4 18 -4" fill="none" stroke="#ca8a04" stroke-width="4" stroke-linecap="round"/>` +
    `<rect x="-5" y="18" width="10" height="14" fill="#eab308"/>` +
    `<rect x="-16" y="30" width="32" height="8" rx="3" fill="#b45309"/>`,
);

// Sixes badge
const SIX_BADGE = svg(
  `<circle r="36" fill="#009270" stroke="#007358" stroke-width="3"/>` +
    `<text x="0" y="14" text-anchor="middle" font-family="system-ui,sans-serif" font-size="40" font-weight="900" fill="#ffffff">6</text>`,
);

export const BLOSSOMS = [RED_BALL, BAT, STUMPS, WHITE_BALL, TROPHY, SIX_BADGE];

export const LEAVES = [BAT, STUMPS];
