import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '../theme';

type ScreenProps = {
  children: ReactNode;
};

/** Root container for tab screens. The header covers the top inset; the tab bar covers the bottom. */
export function Screen({ children }: ScreenProps) {
  return (
    <SafeAreaView edges={['left', 'right']} style={styles.fill}>
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
