'use client';
import Link from 'next/link';
import { useMemo } from 'react';
import { useIssues, useProject } from '@/components/ProjectContext';
import Avatar from '@/components/Avatar';
import { IssueTypeIcon, PriorityIcon } from '@/components/Icons';
import { ISSUE_PRIORITIES, ISSUE_STATUSES, PRIORITY_LABELS, STATUS_LABELS } from '@/lib/constants';
import { formatDate, timeAgo } from '@/lib/client';

const RECENT_COUNT = 6;

const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Turns the issue list into the numbers shown on this page. */
function summarize(issues, members) {
  const open = issues.filter((i) => i.status !== 'DONE');

  const workload = members.map((user) => ({ id: user.id, user, name: user.name, issues: [] }));
  const byId = new Map(workload.map((w) => [w.id, w]));
  const unassigned = { id: 'unassigned', user: null, name: 'Unassigned', issues: [] };
  for (const issue of open) {
    if (!issue.assigneeId) {
      unassigned.issues.push(issue);
      continue;
    }
    // Someone removed from the project can still have issues assigned to them
    if (!byId.has(issue.assigneeId)) {
      const row = { id: issue.assigneeId, user: issue.assignee, name: issue.assignee.name, issues: [] };
      byId.set(row.id, row);
      workload.push(row);
    }
    byId.get(issue.assigneeId).issues.push(issue);
  }
  workload.sort((a, b) => b.issues.length - a.issues.length);

  return {
    total: issues.length,
    done: issues.length - open.length,
    open: open.length,
    active: open.filter((i) => i.status !== 'TODO').length,
    unassigned: unassigned.issues.length,
    byStatus: ISSUE_STATUSES.map((s) => ({ id: s, name: STATUS_LABELS[s], count: issues.filter((i) => i.status === s).length })),
    byPriority: ISSUE_PRIORITIES.map((p) => ({
      id: p,
      name: PRIORITY_LABELS[p],
      icon: <PriorityIcon priority={p} />,
      count: open.filter((i) => i.priority === p).length,
    })),
    workload: [...workload, unassigned].map((w) => {
      const points = w.issues.reduce((sum, i) => sum + (i.storyPoints || 0), 0);
      return {
        id: w.id,
        name: w.name,
        icon: <Avatar user={w.user} size={24} />,
        count: w.issues.length,
        detail: plural(points, 'story point'),
      };
    }),
    recent: [...issues].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)).slice(0, RECENT_COUNT),
  };
}

export default function SummaryPage() {
  const { project, members, sprints, openIssue, openCreate } = useProject();
  const { issues, loading, error } = useIssues();
  const stats = useMemo(() => summarize(issues, members), [issues, members]);
  const activeSprints = sprints.filter((s) => s.status === 'ACTIVE');

  return (
    <div>
      <div className="breadcrumbs">
        <Link href="/projects">Projects</Link> / {project.name}
      </div>
      <div className="page-header">
        <h1>Summary</h1>
        <button className="btn btn-primary" onClick={() => openCreate()}>Create issue</button>
      </div>

      {error && <div className="error-box">{error}</div>}
      {loading ? (
        <div className="loading"><div className="spinner" />Loading summary…</div>
      ) : error && stats.total === 0 ? null : stats.total === 0 ? (
        <div className="card-panel empty-state">
          <h3>Nothing to summarize yet</h3>
          <p>Create your first issue and the project’s progress will show up here.</p>
        </div>
      ) : (
        <>
          <div className="stat-tiles">
            <StatTile label="Completed" value={`${percent(stats.done, stats.total)}%`} note={`${stats.done} of ${plural(stats.total, 'issue')}`} />
            <StatTile label="Open" value={stats.open} note="Not done yet" />
            <StatTile label="Being worked on" value={stats.active} note="In progress or in review" />
            <StatTile label="Unassigned" value={stats.unassigned} note="Open issues with no owner" />
          </div>

          {activeSprints.map((s) => (
            <SprintProgress key={s.id} sprint={s} issues={issues.filter((i) => i.sprintId === s.id)} />
          ))}

          <div className="summary-grid">
            <BarPanel title="Issues by status" rows={stats.byStatus} />
            <BarPanel title="Open issues by priority" rows={stats.byPriority} />
            <BarPanel title="Open issues by assignee" rows={stats.workload} />
            <section className="card-panel">
              <h3>Recently updated</h3>
              <div className="recent-list">
                {stats.recent.map((i) => (
                  <button key={i.id} className="recent-item" onClick={() => openIssue(i.id)}>
                    <IssueTypeIcon type={i.type} />
                    <span className="issue-key">{i.key}</span>
                    <span className="title" title={i.title}>{i.title}</span>
                    <span className="muted small">{timeAgo(i.updatedAt)}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function StatTile({ label, value, note }) {
  return (
    <div className="stat-tile">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="muted small">{note}</div>
    </div>
  );
}

function SprintProgress({ sprint, issues }) {
  const done = issues.filter((i) => i.status === 'DONE').length;
  const pct = percent(done, issues.length);
  return (
    <section className="card-panel">
      <div className="sprint-progress-header">
        <h3>{sprint.name}</h3>
        <span className="lozenge lozenge-blue">Active</span>
        <span className="spacer" />
        {sprint.endDate && <span className="muted">Ends {formatDate(sprint.endDate)}</span>}
      </div>
      {sprint.goal && <div className="muted" style={{ marginBottom: 12 }}>{sprint.goal}</div>}
      <div className="meter" role="progressbar" aria-label={`${sprint.name} progress`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="meter-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="muted small" style={{ marginTop: 8 }}>
        {issues.length ? `${done} of ${plural(issues.length, 'issue')} done (${pct}%)` : 'No issues in this sprint'}
      </div>
    </section>
  );
}

/** Horizontal bar chart. Rows: { id, name, count, icon?, detail? } (detail is shown on hover). */
function BarPanel({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section className="card-panel">
      <h3>{title}</h3>
      <ul className="bar-list">
        {rows.map((r) => (
          <li key={r.id} className="bar-row" title={[`${r.name}: ${plural(r.count, 'issue')}`, r.detail].filter(Boolean).join(', ')}>
            <span className="bar-label">{r.icon}<span className="bar-name">{r.name}</span></span>
            <span className="bar-plot">
              {r.count > 0 && <span className="bar" style={{ width: `calc((100% - 40px) * ${r.count / max})` }} />}
              <span className="bar-value">{r.count}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
