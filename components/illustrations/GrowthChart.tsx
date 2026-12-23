import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

/** Static rising bar chart used by the Improve card. */
export function GrowthChart({ width = 74, height = 58 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 74 58">
      <Rect x="4" y="36" width="10" height="18" rx="3" fill="#2DD4BF" />
      <Rect x="19" y="28" width="10" height="26" rx="3" fill="#34D399" />
      <Rect x="34" y="19" width="10" height="35" rx="3" fill="#6EE7B7" />
      <Rect x="49" y="9" width="10" height="45" rx="3" fill="#A7F3D0" />
      <Path
        d="M6 30l14-8 14-7 15-9"
        stroke="#FBBF24"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Path d="M43 5l8-1 1 8z" fill="#FBBF24" />
    </Svg>
  );
}
