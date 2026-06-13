import { DarkTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Atlas } from '@/constants/theme';
import { AppProvider } from '@/data/AppContext';

/** Navy navigation theme so screens never flash white between transitions. */
const AtlasNavTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Atlas.signalBlue,
    background: Atlas.deepNavy,
    card: Atlas.deepNavy,
    text: Atlas.arcticWhite,
    border: Atlas.cardBorder,
    notification: Atlas.warmAmber,
  },
};

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: Atlas.deepNavy }}>
      <SafeAreaProvider>
        <AppProvider>
          <ThemeProvider value={AtlasNavTheme}>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: Atlas.deepNavy },
                animation: 'fade',
              }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="auth" />
              <Stack.Screen name="profile-setup" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="friend/[id]"
                options={{ presentation: 'card', animation: 'slide_from_right' }}
              />
            </Stack>
          </ThemeProvider>
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
