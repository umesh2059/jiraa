// /api/projects: projects, plus the members, issues and sprints inside a project
import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';
import { requireUser } from '../lib/auth.js';
import {
  userSelect, issueInclude, getProjectForUser, canManage, buildIssueData,
} from '../lib/access.js';

const router = Router();
router.use(requireUser); // every route below needs a logged-in user (req.user)

// GET /api/projects: projects I'm a member of
router.get('/', async (req, res) => {
  const projects = await prisma.project.findMany({
    where: { members: { some: { userId: req.user.id } } },
    include: {
      lead: { select: userSelect },
      _count: { select: { issues: true, members: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ projects });
});

// POST /api/projects  { name, key, description }
router.post('/', async (req, res) => {
  const body = req.body;
  const name = String(body.name ?? '').trim();
  const key = String(body.key ?? '').trim().toUpperCase();
  const description = body.description ? String(body.description).trim() : null;

  if (!name) throw new HttpError(400, 'Project name is required');
  if (!/^[A-Z][A-Z0-9]{1,9}$/.test(key)) {
    throw new HttpError(400, 'Key must be 2–10 letters/numbers and start with a letter');
  }
  if (await prisma.project.findUnique({ where: { key } })) {
    throw new HttpError(409, `A project with key "${key}" already exists`);
  }

  const project = await prisma.project.create({
    data: {
      name,
      key,
      description,
      leadId: req.user.id,
      members: { create: { userId: req.user.id, role: 'ADMIN' } },
      sprints: { create: { name: `${key} Sprint 1` } },
    },
  });
  res.status(201).json({ project });
});

// GET /api/projects/:key: project details with members and sprints
router.get('/:key', async (req, res) => {
  const user = req.user;
  const { project, role } = await getProjectForUser(req.params.key, user.id);

  const [lead, members, sprints] = await Promise.all([
    prisma.user.findUnique({ where: { id: project.leadId }, select: userSelect }),
    prisma.projectMember.findMany({
      where: { projectId: project.id },
      include: { user: { select: userSelect } },
      orderBy: { joinedAt: 'asc' },
    }),
    prisma.sprint.findMany({ where: { projectId: project.id }, orderBy: { createdAt: 'asc' } }),
  ]);

  res.json({
    project: { ...project, lead },
    role,
    canManage: canManage(project, role, user.id),
    me: user,
    members: members.map((m) => ({ ...m.user, role: m.role })),
    sprints,
  });
});

// PATCH /api/projects/:key  { name?, description? }
router.patch('/:key', async (req, res) => {
  const user = req.user;
  const { project, role } = await getProjectForUser(req.params.key, user.id);
  if (!canManage(project, role, user.id)) throw new HttpError(403, 'Only project admins can edit the project');

  const body = req.body;
  const data = {};
  if ('name' in body) {
    const name = String(body.name ?? '').trim();
    if (!name) throw new HttpError(400, 'Project name is required');
    data.name = name;
  }
  if ('description' in body) data.description = body.description ? String(body.description).trim() : null;

  const updated = await prisma.project.update({ where: { id: project.id }, data });
  res.json({ project: updated });
});

// DELETE /api/projects/:key: lead only
router.delete('/:key', async (req, res) => {
  const { project } = await getProjectForUser(req.params.key, req.user.id);
  if (project.leadId !== req.user.id) throw new HttpError(403, 'Only the project lead can delete the project');
  await prisma.project.delete({ where: { id: project.id } });
  res.json({ ok: true });
});

// ---------- Members ----------

// POST /api/projects/:key/members  { email, role }
router.post('/:key/members', async (req, res) => {
  const user = req.user;
  const { project, role } = await getProjectForUser(req.params.key, user.id);
  if (!canManage(project, role, user.id)) throw new HttpError(403, 'Only project admins can add people');

  const { email, role: newRole } = req.body;
  const target = await prisma.user.findUnique({ where: { email: String(email ?? '').trim().toLowerCase() } });
  if (!target) throw new HttpError(404, 'No user with that email. Ask them to sign up first.');

  const existing = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId: project.id, userId: target.id } },
  });
  if (existing) throw new HttpError(409, `${target.name} is already a member`);

  await prisma.projectMember.create({
    data: { projectId: project.id, userId: target.id, role: newRole === 'ADMIN' ? 'ADMIN' : 'MEMBER' },
  });
  res.status(201).json({ ok: true });
});

// DELETE /api/projects/:key/members?userId=...
router.delete('/:key/members', async (req, res) => {
  const user = req.user;
  const { project, role } = await getProjectForUser(req.params.key, user.id);
  const userId = req.query.userId;
  if (!userId) throw new HttpError(400, 'userId is required');
  if (userId !== user.id && !canManage(project, role, user.id)) {
    throw new HttpError(403, 'Only project admins can remove people');
  }
  if (userId === project.leadId) throw new HttpError(400, 'The project lead cannot be removed');

  await prisma.$transaction([
    prisma.issue.updateMany({ where: { projectId: project.id, assigneeId: userId }, data: { assigneeId: null } }),
    prisma.projectMember.deleteMany({ where: { projectId: project.id, userId } }),
  ]);
  res.json({ ok: true });
});

// ---------- Issues ----------

// GET /api/projects/:key/issues
router.get('/:key/issues', async (req, res) => {
  const { project } = await getProjectForUser(req.params.key, req.user.id);
  const issues = await prisma.issue.findMany({
    where: { projectId: project.id },
    include: issueInclude,
    orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
  });
  res.json({ issues });
});

// POST /api/projects/:key/issues  { title, type, priority, ... }
router.post('/:key/issues', async (req, res) => {
  const { project } = await getProjectForUser(req.params.key, req.user.id);
  const data = await buildIssueData(req.body, project.id);
  delete data.order;

  // A transaction keeps the issue number (WEB-1, WEB-2, ...) unique even with simultaneous requests.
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
        reporterId: req.user.id,
      },
      include: issueInclude,
    });
  });
  res.status(201).json({ issue });
});

// ---------- Sprints ----------

// POST /api/projects/:key/sprints  { name?, goal? }
router.post('/:key/sprints', async (req, res) => {
  const { project } = await getProjectForUser(req.params.key, req.user.id);
  const body = req.body;
  const count = await prisma.sprint.count({ where: { projectId: project.id } });
  const sprint = await prisma.sprint.create({
    data: {
      name: String(body.name ?? '').trim() || `${project.key} Sprint ${count + 1}`,
      goal: body.goal ? String(body.goal).trim() : null,
      projectId: project.id,
    },
  });
  res.status(201).json({ sprint });
});

export default router;
