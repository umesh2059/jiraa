'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useIssues, useProject } from '@/components/ProjectContext';
import IssueFilters, { emptyFilters, matchesFilters } from '@/components/IssueFilters';
import Avatar from '@/components/Avatar';
import Modal, { ConfirmModal } from '@/components/Modal';
import { IssueTypeIcon, PriorityIcon } from '@/components/Icons';
import { ISSUE_TYPES, STATUS_LABELS, TYPE_LABELS } from '@/lib/constants';
import { api, formatDate } from '@/lib/client';

export default function BacklogPage() {
  const { project, members, sprints, me, reload: reloadProject, bumpIssues } = useProject();
  const { issues, setIssues, loading, error, reload } = useIssues();
  const [filters, setFilters] = useState(emptyFilters);
  const [dragId, setDragId] = useState(null);
  const [overSection, setOverSection] = useState(null);
  const [actionError, setActionError] = useState('');
  const [startSprint, setStartSprint] = useState(null);
  const [editSprint, setEditSprint] = useState(null);
  const [completeSprint, setCompleteSprint] = useState(null);
  const [deleteSprint, setDeleteSprint] = useState(null);
  const [busy, setBusy] = useState(false);

  const openSprints = useMemo(
    () => sprints.filter((s) => s.status !== 'COMPLETED').sort((a, b) => (a.status === 'ACTIVE' ? -1 : b.status === 'ACTIVE' ? 1 : 0)),
    [sprints]
  );
  const hasActive = openSprints.some((s) => s.status === 'ACTIVE');
  const visible = useMemo(() => issues.filter((i) => matchesFilters(i, filters, me)).sort((a, b) => a.order - b.order), [issues, filters, me]);

  async function moveToSection(sprintId) {
    const id = dragId;
    setDragId(null);
    setOverSection(null);
    const issue = issues.find((i) => i.id === id);
    if (!issue || (issue.sprintId || null) === sprintId) return;
    setIssues((all) => all.map((i) => (i.id === id ? { ...i, sprintId } : i)));
    try {
      await api(`/api/issues/${id}`, { method: 'PATCH', body: { sprintId } });
    } catch (e) {
      setActionError(e.message);
      reload();
    }
  }

  async function sprintAction(fn) {
    setBusy(true);
    setActionError('');
    try {
      await fn();
      await reloadProject();
      bumpIssues();
      return true;
    } catch (e) {
      setActionError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const createSprint = () => sprintAction(() => api(`/api/projects/${project.key}/sprints`, { method: 'POST', body: {} }));

  const sections = [
    ...openSprints.map((s) => ({ sprint: s, id: s.id, issues: visible.filter((i) => i.sprintId === s.id) })),
    { sprint: null, id: null, issues: visible.filter((i) => !i.sprintId) },
  ];

  return (
    <div>
      <div className="breadcrumbs">
        <Link href="/projects">Projects</Link> / {project.name}
      </div>
      <div className="page-header">
        <h1>Backlog</h1>
      </div>
      <IssueFilters filters={filters} setFilters={setFilters} members={members} />
      {(error || actionError) && <div className="error-box">{error || actionError}</div>}

      {loading ? (
        <div className="loading"><div className="spinner" />Loading backlog…</div>
      ) : (
        sections.map(({ sprint, id, issues: list }) => {
          const points = list.reduce((sum, i) => sum + (i.storyPoints || 0), 0);
          const counts = {
            TODO: list.filter((i) => i.status === 'TODO').length,
            PROG: list.filter((i) => i.status === 'IN_PROGRESS' || i.status === 'IN_REVIEW').length,
            DONE: list.filter((i) => i.status === 'DONE').length,
          };
          const sectionKey = id || 'backlog';
          return (
            <div
              key={sectionKey}
              className={`sprint-section ${overSection === sectionKey ? 'drag-over' : ''}`}
              onDragOver={(e) => { e.preventDefault(); if (overSection !== sectionKey) setOverSection(sectionKey); }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOverSection(null); }}
              onDrop={(e) => { e.preventDefault(); moveToSection(id); }}
            >
              <div className="sprint-header">
                <span className="title">{sprint ? sprint.name : 'Backlog'}</span>
                {sprint?.status === 'ACTIVE' && <span className="lozenge lozenge-green">Active</span>}
                {sprint?.startDate && (
                  <span className="muted small">{formatDate(sprint.startDate)} – {formatDate(sprint.endDate)}</span>
                )}
                <span className="muted small">({list.length} issue{list.length === 1 ? '' : 's'})</span>
                <div className="spacer" />
                <span className="lozenge" title="To Do">{counts.TODO}</span>
                <span className="lozenge lozenge-blue" title="In progress">{counts.PROG}</span>
                <span className="lozenge lozenge-green" title="Done">{counts.DONE}</span>
                <span className="points" title="Story points">{points}</span>
                {sprint?.status === 'PLANNED' && (
                  <button
                    className="btn btn-sm"
                    disabled={hasActive}
                    title={hasActive ? 'Complete the active sprint first' : ''}
                    onClick={() => setStartSprint(sprint)}
                  >
                    Start sprint
                  </button>
                )}
                {sprint?.status === 'ACTIVE' && (
                  <button className="btn btn-sm" onClick={() => setCompleteSprint({ sprint, open: list.filter((i) => i.status !== 'DONE').length, done: counts.DONE })}>
                    Complete sprint
                  </button>
                )}
                {sprint && <button className="btn btn-subtle btn-sm" onClick={() => setEditSprint(sprint)}>Edit</button>}
                {sprint?.status === 'PLANNED' && <button className="btn btn-subtle btn-sm" onClick={() => setDeleteSprint(sprint)}>Delete</button>}
                {!sprint && <button className="btn btn-sm" onClick={createSprint} disabled={busy}>Create sprint</button>}
              </div>
              {sprint?.goal && <div className="sprint-goal">Goal: {sprint.goal}</div>}

              {list.length === 0 ? (
                <div className="empty-rows">
                  {sprint ? 'Plan this sprint by dragging issues here from the backlog.' : 'Your backlog is empty.'}
                </div>
              ) : (
                <div className="issue-rows">
                  {list.map((issue) => (
                    <IssueRow key={issue.id} issue={issue} dragging={dragId === issue.id} onDragStart={() => setDragId(issue.id)} onDragEnd={() => { setDragId(null); setOverSection(null); }} />
                  ))}
                </div>
              )}
              <InlineCreate projectKey={project.key} sprintId={id} onCreated={(issue) => setIssues((all) => [...all, issue])} />
            </div>
          );
        })
      )}

      {startSprint && (
        <SprintModal
          title={`Start sprint: ${startSprint.name}`}
          sprint={startSprint}
          withDuration
          count={issues.filter((i) => i.sprintId === startSprint.id).length}
          busy={busy}
          submitLabel="Start"
          onClose={() => setStartSprint(null)}
          onSubmit={async (body) => {
            if (await sprintAction(() => api(`/api/sprints/${startSprint.id}`, { method: 'PATCH', body: { ...body, action: 'start' } }))) setStartSprint(null);
          }}
        />
      )}
      {editSprint && (
        <SprintModal
          title="Edit sprint"
          sprint={editSprint}
          busy={busy}
          submitLabel="Save"
          onClose={() => setEditSprint(null)}
          onSubmit={async (body) => {
            if (await sprintAction(() => api(`/api/sprints/${editSprint.id}`, { method: 'PATCH', body }))) setEditSprint(null);
          }}
        />
      )}
      {completeSprint && (
        <ConfirmModal
          title={`Complete ${completeSprint.sprint.name}`}
          message={
            <div>
              <p>This sprint contains <strong>{completeSprint.done}</strong> completed issue(s) and <strong>{completeSprint.open}</strong> open issue(s).</p>
              {completeSprint.open > 0 && <p>Open issues will be moved back to the backlog.</p>}
            </div>
          }
          confirmLabel="Complete sprint"
          busy={busy}
          onClose={() => setCompleteSprint(null)}
          onConfirm={async () => {
            if (await sprintAction(() => api(`/api/sprints/${completeSprint.sprint.id}`, { method: 'PATCH', body: { action: 'complete' } }))) setCompleteSprint(null);
          }}
        />
      )}
      {deleteSprint && (
        <ConfirmModal
          title={`Delete ${deleteSprint.name}?`}
          message="Any issues in this sprint will be moved to the backlog."
          confirmLabel="Delete"
          danger
          busy={busy}
          onClose={() => setDeleteSprint(null)}
          onConfirm={async () => {
            if (await sprintAction(() => api(`/api/sprints/${deleteSprint.id}`, { method: 'DELETE' }))) setDeleteSprint(null);
          }}
        />
      )}
    </div>
  );
}

function IssueRow({ issue, dragging, onDragStart, onDragEnd }) {
  const { openIssue } = useProject();
  return (
    <div
      className={`issue-row ${dragging ? 'dragging' : ''}`}
      draggable
      onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', issue.id); onDragStart(); }}
      onDragEnd={onDragEnd}
      onClick={() => openIssue(issue.id)}
    >
      <IssueTypeIcon type={issue.type} />
      <span className="issue-key" style={{ width: 70 }}>{issue.key}</span>
      <span className="title" style={issue.status === 'DONE' ? { textDecoration: 'line-through', color: 'var(--text-muted)' } : undefined}>{issue.title}</span>
      <span className={`status status-${issue.status}`}>{STATUS_LABELS[issue.status]}</span>
      {issue.storyPoints != null ? <span className="points">{issue.storyPoints}</span> : <span style={{ width: 22 }} />}
      <PriorityIcon priority={issue.priority} />
      <Avatar user={issue.assignee} size={24} />
    </div>
  );
}

function InlineCreate({ projectKey, sprintId, onCreated }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('TASK');
  const [error, setError] = useState('');

  async function submit() {
    if (!title.trim()) return;
    try {
      const d = await api(`/api/projects/${projectKey}/issues`, { method: 'POST', body: { title, type, sprintId } });
      onCreated(d.issue);
      setTitle('');
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }

  if (!open) {
    return (
      <button className="btn btn-subtle" style={{ marginTop: 6, width: '100%', justifyContent: 'flex-start' }} onClick={() => setOpen(true)}>
        + Create issue
      </button>
    );
  }
  return (
    <>
      <div className="inline-create">
        <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
          {ISSUE_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
        </select>
        <input
          className="input"
          autoFocus
          placeholder="What needs to be done? (Enter to create, Esc to cancel)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
            if (e.key === 'Escape') { setOpen(false); setTitle(''); }
          }}
        />
        <button className="btn btn-primary" onClick={submit}>Create</button>
        <button className="btn btn-subtle" onClick={() => { setOpen(false); setTitle(''); }}>Cancel</button>
      </div>
      {error && <div className="error-box" style={{ marginTop: 6 }}>{error}</div>}
    </>
  );
}

function SprintModal({ title, sprint, withDuration, count, busy, submitLabel, onClose, onSubmit }) {
  const [name, setName] = useState(sprint.name);
  const [goal, setGoal] = useState(sprint.goal || '');
  const [weeks, setWeeks] = useState(2);

  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-subtle" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || !name.trim()} onClick={() => onSubmit({ name, goal, ...(withDuration ? { durationWeeks: weeks } : {}) })}>
            {busy ? 'Saving…' : submitLabel}
          </button>
        </>
      }
    >
      <div className="modal-body">
        {withDuration && <p className="muted">{count} issue{count === 1 ? '' : 's'} will be included in this sprint.</p>}
        <div className="field">
          <label>Sprint name <span className="required">*</span></label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        {withDuration && (
          <div className="field">
            <label>Duration</label>
            <select className="select" value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>
              {[1, 2, 3, 4].map((w) => <option key={w} value={w}>{w} week{w > 1 ? 's' : ''}</option>)}
            </select>
          </div>
        )}
        <div className="field">
          <label>Sprint goal</label>
          <textarea className="textarea" value={goal} onChange={(e) => setGoal(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}
