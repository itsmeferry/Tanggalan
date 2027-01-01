import React from 'react';

interface SearchHeaderIconProps {
  size?: number;
}

/**
 * Minimal Search icon matched to Staggered Lines stroke weight (TGL-031).
 */
export const SearchHeaderIcon: React.FC<SearchHeaderIconProps> = ({ size = 19 }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="10.8" cy="10.8" r="6.2" />
    <path d="M15.6 15.6L19.8 19.8" />
  </svg>
);
