import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../index';

const hasDatabase = !!process.env.DATABASE_URL;

// Runs queries as the non-owner role with a tenant context, mirroring the app's request path.
async function asTenant<T>(tenantId: string, fn: (tx: typeof prisma) => Promise<T>) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SET LOCAL ROLE app_runtime');
    await tx.$queryRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
    const [ctx] = await tx.$queryRaw<{ v: string | null }[]>`SELECT current_setting('app.tenant_id', true) AS v`;
    if (ctx?.v !== tenantId) throw new Error(`tenant context not applied: got ${ctx?.v} want ${tenantId}`);
    return fn(tx as unknown as typeof prisma);
  });
}

describe.skipIf(!hasDatabase)('RLS tenant isolation', () => {
  const slugA = `rls-a-${Date.now()}`;
  const slugB = `rls-b-${Date.now()}`;
  let tenantA: string;
  let tenantB: string;
  let userId: string;

  beforeAll(async () => {
    const a = await prisma.tenant.create({ data: { name: 'A', slug: slugA } });
    const b = await prisma.tenant.create({ data: { name: 'B', slug: slugB } });
    tenantA = a.id;
    tenantB = b.id;
    const user = await prisma.user.create({
      data: { id: `rls-user-${Date.now()}`, name: 'RLS Test', email: `rls-${Date.now()}@test.local`, updatedAt: new Date() },
    });
    userId = user.id;
    await prisma.membership.create({ data: { tenantId: tenantA, userId, role: 'owner' } });
    await prisma.membership.create({ data: { tenantId: tenantB, userId, role: 'member' } });
  });

  afterAll(async () => {
    await prisma.tenant.deleteMany({ where: { slug: { in: [slugA, slugB] } } });
    await prisma.user.deleteMany({ where: { id: userId } });
  });

  it('tenant A sees only its own memberships', async () => {
    const rows = await asTenant(tenantA, (tx) => tx.membership.findMany());
    expect(rows.length).toBe(1);
    expect(rows.every((r) => r.tenantId === tenantA)).toBe(true);
  });

  it('no tenant context sees no rows', async () => {
    const rows = await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SET LOCAL ROLE app_runtime');
      return tx.membership.findMany();
    });
    expect(rows.length).toBe(0);
  });

  it('cannot insert a row for another tenant', async () => {
    await expect(
      asTenant(tenantA, (tx) =>
        tx.membership.create({ data: { tenantId: tenantB, userId: userId, role: 'owner' } }),
      ),
    ).rejects.toThrow();
  });

  it('audit log rejects updates from the runtime role', async () => {
    await prisma.auditEvent.create({
      data: { tenantId: tenantA, action: 'test', entity: 'x', entityId: '1' },
    });
    await expect(
      asTenant(tenantA, (tx) => tx.auditEvent.updateMany({ data: { action: 'changed' } })),
    ).rejects.toThrow();
  });
});
