import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { env } from '../src/config/env.js';
import {
  resolveSeedAdminCredentials,
  SeedAdminConfigurationError,
} from '../src/config/seedAdmin.js';

const prisma = new PrismaClient({
  datasources: { db: { url: env.databaseUrl } },
});

function futureDate(daysFromNow: number, hourUtc: number): Date {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysFromNow);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
}

const SAMPLE_EVENTS = [
  {
    eventCode: 'CONF-2026-TECH',
    name: 'Global Cloud & AI Summit 2026',
    description:
      'Two days of keynotes, hands-on architecture workshops, and networking with distributed systems engineers and AI pioneers.',
    venue: 'Moscone Center West, San Francisco',
    category: 'Conference',
    imageUrl:
      'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80',
    startsAt: futureDate(14, 16),
    ticketPrice: '199.00',
    seatsAvailable: 120,
  },
  {
    eventCode: 'CONC-2026-SYMP',
    name: 'Midnight Symphony Under the Stars',
    description:
      'An open-air orchestral performance featuring contemporary film scores and timeless classical masterpieces.',
    venue: 'Hollywood Bowl, Los Angeles',
    category: 'Concert',
    imageUrl:
      'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=1200&q=80',
    startsAt: futureDate(21, 19),
    ticketPrice: '85.50',
    seatsAvailable: 60,
  },
  {
    eventCode: 'SPRT-2026-CHMP',
    name: 'Premier City Derby Championship',
    description:
      'High-stakes evening clash between top league rivals under stadium floodlights with full hospitality zones.',
    venue: 'National Arena Stadium, Chicago',
    category: 'Sports',
    imageUrl:
      'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80',
    startsAt: futureDate(10, 18),
    ticketPrice: '120.00',
    seatsAvailable: 250,
  },
  {
    eventCode: 'THTR-2026-HAM',
    name: 'The Glass Horizon – Stage Premiere',
    description:
      'An acclaimed modern drama exploring memory, architecture, and ambition, directed for an intimate mainstage.',
    venue: 'Royal Lyric Theatre, New York',
    category: 'Theatre',
    imageUrl:
      'https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=1200&q=80',
    startsAt: futureDate(7, 19),
    ticketPrice: '95.00',
    seatsAvailable: 45,
  },
  {
    eventCode: 'WORK-2026-DSGN',
    name: 'Product Design & Design Systems Lab',
    description:
      'Full-day intensive workshop covering accessible component tokens, prototyping, and design-to-engineering handoff.',
    venue: 'Foundry Innovation Hub, Austin',
    category: 'Workshop',
    imageUrl:
      'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1200&q=80',
    startsAt: futureDate(28, 15),
    ticketPrice: '149.00',
    seatsAvailable: 30,
  },
  {
    eventCode: 'CONC-2026-JAZZ',
    name: 'Blue Note Acoustic Quartet Live',
    description:
      'An intimate candlelit jazz showcase featuring Grammy-nominated saxophonists and upright bass improvisations.',
    venue: 'Symphony Hall, Boston',
    category: 'Concert',
    imageUrl:
      'https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=1200&q=80',
    startsAt: futureDate(35, 20),
    ticketPrice: '65.00',
    seatsAvailable: 12,
  },
];

async function main() {
  const { email, password, name } = resolveSeedAdminCredentials(env.nodeEnv, {
    name: process.env.SEED_ADMIN_NAME,
    email: process.env.SEED_ADMIN_EMAIL,
    password: process.env.SEED_ADMIN_PASSWORD,
  });

  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.upsert({
    where: { email: email.toLowerCase() },
    update: {
      name,
      role: Role.ADMIN,
    },
    create: {
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: Role.ADMIN,
    },
  });

  for (const event of SAMPLE_EVENTS) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {},
      create: event,
    });
  }

  console.log(`Seed complete: events=${SAMPLE_EVENTS.length}`);
}

main()
  .catch((error: unknown) => {
    if (error instanceof SeedAdminConfigurationError) {
      console.error(error.message);
    } else {
      console.error('Seed failed due to a database or runtime error.');
    }
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
