import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(currentDir, '../../../.env') });

const prisma = new PrismaClient();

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
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@eventhub.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'AdminPass123!';
  const adminName = process.env.SEED_ADMIN_NAME ?? 'System Administrator';

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail.toLowerCase() },
    update: {
      name: adminName,
      role: Role.ADMIN,
    },
    create: {
      name: adminName,
      email: adminEmail.toLowerCase(),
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

  console.log(`Seed complete: admin=${adminEmail}, events=${SAMPLE_EVENTS.length}`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
