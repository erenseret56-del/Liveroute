import type { PlatformId, PlatformInfo } from '@/types';

/**
 * Delivery platforms LiveRoute works alongside. Monograms are used instead of the
 * platforms' official logos, which are trademarks; swap in official assets only
 * with the platform's permission.
 */
export const PLATFORMS: PlatformInfo[] = [
  { id: 'swiggy', name: 'Swiggy', description: 'Food & Instamart deliveries', accent: '#E8833A', monogram: 'S' },
  { id: 'zomato', name: 'Zomato', description: 'Food & Blinkit deliveries', accent: '#C94A4F', monogram: 'Z' },
  { id: 'other', name: 'Other platforms', description: 'Local couriers, Dunzo, own fleet', accent: '#557B9D', monogram: '•••' },
];

export function getPlatform(id: PlatformId | null | undefined): PlatformInfo {
  return PLATFORMS.find((p) => p.id === id) ?? PLATFORMS[0];
}
