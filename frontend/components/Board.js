'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useIssues, useProject } from '@/components/ProjectContext';
import IssueFilters, { emptyFilters, matchesFilters } from '@/components/IssueFilters';
import AssigneePicker from '@/components/AssigneePicker';
import Avatar from '@/components/Avatar';
import { IssueTypeIcon, PriorityIcon } from '@/components/Icons';
import { ISSUE_PRIORITIES, ISSUE_STATUSES, PRIORITY_LABELS, STATUS_LABELS } from '@/lib/constants';
import { api, formatDate } from '@/lib/client';

/**
 * Splits the board into rows (swimlanes). `fields` is what an issue gets when it is dropped in that row.
 */
function getLanes(groupBy, members, issues) {
  if (groupBy === 'priority') {
    return ISSUE_PRIORITIES.map((p) => ({
      id: p, name: PRIORITY_LABELS[p], icon: <PriorityIcon priority={p} />, fields: { priority: p },
    }));
  }
  if (groupBy === 'assignee') {
    const people = new Map(members.map((m) => [m.id, m]));
    // Someone removed from the project can still have issues
    for (const i of issues) if (i.assignee && !people.has(i.assigneeId)) people.set(i.assigneeId, i.assignee);
    return [
      ...[...people.values()].map((u) => ({
        id: u.id, name: u.name, icon: <Avatar user={u} size={24} />, fields: { assigneeId: u.id },
      })),
      { id: 'none', name: 'Unassigned', icon: <Avatar user={null} size={24} />, fields: { assigneeId: null } },
    ];
  }
  return [{ id: 'all', fields: {} }];
}

const inLane = (issue, lane) => Object.entries(lane.fields).every(([k, v]) => issue[k] === v);

