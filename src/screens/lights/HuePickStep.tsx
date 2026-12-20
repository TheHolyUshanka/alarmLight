import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { HueUnauthorizedError, readHueInventory, type HueInventory } from '../../lights/hue';
import type { HueBridgeRecord, SavedHueRoom, SavedHueSelection, SavedTarget } from '../../lights/types';
import { createId, sameBridgeId } from '../../lights/types';
import { colors, spacing } from '../../theme';
import { Hint, PrimaryButton, SectionLabel, SelectRow, TextField } from './form';

type HueMode = 'choose' | 'room' | 'lights';

type HuePickStepProps = {
  bridge: HueBridgeRecord;
  mode: HueMode;
  existing: SavedTarget[];
  onMode: (mode: HueMode) => void;
  onUnauthorized: () => void;
  onSave: (target: SavedHueRoom | SavedHueSelection) => Promise<void>;
};

function sameLightSet(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false;
  const sortedLeft = [...left].sort();
  const sortedRight = [...right].sort();
  return sortedLeft.every((id, index) => id === sortedRight[index]);
}

function suggestedSelectionName(inventory: HueInventory, ids: string[]): string {
  const names = inventory.lights.filter((light) => ids.includes(light.id)).map((light) => light.name);
  if (names.length === 0) return 'Hue lights';
  if (names.length <= 2) return names.join(', ');
  return `${names.length} Hue lights`;
}

export function HuePickStep({ bridge, mode, existing, onMode, onUnauthorized, onSave }: HuePickStepProps) {
  const [inventory, setInventory] = useState<HueInventory | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<string | null>(null);
  const [selectedLights, setSelectedLights] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const onUnauthorizedRef = useRef(onUnauthorized);
  onUnauthorizedRef.current = onUnauthorized;

  useEffect(() => {
    let cancelled = false;
    readHueInventory(bridge)
      .then((next) => {
        if (!cancelled) setInventory(next);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof HueUnauthorizedError) {
          onUnauthorizedRef.current();
          return;
        }
        setLoadError(error instanceof Error ? error.message : "Can't reach the Hue Bridge.");
      });
    return () => {
      cancelled = true;
    };
  }, [bridge]);

  useEffect(() => {
    setSelectedRoom(null);
    setSelectedLights([]);
    setName('');
    setNameTouched(false);
    setSaveError(null);
  }, [mode]);

  useEffect(() => {
    if (nameTouched || !inventory || mode !== 'lights') return;
    setName(suggestedSelectionName(inventory, selectedLights));
  }, [inventory, mode, nameTouched, selectedLights]);

  const saveRoom = async () => {
    const group = inventory?.groups.find((item) => item.id === selectedRoom);
    const trimmed = name.trim();
    if (!group || !trimmed) return;
    const duplicate = existing.some(
      (target) => target.kind === 'hue-room' && sameBridgeId(target.bridgeId, bridge.id) && target.groupId === group.id,
    );
    if (duplicate) {
      setSaveError('That room is already added.');
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await onSave({
        id: createId(),
        kind: 'hue-room',
        name: trimmed,
        bridgeId: bridge.id,
        groupId: group.id,
        groupKind: group.kind,
      });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'The room could not be saved.');
      setSaving(false);
    }
  };

  const saveLights = async () => {
    const trimmed = name.trim();
    if (selectedLights.length === 0 || !trimmed) return;
    const duplicate = existing.some(
      (target) =>
        target.kind === 'hue-selection' && sameBridgeId(target.bridgeId, bridge.id) && sameLightSet(target.lightIds, selectedLights),
    );
    if (duplicate) {
      setSaveError('Those lights are already added.');
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await onSave({
        id: createId(),
        kind: 'hue-selection',
        name: trimmed,
        bridgeId: bridge.id,
        lightIds: selectedLights,
      });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'The lights could not be saved.');
      setSaving(false);
    }
  };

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
                setSelectedRoom(group.id);
                setSaveError(null);
                if (!nameTouched) setName(group.name);
              }}
              icon={<MaterialCommunityIcons name="floor-lamp" size={24} color={colors.accent} />}
            />
          );
        })}
        {inventory.groups.length > 0 ? (
          <TextField
            label="Name"
            value={name}
            onChangeText={(value) => {
              setNameTouched(true);
              setName(value);
            }}
            placeholder="Living room"
          />
        ) : null}
        {saveError ? <Hint problem>{saveError}</Hint> : null}
        {inventory.groups.length > 0 ? (
          <PrimaryButton title={saving ? 'Adding…' : 'Add room'} disabled={saving || !selectedRoom || !name.trim()} onPress={() => void saveRoom()} />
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
              setSaveError(null);
              setSelectedLights((current) => (current.includes(light.id) ? current.filter((id) => id !== light.id) : [...current, light.id]));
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
      <TextField
        label="Name"
        value={name}
        onChangeText={(value) => {
          setNameTouched(true);
          setName(value);
        }}
        placeholder="Hue lights"
      />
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
