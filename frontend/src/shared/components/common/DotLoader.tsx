import React from 'react';

interface DotLoaderProps {
  /** Overall width/height of the spinner in pixels */
  size?: number;
}

const DOT_COLORS = ['#063626', '#10B981', '#0D9488', '#063626'];

/**
 * Four-dot rotating module transition spinner: 36px container spinning
 * 0.9s linear infinite, 9px brand dots at top/right/bottom/left with a
 * subtle pulsing scale animation.
 */
export const DotLoader: React.FC<DotLoaderProps> = ({ size = 36 }) => {
  const dot = size === 36 ? 9 : Math.max(6, Math.round(size / 4));
  const half = dot / 2;
  const positions: React.CSSProperties[] = [
    { top: 0, left: `calc(50% - ${half}px)` },
    { right: 0, top: `calc(50% - ${half}px)` },
    { bottom: 0, left: `calc(50% - ${half}px)` },
    { left: 0, top: `calc(50% - ${half}px)` },
  ];

  return (
    <div
      className="relative animate-spin"
      style={{ width: size, height: size, animationDuration: '0.9s' }}
      role="status"
      aria-label="Loading"
    >
      {DOT_COLORS.map((color, i) => (
        <span
          key={color + i}
          className="module-dot-pulse absolute"
          style={{
            width: dot,
            height: dot,
            borderRadius: '50%',
            backgroundColor: color,
            animationDelay: `${i * 0.225}s`,
            ...positions[i],
          }}
        />
      ))}
    </div>
  );
};