/** Column limits, remembered in this browser for each project. */
function useColumnLimits(projectKey) {
  const storageKey = `kanban-limits:${projectKey}`;
  const [limits, setLimits] = useState({});
  useEffect(() => {
    try {
      setLimits(JSON.parse(localStorage.getItem(storageKey)) || {});
    } catch {
      setLimits({});
    }
  }, [storageKey]);
  const setLimit = (status, value) => {
    const next = { ...limits, [status]: value };
    setLimits(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch { /* storage is blocked: the limit still works until the page is reloaded */ }
  };
  return [limits, setLimit];
}

/** The sprint board shows the active sprint. The Kanban board (kanban) shows all work, with swimlanes and column limits. */
export default function Board({ kanban = false }) {
  const { project, members, sprints, me, openIssue, openCreate } = useProject();
  const { issues, setIssues, loading, error, reload } = useIssues();
  const [filters, setFilters] = useState(emptyFilters);
  const [dragId, setDragId] = useState(null);
  const [overCol, setOverCol] = useState(null);
  const [overCard, setOverCard] = useState(null);
  const [actionError, setActionError] = useState('');

  const [groupBy, setGroupBy] = useState('');
  const [limits, setLimit] = useColumnLimits(project.key);

  const activeSprint = kanban ? null : sprints.find((s) => s.status === 'ACTIVE');
  const completedIds = useMemo(() => new Set(sprints.filter((s) => s.status === 'COMPLETED').map((s) => s.id)), [sprints]);

  const allBoardIssues = useMemo(
    () => issues.filter((i) => (activeSprint ? i.sprintId === activeSprint.id : !completedIds.has(i.sprintId))),
    [issues, activeSprint, completedIds]
  );
  const boardIssues = useMemo(
    () => allBoardIssues.filter((i) => matchesFilters(i, filters, me)).sort((a, b) => a.order - b.order),
    [allBoardIssues, filters, me]
  );
  const lanes = getLanes(groupBy, members, boardIssues);

  /** Shows the change right away, then saves it. */
  async function updateIssue(id, fields) {
    const shown = { ...fields };
    if ('assigneeId' in fields) shown.assignee = members.find((m) => m.id === fields.assigneeId) || null;
    setIssues((all) => all.map((i) => (i.id === id ? { ...i, ...shown } : i)));
    setActionError('');
    try {
      await api(`/api/issues/${id}`, { method: 'PATCH', body: fields });
    } catch (e) {
      setActionError(e.message);
      reload();
    }
  }

  function moveIssue(status, lane, beforeId) {
    const id = dragId;
    setDragId(null);
    setOverCol(null);
    setOverCard(null);
    if (!id || id === beforeId) return;
    const dragged = issues.find((i) => i.id === id);
    if (!dragged) return;
    const col = boardIssues.filter((i) => i.status === status && inLane(i, lane) && i.id !== id);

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
    if (dragged.status === status && dragged.order === order && inLane(dragged, lane)) return;
    updateIssue(id, { status, order, ...(inLane(dragged, lane) ? {} : lane.fields) });
  }

  return (
    <div>
      <div className="breadcrumbs">
        <Link href="/projects">Projects</Link> / {project.name}
      </div>
      <div className="page-header">
        <div>
          <h1>{kanban ? 'Kanban board' : activeSprint ? activeSprint.name : `${project.key} board`}</h1>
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
          <button className="btn btn-primary" onClick={() => openCreate(kanban ? { sprintId: null } : {})}>Create issue</button>
        </div>
      </div>

      {!kanban && !activeSprint && (
        <div className="card-panel" style={{ padding: 12, background: 'var(--blue-light)', border: 'none' }}>
          No active sprint — showing all open issues. <Link href={`/projects/${project.key}/backlog`}>Start a sprint from the backlog</Link> to focus the board.
        </div>
      )}

      <IssueFilters filters={filters} setFilters={setFilters} members={members}>
        {kanban && (
          <select className="select" style={{ width: 170 }} aria-label="Group by" value={groupBy} onChange={(e) => setGroupBy(e.target.value)}>
            <option value="">Group by: None</option>
            <option value="assignee">Group by: Assignee</option>
            <option value="priority">Group by: Priority</option>
          </select>
        )}
      </IssueFilters>

      {(error || actionError) && <div className="error-box">{error || actionError}</div>}
      {loading ? (
        <div className="loading"><div className="spinner" />Loading board…</div>
      ) : (
        lanes.map((lane) => {
          const laneIssues = boardIssues.filter((i) => inLane(i, lane));
          return (
            <section key={lane.id}>
              {lane.name && (
                <div className="lane-header">{lane.icon} {lane.name} <span className="muted">{laneIssues.length}</span></div>
              )}
              <div className={`board ${lane.name ? 'board-lane' : ''}`}>
                {ISSUE_STATUSES.map((status) => {
                  const col = laneIssues.filter((i) => i.status === status);
                  const cell = `${lane.id}:${status}`;
                  const canLimit = kanban && status !== 'DONE';
                  // The limit counts every issue in the column, including ones hidden by filters
                  const total = allBoardIssues.filter((i) => i.status === status).length;
                  const overLimit = canLimit && limits[status] > 0 && total > limits[status];
                  return (
                    <div
                      key={status}
                      className={`column ${overLimit ? 'over-limit' : ''} ${overCol === cell ? 'drag-over' : ''}`}
                      onDragOver={(e) => { e.preventDefault(); if (overCol !== cell) setOverCol(cell); }}
                      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOverCol(null); }}
                      onDrop={(e) => { e.preventDefault(); moveIssue(status, lane, null); }}
                    >
                      <div className="column-header">
                        {STATUS_LABELS[status]} <span>{col.length}</span>
                        {status === 'DONE' && col.length > 0 && <span style={{ color: 'var(--success)' }}>✓</span>}
                        {canLimit && (
                          <ColumnLimit label={STATUS_LABELS[status]} value={limits[status]} total={total} over={overLimit} onChange={(n) => setLimit(status, n)} />
                        )}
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
                            onDrop={(e) => { e.preventDefault(); e.stopPropagation(); moveIssue(status, lane, issue.id); }}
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
                              <AssigneePicker issue={issue} members={members} me={me} onAssign={(user) => updateIssue(issue.id, { assigneeId: user?.id || null })} />
                            </div>
                          </div>
                        ))}
                        {(kanban || status === 'TODO') && (
                          <button
                            className="btn btn-subtle"
                            style={{ justifyContent: 'flex-start' }}
                            onClick={() => openCreate({ status, sprintId: activeSprint?.id || null, ...lane.fields })}
                          >
                            + Create issue
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}

/** "Set limit" button that turns into a number box. An empty box or 0 removes the limit. */
function ColumnLimit({ label, value, total, over, onChange }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <input
        className="limit-input"
        type="number"
        min="0"
        max="999"
        autoFocus
        aria-label={`Limit for ${label}`}
        defaultValue={value || ''}
        onKeyDown={(e) => {
          if (e.key === 'Escape') e.currentTarget.value = value || ''; // cancel: put the old limit back
          if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
        }}
        onBlur={(e) => { onChange(Math.min(999, Math.max(0, Math.floor(Number(e.target.value) || 0)))); setEditing(false); }}
      />
    );
  }
  return (
    <button className={`limit-btn ${over ? 'over' : ''}`} title={`${total} issues in ${label}. Click to change the limit`} onClick={() => setEditing(true)}>
      {value > 0 ? `${over ? 'Over limit' : 'Max'}: ${value}` : 'Set limit'}
    </button>
  );
}
