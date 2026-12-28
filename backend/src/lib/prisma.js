// One shared Prisma client (database connection pool) for the whole backend.
import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();
