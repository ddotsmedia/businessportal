import { prisma } from '@businessportal/db';

// Runs fn inside a transaction as the restricted app role, with the tenant set.
// Row-level security then limits every query to that tenant's rows.
export async function withTenant<T>(
  tenantId: string,
  fn: (db: typeof prisma) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
    await tx.$executeRawUnsafe('SET LOCAL ROLE app_runtime');
    return fn(tx as unknown as typeof prisma);
  });
}
