import { FastifyInstance } from 'fastify';
import type { VoteHistoryDocument } from '../types/mongodb.js';
import type { GeoJSONFeatureCollection, GeoJSONLineString } from '../types/geojson.js';

export class VoteHistoryService {
  private fastify: FastifyInstance;

  constructor(fastify: FastifyInstance) {
    this.fastify = fastify;
  }

  /**
   * Record a vote cycle result
   */
  async recordVoteCycle(data: Omit<VoteHistoryDocument, '_id' | 'createdAt'>): Promise<VoteHistoryDocument> {
    const voteHistory: VoteHistoryDocument = {
      ...data,
      createdAt: new Date(),
    };

    const result = await this.fastify.databaseService.voteHistory.insertOne(voteHistory);

    return {
      ...voteHistory,
      _id: result.insertedId,
    };
  }

  /**
   * Get recent vote history with pagination
   */
  async getRecentVoteHistory(limit: number = 50, skip: number = 0): Promise<VoteHistoryDocument[]> {
    return await this.fastify.databaseService.voteHistory
      .find()
      .sort({ cycleStartTime: -1 })
      .skip(skip)
      .limit(limit)
      .toArray();
  }

  /**
   * Get vote history as GeoJSON LineString for MapLibre (shows the path taken)
   */
  async getVoteHistoryGeoJSON(
    limit: number = 100,
    startDate?: Date,
    endDate?: Date
  ): Promise<GeoJSONFeatureCollection<{
    cycleStartTime: string;
    cycleEndTime: string;
    fromPanoId: string;
    toPanoId: string;
    winningLabel: string;
    winningHeading: number | null;
    totalVotes: number;
    totalVoters: number;
  }>> {
    const query: Record<string, unknown> = {};

    if (startDate || endDate) {
      query.cycleStartTime = {};
      if (startDate) {
        (query.cycleStartTime as Record<string, unknown>).$gte = startDate;
      }
      if (endDate) {
        (query.cycleStartTime as Record<string, unknown>).$lte = endDate;
      }
    }

    const history = await this.fastify.databaseService.voteHistory
      .find(query)
      .sort({ cycleStartTime: -1 })
      .limit(limit)
      .toArray();

    // Each vote creates a LineString from fromLocation to toLocation
    return {
      type: 'FeatureCollection',
      features: history.map((vote: VoteHistoryDocument) => ({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: [
            vote.fromLocation.coordinates.coordinates,
            vote.toLocation.coordinates.coordinates,
          ],
        } as GeoJSONLineString,
        properties: {
          cycleStartTime: vote.cycleStartTime.toISOString(),
          cycleEndTime: vote.cycleEndTime.toISOString(),
          fromPanoId: vote.fromLocation.panoId,
          toPanoId: vote.toLocation.panoId,
          winningLabel: vote.winningOption.label,
          winningHeading: vote.winningOption.heading,
          totalVotes: vote.winningOption.votes,
          totalVoters: vote.totalVoters,
        },
      })),
    };
  }

  /**
   * Get vote statistics for a time period
   */
  async getVoteStatistics(startDate: Date, endDate: Date): Promise<{
    totalCycles: number;
    totalVoters: number;
    averageVotersPerCycle: number;
    uniqueLocations: number;
    topDirections: Array<{ label: string; count: number }>;
  }> {
    const history = await this.fastify.databaseService.voteHistory
      .find({
        cycleStartTime: { $gte: startDate, $lte: endDate },
      })
      .toArray();

    const totalCycles = history.length;
    const totalVoters = history.reduce((sum: number, vote: VoteHistoryDocument) => sum + vote.totalVoters, 0);
    const averageVotersPerCycle = totalCycles > 0 ? totalVoters / totalCycles : 0;

    // Track unique pano locations
    const uniquePanos = new Set<string>();
    history.forEach((vote: VoteHistoryDocument) => {
      uniquePanos.add(vote.fromLocation.panoId);
      uniquePanos.add(vote.toLocation.panoId);
    });

    // Count direction labels
    const directionCounts = new Map<string, number>();
    history.forEach((vote: VoteHistoryDocument) => {
      const label = vote.winningOption.label;
      directionCounts.set(label, (directionCounts.get(label) || 0) + 1);
    });

    const topDirections = Array.from(directionCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalCycles,
      totalVoters,
      averageVotersPerCycle,
      uniqueLocations: uniquePanos.size,
      topDirections,
    };
  }

  /**
   * Get the complete path taken by analyzing vote history
   */
  async getCompletePath(startDate?: Date, endDate?: Date): Promise<GeoJSONLineString> {
    const query: Record<string, unknown> = {};

    if (startDate || endDate) {
      query.cycleStartTime = {};
      if (startDate) {
        (query.cycleStartTime as Record<string, unknown>).$gte = startDate;
      }
      if (endDate) {
        (query.cycleStartTime as Record<string, unknown>).$lte = endDate;
      }
    }

    const history = await this.fastify.databaseService.voteHistory
      .find(query)
      .sort({ cycleStartTime: 1 }) // Oldest first
      .toArray();

    // Build continuous path from vote history
    const coordinates: [number, number][] = [];

    if (history.length > 0) {
      // Add first starting point
      coordinates.push(history[0].fromLocation.coordinates.coordinates);

      // Add all destination points
      history.forEach((vote) => {
        coordinates.push(vote.toLocation.coordinates.coordinates);
      });
    }

    return {
      type: 'LineString',
      coordinates,
    };
  }
}

export const voteHistoryService = (fastify: FastifyInstance): VoteHistoryService => {
  return new VoteHistoryService(fastify);
};
