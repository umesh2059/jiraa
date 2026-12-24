import { prisma } from '@/lib/prisma';
import {
  handler, json, readJson, requireUser, getIssueForUser, HttpError, userSelect,
} from '@/lib/api';

export const POST = handler(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const issue = await getIssueForUser(id, user.id);
  const { body } = await readJson(req);
  const text = String(body ?? '').trim();
  if (!text) throw new HttpError(400, 'Comment cannot be empty');

  const comment = await prisma.comment.create({
    data: { body: text, issueId: issue.id, authorId: user.id },
    include: { author: { select: userSelect } },
  });
  return json({ comment }, 201);
});
