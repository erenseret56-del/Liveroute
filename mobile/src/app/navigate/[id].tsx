import { useLocalSearchParams } from 'expo-router';
import React from 'react';

import { NavigationView } from '@/components/navigation/NavigationView';

export default function AgentNavigate() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <NavigationView deliveryId={id} />;
}
