/**
 * Converts a direction label (e.g., "North", "Northwest") to a heading in degrees.
 *
 * @param label - The direction label from Google Maps aria-label (case-insensitive)
 * @returns The heading in degrees (0-360), or null if label cannot be parsed
 *
 * Heading mappings:
 * - North: 0°
 * - Northeast: 45°
 * - East: 90°
 * - Southeast: 135°
 * - South: 180°
 * - Southwest: 225°
 * - West: 270°
 * - Northwest: 315°
 */
export function labelToHeading(label: string): number | null {
  // Normalize the label: lowercase and trim
  const normalized = label.toLowerCase().trim();

  // Direction mappings
  const headingMap: { [key: string]: number } = {
    'north': 0,
    'northeast': 45,
    'east': 90,
    'southeast': 135,
    'south': 180,
    'southwest': 225,
    'west': 270,
    'northwest': 315,
  };

  // Try direct match first
  if (normalized in headingMap) {
    return headingMap[normalized];
  }

  // Try to find direction word in the label (for labels like "Turn North" or "Go Northwest")
  // Sort by length (longest first) to match "northwest" before "north"
  const directions = Object.entries(headingMap).sort((a, b) => b[0].length - a[0].length);

  for (const [direction, heading] of directions) {
    if (normalized.includes(direction)) {
      return heading;
    }
  }

  // If no match found, return null
  return null;
}
