import { Tabs } from 'expo-router/js-tabs';
import React from 'react';

import { TabBar, type TabConfig } from '@/components/navigation/TabBar';
import { colors } from '@/constants/theme';

const CONFIG: TabConfig = {
  home: { label: 'Home', icon: 'home' },
  addresses: { label: 'Addresses', icon: 'map-pin' },
  deliveries: { label: 'Deliveries', icon: 'package' },
  profile: { label: 'Profile', icon: 'user' },
};

export default function CustomerTabs() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} config={CONFIG} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background }, animation: 'fade' }}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="addresses" />
      <Tabs.Screen name="deliveries" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
