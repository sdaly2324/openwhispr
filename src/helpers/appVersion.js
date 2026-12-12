const CANONICAL_APP_VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

// Fork patch (sdaly2324): fork builds are "<upstream>-sean.<n>" (1.12.6-sean.1) so the updater can
// tell fork builds apart; every version check reads them as their upstream base. Twin of
// src/utils/version.ts - keep both in step.
const FORK_VERSION_SUFFIX = /-sean\.(0|[1-9]\d*)$/;

function upstreamAppVersion(value) {
  return typeof value === "string" ? value.replace(FORK_VERSION_SUFFIX, "") : value;
}

function parseCanonicalAppVersion(value) {
  if (typeof value !== "string") return null;
  const match = CANONICAL_APP_VERSION.exec(upstreamAppVersion(value));
  if (!match) return null;
  const parts = match.slice(1).map(Number);
  return parts.every(Number.isSafeInteger) ? parts : null;
}

function isCanonicalAppVersion(value) {
  return parseCanonicalAppVersion(value) !== null;
}

function compareAppVersions(a, b) {
  const left = parseCanonicalAppVersion(a);
  const right = parseCanonicalAppVersion(b);
  if (!left) return right ? -1 : 0;
  if (!right) return 1;
  for (let index = 0; index < 3; index++) {
    const difference = left[index] - right[index];
    if (difference) return difference;
  }
  return 0;
}

module.exports = {
  isCanonicalAppVersion,
  parseCanonicalAppVersion,
  compareAppVersions,
  upstreamAppVersion,
};
