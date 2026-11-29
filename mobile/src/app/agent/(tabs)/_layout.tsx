import { Tabs } from 'expo-router/js-tabs';
import React from 'react';

import { TabBar, type TabConfig } from '@/components/navigation/TabBar';
import { colors } from '@/constants/theme';

const CONFIG: TabConfig = {
  dashboard: { label: 'Dashboard', icon: 'grid' },
  navigate: { label: 'Navigation', icon: 'navigation' },
  deliveries: { label: 'Deliveries', icon: 'package' },
  profile: { label: 'Profile', icon: 'user' },
};

export default function AgentTabs() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} config={CONFIG} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background }, animation: 'fade' }}
    >
      <Tabs.Screen name="dashboard" />
      <Tabs.Screen name="navigate" />
      <Tabs.Screen name="deliveries" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
