import { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { useLights } from './hooks/useLights';
import { useLightControls } from './hooks/useLightControls';
import { combinedTemperatureLimits } from './services/units';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScrollView } from 'react-native-gesture-handler';

import { EmptyState } from '@shared/components/EmptyState';
import { IconButton } from '@shared/components/IconButton';
import { Screen } from '@shared/components/Screen';
import { ScreenHeader } from '@shared/components/ScreenHeader';
import { colors, spacing } from '@theme';
import { AddLightFlow } from './components/AddLightFlow';
import { AllLightsCard } from './components/AllLightsCard';
import { PrimaryButton } from './components/form';
import { LightCard } from './components/LightCard';

export function LightsScreen() {
  const { focused, discovery, targets, bridges, setTargets, setBridges, disconnectTarget } = useLights();
  const { statuses, group, mixed, groupBusy, changeAll, refresh, onStatus, onHold } = useLightControls(
    targets,
    bridges,
    focused,
  );
  const [adding, setAdding] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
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
            lightsOn={group.on}
            mixed={mixed}
            brightness={group.brightness || 1}
            kelvin={group.temperatureMixed ? null : group.kelvin}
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
              groupBusy={groupBusy}
              bridges={bridges}
              status={statuses[target.id] ?? { phase: 'loading' }}
              onStatus={onStatus}
              onHold={onHold}
              onRemove={(id) => {
                void disconnectTarget(id);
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
