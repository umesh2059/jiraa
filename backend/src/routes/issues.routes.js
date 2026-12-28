// /api/issues: one issue, and its comments
import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';
import { requireUser } from '../lib/auth.js';
import { userSelect, issueInclude, getIssueForUser, buildIssueData } from '../lib/access.js';

const router = Router();
router.use(requireUser);

// GET /api/issues/:id: :id can be the database id or the key (e.g. WEB-12)
router.get('/:id', async (req, res) => {
  const found = await getIssueForUser(req.params.id, req.user.id);
  const issue = await prisma.issue.findUnique({
    where: { id: found.id },
    include: {
      ...issueInclude,
      sprint: true,
      comments: { include: { author: { select: userSelect } }, orderBy: { createdAt: 'asc' } },
    },
  });
  res.json({ issue });
});

// PATCH /api/issues/:id: update any field (status, assignee, sprint, ...)
router.patch('/:id', async (req, res) => {
  const found = await getIssueForUser(req.params.id, req.user.id);
  const data = await buildIssueData(req.body, found.projectId, { partial: true });
  const issue = await prisma.issue.update({ where: { id: found.id }, data, include: issueInclude });
  res.json({ issue });
});

// DELETE /api/issues/:id
router.delete('/:id', async (req, res) => {
  const found = await getIssueForUser(req.params.id, req.user.id);
  await prisma.issue.delete({ where: { id: found.id } });
  res.json({ ok: true });
});

// POST /api/issues/:id/comments  { body }
router.post('/:id/comments', async (req, res) => {
  const issue = await getIssueForUser(req.params.id, req.user.id);
  const text = String(req.body.body ?? '').trim();
  if (!text) throw new HttpError(400, 'Comment cannot be empty');

  const comment = await prisma.comment.create({
    data: { body: text, issueId: issue.id, authorId: req.user.id },
    include: { author: { select: userSelect } },
  });
  res.status(201).json({ comment });
});

export default router;
