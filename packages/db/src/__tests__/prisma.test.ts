import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../index';

const hasDatabase = !!process.env.DATABASE_URL;

describe.skipIf(!hasDatabase)('Prisma integration', () => {
  const createdSlugs: string[] = [];

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    // Scoped cleanup: other test files run in parallel and own their tenants.
    await prisma.tenant.deleteMany({ where: { slug: { in: createdSlugs } } });
    await prisma.$disconnect();
  });

  it('should create and read a tenant', async () => {
    const slug = `test-${Date.now()}`;
    createdSlugs.push(slug);
    const tenant = await prisma.tenant.create({
      data: {
        name: 'Test Tenant',
        slug,
      },
    });

    expect(tenant.id).toBeDefined();
    expect(tenant.name).toBe('Test Tenant');

    const fetched = await prisma.tenant.findUnique({
      where: { id: tenant.id },
    });

    expect(fetched).toBeDefined();
    expect(fetched?.slug).toMatch(/^test-\d+$/);
  });
});
