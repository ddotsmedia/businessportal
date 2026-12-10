import { createHash, randomBytes } from 'node:crypto';
import { prisma } from '@businessportal/db';

export const SHARE_TTL_DAYS = 30;

export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

// Returns the raw token once; only its hash is stored.
export async function createShareLinkRecord(db: any, tenantId: string, quotationId: string) {
  const token = randomBytes(32).toString('base64url');
  await db.quotationShareLink.create({
    data: {
      tenantId,
      quotationId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + SHARE_TTL_DAYS * 24 * 60 * 60 * 1000),
    },
  });
  return token;
}

// Token lookup happens before tenant context is known, so it uses the owner client.
// It returns only tenantId and quotationId; all reads and writes after this run under RLS.
export async function resolveShareToken(token: string) {
  const link = await prisma.quotationShareLink.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!link || link.revokedAt || link.expiresAt < new Date()) return null;
  return { tenantId: link.tenantId, quotationId: link.quotationId };
}
