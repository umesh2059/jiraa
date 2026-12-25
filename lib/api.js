import { prisma } from './prisma';
import { getCurrentUser } from './auth';
import { ISSUE_PRIORITIES, ISSUE_STATUSES, ISSUE_TYPES } from './constants';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function json(data, status = 200) {
  return Response.json(data, { status });
}

export async function readJson(req) {
  try {
    return (await req.json()) || {};
  } catch {
    return {};
  }
}

/** Wraps a route handler with uniform error handling. */
export function handler(fn) {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      // Prisma could not connect (P1001 = can't reach server, P1002 = timed out)
      if (e?.name === 'PrismaClientInitializationError' || ['P1001', 'P1002'].includes(e?.code)) {
        return json({ error: 'Could not connect to the database. Please try again in a moment.' }, 503);
      }
      return json({ error: 'Something went wrong on the server' }, 500);
    }
  };
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, 'Please log in');
  return user;
}

export const userSelect = { id: true, name: true, email: true };

export const issueInclude = {
  assignee: { select: userSelect },
  reporter: { select: userSelect },
  _count: { select: { comments: true } },
};

export async function getProjectForUser(key, userId) {
  const project = await prisma.project.findUnique({
    where: { key: String(key).toUpperCase() },
    include: { members: { where: { userId } } },
  });
  if (!project) throw new HttpError(404, 'Project not found');
  if (project.members.length === 0) throw new HttpError(403, 'You are not a member of this project');
  const { members, ...rest } = project;
  return { project: rest, role: members[0].role };
}

export async function getIssueForUser(idOrKey, userId) {
  const issue = await prisma.issue.findFirst({
    where: { OR: [{ id: idOrKey }, { key: String(idOrKey).toUpperCase() }] },
    include: { project: { include: { members: { where: { userId } } } } },
  });
  if (!issue) throw new HttpError(404, 'Issue not found');
  if (issue.project.members.length === 0) throw new HttpError(403, 'You do not have access to this issue');
  return issue;
}

export function canManage(project, role, userId) {
  return project.leadId === userId || role === 'ADMIN';
}

/** Validates issue input; with partial=true only provided fields are checked. */
export async function buildIssueData(body, projectId, { partial = false } = {}) {
  const data = {};

  if (!partial || 'title' in body) {
    const title = String(body.title ?? '').trim();
    if (!title) throw new HttpError(400, 'Summary is required');
    if (title.length > 255) throw new HttpError(400, 'Summary must be 255 characters or less');
    data.title = title;
  }
  if ('description' in body) {
    data.description = body.description ? String(body.description) : null;
  }
  if ('type' in body) {
    if (!ISSUE_TYPES.includes(body.type)) throw new HttpError(400, 'Invalid issue type');
    data.type = body.type;
  }
  if ('status' in body) {
    if (!ISSUE_STATUSES.includes(body.status)) throw new HttpError(400, 'Invalid status');
    data.status = body.status;
  }
  if ('priority' in body) {
    if (!ISSUE_PRIORITIES.includes(body.priority)) throw new HttpError(400, 'Invalid priority');
    data.priority = body.priority;
  }
  if ('storyPoints' in body) {
    const v = body.storyPoints;
    if (v === null || v === '' || v === undefined) {
      data.storyPoints = null;
    } else {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0 || n > 999) throw new HttpError(400, 'Story points must be a whole number 0–999');
      data.storyPoints = n;
    }
  }
  if ('order' in body) {
    const n = Number(body.order);
    if (!Number.isFinite(n)) throw new HttpError(400, 'Invalid order');
    data.order = n;
  }
  if ('assigneeId' in body) {
    if (!body.assigneeId) {
      data.assigneeId = null;
    } else {
      const member = await prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId: body.assigneeId } },
      });
      if (!member) throw new HttpError(400, 'Assignee must be a member of the project');
      data.assigneeId = body.assigneeId;
    }
  }
  if ('sprintId' in body) {
    if (!body.sprintId) {
      data.sprintId = null;
    } else {
      const sprint = await prisma.sprint.findFirst({ where: { id: body.sprintId, projectId } });
      if (!sprint) throw new HttpError(400, 'Sprint not found in this project');
      if (sprint.status === 'COMPLETED') throw new HttpError(400, 'Cannot add issues to a completed sprint');
      data.sprintId = sprint.id;
    }
  }
  return data;
}
