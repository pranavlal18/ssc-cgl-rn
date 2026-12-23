import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Static checklist clipboard used by the Study Tracker card. */
export function StudyChecklist({ size = 60 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 60 60">
      <Rect x="12" y="9" width="36" height="44" rx="8" fill="#FFFFFF" />
      <Rect x="22" y="5" width="16" height="8" rx="4" fill="#7C3AED" />
      <Circle cx="21" cy="22" r="4" fill="#DDD6FE" />
      <Path d="M19 22l1.6 1.6 2.8-3" stroke="#7C3AED" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x="28" y="20.5" width="15" height="3" rx="1.5" fill="#C4B5FD" />
      <Circle cx="21" cy="32" r="4" fill="#DDD6FE" />
      <Path d="M19 32l1.6 1.6 2.8-3" stroke="#7C3AED" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x="28" y="30.5" width="15" height="3" rx="1.5" fill="#C4B5FD" />
      <Circle cx="21" cy="42" r="4" fill="#DDD6FE" />
      <Path d="M19 42l1.6 1.6 2.8-3" stroke="#7C3AED" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x="28" y="40.5" width="12" height="3" rx="1.5" fill="#C4B5FD" />
      <Path d="M44 34l8 8-4 4-8-8z" fill="#FBBF24" />
      <Path d="M44 34l4 4 4-4-4-4z" fill="#FDE68A" />
    </Svg>
  );
}
