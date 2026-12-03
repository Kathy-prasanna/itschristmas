// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules

export const VALIDATION_LIMITS = {
  FULL_NAME_MIN: 2,
  FULL_NAME_MAX: 60,
  USERNAME_MIN: 3,
  USERNAME_MAX: 24,
  USERNAME_PATTERN: /^[a-zA-Z0-9_]{3,24}$/,
  USERNAME_LOWER_PATTERN: /^[a-z0-9_]{3,24}$/,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  INVITE_TOKEN_MIN: 16,
  INVITE_TOKEN_MAX: 64,
  DARE_MIN: 1,
  DARE_MAX: 300,
  REPORT_REASON_MIN: 3,
  REPORT_REASON_MAX: 200,
  PASSWORD_MIN: 6,
} as const;

export function buildAuthHandle(usernameLower: string): string {
  return `${usernameLower}@vaangoo-family.app`;
}

export function validateFullName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < VALIDATION_LIMITS.FULL_NAME_MIN) {
    return `Full name must be at least ${VALIDATION_LIMITS.FULL_NAME_MIN} characters.`;
  }
  if (trimmed.length > VALIDATION_LIMITS.FULL_NAME_MAX) {
    return `Full name cannot exceed ${VALIDATION_LIMITS.FULL_NAME_MAX} characters.`;
  }
  return null;
}

export function validateUsername(username: string): string | null {
  const trimmed = username.trim();
  if (!VALIDATION_LIMITS.USERNAME_PATTERN.test(trimmed)) {
    return 'Username must be 3–24 characters using only letters, numbers, and underscores.';
  }
  return null;
}

export function validateDareText(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed.length < VALIDATION_LIMITS.DARE_MIN) {
    return 'Please write a festive dare before sending.';
  }
  if (trimmed.length > VALIDATION_LIMITS.DARE_MAX) {
    return `Dares are limited to ${VALIDATION_LIMITS.DARE_MAX} characters.`;
  }
  return null;
}

export function extractInviteToken(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://') || trimmed.includes('invite=')) {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://example.com/?${trimmed.replace(/^\?/, '')}`);
      const token = url.searchParams.get('invite');
      if (token) return token.trim();
    }
  } catch {
    // Fall through to raw token check
  }
  return trimmed;
}
