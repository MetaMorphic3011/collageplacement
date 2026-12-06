import 'dotenv/config';
import { MongoClient } from 'mongodb';

const MONGODB_URI = process.env.MONGODB_URI!;

async function main() {
  const mongo = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
  await mongo.connect();
  const db = mongo.db('placement');

  for (const name of ['placement_companies', 'campus_applications', 'off_campus_applications']) {
    const col = db.collection(name);
    const result = await col.updateMany({}, { $unset: { id: '' } });
    console.log(name, 'cleaned id field on', result.modifiedCount, 'docs');
  }

  await mongo.close();
  console.log('CLEANUP COMPLETE');
}

main().catch((e) => {
  console.error('CLEANUP FAILED:', e);
  process.exit(1);
});
