// Fills the database with demo users, a project, sprints, issues and comments.
// Run with: npm run db:seed   (from the backend folder)
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash('password123', 10);
  const people = [
    { name: 'Demo User', email: 'demo@jira.local' },
    { name: 'Alice Johnson', email: 'alice@jira.local' },
    { name: 'Bob Smith', email: 'bob@jira.local' },
    { name: 'Carol Lee', email: 'carol@jira.local' },
  ];
  const users = [];
  for (const p of people) {
    users.push(await prisma.user.upsert({ where: { email: p.email }, update: {}, create: { ...p, password } }));
  }
  const [demo, alice, bob, carol] = users;

  if (await prisma.project.findUnique({ where: { key: 'DEMO' } })) {
    console.log('Demo project already exists — skipping. Log in with demo@jira.local / password123');
    return;
  }

  const project = await prisma.project.create({
    data: {
      name: 'Demo Project',
      key: 'DEMO',
      description: 'A sample project to explore the Jira clone.',
      leadId: demo.id,
      members: {
        create: [
          { userId: demo.id, role: 'ADMIN' },
          { userId: alice.id, role: 'ADMIN' },
          { userId: bob.id },
          { userId: carol.id },
        ],
      },
    },
  });

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const sprint1 = await prisma.sprint.create({
    data: {
      name: 'DEMO Sprint 1',
      goal: 'Ship the authentication flow and the first version of the board',
      status: 'ACTIVE',
      startDate: new Date(now - 4 * day),
      endDate: new Date(now + 10 * day),
      projectId: project.id,
    },
  });
  const sprint2 = await prisma.sprint.create({ data: { name: 'DEMO Sprint 2', projectId: project.id } });

  const issues = [
    ['Set up project repository and CI pipeline', 'TASK', 'DONE', 'HIGH', 3, sprint1, alice],
    ['Design login and sign-up screens', 'STORY', 'DONE', 'MEDIUM', 5, sprint1, carol],
    ['Implement JWT authentication', 'STORY', 'IN_REVIEW', 'HIGHEST', 8, sprint1, bob],
    ['Kanban board drag and drop', 'STORY', 'IN_PROGRESS', 'HIGH', 8, sprint1, demo],
    ['Password field shows characters on Safari', 'BUG', 'IN_PROGRESS', 'HIGH', 2, sprint1, carol],
    ['Write API docs for issues endpoint', 'TASK', 'TODO', 'LOW', 2, sprint1, alice],
    ['Board columns overflow on small screens', 'BUG', 'TODO', 'MEDIUM', 1, sprint1, null],
    ['Email notifications for assignments', 'STORY', 'TODO', 'MEDIUM', 5, sprint2, bob],
    ['Issue search with filters', 'STORY', 'TODO', 'MEDIUM', 5, sprint2, null],
    ['User onboarding', 'EPIC', 'TODO', 'HIGH', null, null, demo],
    ['Dark mode support', 'STORY', 'TODO', 'LOWEST', 3, null, null],
    ['Crash when deleting a sprint with issues', 'BUG', 'TODO', 'HIGHEST', 3, null, bob],
    ['Add file attachments to issues', 'STORY', 'TODO', 'LOW', 8, null, null],
  ];

  let n = 0;
  for (const [title, type, status, priority, storyPoints, sprint, assignee] of issues) {
    n += 1;
    const issue = await prisma.issue.create({
      data: {
        key: `DEMO-${n}`,
        number: n,
        title,
        description: `${title}.\n\nAcceptance criteria:\n- It works as described\n- It is covered by tests`,
        type,
        status,
        priority,
        storyPoints,
        order: n,
        projectId: project.id,
        sprintId: sprint ? sprint.id : null,
        assigneeId: assignee ? assignee.id : null,
        reporterId: n % 2 ? demo.id : alice.id,
      },
    });
    if (n === 3 || n === 4) {
      await prisma.comment.createMany({
        data: [
          { issueId: issue.id, authorId: alice.id, body: 'I started looking at this — should be ready for review soon.' },
          { issueId: issue.id, authorId: demo.id, body: 'Great, ping me when the PR is up 👍' },
        ],
      });
    }
  }
  await prisma.project.update({ where: { id: project.id }, data: { issueCounter: n } });

  console.log('Seeded! Log in with demo@jira.local / password123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
