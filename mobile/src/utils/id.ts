export function uid(prefix = ''): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const time = Date.now().toString(36).slice(-5);
  return `${prefix}${time}${rand}`;
}

export function orderId(): string {
  const n = Math.floor(100000 + Math.random() * 900000);
  return `LR-${n}`;
}
