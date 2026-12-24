'use client';
import { useState } from 'react';
import Modal from './Modal';
import { api } from '@/lib/client';
import {
  ISSUE_PRIORITIES, ISSUE_STATUSES, ISSUE_TYPES, PRIORITY_LABELS, STATUS_LABELS, TYPE_LABELS,
} from '@/lib/constants';
import { useProject } from './ProjectContext';

export default function CreateIssueModal() {
  const { project, members = [], sprints = [], createState, closeCreate, bumpIssues, me } = useProject();
  const defaults = createState?.defaults || {};
  const activeSprint = sprints.find((s) => s.status === 'ACTIVE');
  const [form, setForm] = useState({
    type: 'TASK',
    status: 'TODO',
    priority: 'MEDIUM',
    title: '',
    description: '',
    assigneeId: '',
    storyPoints: '',
    sprintId: 'sprintId' in defaults ? defaults.sprintId || '' : activeSprint?.id || '',
    ...Object.fromEntries(Object.entries(defaults).filter(([k]) => k !== 'sprintId')),
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e?.preventDefault();
    if (!form.title.trim()) return setError('Summary is required');
    setBusy(true);
    setError('');
    try {
      await api(`/api/projects/${project.key}/issues`, {
        method: 'POST',
        body: { ...form, assigneeId: form.assigneeId || null, sprintId: form.sprintId || null },
      });
      bumpIssues();
      closeCreate();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const openSprints = sprints.filter((s) => s.status !== 'COMPLETED');

  return (
    <Modal
      title="Create issue"
      onClose={closeCreate}
      footer={
        <>
          <button className="btn btn-subtle" onClick={closeCreate}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? 'Creating…' : 'Create'}</button>
        </>
      }
    >
      <form className="modal-body" onSubmit={submit}>
        {error && <div className="error-box">{error}</div>}
        <div className="field">
          <label>Project</label>
          <div style={{ padding: '6px 0' }}>{project?.name} ({project?.key})</div>
        </div>
        <div className="grid-2">
          <div className="field">
            <label>Issue type <span className="required">*</span></label>
            <select className="select" value={form.type} onChange={set('type')}>
              {ISSUE_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Status</label>
            <select className="select" value={form.status} onChange={set('status')}>
              {ISSUE_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
            </select>
          </div>
        </div>
        <div className="field">
          <label>Summary <span className="required">*</span></label>
          <input className="input" autoFocus value={form.title} onChange={set('title')} maxLength={255} placeholder="What needs to be done?" />
        </div>
        <div className="field">
          <label>Description</label>
          <textarea className="textarea" value={form.description} onChange={set('description')} placeholder="Add more details…" />
        </div>
        <div className="grid-2">
          <div className="field">
            <label>Assignee</label>
            <select className="select" value={form.assigneeId} onChange={set('assigneeId')}>
              <option value="">Unassigned</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}{m.id === me?.id ? ' (you)' : ''}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Priority</label>
            <select className="select" value={form.priority} onChange={set('priority')}>
              {ISSUE_PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Sprint</label>
            <select className="select" value={form.sprintId} onChange={set('sprintId')}>
              <option value="">Backlog</option>
              {openSprints.map((s) => <option key={s.id} value={s.id}>{s.name}{s.status === 'ACTIVE' ? ' (active)' : ''}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Story points</label>
            <input className="input" type="number" min="0" max="999" value={form.storyPoints} onChange={set('storyPoints')} />
          </div>
        </div>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
