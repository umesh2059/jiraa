import { prisma } from '@/lib/prisma';
import {
  handler, json, readJson, requireUser, getProjectForUser, canManage, HttpError, userSelect,
} from '@/lib/api';

export const GET = handler(async (req, { params }) => {
  const user = await requireUser();
  const { key } = await params;
  const { project, role } = await getProjectForUser(key, user.id);

  const [lead, members, sprints] = await Promise.all([
    prisma.user.findUnique({ where: { id: project.leadId }, select: userSelect }),
    prisma.projectMember.findMany({
      where: { projectId: project.id },
      include: { user: { select: userSelect } },
      orderBy: { joinedAt: 'asc' },
    }),
    prisma.sprint.findMany({ where: { projectId: project.id }, orderBy: { createdAt: 'asc' } }),
  ]);

  return json({
    project: { ...project, lead },
    role,
    canManage: canManage(project, role, user.id),
    me: user,
    members: members.map((m) => ({ ...m.user, role: m.role })),
    sprints,
  });
});

export const PATCH = handler(async (req, { params }) => {
  const user = await requireUser();
  const { key } = await params;
  const { project, role } = await getProjectForUser(key, user.id);
  if (!canManage(project, role, user.id)) throw new HttpError(403, 'Only project admins can edit the project');

  const body = await readJson(req);
  const data = {};
  if ('name' in body) {
    const name = String(body.name ?? '').trim();
    if (!name) throw new HttpError(400, 'Project name is required');
    data.name = name;
  }
  if ('description' in body) data.description = body.description ? String(body.description).trim() : null;

  const updated = await prisma.project.update({ where: { id: project.id }, data });
  return json({ project: updated });
});

export const DELETE = handler(async (req, { params }) => {
  const user = await requireUser();
  const { key } = await params;
  const { project } = await getProjectForUser(key, user.id);
  if (project.leadId !== user.id) throw new HttpError(403, 'Only the project lead can delete the project');
  await prisma.project.delete({ where: { id: project.id } });
  return json({ ok: true });
});
