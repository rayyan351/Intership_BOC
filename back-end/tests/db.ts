// A real MongoDB for tests, running in memory and thrown away afterwards.
//
// It is a one-node replica set, not a plain server, because MongoDB only
// allows transactions on replica sets, and placing an order uses one.
// Each test file gets its own database, so files never see each other's data.
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

let replSet: MongoMemoryReplSet | undefined;

export async function startDb() {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri('boc-test'));
}

export async function stopDb() {
  await mongoose.disconnect();
  await replSet?.stop();
}

// Empty every collection between tests so each test starts from nothing.
export async function clearDb() {
  const collections = await mongoose.connection.db!.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}
