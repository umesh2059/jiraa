import { prisma } from '@/lib/prisma';
import { handler, json, readJson, requireUser, getProjectForUser } from '@/lib/api';

export const POST = handler(async (req, { params }) => {
  const user = await requireUser();
  const { key } = await params;
  const { project } = await getProjectForUser(key, user.id);
  const body = await readJson(req);
  const count = await prisma.sprint.count({ where: { projectId: project.id } });
  const sprint = await prisma.sprint.create({
    data: {
      name: String(body.name ?? '').trim() || `${project.key} Sprint ${count + 1}`,
      goal: body.goal ? String(body.goal).trim() : null,
      projectId: project.id,
    },
  });
  return json({ sprint }, 201);
});
