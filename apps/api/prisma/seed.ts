import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is not set');

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

// PRD v1.1 section 14. Examples, not limits: admins add more in the dashboard.
const categories: Record<string, string> = {
  Cars: 'Sedans, coupes and hatchbacks',
  SUVs: 'Compact, mid-size and full-size SUVs',
  Trucks: 'Pickups and heavy-duty trucks',
  Buses: 'Minibuses and passenger buses',
  Motorcycles: 'Scooters and sport bikes',
  Vans: 'Cargo and passenger vans',
  'Electric Vehicles': 'Electric cars and SUVs',
};

const makes: Record<string, string[]> = {
  Toyota: ['Camry', 'Corolla', 'RAV4', 'Highlander', 'Sienna', 'Tacoma', 'Hiace'],
  Lexus: ['ES', 'RX', 'GX', 'LX'],
  'Mercedes-Benz': ['C-Class', 'E-Class', 'GLE', 'Sprinter'],
  BMW: ['3 Series', '5 Series', 'X5', 'M4'],
  Honda: ['Accord', 'Civic', 'CR-V', 'Pilot'],
  Hyundai: ['Elantra', 'Sonata', 'Tucson', 'Santa Fe'],
  Kia: ['Optima', 'Sorento', 'Sportage'],
  Nissan: ['Altima', 'Pathfinder', 'Rogue'],
  Ford: ['Explorer', 'F-150', 'Transit'],
  Volkswagen: ['Jetta', 'Passat', 'Tiguan'],
};

// Contact details from the OMO-OYE design system. `usd_rate` is left unset on purpose:
// NGN equivalents stay hidden until a Super Administrator enters a rate (BR-023).
const settings: Record<string, unknown> = {
  dealership_name: 'OMO-OYE Enterprise',
  dealership_phone: '+1 909 529 9988',
  dealership_address: '16405 Valencia Ave 205, Fontana, CA 92335, USA',
  currency: 'USD',
  customer_retention_months: 24,
  sold_sitemap_days: 90,
  sold_gone_days: 180,
  privacy_policy_version: '2026-12-01',
};

async function main() {
  for (const [name, description] of Object.entries(categories)) {
    await prisma.vehicleCategory.upsert({
      where: { slug: slugify(name) },
      update: {},
      create: { name, slug: slugify(name), description },
    });
  }

  for (const [makeName, models] of Object.entries(makes)) {
    const make = await prisma.vehicleMake.upsert({
      where: { slug: slugify(makeName) },
      update: {},
      create: { name: makeName, slug: slugify(makeName) },
    });
    for (const modelName of models) {
      await prisma.vehicleModel.upsert({
        where: { makeId_slug: { makeId: make.id, slug: slugify(modelName) } },
        update: {},
        create: { makeId: make.id, name: modelName, slug: slugify(modelName) },
      });
    }
  }

  for (const [key, value] of Object.entries(settings)) {
    await prisma.siteSetting.upsert({
      where: { key },
      update: {},
      create: { key, value: value as never },
    });
  }

  const counts = {
    categories: await prisma.vehicleCategory.count(),
    makes: await prisma.vehicleMake.count(),
    models: await prisma.vehicleModel.count(),
    settings: await prisma.siteSetting.count(),
  };
  console.log('Seeded:', counts);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
