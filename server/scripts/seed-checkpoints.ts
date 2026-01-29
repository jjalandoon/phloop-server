/**
 * Seed script to populate the checkpoints collection with sample data
 *
 * Usage:
 *   npm run build
 *   node dist/scripts/seed-checkpoints.js
 */

import { MongoClient } from 'mongodb';
import { config } from 'dotenv';

config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/phloop';
const DATABASE_NAME = process.env.MONGODB_DATABASE || 'phloop';

// Sample checkpoints across the Philippines
const sampleCheckpoints = [
  {
    name: 'Luneta Park (Rizal Park)',
    description: 'Historic urban park in Manila, site of José Rizal\'s execution',
    order: 1,
    location: {
      type: 'Point',
      coordinates: [120.9789, 14.5832], // [longitude, latitude]
    },
    region: 'Metro Manila',
    isActive: true,
    metadata: {
      difficulty: 'easy',
      estimatedTime: 30,
      tags: ['historic', 'park', 'monument'],
    },
  },
  {
    name: 'Intramuros',
    description: 'The historic walled area within Manila, established by the Spanish in 1571',
    order: 2,
    location: {
      type: 'Point',
      coordinates: [120.9736, 14.5903],
    },
    region: 'Metro Manila',
    isActive: true,
    metadata: {
      difficulty: 'easy',
      estimatedTime: 60,
      tags: ['historic', 'spanish-colonial', 'fortress'],
    },
  },
  {
    name: 'Banaue Rice Terraces',
    description: 'Ancient rice terraces carved into mountains, often called the "Eighth Wonder of the World"',
    order: 3,
    location: {
      type: 'Point',
      coordinates: [121.0583, 16.9285],
    },
    region: 'Ifugao',
    isActive: true,
    metadata: {
      difficulty: 'hard',
      estimatedTime: 180,
      tags: ['unesco', 'nature', 'culture', 'terraces'],
    },
  },
  {
    name: 'Chocolate Hills',
    description: 'Unusual geological formation with over 1,200 cone-shaped hills',
    order: 4,
    location: {
      type: 'Point',
      coordinates: [124.1694, 9.7945],
    },
    region: 'Bohol',
    isActive: true,
    metadata: {
      difficulty: 'medium',
      estimatedTime: 90,
      tags: ['nature', 'geological', 'iconic'],
    },
  },
  {
    name: 'Mayon Volcano',
    description: 'Active stratovolcano known for its perfect cone shape',
    order: 5,
    location: {
      type: 'Point',
      coordinates: [123.6856, 13.2572],
    },
    region: 'Albay',
    isActive: true,
    metadata: {
      difficulty: 'hard',
      estimatedTime: 120,
      tags: ['nature', 'volcano', 'iconic'],
    },
  },
  {
    name: 'Boracay White Beach',
    description: 'World-famous white sand beach resort island',
    order: 6,
    location: {
      type: 'Point',
      coordinates: [121.9264, 11.9674],
    },
    region: 'Aklan',
    isActive: true,
    metadata: {
      difficulty: 'easy',
      estimatedTime: 60,
      tags: ['beach', 'resort', 'tropical'],
    },
  },
  {
    name: 'Vigan Heritage Village',
    description: 'Best-preserved example of a Spanish colonial town in Asia',
    order: 7,
    location: {
      type: 'Point',
      coordinates: [120.3869, 17.5747],
    },
    region: 'Ilocos Sur',
    isActive: true,
    metadata: {
      difficulty: 'medium',
      estimatedTime: 90,
      tags: ['unesco', 'historic', 'spanish-colonial'],
    },
  },
  {
    name: 'Tubbataha Reefs Natural Park',
    description: 'UNESCO World Heritage marine sanctuary with exceptional biodiversity',
    order: 8,
    location: {
      type: 'Point',
      coordinates: [119.8598, 8.8594],
    },
    region: 'Palawan',
    isActive: true,
    metadata: {
      difficulty: 'hard',
      estimatedTime: 240,
      tags: ['unesco', 'marine', 'diving', 'nature'],
    },
  },
  {
    name: 'Taal Volcano',
    description: 'Active volcano on an island within a lake on an island',
    order: 9,
    location: {
      type: 'Point',
      coordinates: [120.9933, 14.0022],
    },
    region: 'Batangas',
    isActive: true,
    metadata: {
      difficulty: 'medium',
      estimatedTime: 120,
      tags: ['nature', 'volcano', 'lake'],
    },
  },
  {
    name: 'Puerto Princesa Subterranean River',
    description: 'UNESCO World Heritage underground river through a cave system',
    order: 10,
    location: {
      type: 'Point',
      coordinates: [118.9183, 10.1699],
    },
    region: 'Palawan',
    isActive: true,
    metadata: {
      difficulty: 'hard',
      estimatedTime: 150,
      tags: ['unesco', 'nature', 'cave', 'river'],
    },
  },
];

async function seedCheckpoints() {
  const client = new MongoClient(MONGODB_URI);

  try {
    console.log('Connecting to MongoDB...');
    await client.connect();

    const db = client.db(DATABASE_NAME);
    const checkpointsCollection = db.collection('checkpoints');

    // Check if checkpoints already exist
    const existingCount = await checkpointsCollection.countDocuments();
    if (existingCount > 0) {
      console.log(`Found ${existingCount} existing checkpoints.`);
      console.log('Do you want to clear existing data? (This script will exit without changes)');
      console.log('To clear: db.checkpoints.deleteMany({})');
      return;
    }

    // Add timestamps to checkpoints
    const checkpointsWithTimestamps = sampleCheckpoints.map((checkpoint) => ({
      ...checkpoint,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    console.log(`Inserting ${checkpointsWithTimestamps.length} checkpoints...`);
    const result = await checkpointsCollection.insertMany(checkpointsWithTimestamps);

    console.log(`✅ Successfully inserted ${result.insertedCount} checkpoints!`);
    console.log('\nCheckpoints:');
    checkpointsWithTimestamps.forEach((cp) => {
      console.log(`  ${cp.order}. ${cp.name} (${cp.region})`);
    });

    console.log('\n📍 You can now fetch checkpoints from:');
    console.log('   GET http://localhost:3000/checkpoints');

  } catch (error) {
    console.error('❌ Error seeding checkpoints:', error);
    throw error;
  } finally {
    await client.close();
    console.log('\nMongoDB connection closed.');
  }
}

// Run the seed script
seedCheckpoints()
  .then(() => {
    console.log('\n✨ Seeding completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Seeding failed:', error);
    process.exit(1);
  });
