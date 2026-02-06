/**
 * Verify Street View coverage for all checkpoints using Google Maps API
 * Usage: npm run build && node dist/scripts/verify-checkpoints.js
 */

import { MongoClient } from 'mongodb';
import { config } from 'dotenv';

config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/phloop';
const DATABASE_NAME = process.env.MONGODB_DATABASE || 'phloop';
const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;

if (!GOOGLE_API_KEY) {
  console.error('❌ Error: GOOGLE_API_KEY environment variable is required');
  process.exit(1);
}

interface VerificationResult {
  hasStreetView: boolean;
  panoId?: string;
  actualLocation?: { lat: number; lng: number };
  distance?: number;
}

/**
 * Calculate distance between two coordinates using Haversine formula
 */
function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

/**
 * Verify Street View coverage at specific coordinates
 */
async function verifyCheckpointCoverage(
  lat: number,
  lng: number,
  apiKey: string
): Promise<VerificationResult> {
  const url = `https://maps.googleapis.com/maps/api/streetview/metadata?location=${lat},${lng}&key=${apiKey}`;

  try {
    const response = await fetch(url);
    const data = await response.json() as any;

    if (data.status === 'OK') {
      const distance = calculateDistance(
        lat,
        lng,
        data.location.lat,
        data.location.lng
      );

      return {
        hasStreetView: true,
        panoId: data.pano_id,
        actualLocation: data.location,
        distance,
      };
    }

    return { hasStreetView: false };
  } catch (error) {
    console.error('Error verifying coverage:', error);
    return { hasStreetView: false };
  }
}

async function verifyAllCheckpoints() {
  const client = new MongoClient(MONGODB_URI);

  try {
    console.log('Connecting to MongoDB...');
    await client.connect();

    const db = client.db(DATABASE_NAME);
    const checkpointsCollection = db.collection('checkpoints');

    const checkpoints = await checkpointsCollection.find().sort({ order: 1 }).toArray();

    console.log(`\nVerifying ${checkpoints.length} checkpoints...\n`);

    let verified = 0;
    let failed = 0;

    for (const checkpoint of checkpoints) {
      const [lng, lat] = checkpoint.location.coordinates;
      const result = await verifyCheckpointCoverage(lat, lng, GOOGLE_API_KEY!);

      if (result.hasStreetView && result.distance! < 500) {
        // Update checkpoint with verified data
        await checkpointsCollection.updateOne(
          { _id: checkpoint._id },
          {
            $set: {
              'metadata.verifiedPanoId': result.panoId,
              'metadata.verificationDate': new Date(),
              'metadata.verificationDistance': Math.round(result.distance!),
              updatedAt: new Date(),
            },
          }
        );

        console.log(
          `✅ ${checkpoint.order}. ${checkpoint.name}: Verified (${Math.round(result.distance!)}m away)`
        );
        verified++;
      } else {
        console.error(
          `❌ ${checkpoint.order}. ${checkpoint.name}: No Street View coverage within 500m`
        );
        failed++;
      }

      // Add delay to avoid rate limiting (40 requests per second limit)
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    console.log(`\n📊 Verification Summary:`);
    console.log(`   ✅ Verified: ${verified}`);
    console.log(`   ❌ Failed: ${failed}`);
    console.log(`   📍 Total: ${checkpoints.length}`);

    if (failed > 0) {
      console.log(
        '\n⚠️  Some checkpoints could not be verified. Please review coordinates.'
      );
    }
  } catch (error) {
    console.error('❌ Error during verification:', error);
    throw error;
  } finally {
    await client.close();
    console.log('\nMongoDB connection closed.');
  }
}

// Run verification
verifyAllCheckpoints()
  .then(() => {
    console.log('\n✨ Verification completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Verification failed:', error);
    process.exit(1);
  });
