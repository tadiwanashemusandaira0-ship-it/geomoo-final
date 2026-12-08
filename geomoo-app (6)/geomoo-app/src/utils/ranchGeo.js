/**
 * Geomoo JavaScript Geospatial & Telemetry Utilities.
 * Handles WGS84 -> SVG pasture map projection, Haversine checks,
 * and client-side telemetry formatting.
 */

export const RANCH_BOUNDS = {
  minLat: -20.1532,
  maxLat: -20.1400,
  minLng: 28.5676,
  maxLng: 28.5844,
};

export const MAP_WIDTH = 900;
export const MAP_HEIGHT = 540;
export const MAP_PADDING = 36;

/**
 * Project a [lat, lng] coordinate pair onto the SVG pasture canvas.
 * @param {number} lat
 * @param {number} lng
 * @returns {{ x: number, y: number }}
 */
export function projectToMap(lat, lng) {
  const usableW = MAP_WIDTH - MAP_PADDING * 2;
  const usableH = MAP_HEIGHT - MAP_PADDING * 2;
  const lngRatio = (lng - RANCH_BOUNDS.minLng) / (RANCH_BOUNDS.maxLng - RANCH_BOUNDS.minLng);
  const latRatio = (RANCH_BOUNDS.maxLat - lat) / (RANCH_BOUNDS.maxLat - RANCH_BOUNDS.minLat);

  return {
    x: Number((MAP_PADDING + lngRatio * usableW).toFixed(1)),
    y: Number((MAP_PADDING + latRatio * usableH).toFixed(1)),
  };
}

/**
 * Convert an array of [lat, lng] vertices into an SVG polygon points string.
 * @param {Array<[number, number]>} polygon
 * @returns {string}
 */
export function polygonToSvgPoints(polygon) {
  return polygon
    .map(([lat, lng]) => {
      const pt = projectToMap(lat, lng);
      return `${pt.x},${pt.y}`;
    })
    .join(' ');
}

/**
 * Compute polygon visual center in SVG coordinates for labels.
 * @param {Array<[number, number]>} polygon
 * @returns {{ x: number, y: number }}
 */
export function polygonSvgCenter(polygon) {
  if (!polygon || polygon.length === 0) {
    return { x: MAP_WIDTH / 2, y: MAP_HEIGHT / 2 };
  }
  let sumX = 0;
  let sumY = 0;
  for (const [lat, lng] of polygon) {
    const pt = projectToMap(lat, lng);
    sumX += pt.x;
    sumY += pt.y;
  }
  return {
    x: Number((sumX / polygon.length).toFixed(1)),
    y: Number((sumY / polygon.length).toFixed(1)),
  };
}

/**
 * Format relative timestamp into concise human-readable text.
 * @param {string} isoString
 * @returns {string}
 */
export function formatRelativePing(isoString) {
  if (!isoString) return 'No ping';
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(isoString)) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr}h ago`;
}

/**
 * Format WGS84 decimal coordinate compactly.
 * @param {number} lat
 * @param {number} lng
 * @returns {string}
 */
export function formatCoordinates(lat, lng) {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(5)}° ${latDir}, ${Math.abs(lng).toFixed(5)}° ${lngDir}`;
}
