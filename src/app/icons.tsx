import type { ReactNode } from 'react';

function icon(content: ReactNode) {
  return function Icon() {
    return (
      <svg
        className="icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
        strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      >
        {content}
      </svg>
    );
  };
}

export const HomeIcon = icon(<path d="M4 11.5 12 4.5l8 7V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />);
export const PuzzleIcon = icon(
  <path d="M5 8h4.2a2.3 2.3 0 1 1 4.6 0H18v4.2a2.3 2.3 0 1 1 0 4.6V20H5z" />,
);
export const LearnIcon = icon(<path d="M12 6.5C10 5 7 4.8 4 5.3v13c3-.5 6-.3 8 1.2 2-1.5 5-1.7 8-1.2v-13c-3-.5-6-.3-8 1.2zm0 0v13" />);
export const PlayIcon = icon(
  <path d="M12 4a3.2 3.2 0 0 1 1.8 5.8H15M12 4a3.2 3.2 0 0 0-1.8 5.8H9m1.2 0c0 3-1 5-3.2 6.7h10c-2.2-1.7-3.2-3.7-3.2-6.7M6 20h12" />,
);
export const ProgressIcon = icon(<path d="M4 19.5h16M5 15.5l4.5-5 3.5 3 6-7.5m-4 0h4v4" />);
export const CheckIcon = icon(<path d="m5 12.5 4.5 4.5L19 7.5" />);
export const CrossIcon = icon(<path d="m6.5 6.5 11 11m0-11-11 11" />);
export const BulbIcon = icon(<path d="M9 16.5c-2-1.3-3-3.2-3-5.3a6 6 0 0 1 12 0c0 2.1-1 4-3 5.3zM9.5 20h5" />);
export const EyeIcon = icon(<><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.7" /></>);
export const BackIcon = icon(<path d="m14.5 5.5-6.5 6.5 6.5 6.5" />);
export const ForwardIcon = icon(<path d="m9.5 5.5 6.5 6.5-6.5 6.5" />);
export const FilterIcon = icon(<path d="M4 7h9m5 0h2M4 17h2m5 0h9M15.5 4.5v5M8.5 14.5v5" />);
