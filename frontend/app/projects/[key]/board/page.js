'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useIssues, useProject } from '@/components/ProjectContext';
import IssueFilters, { emptyFilters, matchesFilters } from '@/components/IssueFilters';
import Avatar from '@/components/Avatar';
import { IssueTypeIcon, PriorityIcon } from '@/components/Icons';
import { ISSUE_STATUSES, STATUS_LABELS } from '@/lib/constants';
import { api, formatDate } from '@/lib/client';

export default function BoardPage() {
  const { project, members, sprints, me, openIssue, openCreate } = useProject();
  const { issues, setIssues, loading, error, reload } = useIssues();
  const [filters, setFilters] = useState(emptyFilters);
  const [dragId, setDragId] = useState(null);
  const [overCol, setOverCol] = useState(null);
  const [overCard, setOverCard] = useState(null);
  const [actionError, setActionError] = useState('');

  const activeSprint = sprints.find((s) => s.status === 'ACTIVE');
  const completedIds = useMemo(() => new Set(sprints.filter((s) => s.status === 'COMPLETED').map((s) => s.id)), [sprints]);

  const boardIssues = useMemo(
    () =>
      issues
        .filter((i) => (activeSprint ? i.sprintId === activeSprint.id : !completedIds.has(i.sprintId)))
        .filter((i) => matchesFilters(i, filters, me))
        .sort((a, b) => a.order - b.order),
    [issues, activeSprint, completedIds, filters, me]
  );

  async function moveIssue(status, beforeId) {
    const id = dragId;
    setDragId(null);
    setOverCol(null);
    setOverCard(null);
    if (!id || id === beforeId) return;
    const dragged = issues.find((i) => i.id === id);
    const col = boardIssues.filter((i) => i.status === status && i.id !== id);

    let order;
    const idx = beforeId ? col.findIndex((i) => i.id === beforeId) : -1;
    if (idx >= 0) {
      const next = col[idx];
      const prev = col[idx - 1];
      order = prev ? (prev.order + next.order) / 2 : next.order - 1;
    } else {
      const last = col[col.length - 1];
      order = last ? last.order + 1 : dragged.order;
    }
    if (dragged.status === status && dragged.order === order) return;

    setIssues((all) => all.map((i) => (i.id === id ? { ...i, status, order } : i)));
    try {
      await api(`/api/issues/${id}`, { method: 'PATCH', body: { status, order } });
    } catch (e) {
      setActionError(e.message);
      reload();
    }
  }

  return (
    <div>
      <div className="breadcrumbs">
        <Link href="/projects">Projects</Link> / {project.name}
      </div>
      <div className="page-header">
        <div>
          <h1>{activeSprint ? activeSprint.name : `${project.key} board`}</h1>
          {activeSprint && (
            <div className="muted small" style={{ marginTop: 4 }}>
              {formatDate(activeSprint.startDate)} – {formatDate(activeSprint.endDate)}
              {activeSprint.goal ? ` · Goal: ${activeSprint.goal}` : ''}
            </div>
          )}
        </div>
        <div className="row">
          {activeSprint ? (
            <Link href={`/projects/${project.key}/backlog`} className="btn">Complete sprint</Link>
          ) : null}
          <button className="btn btn-primary" onClick={() => openCreate()}>Create issue</button>
        </div>
      </div>

      {!activeSprint && (
        <div className="card-panel" style={{ padding: 12, background: 'var(--blue-light)', border: 'none' }}>
          No active sprint — showing all open issues. <Link href={`/projects/${project.key}/backlog`}>Start a sprint from the backlog</Link> to focus the board.
        </div>
      )}

      <IssueFilters filters={filters} setFilters={setFilters} members={members} />

      {(error || actionError) && <div className="error-box">{error || actionError}</div>}
      {loading ? (
        <div className="loading"><div className="spinner" />Loading board…</div>
      ) : (
        <div className="board">
          {ISSUE_STATUSES.map((status) => {
            const col = boardIssues.filter((i) => i.status === status);
            return (
              <div
                key={status}
                className={`column ${overCol === status ? 'drag-over' : ''}`}
                onDragOver={(e) => { e.preventDefault(); if (overCol !== status) setOverCol(status); }}
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOverCol(null); }}
                onDrop={(e) => { e.preventDefault(); moveIssue(status, null); }}
              >
                <div className="column-header">
                  {STATUS_LABELS[status]} <span>{col.length}</span>
                  {status === 'DONE' && col.length > 0 && <span style={{ color: 'var(--success)' }}>✓</span>}
                </div>
                <div className="column-cards">
                  {col.map((issue) => (
                    <div
                      key={issue.id}
                      className={`card ${status === 'DONE' ? 'card-done' : ''} ${dragId === issue.id ? 'dragging' : ''} ${overCard === issue.id && dragId !== issue.id ? 'drop-before' : ''}`}
                      draggable
                      onDragStart={(e) => { setDragId(issue.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', issue.id); }}
                      onDragEnd={() => { setDragId(null); setOverCol(null); setOverCard(null); }}
                      onDragOver={(e) => { e.preventDefault(); if (overCard !== issue.id) setOverCard(issue.id); }}
                      onDragLeave={() => setOverCard((c) => (c === issue.id ? null : c))}
                      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); moveIssue(status, issue.id); }}
                      onClick={() => openIssue(issue.id)}
                    >
                      <div className="card-title">{issue.title}</div>
                      <div className="card-footer">
                        <IssueTypeIcon type={issue.type} />
                        <span className="issue-key">{issue.key}</span>
                        <div className="spacer" />
                        {issue._count?.comments > 0 && <span className="muted small" title="Comments">💬 {issue._count.comments}</span>}
                        {issue.storyPoints != null && <span className="points">{issue.storyPoints}</span>}
                        <PriorityIcon priority={issue.priority} />
                        <Avatar user={issue.assignee} size={24} />
                      </div>
                    </div>
                  ))}
                  {status === 'TODO' && (
                    <button className="btn btn-subtle" style={{ justifyContent: 'flex-start' }} onClick={() => openCreate({ sprintId: activeSprint?.id || null })}>
                      + Create issue
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
