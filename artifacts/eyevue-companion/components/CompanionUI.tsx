import React from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type PressableProps,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useColors } from '@/hooks/useColors';

export function Page({
  title,
  eyebrow,
  subtitle,
  children,
  keyboard = false,
}: React.PropsWithChildren<{
  title: string;
  eyebrow: string;
  subtitle?: string;
  keyboard?: boolean;
}>) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const content = (
    <View style={styles.pageInner}>
      <Text style={[styles.eyebrow, { color: colors.primary }]}>{eyebrow}</Text>
      <Text style={[styles.pageTitle, { color: colors.foreground }]}>{title}</Text>
      {subtitle ? <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{subtitle}</Text> : null}
      <View style={styles.pageContent}>{children}</View>
    </View>
  );
  const contentStyle = [
    styles.scrollContent,
    {
      paddingTop: Platform.OS === 'web' ? Math.max(insets.top, 67) + 16 : insets.top + 16,
      paddingBottom: Platform.OS === 'web' ? 34 : Math.max(28, insets.bottom + 24),
    },
  ];
  return (
    <View style={[styles.page, { backgroundColor: colors.background }]}>
      {keyboard ? (
        <KeyboardAwareScrollViewCompat contentContainerStyle={contentStyle}>
          {content}
        </KeyboardAwareScrollViewCompat>
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={contentStyle}>
          {content}
        </ScrollView>
      )}
    </View>
  );
}

export function Card({ children, style }: React.PropsWithChildren<{ style?: ViewStyle }>) {
  const colors = useColors();
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style]}>{children}</View>;
}

export function SectionHeading({ children, trailing }: React.PropsWithChildren<{ trailing?: React.ReactNode }>) {
  const colors = useColors();
  return (
    <View style={styles.sectionHeading}>
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{children}</Text>
      {trailing}
    </View>
  );
}

export function ActionButton({
  title,
  onPress,
  icon,
  variant = 'primary',
  disabled = false,
  loading = false,
  testID,
}: {
  title: string;
  onPress: PressableProps['onPress'];
  icon?: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
}) {
  const colors = useColors();
  const backgroundColor = variant === 'primary'
    ? colors.primary
    : variant === 'danger'
      ? colors.destructive
      : variant === 'secondary'
        ? colors.secondary
        : 'transparent';
  const foregroundColor = variant === 'primary'
    ? colors.primaryForeground
    : variant === 'danger'
      ? colors.destructiveForeground
      : variant === 'secondary'
        ? colors.secondaryForeground
        : colors.primary;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor, borderColor: colors.border, opacity: disabled ? 0.45 : pressed ? 0.76 : 1 },
        variant === 'quiet' && styles.quietButton,
      ]}
    >
      {loading ? <ActivityIndicator color={foregroundColor} /> : icon}
      <Text style={[styles.buttonText, { color: foregroundColor }]}>{title}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  multiline = false,
  ...props
}: TextInputProps & { label: string; hint?: string }) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>{label}</Text>
      <TextInput
        {...props}
        multiline={multiline}
        placeholderTextColor={colors.mutedForeground}
        style={[
          styles.input,
          { backgroundColor: colors.background, borderColor: colors.input, color: colors.foreground },
          multiline && styles.multiline,
          props.style,
        ]}
      />
      {hint ? <Text style={[styles.fieldHint, { color: colors.mutedForeground }]}>{hint}</Text> : null}
    </View>
  );
}

export function ToggleRow({
  title,
  description,
  value,
  onValueChange,
  testID,
}: {
  title: string;
  description: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  testID?: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.toggleRow}>
      <View style={styles.toggleCopy}>
        <Text style={[styles.toggleTitle, { color: colors.foreground }]}>{title}</Text>
        <Text style={[styles.fieldHint, { color: colors.mutedForeground }]}>{description}</Text>
      </View>
      <Switch
        testID={testID}
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor={colors.card}
        accessibilityLabel={title}
      />
    </View>
  );
}

export function Notice({
  title,
  children,
  tone = 'warning',
}: React.PropsWithChildren<{ title: string; tone?: 'warning' | 'info' | 'success' }>) {
  const colors = useColors();
  const color = tone === 'warning' ? colors.destructive : colors.primary;
  return (
    <View style={[styles.notice, { backgroundColor: colors.card, borderColor: color }]}>
      <Text style={[styles.noticeTitle, { color }]}>{title}</Text>
      <Text style={[styles.noticeBody, { color: colors.foreground }]}>{children}</Text>
    </View>
  );
}

export function StatusPill({ label, good = false }: { label: string; good?: boolean }) {
  const colors = useColors();
  return (
    <View style={[styles.pill, { backgroundColor: good ? colors.accent : colors.muted }]}>
      <View style={[styles.pillDot, { backgroundColor: good ? colors.primary : colors.mutedForeground }]} />
      <Text style={[styles.pillText, { color: good ? colors.accentForeground : colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  pageInner: { paddingHorizontal: 20 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  pageTitle: { fontFamily: 'Inter_700Bold', fontSize: 31, letterSpacing: -0.8, marginTop: 7 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 21, marginTop: 7, maxWidth: 560 },
  pageContent: { gap: 16, marginTop: 22 },
  card: { borderWidth: 1, borderRadius: 22, padding: 17, gap: 13 },
  sectionHeading: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 1 },
  sectionTitle: { fontFamily: 'Inter_700Bold', fontSize: 17, letterSpacing: -0.25 },
  button: {
    alignItems: 'center',
    borderRadius: 15,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
  },
  quietButton: { borderColor: 'transparent' },
  buttonText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  field: { gap: 7 },
  fieldLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  fieldHint: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17 },
  input: {
    borderRadius: 13,
    borderWidth: 1,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    minHeight: 48,
    paddingHorizontal: 13,
    paddingVertical: 12,
  },
  multiline: { minHeight: 104, textAlignVertical: 'top' },
  toggleRow: { alignItems: 'center', flexDirection: 'row', gap: 14, justifyContent: 'space-between', paddingVertical: 8 },
  toggleCopy: { flex: 1, gap: 4 },
  toggleTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  notice: { borderLeftWidth: 3, borderRadius: 14, borderWidth: 1, gap: 6, padding: 14 },
  noticeTitle: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  noticeBody: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19 },
  pill: { alignItems: 'center', alignSelf: 'flex-start', borderRadius: 30, flexDirection: 'row', gap: 7, paddingHorizontal: 11, paddingVertical: 7 },
  pillDot: { borderRadius: 5, height: 7, width: 7 },
  pillText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
});
