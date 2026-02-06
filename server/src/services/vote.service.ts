import { FastifyInstance } from 'fastify/types/instance';
import type { CheckpointDocument } from '../types/mongodb.js';

export class VoteService {
  private fastify: FastifyInstance;
  private cycleTimer: NodeJS.Timeout | null = null;
  private cycleStartTime: number = 0;
  private readonly cycleDuration: number = 7000; // 7 seconds in milliseconds

  constructor(fastify: FastifyInstance) {
    this.fastify = fastify;
  }

  private async determineWinner() {
    const choices = await this.getChoices();
    const panoKeys = choices.map((el) => `pano:${el.pano}`);
    const voteValues = (await this.fastify.redis.mget(panoKeys)).map((el) =>
      el ? parseInt(el, 10) : 0
    );

    if (panoKeys.length < 1) {
      this.fastify.log.info('No choices available for voting');
      return;
    }

    // Find the maximum vote count
    let max = 0;
    for (let i = 0; i < voteValues.length; i++) {
      if (voteValues[i] > max) {
        max = voteValues[i];
      }
    }

    // If no votes, no winner
    if (max === 0) {
      this.fastify.log.info('No votes cast this cycle');
      await this.fastify.redis.del(panoKeys);
      return;
    }

    // Collect all indices with the maximum vote count (for tie-breaking)
    const tiedIndices: number[] = [];
    for (let i = 0; i < voteValues.length; i++) {
      if (voteValues[i] === max) {
        tiedIndices.push(i);
      }
    }

    // Randomly select from tied options
    const winner = tiedIndices[Math.floor(Math.random() * tiedIndices.length)];

    // Clean up votes
    await this.fastify.redis.del(panoKeys);

    this.fastify.log.info(
      {
        winner: panoKeys[winner],
        votes: max,
        tiedCount: tiedIndices.length,
        allVotes: voteValues,
      },
      'Vote cycle winner determined'
    );

    try {
      const winnerPano = panoKeys[winner].replace('pano:', '');

      // Get current location before moving
      const fromPanoData =
        await this.fastify.googleMapService.getCurrentPanoWithHeading();
      const fromCoords =
        await this.fastify.googleMapService.extractCurrentCoordinates();

      // moveDirection now waits for navigation to complete and returns the new pano
      const { pano, heading } =
        await this.fastify.googleMapService.moveDirection(winnerPano);

      // Get new location after moving (extract actual coordinates from iframe)
      const toCoords =
        await this.fastify.googleMapService.extractCurrentCoordinates();

      this.fastify.log.info(
        { targetPano: winnerPano, newPano: pano, heading },
        'Moved to winning direction'
      );

      // Save vote history to MongoDB (if available)
      if (this.fastify.voteHistoryService) {
        try {
          const cycleStartTime = new Date(this.cycleStartTime);
          const cycleEndTime = new Date();
          const fromCoordinates: [number, number] = [
            parseFloat(fromCoords.lng),
            parseFloat(fromCoords.lat),
          ];
          const toCoordinates: [number, number] = [
            parseFloat(toCoords.lng),
            parseFloat(toCoords.lat),
          ];

          await this.fastify.voteHistoryService.recordVoteCycle({
            cycleStartTime,
            cycleEndTime,
            fromLocation: {
              panoId: fromPanoData.pano,
              heading: parseFloat(fromPanoData.heading),
              coordinates: {
                type: 'Point',
                coordinates: fromCoordinates,
              },
            },
            toLocation: {
              panoId: pano,
              heading: parseFloat(heading),
              coordinates: {
                type: 'Point',
                coordinates: toCoordinates,
              },
            },
            votingOptions: choices.map((choice, idx) => ({
              panoId: choice.pano,
              label: choice.label,
              heading: choice.heading,
              votes: voteValues[idx],
            })),
            winningOption: {
              panoId: choices[winner].pano,
              label: choices[winner].label,
              heading: choices[winner].heading,
              votes: max,
            },
            totalVoters: this.fastify.votedClients.size,
          });

          this.fastify.log.info('Vote history saved to MongoDB');

          // Broadcast vote history update to all clients as GeoJSON Feature
          this.fastify.io.emit('vote_history_update', {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: [fromCoordinates, toCoordinates],
            },
            properties: {
              cycleStartTime: cycleStartTime.toISOString(),
              cycleEndTime: cycleEndTime.toISOString(),
              fromPanoId: fromPanoData.pano,
              toPanoId: pano,
              winningLabel: choices[winner].label,
              winningHeading: choices[winner].heading,
              totalVotes: max,
              totalVoters: this.fastify.votedClients.size,
            },
          });

          this.fastify.log.info('Vote history update broadcast to all clients');

          // Emit current position update
          this.fastify.io.emit('current_position_update', {
            panoId: pano,
            coordinates: toCoordinates,
            heading: parseFloat(heading),
            timestamp: cycleEndTime.toISOString(),
          });

          // Check proximity to checkpoints (if proximity service is available)
          if (this.fastify.checkpointProximityService) {
            try {
              // Use a default session ID for now (could be per-connection later)
              const sessionId = 'global-session';

              const reachedCheckpoints =
                await this.fastify.checkpointProximityService.checkProximityToCheckpoints(
                  toCoordinates,
                  sessionId
                );

              // Emit checkpoint_reached event for each newly reached checkpoint
              for (const checkpoint of reachedCheckpoints) {
                this.fastify.io.emit('checkpoint_reached', {
                  checkpointId: checkpoint.checkpointId.toString(),
                  order: checkpoint.order,
                  name: checkpoint.name,
                  type: checkpoint.type,
                  timestamp: cycleEndTime.toISOString(),
                  distance: checkpoint.distance,
                });

                this.fastify.log.info(
                  {
                    checkpoint: checkpoint.name,
                    order: checkpoint.order,
                    distance: checkpoint.distance,
                  },
                  'Checkpoint reached - notified all clients'
                );

                // Handle ferry teleportation if this is a ferry checkpoint
                if (checkpoint.type === 'ferry') {
                  // Fetch full checkpoint document to get ferryDestination data
                  const ferryCheckpoint =
                    await this.fastify.checkpointService.getCheckpointByOrder(
                      checkpoint.order
                    );

                  if (ferryCheckpoint) {
                    await this.handleFerryTeleport(ferryCheckpoint);
                  }
                }
              }
            } catch (error) {
              this.fastify.log.error(
                { err: error },
                'Failed to check checkpoint proximity'
              );
            }
          }
        } catch (error) {
          this.fastify.log.error(
            { error },
            'Failed to save vote history to MongoDB'
          );
        }
      }

      // Broadcast the panorama update to all clients
      this.broadcastPanoUpdate(pano, heading);
    } catch (error) {
      this.fastify.log.error({ error }, 'Failed to move to winning direction');
    }
  }

  /**
   * Handle ferry teleportation to next island
   */
  private async handleFerryTeleport(
    ferryCheckpoint: CheckpointDocument
  ): Promise<void> {
    if (!ferryCheckpoint.ferryDestination) {
      this.fastify.log.error(
        { checkpoint: ferryCheckpoint.name },
        'Ferry checkpoint missing ferryDestination data'
      );
      return;
    }

    // Get destination checkpoint
    const destination = await this.fastify.checkpointService.getCheckpointByOrder(
      ferryCheckpoint.ferryDestination.nextCheckpointOrder
    );

    if (!destination) {
      this.fastify.log.error(
        { order: ferryCheckpoint.ferryDestination.nextCheckpointOrder },
        'Destination checkpoint not found'
      );
      return;
    }

    // Use verified panoId if available, otherwise use regular panoId
    const destPanoId =
      destination.metadata?.verifiedPanoId || destination.panoId;

    if (!destPanoId) {
      this.fastify.log.error(
        { checkpoint: destination.name },
        'Destination checkpoint missing panoId'
      );
      return;
    }

    this.fastify.log.info(
      {
        from: ferryCheckpoint.name,
        to: destination.name,
        journey: ferryCheckpoint.ferryDestination.journeyDescription,
      },
      'Ferry teleport initiated'
    );

    // Teleport to destination
    await this.fastify.googleMapService.teleportToPanorama(
      destPanoId,
      destination.heading || 0
    );

    // Emit ferry teleport event
    this.fastify.io.emit('ferry_teleport', {
      from: {
        checkpointName: ferryCheckpoint.name,
        order: ferryCheckpoint.order,
        coordinates: ferryCheckpoint.location.coordinates as [number, number],
      },
      to: {
        checkpointName: destination.name,
        order: destination.order,
        coordinates: destination.location.coordinates as [number, number],
        panoId: destPanoId,
        heading: destination.heading || 0,
      },
      journeyDescription: ferryCheckpoint.ferryDestination.journeyDescription,
      timestamp: new Date().toISOString(),
    });

    this.fastify.log.info(
      {
        from: ferryCheckpoint.name,
        to: destination.name,
      },
      'Ferry teleport completed'
    );
  }

  startCycle() {
    // Clear existing timer if any
    if (this.cycleTimer) {
      clearTimeout(this.cycleTimer);
    }

    // Record when THIS NEW cycle starts
    this.cycleStartTime = Date.now();

    this.fastify.log.info(
      {
        cycleStartTime: new Date(this.cycleStartTime).toISOString(),
        cycleDuration: this.cycleDuration,
      },
      'Starting NEW vote cycle'
    );

    this.cycleTimer = setTimeout(async () => {
      try {
        await this.determineWinner();

        // Reset vote tracking AFTER determining winner (so totalVoters is accurate)
        this.resetVoteTracking();
        await this.fastify.googleMapService.setDirections();
        const directions = await this.fastify.googleMapService.getDirections();

        // IMPORTANT: Start the next cycle FIRST to set new cycleStartTime
        // Then broadcast with the fresh timer info
        this.startCycle();

        // Now broadcast directions with the NEW cycle's timer
        this.broadcastDirections(directions);

        this.fastify.log.info('Vote cycle completed successfully');
      } catch (error) {
        this.fastify.log.error({ error }, 'Error during vote cycle');
      }
    }, this.cycleDuration);
  }

  stopCycle() {
    if (this.cycleTimer) {
      clearTimeout(this.cycleTimer);
      this.cycleTimer = null;
      this.fastify.log.info('Vote cycle stopped');
    }
  }

  getTimerInfo(): {
    startTime: number;
    durationMs: number;
    remainingMs: number;
    elapsedMs: number;
  } {
    const now = Date.now();
    const elapsedMs = now - this.cycleStartTime;
    const remainingMs = Math.max(0, this.cycleDuration - elapsedMs);

    return {
      startTime: this.cycleStartTime,
      durationMs: this.cycleDuration,
      remainingMs,
      elapsedMs,
    };
  }

  private broadcastDirections(
    directions: { pano: string; label: string; heading: number | null }[]
  ) {
    const timerInfo = this.getTimerInfo();
    const isDeadEnd = this.fastify.googleMapService.isDeadEnd();

    // Include heading so clients can display arrows pointing in the direction
    this.fastify.io.emit('vote_cycle', {
      directions,
      isDeadEnd,
      timestamp: new Date().toISOString(),
      timer: timerInfo,
    });

    // Log directions with headings and timer info
    this.fastify.log.info(
      {
        directions: directions.map((d) => ({
          pano: d.pano,
          heading: d.heading,
          label: d.label,
        })),
        clientCount: this.fastify.io.sockets.sockets.size,
        timer: {
          startTime: new Date(timerInfo.startTime).toISOString(),
          durationMs: timerInfo.durationMs,
          remainingMs: timerInfo.remainingMs,
        },
      },
      'Broadcasting NEW vote cycle with timer to clients'
    );
  }

  private broadcastPanoUpdate(pano: string, heading: string) {
    this.fastify.io.emit('panorama_update', {
      pano,
      heading,
      timestamp: new Date().toISOString(),
    });

    this.fastify.log.info(
      `Broadcast panorama update (${pano}, heading: ${heading}) to ${this.fastify.io.sockets.sockets.size} clients`
    );
  }

  async getChoices(): Promise<
    { pano: string; label: string; heading: number | null }[]
  > {
    // Returns full direction data with heading (used internally for navigation)
    return await this.fastify.googleMapService.getDirections();
  }

  resetVoteTracking() {
    this.fastify.votedClients.clear();
    this.fastify.log.info('Vote tracking reset for new cycle');
  }

  canVote(socketId: string): boolean {
    return !this.fastify.votedClients.has(socketId);
  }

  async castVote(
    socketId: string,
    pano: string
  ): Promise<{ success: boolean; message: string }> {
    // Check if client already voted this cycle
    if (!this.canVote(socketId)) {
      return {
        success: false,
        message: 'You have already voted this cycle',
      };
    }

    // Validate pano exists in current choices
    const choices = await this.getChoices();
    if (!choices.some((el) => el.pano === pano)) {
      return {
        success: false,
        message: 'Invalid pano ID',
      };
    }

    // Record vote
    await this.fastify.redis.incrby(`pano:${pano}`, 1);

    // Mark client as voted
    this.fastify.votedClients.add(socketId);

    this.fastify.log.info(
      `Vote cast for pano: ${pano}. Total voted: ${this.fastify.votedClients.size}`
    );

    // Broadcast updated vote counts to all clients
    await this.broadcastVoteCounts();

    return {
      success: true,
      message: 'Vote recorded successfully',
    };
  }

  async broadcastVoteCounts() {
    const choices = await this.getChoices();
    const panoKeys = choices.map((el) => `pano:${el.pano}`);
    const voteValues = (await this.fastify.redis.mget(panoKeys)).map((el) =>
      el ? parseInt(el, 10) : 0
    );

    // Build vote counts object: panoId -> count
    const voteCounts: Record<string, number> = {};
    for (let i = 0; i < choices.length; i++) {
      voteCounts[choices[i].pano] = voteValues[i];
    }

    // Calculate total votes
    const totalVotes = voteValues.reduce((sum, v) => sum + v, 0);

    this.fastify.io.emit('vote_counts', {
      counts: voteCounts,
      totalVotes,
      totalVoters: this.fastify.votedClients.size,
      timestamp: new Date().toISOString(),
    });

    this.fastify.log.info(
      { voteCounts, totalVotes, totalVoters: this.fastify.votedClients.size },
      'Broadcast vote counts to all clients'
    );
  }
}

export const voteService = (fastify: FastifyInstance) => {
  return new VoteService(fastify);
};
