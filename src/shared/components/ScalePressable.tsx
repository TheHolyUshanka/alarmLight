import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated from 'react-native-reanimated';

import { usePressScale } from './usePressScale';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type ScalePressableProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  pressedScale?: number;
};

/** A `Pressable` that springs down slightly while pressed. */
export function ScalePressable({
  style,
  pressedScale,
  onPressIn,
  onPressOut,
  ...pressableProps
}: ScalePressableProps) {
  const { animatedStyle, pressHandlers } = usePressScale(pressedScale);

  const handlePressIn = (event: GestureResponderEvent) => {
    pressHandlers.onPressIn();
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    pressHandlers.onPressOut();
    onPressOut?.(event);
  };

  return (
    <AnimatedPressable
      {...pressableProps}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[style, animatedStyle]}
    />
  );
}
