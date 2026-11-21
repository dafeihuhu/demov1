import React from 'react';
import Svg, { Defs, LinearGradient, Stop, Path } from 'react-native-svg';
import { RGB } from '../core/engine';

export interface HeartTheme {
  mode: 'solid' | 'gradient';
  solid: RGB;
  from: RGB;
  to: RGB;
  angle: 45 | 90 | 135 | 180;
}

const HEART_PATH =
  'M20.5 4.9a5.1 5.1 0 0 0-7.2 0L12 6.2l-1.3-1.3a5.1 5.1 0 0 0-7.2 7.2L12 20.6l8.5-8.5a5.1 5.1 0 0 0 0-7.2Z';

function rgbStr(c: RGB): string {
  return `rgb(${c.r}, ${c.g}, ${c.b})`;
}

export const HeartIcon: React.FC<{ heart: HeartTheme; size?: number }> = ({ heart, size = 22 }) => {
  if (heart.mode === 'gradient') {
    const coords =
      heart.angle === 45
        ? { x1: '0%', y1: '100%', x2: '100%', y2: '0%' }
        : heart.angle === 90
        ? { x1: '0%', y1: '50%', x2: '100%', y2: '50%' }
        : heart.angle === 180
        ? { x1: '50%', y1: '0%', x2: '50%', y2: '100%' }
        : { x1: '0%', y1: '0%', x2: '100%', y2: '100%' };
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Defs>
          <LinearGradient id="heartGrad" x1={coords.x1} y1={coords.y1} x2={coords.x2} y2={coords.y2}>
            <Stop offset="0%" stopColor={rgbStr(heart.from)} />
            <Stop offset="100%" stopColor={rgbStr(heart.to)} />
          </LinearGradient>
        </Defs>
        <Path
          d={HEART_PATH}
          fill="url(#heartGrad)"
          stroke="url(#heartGrad)"
          strokeWidth={0.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  const color = rgbStr(heart.solid);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={HEART_PATH}
        fill={color}
        stroke={color}
        strokeWidth={0.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};
