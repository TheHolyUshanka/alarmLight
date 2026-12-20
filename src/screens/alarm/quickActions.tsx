import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';

import type { RenderIcon } from '../../components/types';

export type QuickActionId = 'alarm' | 'light' | 'nap' | 'whiteNoise';

export type QuickActionStates = Record<QuickActionId, boolean>;

type QuickAction = {
  id: QuickActionId;
  label: string;
  renderIcon: RenderIcon;
};

export const QUICK_ACTIONS: QuickAction[] = [
  { id: 'alarm', label: 'Alarm', renderIcon: (props) => <Feather name="bell" {...props} /> },
  { id: 'light', label: 'Light', renderIcon: (props) => <Feather name="sun" {...props} /> },
  { id: 'nap', label: 'Nap', renderIcon: (props) => <MaterialCommunityIcons name="power-sleep" {...props} /> },
  { id: 'whiteNoise', label: 'White noise', renderIcon: (props) => <MaterialCommunityIcons name="waveform" {...props} /> },
];

export const DEFAULT_QUICK_ACTION_STATES: QuickActionStates = {
  alarm: true,
  light: true,
  nap: false,
  whiteNoise: false,
};
