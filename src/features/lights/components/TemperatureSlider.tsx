import { Text, View } from 'react-native';
import { RangeSlider } from '@shared/components/RangeSlider';
import { fontSizes, colors, fonts } from '@theme';

type Props = {
  kelvin: number | null;
  minKelvin: number;
  maxKelvin: number;
  disabled?: boolean;
  onCommit: (kelvin: number) => void;
};

export function TemperatureSlider({ kelvin, minKelvin, maxKelvin, disabled, onCommit }: Props) {
  const label = { color: colors.textMuted, fontFamily: fonts.medium, fontSize: fontSizes.caption };
  return (
    <View>
      <RangeSlider
        label="Temperature"
        minimum={minKelvin}
        maximum={maxKelvin}
        value={kelvin ?? Math.round((minKelvin + maxKelvin) / 100) * 50}
        format={(n, dragging) => (kelvin == null && !dragging ? '—' : n + ' K')}
        step={50}
        accessibilityStep={100}
        disabled={disabled}
        onCommit={onCommit}
        trackColors={colors.temperatureGradient}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={label}>Warm</Text>
        <Text style={label}>Cool</Text>
      </View>
    </View>
  );
}
