// GeoJSON types for MapLibre compatibility
// Follows RFC 7946 specification

export interface GeoJSONPoint {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
}

export interface GeoJSONLineString {
  type: 'LineString';
  coordinates: [number, number][]; // Array of [longitude, latitude]
}

export type GeoJSONGeometry = GeoJSONPoint | GeoJSONLineString;

export interface GeoJSONFeature<T = Record<string, unknown>> {
  type: 'Feature';
  geometry: GeoJSONGeometry;
  properties: T;
}

export interface GeoJSONFeatureCollection<T = Record<string, unknown>> {
  type: 'FeatureCollection';
  features: GeoJSONFeature<T>[];
}

// Vote history specific types
export interface VoteHistoryProperties {
  cycleStartTime: string;
  cycleEndTime: string;
  fromPanoId: string;
  toPanoId: string;
  winningLabel: string;
  winningHeading: number | null;
  totalVotes: number;
  totalVoters: number;
}

export type VoteHistoryFeature = GeoJSONFeature<VoteHistoryProperties>;
export type VoteHistoryFeatureCollection = GeoJSONFeatureCollection<VoteHistoryProperties>;
