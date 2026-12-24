import { prisma } from '@/lib/prisma';
import {
  handler, json, readJson, requireUser, getProjectForUser, buildIssueData, issueInclude,
} from '@/lib/api';

export const GET = handler(async (req, { params }) => {
  const user = await requireUser();
  const { key } = await params;
  const { project } = await getProjectForUser(key, user.id);
  const issues = await prisma.issue.findMany({
    where: { projectId: project.id },
    include: issueInclude,
    orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
  });
  return json({ issues });
});

export const POST = handler(async (req, { params }) => {
  const user = await requireUser();
  const { key } = await params;
  const { project } = await getProjectForUser(key, user.id);
  const body = await readJson(req);
  const data = await buildIssueData(body, project.id);
  delete data.order;

  const issue = await prisma.$transaction(async (tx) => {
    const p = await tx.project.update({
      where: { id: project.id },
      data: { issueCounter: { increment: 1 } },
    });
    const last = await tx.issue.findFirst({
      where: { projectId: project.id },
      orderBy: { order: 'desc' },
      select: { order: true },
    });
    return tx.issue.create({
      data: {
        ...data,
        key: `${p.key}-${p.issueCounter}`,
        number: p.issueCounter,
        order: (last?.order ?? 0) + 1,
        projectId: project.id,
        reporterId: user.id,
      },
      include: issueInclude,
    });
  });
  return json({ issue }, 201);
});
