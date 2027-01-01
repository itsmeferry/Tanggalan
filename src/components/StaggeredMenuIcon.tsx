import React from 'react';

interface StaggeredMenuIconProps {
  size?: number;
}

/**
 * Staggered Lines menu icon (Opsi 1 — TGL-024).
 */
export const StaggeredMenuIcon: React.FC<StaggeredMenuIconProps> = ({ size = 22 }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <line x1="4" y1="6.5" x2="20" y2="6.5" />
    <line x1="4" y1="12" x2="14.5" y2="12" />
    <line x1="4" y1="17.5" x2="18" y2="17.5" />
  </svg>
);
