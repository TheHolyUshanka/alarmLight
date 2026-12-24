import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { CityData } from 'city-timezones';

import { fontSizes, colors, fonts, radii, spacing } from '@theme';
import { cityListKey, searchCities, toHomeCity } from './cities';
import type { HomeCity } from '@features/alarm/homeCity';

type CityPickerProps = {
  selected: HomeCity | null;
  onSelect: (city: HomeCity) => void;
};

function isSelected(city: CityData, selected: HomeCity | null): boolean {
  if (!selected) return false;
  return (
    selected.name === city.city &&
    selected.country === city.country &&
    selected.latitude === city.lat &&
    selected.longitude === city.lng
  );
}

export function CityPicker({ selected, onSelect }: CityPickerProps) {
  const [query, setQuery] = useState('');
  const results = useMemo(() => searchCities(query), [query]);

  return (
    <View style={styles.fill}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search for a city"
        placeholderTextColor={colors.textMuted}
        autoCorrect={false}
        autoCapitalize="words"
        style={styles.search}
        accessibilityLabel="Search for a city"
      />
      <FlatList
        data={results}
        keyExtractor={cityListKey}
        keyboardShouldPersistTaps="handled"
        style={styles.listFill}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>No cities match that search.</Text>}
        renderItem={({ item }) => {
          const chosen = isSelected(item, selected);
          const label = `${item.city}, ${item.country}`;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: chosen }}
              accessibilityLabel={label}
              onPress={() => onSelect(toHomeCity(item))}
              style={[styles.row, chosen && styles.rowSelected]}
            >
              <Text style={styles.name}>{label}</Text>
              {item.province ? <Text style={styles.province}>{item.province}</Text> : null}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  listFill: {
    flex: 1,
  },
  search: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.lg,
    fontFamily: fonts.medium,
    fontSize: fontSizes.body,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  list: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  empty: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.label,
    lineHeight: 20,
    color: colors.textMuted,
  },
  row: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xxs,
  },
  rowSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  name: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.body,
    color: colors.textPrimary,
  },
  province: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.detail,
    color: colors.textSecondary,
  },
});
