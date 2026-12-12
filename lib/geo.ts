const EARTH_RADIUS_M = 6_371_000;

export const BASE_CENTER = {
  lat: 15.3647,
  lng: 75.124,
} as const;

export const RESPONDER_SPEED_MPS = 5;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Haversine distance between two WGS84 coordinates in meters.
 */
export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

/**
 * Offset a coordinate by northMeters and eastMeters.
 */
export function offsetLatLng(
  lat: number,
  lng: number,
  northMeters: number,
  eastMeters: number
): { lat: number; lng: number } {
  const dLat = (northMeters / EARTH_RADIUS_M) * (180 / Math.PI);
  const dLng =
    (eastMeters / (EARTH_RADIUS_M * Math.cos(toRad(lat)))) * (180 / Math.PI);
  return {
    lat: Number((lat + dLat).toFixed(6)),
    lng: Number((lng + dLng).toFixed(6)),
  };
}

/**
 * Move a responder coordinate toward a target coordinate by `stepMeters`.
 */
export function moveTowards(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  stepMeters: number
): { lat: number; lng: number; arrived: boolean } {
  const dist = haversineMeters(fromLat, fromLng, toLat, toLng);
  if (dist <= stepMeters || dist < 3) {
    return { lat: toLat, lng: toLng, arrived: true };
  }
  const ratio = stepMeters / dist;
  return {
    lat: Number((fromLat + (toLat - fromLat) * ratio).toFixed(6)),
    lng: Number((fromLng + (toLng - fromLng) * ratio).toFixed(6)),
    arrived: false,
  };
}

/**
 * Generate the next simulated walking coordinate near the user's current position.
 */
export function nextWalkingPoint(
  currentLat: number,
  currentLng: number,
  stepIndex: number
): { lat: number; lng: number } {
  const angle = (stepIndex * 35 * Math.PI) / 180;
  const speedMeters = 4.2; // gentle walking drift every 3s
  const north = Math.cos(angle) * speedMeters + 1.1;
  const east = Math.sin(angle) * speedMeters + 0.8;
  return offsetLatLng(currentLat, currentLng, north, east);
}

export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

export function formatEstimatedEta(meters: number): string {
  const seconds = Math.max(0, Math.round(meters / RESPONDER_SPEED_MPS));
  if (seconds < 60) {
    return `~${seconds}s`;
  }
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem > 0 ? `~${mins}m ${rem}s` : `~${mins}m`;
}

export function formatTimeAgo(isoTimestamp: string, nowMs = Date.now()): string {
  const diffSec = Math.max(
    0,
    Math.floor((nowMs - new Date(isoTimestamp).getTime()) / 1000)
  );
  if (diffSec < 60) return `${diffSec} s ago`;
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins < 60) return `${mins}m ${secs}s ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m ago`;
}
