import { config } from '../src/config/index.js';
import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

const testVoteHistory = [
  {
    cycleStartTime: new Date('2026-01-29T00:00:00Z'),
    cycleEndTime: new Date('2026-01-29T00:00:07Z'),
    fromLocation: {
      panoId: 'start1',
      heading: 0,
      coordinates: { type: 'Point', coordinates: [120.9800, 14.6000] } // Luneta Park area
    },
    toLocation: {
      panoId: 'dest1',
      heading: 45,
      coordinates: { type: 'Point', coordinates: [120.9900, 14.5900] } // Intramuros area
    },
    votingOptions: [
      { panoId: 'dest1', label: 'Go East', heading: 45, votes: 3 },
      { panoId: 'dest2', label: 'Go West', heading: 270, votes: 1 }
    ],
    winningOption: { panoId: 'dest1', label: 'Go East', heading: 45, votes: 3 },
    totalVoters: 4,
    createdAt: new Date('2026-01-29T00:00:07Z')
  },
  {
    cycleStartTime: new Date('2026-01-29T00:00:10Z'),
    cycleEndTime: new Date('2026-01-29T00:00:17Z'),
    fromLocation: {
      panoId: 'dest1',
      heading: 45,
      coordinates: { type: 'Point', coordinates: [120.9900, 14.5900] } // Intramuros area
    },
    toLocation: {
      panoId: 'dest3',
      heading: 90,
      coordinates: { type: 'Point', coordinates: [121.0200, 14.5700] } // Makati area
    },
    votingOptions: [
      { panoId: 'dest3', label: 'Go Southeast', heading: 90, votes: 5 },
      { panoId: 'dest4', label: 'Go North', heading: 0, votes: 2 }
    ],
    winningOption: { panoId: 'dest3', label: 'Go Southeast', heading: 90, votes: 5 },
    totalVoters: 7,
    createdAt: new Date('2026-01-29T00:00:17Z')
  },
  {
    cycleStartTime: new Date('2026-01-29T00:00:20Z'),
    cycleEndTime: new Date('2026-01-29T00:00:27Z'),
    fromLocation: {
      panoId: 'dest3',
      heading: 90,
      coordinates: { type: 'Point', coordinates: [121.0200, 14.5700] } // Makati area
    },
    toLocation: {
      panoId: 'dest5',
      heading: 180,
      coordinates: { type: 'Point', coordinates: [121.0500, 14.5500] } // BGC area
    },
    votingOptions: [
      { panoId: 'dest5', label: 'Go South', heading: 180, votes: 4 },
      { panoId: 'dest6', label: 'Go West', heading: 270, votes: 3 }
    ],
    winningOption: { panoId: 'dest5', label: 'Go South', heading: 180, votes: 4 },
    totalVoters: 7,
    createdAt: new Date('2026-01-29T00:00:27Z')
  }
];

async function seedVoteHistory() {
  if (!config.mongodb?.uri) {
    console.error('❌ MONGODB_URI is not configured');
    process.exit(1);
  }

  const client = new MongoClient(config.mongodb.uri);

  try {
    console.log('Connecting to MongoDB...');
    await client.connect();

    const db = client.db(config.mongodb.database);
    const collection = db.collection('vote_history');

    // Clear existing test data
    await collection.deleteMany({});
    console.log('Cleared existing vote history');

    // Insert test data
    await collection.insertMany(testVoteHistory);
    console.log(`✅ Inserted ${testVoteHistory.length} test vote history records`);

    console.log('\n📍 Test vote path:');
    console.log('  1. Luneta Park → Intramuros');
    console.log('  2. Intramuros → Makati');
    console.log('  3. Makati → BGC');
    console.log('\nRefresh your client to see the red path line on the map! 🔴');

  } catch (error) {
    console.error('❌ Error seeding vote history:', error);
    throw error;
  } finally {
    await client.close();
    console.log('\nMongoDB connection closed.');
  }
}

seedVoteHistory()
  .then(() => {
    console.log('\n✨ Vote history seeding completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  });
