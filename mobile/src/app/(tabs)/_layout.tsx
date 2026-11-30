import { Tabs } from 'expo-router/js-tabs';
import React from 'react';

import { TabBar, type TabConfig } from '@/components/navigation/TabBar';
import { colors } from '@/constants/theme';

const CONFIG: TabConfig = {
  home: { label: 'Home', icon: 'grid' },
  orders: { label: 'Orders', icon: 'package' },
  find: { label: 'Find Customer', icon: 'phone-call' },
  history: { label: 'History', icon: 'clock' },
  profile: { label: 'Profile', icon: 'user' },
};

/** Single delivery-partner navigation. */
export default function PartnerTabs() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} config={CONFIG} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background }, animation: 'fade' }}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="orders" />
      <Tabs.Screen name="find" />
      <Tabs.Screen name="history" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
