'use client';
import { useCallback, useEffect, useState } from 'react';
import Modal, { ConfirmModal } from './Modal';
import Avatar from './Avatar';
import { IssueTypeIcon } from './Icons';
import { api, formatDate, timeAgo } from '@/lib/client';
import {
  ISSUE_PRIORITIES, ISSUE_STATUSES, ISSUE_TYPES, PRIORITY_LABELS, STATUS_LABELS, TYPE_LABELS,
} from '@/lib/constants';
import { useProject } from './ProjectContext';

export default function IssueModal({ issueId }) {
  const { members = [], sprints = [], closeIssue, bumpIssues, me } = useProject();
  const [issue, setIssue] = useState(null);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [editingDesc, setEditingDesc] = useState(false);
  const [desc, setDesc] = useState('');
  const [comment, setComment] = useState('');
  const [editingComment, setEditingComment] = useState(null); // { id, body }
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api(`/api/issues/${issueId}`);
      setIssue(d.issue);
      setTitle(d.issue.title);
      setDesc(d.issue.description || '');
    } catch (e) {
      setError(e.message);
    }
  }, [issueId]);

  useEffect(() => {
    load();
  }, [load]);

  async function update(fields) {
    setError('');
    const prev = issue;
    setIssue((i) => ({ ...i, ...fields }));
    try {
      const d = await api(`/api/issues/${issue.id}`, { method: 'PATCH', body: fields });
      setIssue((i) => ({ ...i, ...d.issue, comments: i.comments, sprint: sprints.find((s) => s.id === d.issue.sprintId) || null }));
      bumpIssues();
    } catch (e) {
      setIssue(prev);
      setError(e.message);
    }
  }

  async function saveTitle() {
    const t = title.trim();
    if (!t) return setTitle(issue.title);
    if (t !== issue.title) await update({ title: t });
  }

  async function saveDesc() {
    await update({ description: desc });
    setEditingDesc(false);
  }

  async function addComment() {
    if (!comment.trim()) return;
    setBusy(true);
    try {
      const d = await api(`/api/issues/${issue.id}/comments`, { method: 'POST', body: { body: comment } });
      setIssue((i) => ({ ...i, comments: [...i.comments, d.comment] }));
      setComment('');
      bumpIssues();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveComment() {
    try {
      const d = await api(`/api/comments/${editingComment.id}`, { method: 'PATCH', body: { body: editingComment.body } });
      setIssue((i) => ({ ...i, comments: i.comments.map((c) => (c.id === d.comment.id ? d.comment : c)) }));
      setEditingComment(null);
    } catch (e) {
      setError(e.message);
    }
  }

  async function deleteComment(id) {
    if (!window.confirm('Delete this comment?')) return;
    try {
      await api(`/api/comments/${id}`, { method: 'DELETE' });
      setIssue((i) => ({ ...i, comments: i.comments.filter((c) => c.id !== id) }));
      bumpIssues();
    } catch (e) {
      setError(e.message);
    }
  }

  async function deleteIssue() {
    setBusy(true);
    try {
      await api(`/api/issues/${issue.id}`, { method: 'DELETE' });
      bumpIssues();
      closeIssue();
    } catch (e) {
      setError(e.message);
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  const openSprints = sprints.filter((s) => s.status !== 'COMPLETED' || s.id === issue?.sprintId);

  const header = issue ? (
    <div className="row">
      <IssueTypeIcon type={issue.type} />
      <span className="issue-key" style={{ fontSize: 13 }}>{issue.key}</span>
    </div>
  ) : <span />;

  return (
    <>
      <Modal onClose={closeIssue} size="lg" header={header}>
        {!issue && !error && <div className="loading"><div className="spinner" />Loading issue…</div>}
        {!issue && error && <div className="modal-body"><div className="error-box">{error}</div></div>}
        {issue && (
          <div className="issue-detail">
            <div>
              {error && <div className="error-box">{error}</div>}
              <input
                className="issue-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={saveTitle}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                maxLength={255}
              />

              <div className="section-label">Description</div>
              {editingDesc ? (
                <div>
                  <textarea className="textarea" autoFocus value={desc} onChange={(e) => setDesc(e.target.value)} rows={6} />
                  <div className="row" style={{ marginTop: 8 }}>
                    <button className="btn btn-primary btn-sm" onClick={saveDesc}>Save</button>
                    <button className="btn btn-subtle btn-sm" onClick={() => { setDesc(issue.description || ''); setEditingDesc(false); }}>Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="description-view" onClick={() => setEditingDesc(true)}>
                  {issue.description || <span className="muted">Add a description…</span>}
                </div>
              )}

              <div className="section-label">Activity · Comments ({issue.comments.length})</div>
              <div className="comment">
                <Avatar user={me} size={32} />
                <div className="comment-body">
                  <textarea
                    className="textarea"
                    style={{ minHeight: 60 }}
                    placeholder="Add a comment…"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === 'Enter' && addComment()}
                  />
                  {comment.trim() && (
                    <div className="row" style={{ marginTop: 8 }}>
                      <button className="btn btn-primary btn-sm" onClick={addComment} disabled={busy}>Save</button>
                      <button className="btn btn-subtle btn-sm" onClick={() => setComment('')}>Cancel</button>
                      <span className="muted small">Tip: Ctrl + Enter to save</span>
                    </div>
                  )}
                </div>
              </div>
              {[...issue.comments].reverse().map((c) => (
                <div className="comment" key={c.id}>
                  <Avatar user={c.author} size={32} />
                  <div className="comment-body">
                    <div className="comment-meta">
                      <strong>{c.author.name}</strong>
                      <span className="muted" title={new Date(c.createdAt).toLocaleString()}>{timeAgo(c.createdAt)}</span>
                      {c.updatedAt !== c.createdAt && new Date(c.updatedAt) - new Date(c.createdAt) > 1000 && <span className="muted"> · edited</span>}
                    </div>
                    {editingComment?.id === c.id ? (
                      <>
                        <textarea className="textarea" style={{ minHeight: 60 }} value={editingComment.body} onChange={(e) => setEditingComment({ ...editingComment, body: e.target.value })} />
                        <div className="row" style={{ marginTop: 8 }}>
                          <button className="btn btn-primary btn-sm" onClick={saveComment}>Save</button>
                          <button className="btn btn-subtle btn-sm" onClick={() => setEditingComment(null)}>Cancel</button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="comment-text">{c.body}</div>
                        {c.author.id === me?.id && (
                          <div className="comment-actions">
                            <button className="link-btn" onClick={() => setEditingComment({ id: c.id, body: c.body })}>Edit</button>
                            <button className="link-btn" onClick={() => deleteComment(c.id)}>Delete</button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <div className="row" style={{ marginBottom: 16 }}>
                <select
                  className={`select status-select status status-${issue.status}`}
                  style={{ height: 32, fontSize: 12, padding: '0 8px', border: 'none' }}
                  value={issue.status}
                  onChange={(e) => update({ status: e.target.value })}
                >
                  {ISSUE_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                </select>
                <div className="spacer" />
                <button className="btn btn-subtle btn-sm" onClick={() => setConfirmDelete(true)} style={{ color: 'var(--danger)' }}>Delete</button>
              </div>

              <div className="details-panel">
                <div className="details-panel-title">Details</div>
                <div className="details-grid">
                  <span className="label">Assignee</span>
                  <div className="row">
                    <Avatar user={issue.assignee} size={24} />
                    <select className="select" value={issue.assigneeId || ''} onChange={(e) => {
                      const id = e.target.value || null;
                      update({ assigneeId: id, assignee: members.find((m) => m.id === id) || null });
                    }}>
                      <option value="">Unassigned</option>
                      {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                  </div>
                  {issue.assigneeId !== me?.id && (
                    <>
                      <span />
                      <button className="link-btn" style={{ color: 'var(--blue)', textAlign: 'left', marginTop: -8 }} onClick={() => update({ assigneeId: me.id, assignee: me })}>Assign to me</button>
                    </>
                  )}

                  <span className="label">Reporter</span>
                  <div className="row" style={{ padding: '0 8px' }}>
                    <Avatar user={issue.reporter} size={24} /> {issue.reporter.name}
                  </div>

                  <span className="label">Type</span>
                  <select className="select" value={issue.type} onChange={(e) => update({ type: e.target.value })}>
                    {ISSUE_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
                  </select>

                  <span className="label">Priority</span>
                  <select className="select" value={issue.priority} onChange={(e) => update({ priority: e.target.value })}>
                    {ISSUE_PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
                  </select>

                  <span className="label">Sprint</span>
                  <select className="select" value={issue.sprintId || ''} onChange={(e) => update({ sprintId: e.target.value || null })}>
                    <option value="">Backlog</option>
                    {openSprints.map((s) => (
                      <option key={s.id} value={s.id} disabled={s.status === 'COMPLETED'}>
                        {s.name}{s.status === 'ACTIVE' ? ' (active)' : s.status === 'COMPLETED' ? ' (completed)' : ''}
                      </option>
                    ))}
                  </select>

                  <span className="label">Story points</span>
                  <StoryPoints value={issue.storyPoints} onSave={(v) => update({ storyPoints: v })} />
                </div>
              </div>
              <div className="meta">
                Created {formatDate(issue.createdAt)} ({timeAgo(issue.createdAt)})<br />
                Updated {timeAgo(issue.updatedAt)}
              </div>
            </div>
          </div>
        )}
      </Modal>
      {confirmDelete && (
        <ConfirmModal
          title={`Delete ${issue.key}?`}
          message="This issue and all its comments will be permanently deleted."
          confirmLabel="Delete"
          danger
          busy={busy}
          onConfirm={deleteIssue}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}

function StoryPoints({ value, onSave }) {
  const [v, setV] = useState(value ?? '');
  useEffect(() => setV(value ?? ''), [value]);
  return (
    <input
      className="input"
      type="number"
      min="0"
      max="999"
      placeholder="None"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => {
        const next = v === '' ? null : Number(v);
        if (next !== (value ?? null)) onSave(next);
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
}
