import { prisma } from '@/lib/prisma';
import {
  handler, json, readJson, requireUser, getIssueForUser, buildIssueData, issueInclude, userSelect,
} from '@/lib/api';

export const GET = handler(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const found = await getIssueForUser(id, user.id);
  const issue = await prisma.issue.findUnique({
    where: { id: found.id },
    include: {
      ...issueInclude,
      sprint: true,
      comments: { include: { author: { select: userSelect } }, orderBy: { createdAt: 'asc' } },
    },
  });
  return json({ issue });
});

export const PATCH = handler(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const found = await getIssueForUser(id, user.id);
  const data = await buildIssueData(await readJson(req), found.projectId, { partial: true });
  const issue = await prisma.issue.update({ where: { id: found.id }, data, include: issueInclude });
  return json({ issue });
});

export const DELETE = handler(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const found = await getIssueForUser(id, user.id);
  await prisma.issue.delete({ where: { id: found.id } });
  return json({ ok: true });
});
