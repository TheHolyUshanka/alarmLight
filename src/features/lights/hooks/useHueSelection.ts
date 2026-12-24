import { errorMessage } from '@shared/errors';
import { useEffect, useRef, useState } from 'react';
import { HueUnauthorizedError, readHueInventory, type HueInventory } from '../services/hue';
import type { HueBridgeRecord, SavedHueRoom, SavedHueSelection, SavedTarget } from '../types';
import { createId, sameBridgeId } from '../types';

type HueMode = 'choose' | 'room' | 'lights';

export type HuePickStepProps = {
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

/** Rooms keep the group ID. A custom selection keeps individual bulb IDs and
 * compares them as a set. Preserve the suggested name only until the first edit. */
export function useHueSelection({ bridge, mode, existing, onUnauthorized, onSave }: HuePickStepProps) {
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
        setLoadError(errorMessage(error, "Can't reach the Hue Bridge."));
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
      (target) =>
        target.kind === 'hue-room' && sameBridgeId(target.bridgeId, bridge.id) && target.groupId === group.id,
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
      setSaveError(errorMessage(error, 'The room could not be saved.'));
      setSaving(false);
    }
  };

  const saveLights = async () => {
    const trimmed = name.trim();
    if (selectedLights.length === 0 || !trimmed) return;
    const duplicate = existing.some(
      (target) =>
        target.kind === 'hue-selection' &&
        sameBridgeId(target.bridgeId, bridge.id) &&
        sameLightSet(target.lightIds, selectedLights),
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
      setSaveError(errorMessage(error, 'The lights could not be saved.'));
      setSaving(false);
    }
  };

  function selectRoom(id: string, title: string) {
    setSelectedRoom(id);
    setSaveError(null);
    if (!nameTouched) setName(title);
  }
  function editName(value: string) {
    setNameTouched(true);
    setName(value);
  }
  function toggleLight(id: string) {
    setSaveError(null);
    setSelectedLights((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }
  return {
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
  };
}
