import React from 'react';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

/** Static flame used by the streak stat card. */
export function StreakFlame({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        <LinearGradient id="streakFlame" x1="0" y1="1" x2="0" y2="0">
          <Stop offset="0" stopColor="#F97316" />
          <Stop offset="1" stopColor="#FACC15" />
        </LinearGradient>
      </Defs>
      <Path
        d="M12 2c.6 2.6-1.4 3.6-1.4 5.6 0 1 .6 1.8 1.4 1.8s1.4-.8 1.4-1.8c0-.6-.2-1.2-.4-1.7 2.1 1.5 4 3.8 4 6.8a5 5 0 0 1-10 0C7 8 10 5.5 12 2z"
        fill="url(#streakFlame)"
      />
    </Svg>
  );
}
