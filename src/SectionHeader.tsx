import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Palette } from './readingAppearance';

export function SectionHeader({ title, colors, action }: { title: string; colors: Palette; action: ReactNode }) {
  return <View style={[styles.header, { borderColor: colors.line }]}>
    <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, { color: colors.ink }]}>{title}</Text>
    {action}
  </View>;
}

const styles = StyleSheet.create({
  header: { minHeight: 56, paddingHorizontal: 20, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { flex: 1, fontSize: 22, fontWeight: '700' },
});
