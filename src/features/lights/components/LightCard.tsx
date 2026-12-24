import { errorMessage } from '@shared/errors';
import { useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { TextButton } from '@shared/components/TextButton';
import { writeTarget } from '../services/targets';
import type { HueBridgeRecord, LightPatch, SavedTarget, TargetStatus } from '../types';
import { applyPatch, describeTarget, formatSnapshot, temperatureLimits } from '../services/units';
import { fontSizes, colors, fonts, radii, spacing } from '@theme';
import { RangeSlider } from '@shared/components/RangeSlider';
import { TemperatureSlider } from './TemperatureSlider';

type LightCardProps = {
  target: SavedTarget;
  groupBusy: boolean;
  bridges: HueBridgeRecord[];
  status: TargetStatus;
  onStatus: (id: string, status: TargetStatus) => void;
  onHold: (id: string, held: boolean) => void;
  onRemove: (id: string) => void;
};

function iconName(target: SavedTarget): 'flashlight' | 'floor-lamp' | 'lightbulb-multiple-outline' {
  if (target.kind === 'elgato') return 'flashlight';
  if (target.kind === 'hue-room') return 'floor-lamp';
  return 'lightbulb-multiple-outline';
}

export function LightCard({ groupBusy, target, bridges, status, onStatus, onHold, onRemove }: LightCardProps) {
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const ready = status.phase === 'ready';
  const snapshot = ready ? status.snapshot : null;
  const range = temperatureLimits(target.kind);

  const commit = async (patch: LightPatch) => {
    if (status.phase !== 'ready' || groupBusy || busy) return;
    const previous = status;
    setLocalError(null);
    setBusy(true);
    onHold(target.id, true);
    onStatus(target.id, { phase: 'ready', snapshot: applyPatch(status.snapshot, patch) });
    try {
      const next = await writeTarget(target, bridges, patch);
      onStatus(target.id, { phase: 'ready', snapshot: next });
    } catch (error) {
      onStatus(target.id, previous);
      setLocalError(errorMessage(error, 'The light did not change.'));
    } finally {
      onHold(target.id, false);
      setBusy(false);
    }
  };

  const confirmRemove = () => {
    Alert.alert('Remove this light?', `${target.name} will be disconnected from alarmLight.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => onRemove(target.id) },
    ]);
  };

  const statusText =
    localError ??
    (status.phase === 'loading'
      ? 'Checking…'
      : status.phase === 'error'
        ? status.message
        : formatSnapshot(status.snapshot));
  const statusProblem =
    localError != null || status.phase === 'error' || (snapshot != null && !snapshot.reachable);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <MaterialCommunityIcons name={iconName(target)} size={26} color={colors.accent} />
        <View style={styles.titleBlock}>
          <Text style={styles.name} numberOfLines={1}>
            {target.name}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {describeTarget(target, bridges)}
          </Text>
        </View>
        <Switch
          value={snapshot?.on ?? false}
          disabled={!ready || groupBusy || busy}
          onValueChange={(on) => {
            void commit({ on });
          }}
          trackColor={{ false: colors.track, true: colors.accent }}
          thumbColor={colors.textPrimary}
          accessibilityLabel={snapshot?.on ? `Turn off ${target.name}` : `Turn on ${target.name}`}
        />
      </View>
      <Text style={[styles.status, statusProblem && styles.statusProblem]}>{statusText}</Text>
      <RangeSlider
        value={snapshot?.brightness && snapshot.brightness > 0 ? snapshot.brightness : 1}
        disabled={!ready || groupBusy || busy}
        onCommit={(brightness) => {
          void commit({ brightness });
        }}
      />
      <TemperatureSlider
        kelvin={snapshot?.temperatureMixed ? null : (snapshot?.kelvin ?? null)}
        minKelvin={range.min}
        maxKelvin={range.max}
        disabled={!ready || groupBusy || busy}
        onCommit={(kelvin) => {
          void commit({ kelvin });
        }}
      />
      <View style={styles.removeRow}>
        <TextButton title="Remove" onPress={confirmRemove} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  titleBlock: {
    flex: 1,
    gap: spacing.xxs,
  },
  name: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.section,
    color: colors.textPrimary,
  },
  subtitle: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.detail,
    color: colors.textSecondary,
  },
  status: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.label,
    color: colors.textSecondary,
  },
  statusProblem: {
    color: colors.sunset,
  },
  removeRow: {
    alignItems: 'flex-end',
  },
});
