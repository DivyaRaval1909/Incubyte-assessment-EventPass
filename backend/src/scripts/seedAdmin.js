import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import User from '../models/User.js';

async function seedAdmin() {
  await connectDB(env.mongodbUri);

  const email = env.adminEmail.toLowerCase().trim();
  const existing = await User.findOne({ email });

  if (existing) {
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      await existing.save();
      console.log(`[Seed] Promoted existing user ${email} to admin.`);
    } else {
      console.log(`[Seed] Admin user ${email} already exists.`);
    }
  } else {
    await User.create({
      name: env.adminName,
      email,
      passwordHash: env.adminPassword,
      role: 'admin',
    });
    console.log(`[Seed] Created admin user ${email}.`);
  }

  await disconnectDB();
}

seedAdmin().catch((err) => {
  console.error('[Seed] Failed to seed admin:', err);
  process.exit(1);
});
