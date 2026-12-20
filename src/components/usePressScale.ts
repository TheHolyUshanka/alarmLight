import { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { springs } from '../theme';

/**
 * Spring-scales a view while it's pressed. Wire `pressHandlers` to a `Pressable` and apply
 * `animatedStyle` to whichever child should shrink, so surrounding content (like labels) stays still.
 */
export function usePressScale(pressedScale = 0.94) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const pressHandlers = {
    onPressIn: () => {
      scale.value = withSpring(pressedScale, springs.press);
    },
    onPressOut: () => {
      scale.value = withSpring(1, springs.press);
    },
  };

  return { animatedStyle, pressHandlers };
}
