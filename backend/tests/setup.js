import { beforeAll, afterAll, afterEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import RedisMock from 'ioredis-mock';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { setRedisClient } from '../src/config/redis.js';

let mongoServer;
let redisMock;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test_jwt_secret_key';

  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  redisMock = new RedisMock();
  setRedisClient(redisMock);
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
  if (redisMock) {
    await redisMock.flushall();
  }
});

afterAll(async () => {
  setRedisClient(null);
  if (redisMock) {
    redisMock.disconnect();
  }
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});
