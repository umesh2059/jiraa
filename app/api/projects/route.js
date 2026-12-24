import { prisma } from '@/lib/prisma';
import { handler, json, readJson, requireUser, HttpError, userSelect } from '@/lib/api';

export const GET = handler(async () => {
  const user = await requireUser();
  const projects = await prisma.project.findMany({
    where: { members: { some: { userId: user.id } } },
    include: {
      lead: { select: userSelect },
      _count: { select: { issues: true, members: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  return json({ projects });
});

export const POST = handler(async (req) => {
  const user = await requireUser();
  const body = await readJson(req);
  const name = String(body.name ?? '').trim();
  const key = String(body.key ?? '').trim().toUpperCase();
  const description = body.description ? String(body.description).trim() : null;

  if (!name) throw new HttpError(400, 'Project name is required');
  if (!/^[A-Z][A-Z0-9]{1,9}$/.test(key)) {
    throw new HttpError(400, 'Key must be 2–10 letters/numbers and start with a letter');
  }
  if (await prisma.project.findUnique({ where: { key } })) {
    throw new HttpError(409, `A project with key "${key}" already exists`);
  }

  const project = await prisma.project.create({
    data: {
      name,
      key,
      description,
      leadId: user.id,
      members: { create: { userId: user.id, role: 'ADMIN' } },
      sprints: { create: { name: `${key} Sprint 1` } },
    },
  });
  return json({ project }, 201);
});
