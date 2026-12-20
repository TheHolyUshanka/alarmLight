import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { ScrollView } from 'react-native-gesture-handler';

import { EmptyState } from '../../components/EmptyState';
import { IconButton } from '../../components/IconButton';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import Database from '../../../handlers/Database';
import { readTargets, writeTarget } from '../../lights/targets';
import type { HueBridgeRecord, LightPatch, SavedTarget, TargetStatus } from '../../lights/types';
import { reconcileSavedDevices, useLanDiscovery } from '../../lights/useLanDiscovery';
import { applyPatch, closestKelvin, combinedTemperatureLimits } from '../../lights/units';
import { colors, spacing } from '../../theme';
import { AddLightFlow } from './AddLightFlow';
import { AllLightsCard } from './AllLightsCard';
import { PrimaryButton } from './form';
import { LightCard } from './LightCard';

function mergeStatuses(
  current: Record<string, TargetStatus>,
  next: Record<string, TargetStatus>,
  heldIds: Set<string>,
): Record<string, TargetStatus> {
  const merged = { ...next };
  for (const id of heldIds) {
    const existing = current[id];
    if (existing) merged[id] = existing;
  }
  return merged;
}

export function LightsScreen() {
  const focused = useIsFocused();
  const discovery = useLanDiscovery(focused);
  const [targets, setTargets] = useState<SavedTarget[] | null>(null);
  const [bridges, setBridges] = useState<HueBridgeRecord[]>([]);
  const [statuses, setStatuses] = useState<Record<string, TargetStatus>>({});
  const [adding, setAdding] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [groupBusy, setGroupBusy] = useState(false);
  const [groupOn, setGroupOn] = useState(false);
  const [groupBrightness, setGroupBrightness] = useState(50);
  const [groupKelvin, setGroupKelvin] = useState(4000);
  const seededGroup = useRef(false);
  const held = useRef(new Set<string>());
  const request = useRef(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([Database.getTargets(), Database.getHueBridges()]).then(([nextTargets, nextBridges]) => {
      if (cancelled) return;
      setTargets(nextTargets);
      setBridges(nextBridges);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!targets) return;
    const next = reconcileSavedDevices(targets, bridges, discovery.elgato, discovery.hue);
    if (next.targetsChanged) {
      setTargets(next.targets);
      for (const target of next.targets) {
        const previous = targets.find((item) => item.id === target.id);
        if (previous && previous !== target) void Database.upsertTarget(target);
      }
    }
    if (next.bridgesChanged) {
      setBridges(next.bridges);
      for (const bridge of next.bridges) {
        const previous = bridges.find((item) => item.id === bridge.id);
        if (previous && previous !== bridge) void Database.upsertHueBridge(bridge);
      }
    }
  }, [bridges, discovery.elgato, discovery.hue, targets]);

  useEffect(() => {
    if (seededGroup.current || !targets) return;
    const snapshots = targets.flatMap((target) => {
      const status = statuses[target.id];
      return status?.phase === 'ready' ? [status.snapshot] : [];
    });
    if (snapshots.length === 0) return;
    const kelvins = snapshots.flatMap((snapshot) => (snapshot.kelvin == null ? [] : [snapshot.kelvin]));
    const brightness =
      snapshots.reduce((sum, snapshot) => sum + snapshot.brightness, 0) / snapshots.length;
    seededGroup.current = true;
    setGroupOn(snapshots.some((snapshot) => snapshot.on));
    setGroupBrightness(Math.max(1, Math.min(100, Math.round(brightness))));
    if (kelvins.length > 0) {
      const average = kelvins.reduce((sum, value) => sum + value, 0) / kelvins.length;
      setGroupKelvin(Math.round(average / 50) * 50);
    }
  }, [statuses, targets]);

  const changeAll = async (patch: LightPatch) => {
    if (!targets || targets.length === 0 || groupBusy) return;
    seededGroup.current = true;
    if (patch.on !== undefined) setGroupOn(patch.on);
    if (patch.brightness !== undefined) setGroupBrightness(patch.brightness);
    if (patch.kelvin !== undefined) setGroupKelvin(patch.kelvin);

    request.current += 1;
    setGroupBusy(true);
    for (const target of targets) held.current.add(target.id);
    setStatuses((current) => {
      const next = { ...current };
      for (const target of targets) {
        const status = next[target.id];
        if (status?.phase !== 'ready') continue;
        const kelvin = patch.kelvin === undefined ? undefined : closestKelvin(patch.kelvin, target.kind);
        next[target.id] = { phase: 'ready', snapshot: applyPatch(status.snapshot, { ...patch, kelvin }) };
      }
      return next;
    });

    const results = await Promise.allSettled(
      targets.map(async (target) => {
        const kelvin = patch.kelvin === undefined ? undefined : closestKelvin(patch.kelvin, target.kind);
        const snapshot = await writeTarget(target, bridges, { ...patch, kelvin });
        return { id: target.id, snapshot };
      }),
    );

    setStatuses((current) => {
      const next = { ...current };
      for (const result of results) {
        if (result.status !== 'fulfilled') continue;
        next[result.value.id] = { phase: 'ready', snapshot: result.value.snapshot };
      }
      return next;
    });
    for (const target of targets) held.current.delete(target.id);
    setGroupBusy(false);
  };

  const refresh = useCallback(async () => {
    if (!targets || targets.length === 0) return;
    const ticket = ++request.current;
    const next = await readTargets(targets, bridges);
    if (ticket !== request.current) return;
    setStatuses((current) => mergeStatuses(current, next, held.current));
  }, [bridges, targets]);

  useEffect(() => {
    if (!focused) return undefined;
    void refresh();
    const timer = setInterval(() => {
      void refresh();
    }, 5000);
    return () => clearInterval(timer);
  }, [focused, refresh]);

  const removeTarget = async (id: string) => {
    const next = await Database.removeTarget(id);
    setTargets(next);
    setStatuses((current) => {
      const remaining = { ...current };
      delete remaining[id];
      return remaining;
    });
  };

  return (
    <Screen>
      <ScreenHeader
        title="Lights"
        right={
          <IconButton
            accessibilityLabel="Add a light"
            onPress={() => setAdding(true)}
            renderIcon={(props) => <MaterialCommunityIcons name="plus" {...props} />}
          />
        }
      />
      {targets == null ? (
        <View style={styles.fill} />
      ) : targets.length === 0 ? (
        <View style={styles.emptyWrap}>
          <EmptyState
            renderIcon={(props) => <MaterialCommunityIcons name="lightbulb-outline" {...props} />}
            title="No lights yet"
            description="Add an Elgato Key Light, a Hue room, or a few Hue bulbs."
          />
          <View style={styles.emptyAction}>
            <PrimaryButton title="Add a light" onPress={() => setAdding(true)} />
          </View>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.accent}
              colors={[colors.accent]}
              onRefresh={() => {
                setRefreshing(true);
                void refresh().finally(() => setRefreshing(false));
              }}
            />
          }
        >
          <AllLightsCard
            lightsOn={groupOn}
            brightness={groupBrightness}
            kelvin={groupKelvin}
            minKelvin={combinedTemperatureLimits(targets).min}
            maxKelvin={combinedTemperatureLimits(targets).max}
            disabled={groupBusy}
            onChange={(patch) => {
              void changeAll(patch);
            }}
          />
          {targets.map((target) => (
            <LightCard
              key={target.id}
              target={target}
              bridges={bridges}
              status={statuses[target.id] ?? { phase: 'loading' }}
              onStatus={(id, status) => setStatuses((current) => ({ ...current, [id]: status }))}
              onHold={(id, isHeld) => {
                if (isHeld) held.current.add(id);
                else held.current.delete(id);
              }}
              onRemove={(id) => {
                void removeTarget(id);
              }}
            />
          ))}
        </ScrollView>
      )}
      {targets ? (
        <AddLightFlow
          visible={adding}
          discovery={discovery}
          bridges={bridges}
          targets={targets}
          onClose={() => setAdding(false)}
          onTargetsChange={setTargets}
          onBridgesChange={setBridges}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  emptyWrap: {
    flex: 1,
  },
  emptyAction: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
});
