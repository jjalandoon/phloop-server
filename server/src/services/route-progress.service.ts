import { FastifyInstance } from 'fastify';
import type { ObjectId } from 'mongodb';
import type { RouteProgressDocument } from '../types/mongodb.js';
import type { GeoJSONLineString, GeoJSONFeatureCollection } from '../types/geojson.js';

export class RouteProgressService {
  private fastify: FastifyInstance;

  constructor(fastify: FastifyInstance) {
    this.fastify = fastify;
  }

  /**
   * Create a new route session
   */
  async createRouteSession(sessionId: string, initialPano: string, initialHeading: number, coordinates: [number, number]): Promise<RouteProgressDocument> {
    const route: RouteProgressDocument = {
      sessionId,
      startTime: new Date(),
      lastUpdateTime: new Date(),
      route: {
        type: 'LineString',
        coordinates: [coordinates], // Start with initial position
      },
      waypoints: [
        {
          panoId: initialPano,
          heading: initialHeading,
          timestamp: new Date(),
          coordinates,
        },
      ],
      checkpointsReached: [],
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await this.fastify.databaseService.routeProgress.insertOne(route);

    return {
      ...route,
      _id: result.insertedId,
    };
  }

  /**
   * Add a waypoint to the active route
   */
  async addWaypoint(
    sessionId: string,
    panoId: string,
    heading: number,
    coordinates: [number, number]
  ): Promise<boolean> {
    const waypoint = {
      panoId,
      heading,
      timestamp: new Date(),
      coordinates,
    };

    const result = await this.fastify.databaseService.routeProgress.updateOne(
      { sessionId, isActive: true },
      {
        $push: {
          'route.coordinates': coordinates,
          waypoints: waypoint,
        },
        $set: {
          lastUpdateTime: new Date(),
          updatedAt: new Date(),
        },
      }
    );

    return result.modifiedCount > 0;
  }

  /**
   * Mark a checkpoint as reached
   */
  async reachCheckpoint(sessionId: string, checkpointId: ObjectId): Promise<boolean> {
    const result = await this.fastify.databaseService.routeProgress.updateOne(
      { sessionId, isActive: true },
      {
        $addToSet: { checkpointsReached: checkpointId },
        $set: {
          currentCheckpoint: checkpointId,
          updatedAt: new Date(),
        },
      }
    );

    return result.modifiedCount > 0;
  }

  /**
   * Get active route session
   */
  async getActiveRoute(sessionId: string): Promise<RouteProgressDocument | null> {
    return await this.fastify.databaseService.routeProgress.findOne({
      sessionId,
      isActive: true,
    });
  }

  /**
   * Get route as GeoJSON LineString for MapLibre
   */
  async getRouteGeoJSON(sessionId: string): Promise<GeoJSONLineString | null> {
    const route = await this.getActiveRoute(sessionId);
    return route?.route || null;
  }

  /**
   * Get all routes as GeoJSON FeatureCollection
   */
  async getAllRoutesGeoJSON(activeOnly: boolean = false): Promise<GeoJSONFeatureCollection<{
    sessionId: string;
    startTime: string;
    waypointCount: number;
    checkpointsReached: number;
    isActive: boolean;
  }>> {
    const query = activeOnly ? { isActive: true } : {};

    const routes = await this.fastify.databaseService.routeProgress
      .find(query)
      .sort({ lastUpdateTime: -1 })
      .toArray();

    return {
      type: 'FeatureCollection',
      features: routes.map((route: RouteProgressDocument) => ({
        type: 'Feature',
        geometry: route.route,
        properties: {
          sessionId: route.sessionId,
          startTime: route.startTime.toISOString(),
          waypointCount: route.waypoints.length,
          checkpointsReached: route.checkpointsReached.length,
          isActive: route.isActive,
        },
      })),
    };
  }

  /**
   * End a route session
   */
  async endRouteSession(sessionId: string): Promise<boolean> {
    const result = await this.fastify.databaseService.routeProgress.updateOne(
      { sessionId, isActive: true },
      {
        $set: {
          isActive: false,
          updatedAt: new Date(),
        },
      }
    );

    return result.modifiedCount > 0;
  }

  /**
   * Calculate total distance traveled (approximate using Haversine formula)
   */
  async calculateDistance(sessionId: string): Promise<number> {
    const route = await this.getActiveRoute(sessionId);
    if (!route || route.route.coordinates.length < 2) {
      return 0;
    }

    let totalDistance = 0;
    const coords = route.route.coordinates;

    for (let i = 0; i < coords.length - 1; i++) {
      totalDistance += this.haversineDistance(
        coords[i][1], coords[i][0],  // lat1, lon1
        coords[i + 1][1], coords[i + 1][0]  // lat2, lon2
      );
    }

    return totalDistance;
  }

  /**
   * Haversine formula to calculate distance between two coordinates
   * Returns distance in meters
   */
  private haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }
}

export const routeProgressService = (fastify: FastifyInstance): RouteProgressService => {
  return new RouteProgressService(fastify);
};
