import { errorMessage, UserVisibleError } from '@shared/errors';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { readElgatoInfo, isElgatoLight } from '../services/elgato';
import { HueUnauthorizedError, readHueBridge, readHueInventory } from '../services/hue';
import { identifyAddress } from '../services/identify';
import { parseIpv4 } from '../services/http';
import type { ElgatoDraft, HueBridgeDraft, HueBridgeRecord, SavedTarget } from '../types';
import { sameBridgeId } from '../types';
import type { DiscoveredElgato, DiscoveredHue, LanDiscovery } from '../hooks/useLanDiscovery';
import { colors, spacing } from '@theme';
import { Hint, PrimaryButton, SectionLabel, SelectRow, TextField } from './form';

type DiscoverStepProps = {
  discovery: LanDiscovery;
  bridges: HueBridgeRecord[];
  targets: SavedTarget[];
  onElgato: (device: ElgatoDraft) => void;
  onPairHue: (bridge: HueBridgeDraft) => void;
  onHueReady: (bridge: HueBridgeRecord) => void;
};

function elgatoSaved(targets: SavedTarget[], device: { ip: string; serialNumber: string | null }): boolean {
  return targets.some(
    (target) =>
      target.kind === 'elgato' &&
      (target.ip === device.ip || (device.serialNumber != null && target.serialNumber === device.serialNumber)),
  );
}

export function DiscoverStep({ discovery, bridges, targets, onElgato, onPairHue, onHueReady }: DiscoverStepProps) {
  const [address, setAddress] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const openHue = async (device: DiscoveredHue, keepBusy = false) => {
    if (!keepBusy) setBusyKey(device.key);
    setLookupError(null);
    try {
      const config = await readHueBridge(device.ip, device.port);
      const draft: HueBridgeDraft = { id: config.id, name: config.name, ip: device.ip, port: device.port };
      const existing = bridges.find((bridge) => sameBridgeId(bridge.id, draft.id));
      if (!existing) {
        onPairHue(draft);
        return;
      }
      const updated: HueBridgeRecord = { ...existing, ...draft };
      try {
        await readHueInventory(updated);
      } catch (error) {
        if (error instanceof HueUnauthorizedError) {
          onPairHue(draft);
          return;
        }
        throw error;
      }
      onHueReady(updated);
    } catch (error) {
      setLookupError(errorMessage(error, "Can't reach the Hue Bridge."));
    } finally {
      if (!keepBusy) setBusyKey(null);
    }
  };

  const openElgato = async (device: DiscoveredElgato) => {
    setBusyKey(device.key);
    setLookupError(null);
    try {
      const draft: ElgatoDraft = device.confirmedLight
        ? {
            name: device.name,
            model: device.model,
            ip: device.ip,
            port: device.port,
            serialNumber: device.serialNumber,
          }
        : await (async () => {
            const info = await readElgatoInfo(device.ip, device.port);
            if (!isElgatoLight(info))
              throw new UserVisibleError('That device is an Elgato accessory, but not a light.');
            return {
              name: info.name,
              model: info.productName,
              ip: device.ip,
              port: device.port,
              serialNumber: info.serialNumber,
            };
          })();
      if (elgatoSaved(targets, draft)) {
        setLookupError('This Key Light is already added.');
        return;
      }
      onElgato(draft);
    } catch (error) {
      setLookupError(errorMessage(error, "Can't reach this light."));
    } finally {
      setBusyKey(null);
    }
  };

  const findByIp = async () => {
    const ip = parseIpv4(address);
    if (!ip) {
      setLookupError('Enter an IP address like 192.168.1.20.');
      return;
    }
    setLookupError(null);
    setBusyKey('lookup');
    try {
      const found = await identifyAddress(ip);
      if (found.kind === 'elgato') {
        if (elgatoSaved(targets, found)) {
          setLookupError('This Key Light is already added.');
          return;
        }
        onElgato(found);
        return;
      }
      await openHue(
        { key: `lookup:${ip}`, name: found.name, ip: found.ip, port: found.port, bridgeId: found.id },
        true,
      );
    } catch (error) {
      setLookupError(errorMessage(error, 'Nothing answered at that address.'));
    } finally {
      setBusyKey(null);
    }
  };

  const busy = busyKey != null;
  const nothingFound = discovery.elgato.length === 0 && discovery.hue.length === 0;

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Hint>Elgato lights and the Hue Bridge have to be on the same Wi-Fi as this phone.</Hint>
      <TextField
        label="IP address"
        value={address}
        onChangeText={setAddress}
        placeholder="192.168.1.20"
        keyboardType="numbers-and-punctuation"
        autoCapitalize="none"
        editable={!busy}
        onSubmitEditing={() => {
          void findByIp();
        }}
      />
      <PrimaryButton
        title={busyKey === 'lookup' ? 'Looking…' : 'Find'}
        disabled={busy}
        onPress={() => {
          void findByIp();
        }}
      />
      {lookupError ? <Hint problem>{lookupError}</Hint> : null}

      <SectionLabel>On this network</SectionLabel>
      {discovery.error ? <Hint problem>{discovery.error}</Hint> : null}
      {discovery.scanning && nothingFound ? <Hint>Looking for Elgato lights and Hue Bridges…</Hint> : null}
      {!discovery.scanning && nothingFound && !discovery.error ? (
        <Hint>Nothing showed up. Check the Wi-Fi, or enter an IP address.</Hint>
      ) : null}

      {discovery.elgato.map((device) => {
        const saved = elgatoSaved(targets, device);
        return (
          <SelectRow
            key={device.key}
            title={device.name}
            subtitle={saved ? `${device.ip} · Already added` : `${device.model ?? 'Elgato'} · ${device.ip}`}
            disabled={busy || saved}
            busy={busyKey === device.key}
            onPress={() => {
              void openElgato(device);
            }}
            icon={<MaterialCommunityIcons name="flashlight" size={24} color={colors.accent} />}
          />
        );
      })}
      {discovery.hue.map((device) => (
        <SelectRow
          key={device.key}
          title={device.name}
          subtitle={`Hue Bridge · ${device.ip}`}
          disabled={busy}
          busy={busyKey === device.key}
          onPress={() => {
            void openHue(device);
          }}
          icon={<MaterialCommunityIcons name="bridge" size={24} color={colors.accent} />}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.xl,
    gap: spacing.md,
  },
});
