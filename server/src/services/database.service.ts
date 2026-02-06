import { FastifyInstance } from 'fastify';
import type { Collection, Db } from 'mongodb';
import type {
  CheckpointDocument,
  VoteHistoryDocument,
  RouteProgressDocument,
  LoopProgressDocument,
  VoteStatisticsDocument,
} from '../types/mongodb.js';

export class DatabaseService {
  private fastify: FastifyInstance;
  private db?: Db;

  constructor(fastify: FastifyInstance) {
    this.fastify = fastify;
  }

  private getDb(): Db {
    if (!this.fastify.mongo?.db) {
      throw new Error('MongoDB not initialized');
    }
    if (!this.db) {
      this.db = this.fastify.mongo.db;
    }
    return this.db;
  }

  // Collection getters with proper typing
  get checkpoints(): Collection<CheckpointDocument> {
    return this.getDb().collection<CheckpointDocument>('checkpoints');
  }

  get voteHistory(): Collection<VoteHistoryDocument> {
    return this.getDb().collection<VoteHistoryDocument>('vote_history');
  }

  get routeProgress(): Collection<RouteProgressDocument> {
    return this.getDb().collection<RouteProgressDocument>('route_progress');
  }

  get loopProgress(): Collection<LoopProgressDocument> {
    return this.getDb().collection<LoopProgressDocument>('loop_progress');
  }

  get voteStatistics(): Collection<VoteStatisticsDocument> {
    return this.getDb().collection<VoteStatisticsDocument>('vote_statistics');
  }

  /**
   * Initialize database indexes for optimal query performance
   */
  async initializeIndexes(): Promise<void> {
    try {
      // Checkpoints indexes
      await this.checkpoints.createIndex({ order: 1 }, { unique: true });
      await this.checkpoints.createIndex({ location: '2dsphere' }); // Geospatial index for location queries
      await this.checkpoints.createIndex({ isActive: 1 });
      await this.checkpoints.createIndex({ region: 1 });

      // Vote history indexes
      await this.voteHistory.createIndex({ cycleStartTime: -1 }); // Most recent first
      await this.voteHistory.createIndex({ 'fromLocation.panoId': 1 });
      await this.voteHistory.createIndex({ 'toLocation.panoId': 1 });
      await this.voteHistory.createIndex({ createdAt: -1 });
      await this.voteHistory.createIndex({ 'fromLocation.coordinates': '2dsphere' });
      await this.voteHistory.createIndex({ 'toLocation.coordinates': '2dsphere' });

      // Route progress indexes
      await this.routeProgress.createIndex({ sessionId: 1 }, { unique: true });
      await this.routeProgress.createIndex({ isActive: 1 });
      await this.routeProgress.createIndex({ lastUpdateTime: -1 });
      await this.routeProgress.createIndex({ currentCheckpoint: 1 });
      await this.routeProgress.createIndex({ route: '2dsphere' }); // Geospatial index for route

      // Vote statistics indexes
      await this.voteStatistics.createIndex({ period: 1, periodStart: -1 });
      await this.voteStatistics.createIndex({ periodStart: -1 });

      this.fastify.log.info('Database indexes created successfully');
    } catch (error) {
      this.fastify.log.error({ error }, 'Failed to create database indexes');
      throw error;
    }
  }

  /**
   * Check if MongoDB is available
   */
  isAvailable(): boolean {
    return !!this.fastify.mongo?.db;
  }
}

export const databaseService = (fastify: FastifyInstance): DatabaseService => {
  return new DatabaseService(fastify);
};
