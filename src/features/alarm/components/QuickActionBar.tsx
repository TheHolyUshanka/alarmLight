import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { spacing } from '@theme';
import { QUICK_ACTIONS, type QuickActionId, type QuickActionStates } from '../quickActions';
import type { SleepSchedule } from '../types';
import { useNap } from '@features/nap/useNap';
import { NapPicker } from '@features/nap/NapPicker';
import type { RenderIcon } from '@shared/components/types';
import { QuickActionButton } from './QuickActionButton';

const MAX_BUTTON_SIZE = 76;

type QuickActionBarProps = {
  schedule: SleepSchedule;
  volume: number;
  ready: boolean;
  states: Omit<QuickActionStates, 'nap'>;
  onToggle: (id: QuickActionId) => void;
};

function NapButton({
  schedule,
  volume,
  ready,
  renderIcon,
  size,
}: Pick<QuickActionBarProps, 'schedule' | 'volume' | 'ready'> & {
  renderIcon: RenderIcon;
  size: number;
}) {
  const nap = useNap(schedule, volume);
  return (
    <>
      <QuickActionButton
        label={nap.label ?? 'Nap'}
        disabled={!nap.label && (!ready || !nap.limit)}
        accessibilityLabel={nap.label ? 'Cancel nap, ' + nap.label + ' remaining' : 'Nap'}
        renderIcon={renderIcon}
        isOn={!!nap.label}
        onToggle={nap.toggle}
        size={size}
      />
      {nap.picker && <NapPicker limit={nap.limit} onSelect={nap.select} onClose={nap.close} />}
    </>
  );
}

export function QuickActionBar({ states, onToggle, schedule, volume, ready }: QuickActionBarProps) {
  const { width } = useWindowDimensions();
  const buttonSize = Math.min(MAX_BUTTON_SIZE, width * 0.17);

  return (
    <View style={styles.row}>
      {QUICK_ACTIONS.map((action) =>
        action.id === 'nap' ? (
          <NapButton
            key={action.id}
            schedule={schedule}
            volume={volume}
            ready={ready}
            size={buttonSize}
            renderIcon={action.renderIcon}
          />
        ) : (
          <QuickActionButton
            key={action.id}
            label={action.label}
            disabled={!ready && action.id !== 'whiteNoise'}
            accessibilityLabel={action.id === 'light' ? 'Alarm lights' : action.label}
            renderIcon={action.renderIcon}
            isOn={states[action.id]}
            onToggle={() => onToggle(action.id)}
            size={buttonSize}
          />
        ),
      )}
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
