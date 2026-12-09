import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { prisma } from '@businessportal/db';

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: 'postgresql' }),
  secret: process.env.AUTH_SECRET,
  baseURL: process.env.APP_URL,
  trustedOrigins: [process.env.APP_URL ?? '', 'http://127.0.0.1:3100'].filter(Boolean),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
  },
});
