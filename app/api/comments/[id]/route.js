import { prisma } from '@/lib/prisma';
import { handler, json, readJson, requireUser, HttpError, userSelect } from '@/lib/api';

async function getOwnComment(id, userId) {
  const comment = await prisma.comment.findUnique({ where: { id } });
  if (!comment) throw new HttpError(404, 'Comment not found');
  if (comment.authorId !== userId) throw new HttpError(403, 'You can only change your own comments');
  return comment;
}

export const PATCH = handler(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  await getOwnComment(id, user.id);
  const { body } = await readJson(req);
  const text = String(body ?? '').trim();
  if (!text) throw new HttpError(400, 'Comment cannot be empty');
  const comment = await prisma.comment.update({
    where: { id },
    data: { body: text },
    include: { author: { select: userSelect } },
  });
  return json({ comment });
});

export const DELETE = handler(async (req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  await getOwnComment(id, user.id);
  await prisma.comment.delete({ where: { id } });
  return json({ ok: true });
});
