/**
 * Platform adapters. LiveRoute only sees a platform's orders through an authorised
 * partner integration. None exists in this prototype, so every platform uses the
 * clearly labelled demo adapter. A real adapter implements the same interface.
 */
import { buildDemoState } from '@/data/demo';
import type { ActiveOrder, PlatformConnection, PlatformId } from '@/types';

export interface PlatformAdapter {
  platform: PlatformId;
  connection: PlatformConnection;
  /** Shown under the platform name. */
  connectionLabel: string;
  fetchOrders(): Promise<ActiveOrder[]>;
}

class DemoPlatformAdapter implements PlatformAdapter {
  connection: PlatformConnection = 'demo';
  connectionLabel = 'Demo adapter · sample orders';
  constructor(public platform: PlatformId) {}
  async fetchOrders(): Promise<ActiveOrder[]> {
    return buildDemoState().orders.filter((o) => o.platform === this.platform);
  }
}

export function getAdapter(platform: PlatformId): PlatformAdapter {
  return new DemoPlatformAdapter(platform);
}

export const CONNECTION_LABEL: Record<PlatformConnection, string> = {
  demo: 'Demo adapter',
  connected: 'Connected',
  unavailable: 'Not connected',
};
