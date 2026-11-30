/** Address memory helpers: find learned doorstep knowledge for an order. */
import { parseAddressLocally } from '@/services/ai/localParser';
import { addressKey } from '@/services/memory/addressKey';
import type { ActiveOrder, AddressMemory, StructuredAddress } from '@/types';

export function findMemory(order: ActiveOrder, memories: AddressMemory[]): AddressMemory | undefined {
  const key = addressKey(order.addressText);
  return memories.find((m) => m.addressKey === key);
}

/**
 * Best available doorstep directions for an order, most specific first:
 * a confirmed customer call → address memory → the platform's typed instructions.
 */
export function directionsForOrder(order: ActiveOrder, memory: AddressMemory | undefined): { structured: StructuredAddress; origin: 'call' | 'memory' | 'platform' } {
  if (order.callDirections) return { structured: order.callDirections, origin: 'call' };
  if (memory) return { structured: memory.structured, origin: 'memory' };
  const text = [order.landmarks.length ? `Near ${order.landmarks.join(', ')}` : '', order.instructions].filter(Boolean).join('. ');
  return { structured: parseAddressLocally(text || order.addressText, 'en'), origin: 'platform' };
}

export const ORIGIN_LABEL = {
  call: 'From the customer’s call',
  memory: 'From address memory',
  platform: 'From platform instructions',
} as const;
