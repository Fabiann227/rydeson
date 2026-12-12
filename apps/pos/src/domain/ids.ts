const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Ids are lowercase UUID text everywhere (architecture section 6.1). */
export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

/** Available in browsers (secure contexts) and Node alike. */
export function newId(): string {
  return crypto.randomUUID();
}
