import { errorMessage } from '@shared/errors';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { createHueUser, HueLinkButtonError } from '../services/hue';
import { DeviceUnreachableError } from '../services/http';
import type { HueBridgeDraft, HueBridgeRecord } from '../types';
import { colors, spacing } from '@theme';
import { Hint, PrimaryButton } from './form';

const PAIR_WINDOW_MS = 30_000;

type HuePairStepProps = {
  bridge: HueBridgeDraft;
  onPaired: (bridge: HueBridgeRecord) => void;
};

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function HuePairStep({ bridge, onPaired }: HuePairStepProps) {
  const [attempt, setAttempt] = useState(0);
  const [waiting, setWaiting] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const onPairedRef = useRef(onPaired);
  onPairedRef.current = onPaired;
  const bridgeRef = useRef(bridge);
  bridgeRef.current = bridge;

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const deadline = Date.now() + PAIR_WINDOW_MS;
    let sawBridge = false;
    const current = bridgeRef.current;

    const pair = async () => {
      setWaiting(true);
      setError(null);
      while (!cancelled && Date.now() < deadline) {
        try {
          const username = await createHueUser(current.ip, current.port, controller.signal);
          if (!cancelled) {
            onPairedRef.current({ ...current, username });
          }
          return;
        } catch (caught) {
          if (cancelled || controller.signal.aborted) return;
          if (caught instanceof HueLinkButtonError) {
            sawBridge = true;
            await wait(1500);
            continue;
          }
          if (caught instanceof DeviceUnreachableError) {
            await wait(1500);
            continue;
          }
          setWaiting(false);
          setError(errorMessage(caught, "Can't reach the Hue Bridge."));
          return;
        }
      }
      if (!cancelled) {
        setWaiting(false);
        setError(sawBridge ? 'The link button was not pressed in time.' : "Can't reach the Hue Bridge.");
      }
    };

    void pair();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [attempt]);

  return (
    <View style={styles.content}>
      <Hint>Press the round link button on the Hue Bridge. This screen waits about 30 seconds.</Hint>
      <Hint>
        {bridge.name} · {bridge.ip}
      </Hint>
      {waiting ? (
        <View style={styles.waiting}>
          <ActivityIndicator color={colors.accent} />
          <Hint>Waiting for the link button…</Hint>
        </View>
      ) : null}
      {error ? <Hint problem>{error}</Hint> : null}
      {error ? (
        <PrimaryButton
          title="Try again"
          onPress={() => {
            setAttempt((current) => current + 1);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.xl,
    gap: spacing.lg,
  },
  waiting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
});
