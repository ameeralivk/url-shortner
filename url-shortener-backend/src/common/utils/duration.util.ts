const UNIT_TO_MS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

/** Parses a duration string such as "15m", "7d", "30s" (or a bare number of seconds) into milliseconds. */
export function parseDurationToMs(value: string): number {
  const match = /^(\d+)(s|m|h|d)?$/.exec(value.trim());
  if (!match) {
    throw new Error(`Invalid duration string: ${value}`);
  }

  const amount = Number(match[1]);
  const unit = match[2] ?? 's';
  return amount * UNIT_TO_MS[unit];
}
