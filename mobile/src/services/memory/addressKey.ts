/**
 * Normalised key for a delivery address, so knowledge learned on one platform is
 * found again when the same doorstep appears on another platform.
 */
const NOISE = /\b(no|number|flat|house|h|door|plot|near|opp|opposite|the|and|bengaluru|bangalore|karnataka|india)\b/g;

export function addressKey(addressText: string): string {
  return addressText
    .toLowerCase()
    .replace(/[#,./\\-]/g, ' ')
    .replace(NOISE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
