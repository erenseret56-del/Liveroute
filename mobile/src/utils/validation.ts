export function validateName(v: string): string | null {
  if (!v.trim()) return 'Name is required.';
  if (v.trim().length < 2) return 'Name looks too short.';
  return null;
}

/** Indian mobile number: optional +91, 10 digits starting 6–9. */
export function validatePhone(v: string): string | null {
  const digits = v.replace(/[\s-]/g, '').replace(/^\+?91/, '');
  if (!digits) return 'Phone number is required.';
  if (!/^[6-9]\d{9}$/.test(digits)) return 'Enter a valid 10-digit Indian mobile number.';
  return null;
}

export function validateEmail(v: string): string | null {
  if (!v.trim()) return null; // optional
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())) return 'Enter a valid email address.';
  return null;
}

export function validateTranscript(v: string): string | null {
  const t = v.trim();
  if (!t) return 'Describe your doorstep before continuing.';
  if (t.split(/\s+/).length < 3) return 'Add a little more detail — at least a landmark and a direction.';
  return null;
}
