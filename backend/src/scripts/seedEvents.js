import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { initRedis, closeRedis } from '../config/redis.js';
import Event from '../models/Event.js';
import { invalidateEventsCache } from '../services/event.service.js';

const daysFromNow = (days, hour = 19) => {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  date.setHours(hour, 0, 0, 0);
  return date;
};

const DUMMY_EVENTS = [
  {
    eventCode: 'COLD-MUM-26',
    name: 'Coldplay: Music of the Spheres World Tour',
    venue: 'DY Patil Stadium, Navi Mumbai',
    venueType: 'stadium_arena',
    category: 'concert',
    dateTime: daysFromNow(12, 19),
    ticketPrice: 4500,
    seatsAvailable: 45000,
  },
  {
    eventCode: 'IPL-FINAL-26',
    name: 'T20 Championship Grand Finale',
    venue: 'Narendra Modi Stadium, Ahmedabad',
    venueType: 'stadium_arena',
    category: 'sports',
    dateTime: daysFromNow(20, 19),
    ticketPrice: 2500,
    seatsAvailable: 82000,
  },
  {
    eventCode: 'AI-CONF-26',
    name: 'DevSummit & AI Builders Conference',
    venue: 'Jio World Convention Centre, Hall B',
    venueType: 'cinema_hall',
    category: 'conference',
    dateTime: daysFromNow(7, 10),
    ticketPrice: 1200,
    seatsAvailable: 320,
  },
  {
    eventCode: 'IMAX-DUNE-26',
    name: 'Interstellar IMAX 70mm Special Screening',
    venue: 'PVR ICON IMAX, Lower Parel',
    venueType: 'cinema_hall',
    category: 'theatre',
    dateTime: daysFromNow(3, 20),
    ticketPrice: 650,
    seatsAvailable: 240,
  },
  {
    eventCode: 'HAMLET-26',
    name: 'The Royal Shakespeare Collective: Hamlet',
    venue: 'NCPA Tata Theatre, Nariman Point',
    venueType: 'cinema_hall',
    category: 'theatre',
    dateTime: daysFromNow(15, 18),
    ticketPrice: 950,
    seatsAvailable: 420,
  },
  {
    eventCode: 'SUNBURN-26',
    name: 'Sunburn Arena Electronic Night',
    venue: 'Mahalaxmi Racecourse Grounds',
    venueType: 'stadium_arena',
    category: 'concert',
    dateTime: daysFromNow(25, 18),
    ticketPrice: 1800,
    seatsAvailable: 15000,
  },
];

async function seedEvents() {
  await connectDB(env.mongodbUri);

  const redis = initRedis(env.redisUrl);
  if (redis) {
    await redis.connect().catch(() => {});
  }

  let created = 0;
  for (const item of DUMMY_EVENTS) {
    const exists = await Event.findOne({ eventCode: item.eventCode });
    if (!exists) {
      await Event.create(item);
      created += 1;
    }
  }

  await invalidateEventsCache();
  console.log(`[Seed] Inserted ${created} new event(s) (${DUMMY_EVENTS.length} total templates).`);

  await closeRedis();
  await disconnectDB();
}

seedEvents().catch((err) => {
  console.error('[Seed] Failed to seed events:', err);
  process.exit(1);
});
