import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/Screenheader';
import { spacing } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';

export function BackButton({ onPress }: { onPress?: () => void }) {
  const router = useRouter();
  const { colors, typography } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress ?? (() => {
        if (router.canGoBack()) router.back();
        else router.replace('/anuncios');
      })}
      style={styles.back}
    >
      <MaterialCommunityIcons name="arrow-left" size={20} color={colors.primary} />
      <Text style={[typography.label, { color: colors.primary }]}>Voltar</Text>
    </Pressable>
  );
}

export function DetailPage({ title, subtitle, children }: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const { components } = useTheme();

  return (
    <SafeAreaView style={components.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <BackButton />
        <ScreenHeader title={title} subtitle={subtitle} />
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function DetailSection({ title, fields }: {
  title: string;
  fields: { label: string; value: string }[];
}) {
  const { components, typography } = useTheme();

  return (
    <View style={[components.card, styles.section]}>
      <Text style={typography.h4}>{title}</Text>
      {fields.map(({ label, value }) => (
        <View key={label} style={styles.row}>
          <Text style={[typography.small, styles.label]}>{label}</Text>
          <Text style={[typography.body, styles.value]}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    minHeight: 44,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.sm },
  section: { padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md },
  label: { flexShrink: 1 },
  value: { flexShrink: 1, textAlign: 'right' },
});
