import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { StyleSheet, type ColorValue } from 'react-native';

import { Atlas } from '@/constants/theme';

type IoniconName = keyof typeof Ionicons.glyphMap;

function tabIcon(name: IoniconName) {
  return ({ color, size }: { color: ColorValue; size: number }) => (
    <Ionicons name={name} color={color} size={size} />
  );
}

/** MainTabView — spec §5.1: Globe / Friends / Scan / Profile. */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Atlas.signalBlue,
        tabBarInactiveTintColor: Atlas.mistGray,
        tabBarStyle: styles.tabBar,
        sceneStyle: { backgroundColor: Atlas.deepNavy },
      }}>
      <Tabs.Screen
        name="globe"
        options={{ title: 'Globe', tabBarIcon: tabIcon('globe-outline') }}
      />
      <Tabs.Screen
        name="friends"
        options={{ title: 'Friends', tabBarIcon: tabIcon('people-outline') }}
      />
      <Tabs.Screen
        name="scan"
        options={{ title: 'Scan', tabBarIcon: tabIcon('qr-code-outline') }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', tabBarIcon: tabIcon('person-outline') }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    // Float over the content so the globe can fill the whole screen behind it.
    position: 'absolute',
    backgroundColor: 'rgba(11, 26, 46, 0.72)',
    borderTopColor: Atlas.cardBorder,
    borderTopWidth: StyleSheet.hairlineWidth,
    elevation: 0,
  },
});
