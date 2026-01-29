export function buildStreetViewUrl(options: {
  pano: string | null;
  coordinates: string | null;
  heading: string;
  apiKey: string;
}): string {
  const { pano, coordinates, heading, apiKey } = options;

  const params = new URLSearchParams({
    key: apiKey,
    heading: heading,
    pitch: '10',
    fov: '90',
  });

  // Prefer pano if available, otherwise use coordinates
  if (pano) {
    params.set('pano', pano);
  } else if (coordinates) {
    params.set('location', coordinates);
  } else {
    // Fallback to default coordinates if neither is available
    params.set('location', '18.6048306,120.8551126');
  }

  return `https://www.google.com/maps/embed/v1/streetview?${params.toString()}`;
}

export function parseDirectionLabel(label: string): string {
  // Simplify labels like "North 50m" to just "North"
  // Or keep full label for more context
  return label;
}
