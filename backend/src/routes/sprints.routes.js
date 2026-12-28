// /api/sprints: start, complete, rename or delete a sprint
import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';
import { requireUser } from '../lib/auth.js';

const router = Router();
router.use(requireUser);

async function getSprintForUser(id, userId) {
  const sprint = await prisma.sprint.findUnique({
    where: { id },
    include: { project: { include: { members: { where: { userId } } } } },
  });
  if (!sprint) throw new HttpError(404, 'Sprint not found');
  if (sprint.project.members.length === 0) throw new HttpError(403, 'No access to this sprint');
  return sprint;
}

// PATCH /api/sprints/:id  { action: 'start' | 'complete' } or { name?, goal? }
router.patch('/:id', async (req, res) => {
  const { id } = req.params;
  const sprint = await getSprintForUser(id, req.user.id);
  const body = req.body;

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
    return res.json({ sprint: updated });
  }

  if (body.action === 'complete') {
    if (sprint.status !== 'ACTIVE') throw new HttpError(400, 'Only the active sprint can be completed');
    // Unfinished issues go back to the backlog.
    const [, updated] = await prisma.$transaction([
      prisma.issue.updateMany({
        where: { sprintId: id, status: { not: 'DONE' } },
        data: { sprintId: null },
      }),
      prisma.sprint.update({ where: { id }, data: { status: 'COMPLETED', completedAt: new Date() } }),
    ]);
    return res.json({ sprint: updated });
  }

  const data = {};
  if ('name' in body) {
    if (!body.name?.trim()) throw new HttpError(400, 'Sprint name is required');
    data.name = body.name.trim();
  }
  if ('goal' in body) data.goal = body.goal?.trim() || null;
  const updated = await prisma.sprint.update({ where: { id }, data });
  res.json({ sprint: updated });
});

// DELETE /api/sprints/:id: its issues move to the backlog
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const sprint = await getSprintForUser(id, req.user.id);
  if (sprint.status === 'ACTIVE') throw new HttpError(400, 'Complete the active sprint instead of deleting it');
  await prisma.$transaction([
    prisma.issue.updateMany({ where: { sprintId: id }, data: { sprintId: null } }),
    prisma.sprint.delete({ where: { id } }),
  ]);
  res.json({ ok: true });
});

export default router;
