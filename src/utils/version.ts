const CANONICAL_APP_VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

// Fork patch (sdaly2324): fork builds are "<upstream>-sean.<n>" (1.12.6-sean.1) so the updater can
// tell fork builds apart; every version check reads them as their upstream base. Twin of
// src/helpers/appVersion.js - keep both in step.
const FORK_VERSION_SUFFIX = /-sean\.(0|[1-9]\d*)$/;

export function upstreamAppVersion<T>(value: T): T {
  return (typeof value === "string" ? value.replace(FORK_VERSION_SUFFIX, "") : value) as T;
}

type AppVersionParts = readonly [number, number, number];

function parseCanonicalAppVersion(value: unknown): AppVersionParts | null {
  if (typeof value !== "string") return null;

  const match = CANONICAL_APP_VERSION.exec(upstreamAppVersion(value));
  if (!match) return null;

  const parts: AppVersionParts = [Number(match[1]), Number(match[2]), Number(match[3])];
  return parts.every(Number.isSafeInteger) ? parts : null;
}

export function isCanonicalAppVersion(value: unknown): value is string {
  return parseCanonicalAppVersion(value) !== null;
}

/** Returns negative when a < b, positive when a > b, and zero when equal. */
export function compareAppVersions(a: string, b: string): number {
  const left = parseCanonicalAppVersion(a);
  const right = parseCanonicalAppVersion(b);
  if (!left) return right ? -1 : 0;
  if (!right) return 1;
  for (let index = 0; index < 3; index += 1) {
    const difference = left[index] - right[index];
    if (difference !== 0) return difference;
  }
  return 0;
}
