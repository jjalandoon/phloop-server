import { config } from '../src/config/index.js';
import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

async function clearVoteHistory() {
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

    // Clear all vote history
    const result = await collection.deleteMany({});
    console.log(`✅ Deleted ${result.deletedCount} vote history records`);

    console.log('\n📍 Vote history cleared!');
    console.log('The red line will now build up as users vote during gameplay.');

  } catch (error) {
    console.error('❌ Error clearing vote history:', error);
    throw error;
  } finally {
    await client.close();
    console.log('\nMongoDB connection closed.');
  }
}

clearVoteHistory()
  .then(() => {
    console.log('\n✨ Vote history cleared successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Clearing failed:', error);
    process.exit(1);
  });
