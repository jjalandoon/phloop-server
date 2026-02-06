/**
 * Test fixtures for integration tests
 */

export const testDirections = [
  { pano: 'pano-north', label: 'North', heading: 0 },
  { pano: 'pano-south', label: 'South', heading: 180 },
  { pano: 'pano-east', label: 'East', heading: 90 },
  { pano: 'pano-west', label: 'West', heading: 270 },
]

export const testCheckpoints = [
  {
    name: 'Start Point',
    description: 'The beginning of the route',
    order: 1,
    location: {
      type: 'Point' as const,
      coordinates: [-122.4194, 37.7749] as [number, number],
    },
    panoId: 'start-pano-123',
    heading: 45,
    region: 'San Francisco',
    isActive: true,
  },
  {
    name: 'Midpoint',
    description: 'Halfway there',
    order: 2,
    location: {
      type: 'Point' as const,
      coordinates: [-122.4084, 37.7849] as [number, number],
    },
    panoId: 'mid-pano-456',
    heading: 90,
    region: 'San Francisco',
    isActive: true,
  },
  {
    name: 'End Point',
    description: 'The destination',
    order: 3,
    location: {
      type: 'Point' as const,
      coordinates: [-122.3974, 37.7949] as [number, number],
    },
    panoId: 'end-pano-789',
    heading: 135,
    region: 'San Francisco',
    isActive: true,
  },
]

export const testVoteHistory = {
  cycleStartTime: new Date('2024-01-01T10:00:00Z'),
  cycleEndTime: new Date('2024-01-01T10:00:07Z'),
  fromLocation: {
    panoId: 'from-pano-abc',
    heading: 45,
    coordinates: {
      type: 'Point' as const,
      coordinates: [-122.4194, 37.7749] as [number, number],
    },
  },
  toLocation: {
    panoId: 'to-pano-def',
    heading: 90,
    coordinates: {
      type: 'Point' as const,
      coordinates: [-122.4084, 37.7849] as [number, number],
    },
  },
  votingOptions: [
    { panoId: 'pano-north', label: 'North', heading: 0, votes: 5 },
    { panoId: 'pano-south', label: 'South', heading: 180, votes: 2 },
    { panoId: 'pano-east', label: 'East', heading: 90, votes: 3 },
  ],
  winningOption: { panoId: 'pano-north', label: 'North', heading: 0, votes: 5 },
  totalVoters: 10,
}

export const testPanoramaData = {
  pano: 'current-pano-xyz',
  heading: '45',
  coordinates: {
    lat: '37.7749',
    lng: '-122.4194',
  },
}

export const testCoordinates = {
  sanFrancisco: { lat: 37.7749, lng: -122.4194 },
  newYork: { lat: 40.7128, lng: -74.006 },
  london: { lat: 51.5074, lng: -0.1278 },
}

export function createTestVoteHistoryGeoJSON(count: number = 3) {
  const features = []
  const baseTime = new Date('2024-01-01T10:00:00Z').getTime()

  for (let i = 0; i < count; i++) {
    const startTime = new Date(baseTime + i * 7000)
    const endTime = new Date(baseTime + (i + 1) * 7000)

    features.push({
      type: 'Feature' as const,
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [-122.4194 + i * 0.001, 37.7749 + i * 0.001],
          [-122.4184 + i * 0.001, 37.7759 + i * 0.001],
        ],
      },
      properties: {
        cycleStartTime: startTime.toISOString(),
        cycleEndTime: endTime.toISOString(),
        fromPanoId: `from-pano-${i}`,
        toPanoId: `to-pano-${i}`,
        winningLabel: ['North', 'East', 'South', 'West'][i % 4],
        winningHeading: (i * 90) % 360,
        totalVotes: 5 + i,
        totalVoters: 3 + i,
      },
    })
  }

  return {
    type: 'FeatureCollection' as const,
    features,
  }
}

export function createTestCheckpointsGeoJSON() {
  return {
    type: 'FeatureCollection' as const,
    features: testCheckpoints.map((cp) => ({
      type: 'Feature' as const,
      geometry: cp.location,
      properties: {
        name: cp.name,
        description: cp.description,
        order: cp.order,
        panoId: cp.panoId,
        region: cp.region,
      },
    })),
  }
}
