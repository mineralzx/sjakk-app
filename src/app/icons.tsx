import type { ReactNode } from 'react';

function icon(content: ReactNode) {
  return function Icon() {
    return (
      <svg
        className="icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      >
        {content}
      </svg>
    );
  };
}

export const HomeIcon = icon(<path d="M4 11.5 12 4.5l8 7V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />);
export const PuzzleIcon = icon(<path d="M5 8h4.2a2.3 2.3 0 1 1 4.6 0H18v4.2a2.3 2.3 0 1 1 0 4.6V20H5z" />);
export const LearnIcon = icon(<path d="M12 6.5C10 5 7 4.8 4 5.3v13c3-.5 6-.3 8 1.2 2-1.5 5-1.7 8-1.2v-13c-3-.5-6-.3-8 1.2zm0 0v13" />);
export const PlayIcon = icon(<path d="M12 4a3.2 3.2 0 0 1 1.8 5.8H15M12 4a3.2 3.2 0 0 0-1.8 5.8H9m1.2 0c0 3-1 5-3.2 6.7h10c-2.2-1.7-3.2-3.7-3.2-6.7M6 20h12" />);
export const ProgressIcon = icon(<path d="M4 19.5h16M5 15.5l4.5-5 3.5 3 6-7.5m-4 0h4v4" />);
export const CheckIcon = icon(<path d="m5 12.5 4.5 4.5L19 7.5" />);
export const CrossIcon = icon(<path d="m6.5 6.5 11 11m0-11-11 11" />);
export const BulbIcon = icon(<path d="M9 16.5c-2-1.3-3-3.2-3-5.3a6 6 0 0 1 12 0c0 2.1-1 4-3 5.3zM9.5 20h5" />);
export const EyeIcon = icon(<><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.7" /></>);
export const BackIcon = icon(<path d="m14.5 5.5-6.5 6.5 6.5 6.5" />);
export const ForwardIcon = icon(<path d="m9.5 5.5 6.5 6.5-6.5 6.5" />);
export const RepeatIcon = icon(<path d="M5 11a7 7 0 0 1 12.5-3.5L20 10m0-5v5h-5M19 13a7 7 0 0 1-12.5 3.5L4 14m0 5v-5h5" />);
export const TargetIcon = icon(<><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r=".6" /></>);
export const VideoIcon = icon(<><rect x="3" y="6" width="18" height="12.5" rx="3" /><path d="m10.5 9.5 4 2.7-4 2.7z" /></>);
export const FlagIcon = icon(<path d="M6 20V5c3-1.5 6 1.5 12 0v8.5c-6 1.5-9-1.5-12 0" />);
export const UndoIcon = icon(<path d="M9 14 4.5 9.5 9 5M5 9.5h8.5a5.5 5.5 0 0 1 0 11H11" />);
export const SettingsIcon = icon(<><path d="M4 7.5h8.5m6 0H20M4 16.5h1.5m6 0H20" /><circle cx="15.5" cy="7.5" r="3" /><circle cx="8.5" cy="16.5" r="3" /></>);
export const ClockIcon = icon(<><circle cx="12" cy="13" r="7.5" /><path d="M12 9v4l2.5 1.5M9.5 3h5" /></>);
export const ImportIcon = icon(<path d="M12 4v10.5m-4-4 4 4 4-4M5 15.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5" />);
export const FlameIcon = icon(<path d="M12 3.5c.6 3-3.8 5-3.8 9.2A4 4 0 0 0 9.6 16c-.3-1.8.7-3 1.9-4 .2 1.6 2.6 2.1 2.6 4.2M12 3.5c3.5 2.2 6 5.5 6 9.5a6 6 0 0 1-12 0c0-1.4.4-2.6 1.1-3.7" />);
export const CrownIcon = icon(<path d="M5 18.5h14M5.5 15 4 7.5l4.5 3L12 5l3.5 5.5 4.5-3L18.5 15z" />);
export const StarIcon = icon(<path d="m12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z" />);
export const OpeningIcon = icon(<path d="M5 5h5v5H5zm9 0h5v5h-5zm-9 9h5v5H5zm9 0h5v5h-5z" />);
