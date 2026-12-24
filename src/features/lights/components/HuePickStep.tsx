import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, spacing } from '@theme';
import { Hint, PrimaryButton, SectionLabel, SelectRow, TextField } from './form';

import { useHueSelection, type HuePickStepProps } from '../hooks/useHueSelection';
export function HuePickStep(props: HuePickStepProps) {
  const { bridge, mode, onMode } = props;
  const {
    inventory,
    loadError,
    selectedRoom,
    selectedLights,
    name,
    saving,
    saveError,
    saveRoom,
    saveLights,
    selectRoom,
    editName,
    toggleLight,
  } = useHueSelection(props);
  if (loadError) {
    return (
      <View style={styles.content}>
        <Hint problem>{loadError}</Hint>
      </View>
    );
  }

  if (!inventory) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} />
        <Hint>Reading rooms and lights from {bridge.name}…</Hint>
      </View>
    );
  }

  if (mode === 'choose') {
    return (
      <View style={styles.content}>
        <Hint>Add a whole room, or pick the bulbs this alarm should use. {bridge.name}</Hint>
        <SelectRow
          title="A room"
          subtitle={
            inventory.groups.length === 0
              ? 'No rooms on this bridge yet'
              : `${inventory.groups.length} ${inventory.groups.length === 1 ? 'room' : 'rooms'}`
          }
          onPress={() => onMode('room')}
          icon={<MaterialCommunityIcons name="floor-lamp" size={24} color={colors.accent} />}
        />
        <SelectRow
          title="Choose lights"
          subtitle={
            inventory.lights.length === 0
              ? 'No lights on this bridge yet'
              : `${inventory.lights.length} ${inventory.lights.length === 1 ? 'light' : 'lights'}`
          }
          disabled={inventory.lights.length === 0}
          onPress={() => onMode('lights')}
          icon={<MaterialCommunityIcons name="lightbulb-multiple-outline" size={24} color={colors.accent} />}
        />
      </View>
    );
  }

  if (mode === 'room') {
    return (
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {inventory.groups.length === 0 ? (
          <Hint>No rooms are set up on this bridge. You can choose individual lights instead.</Hint>
        ) : (
          <SectionLabel>Rooms and zones</SectionLabel>
        )}
        {inventory.groups.map((group) => {
          const count = group.lightIds.length;
          return (
            <SelectRow
              key={group.id}
              title={group.name}
              subtitle={`${group.kind === 'zone' ? 'Zone' : 'Room'} · ${count} ${count === 1 ? 'light' : 'lights'}`}
              selected={selectedRoom === group.id}
              onPress={() => {
                selectRoom(group.id, group.name);
              }}
              icon={<MaterialCommunityIcons name="floor-lamp" size={24} color={colors.accent} />}
            />
          );
        })}
        {inventory.groups.length > 0 ? (
          <TextField label="Name" value={name} onChangeText={editName} placeholder="Living room" />
        ) : null}
        {saveError ? <Hint problem>{saveError}</Hint> : null}
        {inventory.groups.length > 0 ? (
          <PrimaryButton
            title={saving ? 'Adding…' : 'Add room'}
            disabled={saving || !selectedRoom || !name.trim()}
            onPress={() => void saveRoom()}
          />
        ) : (
          <PrimaryButton title="Choose lights" onPress={() => onMode('lights')} />
        )}
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <SectionLabel>Lights</SectionLabel>
      {inventory.lights.map((light) => {
        const selected = selectedLights.includes(light.id);
        const state = light.snapshot.reachable ? (light.snapshot.on ? 'On' : 'Off') : 'Unreachable';
        return (
          <SelectRow
            key={light.id}
            title={light.name}
            subtitle={state}
            selected={selected}
            onPress={() => {
              toggleLight(light.id);
            }}
            icon={
              <MaterialCommunityIcons
                name={selected ? 'checkbox-marked' : 'checkbox-blank-outline'}
                size={24}
                color={colors.accent}
              />
            }
          />
        );
      })}
      <TextField label="Name" value={name} onChangeText={editName} placeholder="Hue lights" />
      {saveError ? <Hint problem>{saveError}</Hint> : null}
      <PrimaryButton
        title={saving ? 'Adding…' : 'Add lights'}
        disabled={saving || selectedLights.length === 0 || !name.trim()}
        onPress={() => {
          void saveLights();
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.xl,
    gap: spacing.md,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
});
