import { prisma } from '@/lib/prisma';
import { handler, json, readJson, requireUser, HttpError } from '@/lib/api';

async function getSprintForUser(id, userId) {
  const sprint = await prisma.sprint.findUnique({
    where: { id },
    include: { project: { include: { members: { where: { userId } } } } },
  });
  if (!sprint) throw new HttpError(404, 'Sprint not found');
  if (sprint.project.members.length === 0) throw new HttpError(403, 'No access to this sprint');
  return sprint;
}

export const PATCH = handler(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const sprint = await getSprintForUser(id, user.id);
  const body = await readJson(req);

  if (body.action === 'start') {
    if (sprint.status !== 'PLANNED') throw new HttpError(400, 'Only planned sprints can be started');
    const active = await prisma.sprint.findFirst({ where: { projectId: sprint.projectId, status: 'ACTIVE' } });
    if (active) throw new HttpError(400, `"${active.name}" is already active. Complete it first.`);
    const weeks = Math.min(Math.max(Number(body.durationWeeks) || 2, 1), 8);
    const start = new Date();
    const end = new Date(start.getTime() + weeks * 7 * 24 * 60 * 60 * 1000);
    const updated = await prisma.sprint.update({
      where: { id },
      data: {
        status: 'ACTIVE',
        startDate: start,
        endDate: end,
        ...(body.name?.trim() ? { name: body.name.trim() } : {}),
        ...('goal' in body ? { goal: body.goal?.trim() || null } : {}),
      },
    });
    return json({ sprint: updated });
  }

  if (body.action === 'complete') {
    if (sprint.status !== 'ACTIVE') throw new HttpError(400, 'Only the active sprint can be completed');
    const [, updated] = await prisma.$transaction([
      prisma.issue.updateMany({
        where: { sprintId: id, status: { not: 'DONE' } },
        data: { sprintId: null },
      }),
      prisma.sprint.update({ where: { id }, data: { status: 'COMPLETED', completedAt: new Date() } }),
    ]);
    return json({ sprint: updated });
  }

  const data = {};
  if ('name' in body) {
    if (!body.name?.trim()) throw new HttpError(400, 'Sprint name is required');
    data.name = body.name.trim();
  }
  if ('goal' in body) data.goal = body.goal?.trim() || null;
  const updated = await prisma.sprint.update({ where: { id }, data });
  return json({ sprint: updated });
});

export const DELETE = handler(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const sprint = await getSprintForUser(id, user.id);
  if (sprint.status === 'ACTIVE') throw new HttpError(400, 'Complete the active sprint instead of deleting it');
  await prisma.$transaction([
    prisma.issue.updateMany({ where: { sprintId: id }, data: { sprintId: null } }),
    prisma.sprint.delete({ where: { id } }),
  ]);
  return json({ ok: true });
});
