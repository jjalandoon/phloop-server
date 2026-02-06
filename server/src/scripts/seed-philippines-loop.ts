/**
 * Seed Philippines Loop checkpoints (35 total: 25 landmarks + 10 ferries)
 * Usage: npm run build && node dist/scripts/seed-philippines-loop.js
 */

import { MongoClient } from 'mongodb';
import { config } from 'dotenv';

config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/phloop';
const DATABASE_NAME = process.env.MONGODB_DATABASE || 'phloop';

const philippinesLoopCheckpoints = [
  // NORTH LUZON (Start)
  {
    name: 'Vigan Heritage Village',
    description: 'Best-preserved Spanish colonial town in Asia - Loop starting point',
    order: 1,
    type: 'landmark',
    location: { type: 'Point', coordinates: [120.3869, 17.5747] },
    region: 'Ilocos Sur',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 90, tags: ['unesco', 'historic', 'spanish-colonial'] },
  },
  {
    name: 'Banaue Rice Terraces',
    description: 'Ancient rice terraces carved into mountains',
    order: 2,
    type: 'landmark',
    location: { type: 'Point', coordinates: [121.0583, 16.9285] },
    region: 'Ifugao',
    isActive: true,
    metadata: { difficulty: 'hard', estimatedTime: 180, tags: ['unesco', 'nature', 'culture'] },
  },

  // CENTRAL LUZON
  {
    name: 'Luneta Park',
    description: 'Historic urban park in Manila',
    order: 3,
    type: 'landmark',
    location: { type: 'Point', coordinates: [120.9789, 14.5832] },
    region: 'Metro Manila',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 30, tags: ['historic', 'park'] },
  },
  {
    name: 'Intramuros',
    description: 'Historic walled area within Manila, established 1571',
    order: 4,
    type: 'landmark',
    location: { type: 'Point', coordinates: [120.9736, 14.5903] },
    region: 'Metro Manila',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 60, tags: ['historic', 'fortress'] },
  },
  {
    name: 'Tagaytay Viewpoint',
    description: 'Scenic viewpoint overlooking Taal Lake and Volcano',
    order: 5,
    type: 'landmark',
    location: { type: 'Point', coordinates: [120.9406, 14.1094] },
    region: 'Cavite',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 45, tags: ['scenic', 'nature'] },
  },
  {
    name: 'Taal Volcano Viewpoint',
    description: 'Active volcano on an island within a lake',
    order: 6,
    type: 'landmark',
    location: { type: 'Point', coordinates: [120.9933, 14.0022] },
    region: 'Batangas',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 120, tags: ['nature', 'volcano'] },
  },

  // FERRY: Batangas → Mindoro
  {
    name: 'Batangas Port Ferry Terminal',
    description: 'Ferry departure to Mindoro Island',
    order: 7,
    type: 'ferry',
    location: { type: 'Point', coordinates: [121.058, 13.757] },
    region: 'Batangas',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 8,
      destinationName: 'Calapan Port, Mindoro',
      journeyDescription: '2-hour ferry crossing across Verde Island Passage',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // MINDORO
  {
    name: 'Calapan City',
    description: 'Capital of Mindoro Oriental province',
    order: 8,
    type: 'landmark',
    location: { type: 'Point', coordinates: [121.165, 13.411] },
    region: 'Mindoro Oriental',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 30, tags: ['city', 'coastal'] },
  },
  {
    name: 'Puerto Galera Beach',
    description: 'Famous beach resort town in Mindoro',
    order: 9,
    type: 'landmark',
    location: { type: 'Point', coordinates: [120.9545, 13.5056] },
    region: 'Mindoro Oriental',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 60, tags: ['beach', 'resort'] },
  },

  // FERRY: Mindoro → Panay
  {
    name: 'Roxas Port',
    description: 'Ferry departure to Panay Island',
    order: 10,
    type: 'ferry',
    location: { type: 'Point', coordinates: [120.9198, 13.4389] },
    region: 'Mindoro Occidental',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 11,
      destinationName: 'Caticlan Port (Boracay Gateway)',
      journeyDescription: '4-hour ferry to Panay Island',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // PANAY ISLAND
  {
    name: 'Boracay White Beach',
    description: 'World-famous white sand beach resort',
    order: 11,
    type: 'landmark',
    location: { type: 'Point', coordinates: [121.9264, 11.9674] },
    region: 'Aklan',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 60, tags: ['beach', 'resort', 'tropical'] },
  },
  {
    name: 'Iloilo City Historic District',
    description: 'Historic city center with Spanish colonial architecture',
    order: 12,
    type: 'landmark',
    location: { type: 'Point', coordinates: [122.5621, 10.7202] },
    region: 'Iloilo',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 45, tags: ['historic', 'city'] },
  },

  // FERRY: Panay → Negros
  {
    name: 'Iloilo Port',
    description: 'Ferry departure to Negros Island',
    order: 13,
    type: 'ferry',
    location: { type: 'Point', coordinates: [122.5450, 10.6950] },
    region: 'Iloilo',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 14,
      destinationName: 'Bacolod Port, Negros',
      journeyDescription: '1-hour ferry across Guimaras Strait',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // NEGROS ISLAND
  {
    name: 'Bacolod City',
    description: 'City of Smiles - capital of Negros Occidental',
    order: 14,
    type: 'landmark',
    location: { type: 'Point', coordinates: [122.9540, 10.6770] },
    region: 'Negros Occidental',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 30, tags: ['city', 'culture'] },
  },
  {
    name: 'Mambukal Mountain Resort',
    description: 'Natural hot springs and waterfalls resort',
    order: 15,
    type: 'landmark',
    location: { type: 'Point', coordinates: [122.8833, 10.2667] },
    region: 'Negros Occidental',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 90, tags: ['nature', 'resort'] },
  },

  // FERRY: Negros → Cebu
  {
    name: 'Dumaguete Port',
    description: 'Ferry departure to Cebu Island',
    order: 16,
    type: 'ferry',
    location: { type: 'Point', coordinates: [123.3086, 9.3068] },
    region: 'Negros Oriental',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 17,
      destinationName: 'Cebu City Port',
      journeyDescription: '3-hour ferry to Cebu Island',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // CEBU ISLAND
  {
    name: "Cebu City - Magellan's Cross",
    description: 'Historic cross planted by Ferdinand Magellan in 1521',
    order: 17,
    type: 'landmark',
    location: { type: 'Point', coordinates: [123.9017, 10.2934] },
    region: 'Cebu',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 30, tags: ['historic', 'landmark'] },
  },
  {
    name: 'Kawasan Falls',
    description: 'Three-tiered waterfall with turquoise pools',
    order: 18,
    type: 'landmark',
    location: { type: 'Point', coordinates: [123.3742, 9.8087] },
    region: 'Cebu',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 120, tags: ['nature', 'waterfall'] },
  },

  // FERRY: Cebu → Bohol
  {
    name: 'Cebu Port',
    description: 'Ferry departure to Bohol Island',
    order: 19,
    type: 'ferry',
    location: { type: 'Point', coordinates: [123.9105, 10.2933] },
    region: 'Cebu',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 20,
      destinationName: 'Tagbilaran Port, Bohol',
      journeyDescription: '2-hour ferry to Bohol Island',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // BOHOL ISLAND
  {
    name: 'Chocolate Hills',
    description: 'Geological formation with 1,200+ cone-shaped hills',
    order: 20,
    type: 'landmark',
    location: { type: 'Point', coordinates: [124.1694, 9.7945] },
    region: 'Bohol',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 90, tags: ['nature', 'geological'] },
  },
  {
    name: 'Panglao Beach',
    description: 'Beautiful white sand beach in Bohol',
    order: 21,
    type: 'landmark',
    location: { type: 'Point', coordinates: [123.7544, 9.5833] },
    region: 'Bohol',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 60, tags: ['beach', 'resort'] },
  },

  // FERRY: Bohol → Mindanao
  {
    name: 'Tagbilaran Port',
    description: 'Ferry departure to Mindanao Island',
    order: 22,
    type: 'ferry',
    location: { type: 'Point', coordinates: [123.8544, 9.6477] },
    region: 'Bohol',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 23,
      destinationName: 'Cagayan de Oro Port, Mindanao',
      journeyDescription: '4-hour ferry to Northern Mindanao',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // MINDANAO
  {
    name: 'Cagayan de Oro City',
    description: 'Gateway to Northern Mindanao',
    order: 23,
    type: 'landmark',
    location: { type: 'Point', coordinates: [124.6455, 8.4542] },
    region: 'Misamis Oriental',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 30, tags: ['city'] },
  },
  {
    name: 'Davao City',
    description: 'Largest city in Mindanao, near Mt. Apo',
    order: 24,
    type: 'landmark',
    location: { type: 'Point', coordinates: [125.6128, 7.0731] },
    region: 'Davao del Sur',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 45, tags: ['city'] },
  },
  {
    name: 'Zamboanga City',
    description: "Asia's Latin City - westernmost city in Mindanao",
    order: 25,
    type: 'landmark',
    location: { type: 'Point', coordinates: [122.0790, 6.9214] },
    region: 'Zamboanga del Sur',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 60, tags: ['city', 'coastal'] },
  },

  // FERRY: Mindanao → Palawan
  {
    name: 'Zamboanga Port',
    description: 'Ferry departure to Palawan Island',
    order: 26,
    type: 'ferry',
    location: { type: 'Point', coordinates: [122.0700, 6.9100] },
    region: 'Zamboanga del Sur',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 27,
      destinationName: 'Puerto Princesa, Palawan',
      journeyDescription: '8-hour ferry to Palawan Island',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // PALAWAN
  {
    name: 'Puerto Princesa City',
    description: 'Capital of Palawan, gateway to pristine nature',
    order: 27,
    type: 'landmark',
    location: { type: 'Point', coordinates: [118.7384, 9.7392] },
    region: 'Palawan',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 45, tags: ['city', 'nature'] },
  },
  {
    name: 'Puerto Princesa Subterranean River',
    description: 'UNESCO World Heritage underground river',
    order: 28,
    type: 'landmark',
    location: { type: 'Point', coordinates: [118.9183, 10.1699] },
    region: 'Palawan',
    isActive: true,
    metadata: { difficulty: 'hard', estimatedTime: 150, tags: ['unesco', 'nature', 'cave'] },
  },
  {
    name: 'El Nido',
    description: 'Stunning limestone karsts and pristine beaches',
    order: 29,
    type: 'landmark',
    location: { type: 'Point', coordinates: [119.4008, 11.1949] },
    region: 'Palawan',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 120, tags: ['beach', 'nature', 'scenic'] },
  },

  // FERRY: Palawan → Manila
  {
    name: 'Puerto Princesa Port',
    description: 'Ferry/Flight return to Manila',
    order: 30,
    type: 'ferry',
    location: { type: 'Point', coordinates: [118.7350, 9.7450] },
    region: 'Palawan',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 31,
      destinationName: 'Manila Bay Port',
      journeyDescription: '24-hour ferry (or 1-hour flight) to Manila',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // FERRY: Manila → Bicol
  {
    name: 'Manila Bay Port',
    description: 'Departure to Bicol Region',
    order: 31,
    type: 'ferry',
    location: { type: 'Point', coordinates: [120.9750, 14.5800] },
    region: 'Metro Manila',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 32,
      destinationName: 'Legazpi Port, Bicol',
      journeyDescription: 'Ferry to Bicol Region',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // BICOL REGION (East Coast Return)
  {
    name: 'Mayon Volcano',
    description: 'Perfect cone-shaped active volcano',
    order: 32,
    type: 'landmark',
    location: { type: 'Point', coordinates: [123.6856, 13.2572] },
    region: 'Albay',
    isActive: true,
    metadata: { difficulty: 'hard', estimatedTime: 120, tags: ['nature', 'volcano'] },
  },
  {
    name: 'Naga City',
    description: 'Pilgrim city of Bicol region',
    order: 33,
    type: 'landmark',
    location: { type: 'Point', coordinates: [123.1816, 13.6218] },
    region: 'Camarines Sur',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 45, tags: ['city', 'cultural'] },
  },

  // NORTH LUZON RETURN
  {
    name: 'Baler',
    description: 'Surfing capital of the Philippines, birthplace of Philippine surfing',
    order: 34,
    type: 'landmark',
    location: { type: 'Point', coordinates: [121.5597, 15.7606] },
    region: 'Aurora',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 60, tags: ['beach', 'surf', 'coastal'] },
  },
  {
    name: 'Return to Vigan',
    description: 'Complete the Philippines loop!',
    order: 35,
    type: 'landmark',
    location: { type: 'Point', coordinates: [120.3869, 17.5747] },
    region: 'Ilocos Sur',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 30, tags: ['completion', 'loop-end'] },
  },
];

