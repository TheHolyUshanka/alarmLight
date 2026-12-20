import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { spacing } from '../../../theme';
import { QUICK_ACTIONS, type QuickActionId, type QuickActionStates } from '../quickActions';
import { QuickActionButton } from './QuickActionButton';

const MAX_BUTTON_SIZE = 76;

type QuickActionBarProps = {
  states: QuickActionStates;
  onToggle: (id: QuickActionId) => void;
};

export function QuickActionBar({ states, onToggle }: QuickActionBarProps) {
  const { width } = useWindowDimensions();
  const buttonSize = Math.min(MAX_BUTTON_SIZE, width * 0.17);

  return (
    <View style={styles.row}>
      {QUICK_ACTIONS.map((action) => (
        <QuickActionButton
          key={action.id}
          label={action.label}
          renderIcon={action.renderIcon}
          isOn={states[action.id]}
          onToggle={() => onToggle(action.id)}
          size={buttonSize}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.xl,
  },
});
