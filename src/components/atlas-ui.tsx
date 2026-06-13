import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type TextProps,
  type TextStyle,
  View,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { Atlas, Fonts } from '@/constants/theme';
import type { User } from '@/data/types';

type TextVariant = 'display' | 'title' | 'heading' | 'body' | 'caption' | 'mono';

const VARIANT_STYLE: Record<TextVariant, TextStyle> = {
  display: { fontFamily: Fonts?.rounded, fontSize: 30, fontWeight: '700', color: Atlas.arcticWhite },
  title: { fontFamily: Fonts?.rounded, fontSize: 22, fontWeight: '600', color: Atlas.arcticWhite },
  heading: { fontFamily: Fonts?.rounded, fontSize: 17, fontWeight: '600', color: Atlas.arcticWhite },
  body: { fontFamily: Fonts?.sans, fontSize: 15, fontWeight: '400', color: Atlas.arcticWhite },
  caption: { fontFamily: Fonts?.sans, fontSize: 13, fontWeight: '400', color: Atlas.mistGray },
  mono: { fontFamily: Fonts?.mono, fontSize: 18, fontWeight: '700', letterSpacing: 3, color: Atlas.warmAmber },
};

export function AText({
  variant = 'body',
  color,
  style,
  ...rest
}: TextProps & { variant?: TextVariant; color?: string }) {
  return <Text style={[VARIANT_STYLE[variant], color ? { color } : null, style]} {...rest} />;
}

export function Screen({
  children,
  edges = ['top'],
  style,
  padded = true,
}: {
  children: ReactNode;
  edges?: Edge[];
  style?: ViewStyle;
  padded?: boolean;
}) {
  return (
    <View style={[styles.screen, style]}>
      <SafeAreaView style={[styles.flex, padded && styles.screenPad]} edges={edges}>
        {children}
      </SafeAreaView>
    </View>
  );
}

export function Card({ style, children, ...rest }: ViewProps & { children: ReactNode }) {
  return (
    <View style={[styles.card, style]} {...rest}>
      {children}
    </View>
  );
}

export function Avatar({ user, size = 48 }: { user: Pick<User, 'avatarEmoji' | 'displayName'>; size?: number }) {
  const initial = user.displayName?.trim()?.[0]?.toUpperCase() ?? '?';
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2 },
      ]}>
      <Text style={{ fontSize: size * 0.5 }}>{user.avatarEmoji ?? initial}</Text>
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  disabled,
  loading,
  variant = 'primary',
  style,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'secondary';
  style?: ViewStyle;
}) {
  const isSecondary = variant === 'secondary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        isSecondary ? styles.buttonSecondary : styles.buttonPrimary,
        (disabled || loading) && styles.buttonDisabled,
        pressed && !disabled && styles.buttonPressed,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={isSecondary ? Atlas.arcticWhite : Atlas.deepNavy} />
      ) : (
        <Text
          style={[styles.buttonText, { color: isSecondary ? Atlas.arcticWhite : Atlas.deepNavy }]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: Atlas.deepNavy },
  screenPad: { paddingHorizontal: 20 },
  card: {
    backgroundColor: Atlas.softBlack,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Atlas.cardBorder,
    padding: 16,
  },
  avatar: {
    backgroundColor: Atlas.navyElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Atlas.cardBorder,
  },
  button: {
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  buttonPrimary: { backgroundColor: Atlas.signalBlue },
  buttonSecondary: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Atlas.cardBorder,
  },
  buttonDisabled: { opacity: 0.45 },
  buttonPressed: { opacity: 0.85 },
  buttonText: { fontSize: 16, fontWeight: '600' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: Atlas.cardBorder, marginVertical: 4 },
});
