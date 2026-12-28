// /api/comments: edit or delete your own comment
import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';
import { requireUser } from '../lib/auth.js';
import { userSelect } from '../lib/access.js';

const router = Router();
router.use(requireUser);

async function getOwnComment(id, userId) {
  const comment = await prisma.comment.findUnique({ where: { id } });
  if (!comment) throw new HttpError(404, 'Comment not found');
  if (comment.authorId !== userId) throw new HttpError(403, 'You can only change your own comments');
  return comment;
}

// PATCH /api/comments/:id  { body }
router.patch('/:id', async (req, res) => {
  const { id } = req.params;
  await getOwnComment(id, req.user.id);
  const text = String(req.body.body ?? '').trim();
  if (!text) throw new HttpError(400, 'Comment cannot be empty');
  const comment = await prisma.comment.update({
    where: { id },
    data: { body: text },
    include: { author: { select: userSelect } },
  });
  res.json({ comment });
});

// DELETE /api/comments/:id
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  await getOwnComment(id, req.user.id);
  await prisma.comment.delete({ where: { id } });
  res.json({ ok: true });
});

export default router;
