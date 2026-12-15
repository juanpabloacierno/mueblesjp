/** Íconos de la galería y de "Mis muebles" (trazo con currentColor). */
const base = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export const IconSearch = () => (
  <svg {...base}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </svg>
);

export const IconClose = () => (
  <svg {...base}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const IconPlus = () => (
  <svg {...base} strokeWidth={2.2}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const IconEdit = () => (
  <svg {...base}>
    <path d="M4 20h4L19 9l-4-4L4 16v4z" />
    <path d="M13.5 6.5l4 4" />
  </svg>
);

export const IconCopy = () => (
  <svg {...base}>
    <rect x="8" y="8" width="12" height="12" rx="2" />
    <path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" />
  </svg>
);

export const IconTrash = () => (
  <svg {...base}>
    <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13" />
    <path d="M10 11v6M14 11v6" />
  </svg>
);

export const IconBack = () => (
  <svg {...base}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);

/** Íconos de lo que hace la app (bienvenida). */
export const IconCut = () => (
  <svg {...base}>
    <rect x="3.5" y="4" width="17" height="16" rx="1.5" />
    <path d="M3.5 11h10M13.5 4v16" strokeDasharray="2 2" />
  </svg>
);

export const IconCart = () => (
  <svg {...base}>
    <path d="M3 4h2.5l2 11h10.5l2-8H6.8" />
    <circle cx="9.5" cy="19" r="1.3" />
    <circle cx="16.5" cy="19" r="1.3" />
  </svg>
);

export const IconCube = () => (
  <svg {...base}>
    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
    <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
  </svg>
);

export const IconSteps = () => (
  <svg {...base}>
    <path d="M5 19h4v-4h4v-4h4V7h3" />
    <path d="M17 4l3 3-3 3" />
  </svg>
);
