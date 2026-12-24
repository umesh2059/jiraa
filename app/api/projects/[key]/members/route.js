import { prisma } from '@/lib/prisma';
import {
  handler, json, readJson, requireUser, getProjectForUser, canManage, HttpError,
} from '@/lib/api';

export const POST = handler(async (req, { params }) => {
  const user = await requireUser();
  const { key } = await params;
  const { project, role } = await getProjectForUser(key, user.id);
  if (!canManage(project, role, user.id)) throw new HttpError(403, 'Only project admins can add people');

  const { email, role: newRole } = await readJson(req);
  const target = await prisma.user.findUnique({ where: { email: String(email ?? '').trim().toLowerCase() } });
  if (!target) throw new HttpError(404, 'No user with that email. Ask them to sign up first.');

  const existing = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId: project.id, userId: target.id } },
  });
  if (existing) throw new HttpError(409, `${target.name} is already a member`);

  await prisma.projectMember.create({
    data: { projectId: project.id, userId: target.id, role: newRole === 'ADMIN' ? 'ADMIN' : 'MEMBER' },
  });
  return json({ ok: true }, 201);
});

export const DELETE = handler(async (req, { params }) => {
  const user = await requireUser();
  const { key } = await params;
  const { project, role } = await getProjectForUser(key, user.id);
  const userId = new URL(req.url).searchParams.get('userId');
  if (!userId) throw new HttpError(400, 'userId is required');
  if (userId !== user.id && !canManage(project, role, user.id)) {
    throw new HttpError(403, 'Only project admins can remove people');
  }
  if (userId === project.leadId) throw new HttpError(400, 'The project lead cannot be removed');

  await prisma.$transaction([
    prisma.issue.updateMany({ where: { projectId: project.id, assigneeId: userId }, data: { assigneeId: null } }),
    prisma.projectMember.deleteMany({ where: { projectId: project.id, userId } }),
  ]);
  return json({ ok: true });
});
