import type { ColorValue, StyleProp, ViewStyle } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { ICONS, type AppIconName, type IconElement } from './icons';

export type { AppIconName };

/** Stroke width on the 24x24 design grid. */
const STROKE_WIDTH = 1.9;

export interface AppIconProps {
  name: AppIconName;
  size?: number;
  color: ColorValue;
  style?: StyleProp<ViewStyle>;
}

function renderElement(element: IconElement, color: ColorValue, key: number) {
  const paintProps = element.filled
    ? { fill: color, stroke: 'none' as const }
    : {
        fill: 'none' as const,
        stroke: color,
        strokeWidth: STROKE_WIDTH,
        strokeLinecap: 'round' as const,
        strokeLinejoin: 'round' as const,
      };
  switch (element.type) {
    case 'path':
      return (
        <Path
          key={key}
          d={element.d}
          fillRule={element.evenOdd ? 'evenodd' : undefined}
          clipRule={element.evenOdd ? 'evenodd' : undefined}
          {...paintProps}
        />
      );
    case 'circle':
      return <Circle key={key} cx={element.cx} cy={element.cy} r={element.r} {...paintProps} />;
    case 'rect':
      return (
        <Rect
          key={key}
          x={element.x}
          y={element.y}
          width={element.width}
          height={element.height}
          rx={element.rx}
          {...paintProps}
        />
      );
    case 'line':
      return (
        <Line
          key={key}
          x1={element.x1}
          y1={element.y1}
          x2={element.x2}
          y2={element.y2}
          stroke={color}
          strokeWidth={STROKE_WIDTH}
          strokeLinecap="round"
        />
      );
  }
}

/**
 * Libepan's own icon set (see ./icons.ts). Hand-drawn SVG paths render
 * identically on iOS, Android, and Web instead of system icon fonts.
 */
export function AppIcon({ name, size = 20, color, style }: AppIconProps) {
  const elements = ICONS[name];
  if (!elements) {
    if (__DEV__) {
      console.warn(`[AppIcon] Unknown icon name: ${name}`);
    }
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
        <Circle cx={12} cy={12} r={8.6} fill="none" stroke={color} strokeWidth={STROKE_WIDTH} />
        <Line
          x1={6}
          y1={6}
          x2={18}
          y2={18}
          stroke={color}
          strokeWidth={STROKE_WIDTH}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      {elements.map((element, index) => renderElement(element, color, index))}
    </Svg>
  );
}
