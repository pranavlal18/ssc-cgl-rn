import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

/** Static bullseye used by the Daily Quiz card. */
export function QuizTarget({ size = 68 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 68 68">
      <Circle cx="34" cy="36" r="24" fill="#ffffff" opacity={0.16} />
      <Circle cx="34" cy="36" r="21" fill="#EF4444" />
      <Circle cx="34" cy="36" r="15" fill="#ffffff" />
      <Circle cx="34" cy="36" r="9" fill="#EF4444" />
      <Circle cx="34" cy="36" r="4" fill="#FACC15" />
      <Path d="M34 36l16-16" stroke="#FDE68A" strokeWidth={3} strokeLinecap="round" />
      <Path d="M46 14l10 4-4 10-7-7z" fill="#FDE68A" />
    </Svg>
  );
}
