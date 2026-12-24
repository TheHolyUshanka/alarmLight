import { errorMessage } from '@shared/errors';
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TextButton } from '@shared/components/TextButton';
import { ScreenHeader } from '@shared/components/ScreenHeader';
import { upsertHueBridge, upsertTarget } from '@features/alarm/services/planChanges';
import { getHueBridges } from '@storage/bridgeRepository';
import type {
  ElgatoDraft,
  HueBridgeDraft,
  HueBridgeRecord,
  SavedHueRoom,
  SavedHueSelection,
  SavedTarget,
} from '../types';
import { createId } from '../types';
import type { LanDiscovery } from '../hooks/useLanDiscovery';
import { colors, spacing } from '@theme';
import { DiscoverStep } from './DiscoverStep';
import { Hint, PrimaryButton, TextField } from './form';
import { HuePairStep } from './HuePairStep';
import { HuePickStep } from './HuePickStep';

type Step =
  | { id: 'discover' }
  | { id: 'elgato'; device: ElgatoDraft }
  | { id: 'hue-pair'; bridge: HueBridgeDraft }
  | { id: 'hue-pick'; bridge: HueBridgeRecord; mode: 'choose' | 'room' | 'lights' };

type AddLightFlowProps = {
  visible: boolean;
  discovery: LanDiscovery;
  bridges: HueBridgeRecord[];
  targets: SavedTarget[];
  onClose: () => void;
  onTargetsChange: (targets: SavedTarget[]) => void;
  onBridgesChange: (bridges: HueBridgeRecord[]) => void;
};

function titleFor(step: Step): string {
  if (step.id === 'elgato') return 'Key Light';
  if (step.id === 'hue-pair') return 'Hue Bridge';
  if (step.id === 'hue-pick') {
    if (step.mode === 'room') return 'Choose a room';
    if (step.mode === 'lights') return 'Choose lights';
    return 'Add from Hue';
  }
  return 'Add a light';
}

export function AddLightFlow({
  visible,
  discovery,
  bridges,
  targets,
  onClose,
  onTargetsChange,
  onBridgesChange,
}: AddLightFlowProps) {
  const [step, setStep] = useState<Step>({ id: 'discover' });

  useEffect(() => {
    if (!visible) setStep({ id: 'discover' });
  }, [visible]);

  const rememberBridge = async (bridge: HueBridgeRecord) => {
    await upsertHueBridge(bridge);
    onBridgesChange(await getHueBridges());
  };

  const goBack = () => {
    if (step.id === 'discover') onClose();
    else if (step.id === 'hue-pick' && step.mode !== 'choose') setStep({ ...step, mode: 'choose' });
    else setStep({ id: 'discover' });
  };

  const saveHue = async (target: SavedHueRoom | SavedHueSelection) => {
    const next = await upsertTarget(target);
    onTargetsChange(next);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={goBack} statusBarTranslucent>
      <View style={styles.fill}>
        <SafeAreaView edges={['left', 'right', 'bottom']} style={styles.fill}>
          <ScreenHeader
            title={titleFor(step)}
            left={<TextButton title={step.id === 'discover' ? 'Close' : 'Back'} onPress={goBack} />}
          />
          {step.id === 'discover' ? (
            <DiscoverStep
              discovery={discovery}
              bridges={bridges}
              targets={targets}
              onElgato={(device) => setStep({ id: 'elgato', device })}
              onPairHue={(bridge) => setStep({ id: 'hue-pair', bridge })}
              onHueReady={(bridge) => {
                void rememberBridge(bridge).then(() => {
                  setStep({ id: 'hue-pick', bridge, mode: 'choose' });
                });
              }}
            />
          ) : null}
          {step.id === 'elgato' ? (
            <ElgatoConfirm
              device={step.device}
              targets={targets}
              onSave={async (name) => {
                const next = await upsertTarget({
                  id: createId(),
                  kind: 'elgato',
                  name,
                  ip: step.device.ip,
                  port: step.device.port,
                  serialNumber: step.device.serialNumber,
                  model: step.device.model,
                });
                onTargetsChange(next);
                onClose();
              }}
            />
          ) : null}
          {step.id === 'hue-pair' ? (
            <HuePairStep
              bridge={step.bridge}
              onPaired={(bridge) => {
                void rememberBridge(bridge).then(() => {
                  setStep({ id: 'hue-pick', bridge, mode: 'choose' });
                });
              }}
            />
          ) : null}
          {step.id === 'hue-pick' ? (
            <HuePickStep
              bridge={step.bridge}
              mode={step.mode}
              existing={targets}
              onMode={(mode) => setStep({ ...step, mode })}
              onUnauthorized={() =>
                setStep({
                  id: 'hue-pair',
                  bridge: {
                    id: step.bridge.id,
                    name: step.bridge.name,
                    ip: step.bridge.ip,
                    port: step.bridge.port,
                  },
                })
              }
              onSave={saveHue}
            />
          ) : null}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function ElgatoConfirm({
  device,
  targets,
  onSave,
}: {
  device: ElgatoDraft;
  targets: SavedTarget[];
  onSave: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState(device.name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Give this light a name.');
      return;
    }
    const duplicate = targets.some(
      (target) =>
        target.kind === 'elgato' &&
        (target.ip === device.ip || (device.serialNumber != null && target.serialNumber === device.serialNumber)),
    );
    if (duplicate) {
      setError('This Key Light is already added.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(trimmed);
    } catch (caught) {
      setError(errorMessage(caught, 'The light could not be saved.'));
      setSaving(false);
    }
  };

  return (
    <View style={styles.confirm}>
      <Hint>
        {device.model ?? 'Elgato Key Light'} · {device.ip}
      </Hint>
      <TextField label="Name" value={name} onChangeText={setName} placeholder="Key Light" />
      {error ? <Hint problem>{error}</Hint> : null}
      <PrimaryButton
        title={saving ? 'Adding…' : 'Add light'}
        disabled={saving || !name.trim()}
        onPress={() => void save()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: colors.background,
  },
  confirm: {
    padding: spacing.xl,
    gap: spacing.lg,
  },
});