async function seedPhilippinesLoop() {
  const client = new MongoClient(MONGODB_URI);

  try {
    console.log('Connecting to MongoDB...');
    await client.connect();

    const db = client.db(DATABASE_NAME);
    const checkpointsCollection = db.collection('checkpoints');

    // Check existing checkpoints
    const existingCount = await checkpointsCollection.countDocuments();
    if (existingCount > 0) {
      console.log(`\n⚠️  Found ${existingCount} existing checkpoints.`);
      console.log('Please clear the collection first: db.checkpoints.deleteMany({})');
      return;
    }

    // Add timestamps
    const checkpointsWithTimestamps = philippinesLoopCheckpoints.map((cp) => ({
      ...cp,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    console.log(`\nInserting ${checkpointsWithTimestamps.length} checkpoints...`);
    const result = await checkpointsCollection.insertMany(checkpointsWithTimestamps);

    console.log(`✅ Successfully inserted ${result.insertedCount} checkpoints!`);

    // Print summary
    const landmarks = checkpointsWithTimestamps.filter((cp) => cp.type === 'landmark');
    const ferries = checkpointsWithTimestamps.filter((cp) => cp.type === 'ferry');

    console.log(`\n📊 Philippines Loop Summary:`);
    console.log(`   ⭐ Landmarks: ${landmarks.length}`);
    console.log(`   🚢 Ferry crossings: ${ferries.length}`);
    console.log(`   📍 Total checkpoints: ${checkpointsWithTimestamps.length}`);

    console.log('\n🗺️  Route:');
    console.log('   North Luzon → Central Luzon → Mindoro →');
    console.log('   Panay → Negros → Cebu → Bohol →');
    console.log('   Mindanao → Palawan → Bicol → North Luzon');

    console.log('\n📍 Next steps:');
    console.log('   1. Run verification: npm run verify:checkpoints');
    console.log('   2. Start server: npm run dev');
    console.log('   3. Access checkpoints: GET http://localhost:3000/api/checkpoints');
  } catch (error) {
    console.error('❌ Error seeding checkpoints:', error);
    throw error;
  } finally {
    await client.close();
    console.log('\nMongoDB connection closed.');
  }
}

// Run seeding
seedPhilippinesLoop()
  .then(() => {
    console.log('\n✨ Philippines Loop seeding completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Seeding failed:', error);
    process.exit(1);
  });
