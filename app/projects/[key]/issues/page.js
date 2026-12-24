'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useIssues, useProject } from '@/components/ProjectContext';
import IssueFilters, { emptyFilters, matchesFilters } from '@/components/IssueFilters';
import Avatar from '@/components/Avatar';
import { IssueTypeIcon, PriorityIcon } from '@/components/Icons';
import {
  ISSUE_PRIORITIES, ISSUE_STATUSES, ISSUE_TYPES, PRIORITY_LABELS, STATUS_LABELS, TYPE_LABELS,
} from '@/lib/constants';
import { formatDate } from '@/lib/client';

const SORTS = {
  updated: (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt),
  created: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  key: (a, b) => b.number - a.number,
  priority: (a, b) => ISSUE_PRIORITIES.indexOf(a.priority) - ISSUE_PRIORITIES.indexOf(b.priority),
  status: (a, b) => ISSUE_STATUSES.indexOf(a.status) - ISSUE_STATUSES.indexOf(b.status),
};

export default function IssuesPage() {
  const { project, members, sprints, me, openIssue, openCreate } = useProject();
  const { issues, loading, error } = useIssues();
  const [filters, setFilters] = useState(emptyFilters);
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [priority, setPriority] = useState('');
  const [sort, setSort] = useState('updated');

  const sprintName = useMemo(() => Object.fromEntries(sprints.map((s) => [s.id, s.name])), [sprints]);
  const rows = useMemo(
    () =>
      issues
        .filter((i) => matchesFilters(i, filters, me))
        .filter((i) => (!status || i.status === status) && (!type || i.type === type) && (!priority || i.priority === priority))
        .sort(SORTS[sort]),
    [issues, filters, me, status, type, priority, sort]
  );

  return (
    <div>
      <div className="breadcrumbs">
        <Link href="/projects">Projects</Link> / {project.name}
      </div>
      <div className="page-header">
        <h1>Issues</h1>
        <button className="btn btn-primary" onClick={() => openCreate()}>Create issue</button>
      </div>
      <IssueFilters filters={filters} setFilters={setFilters} members={members}>
        <select className="select" style={{ width: 130 }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {ISSUE_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
        <select className="select" style={{ width: 120 }} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          {ISSUE_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
        </select>
        <select className="select" style={{ width: 130 }} value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="">All priorities</option>
          {ISSUE_PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
        </select>
        <select className="select" style={{ width: 150 }} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="updated">Sort: Last updated</option>
          <option value="created">Sort: Newest</option>
          <option value="key">Sort: Key</option>
          <option value="priority">Sort: Priority</option>
          <option value="status">Sort: Status</option>
        </select>
      </IssueFilters>

      {error && <div className="error-box">{error}</div>}
      {loading ? (
        <div className="loading"><div className="spinner" />Loading issues…</div>
      ) : (
        <>
          <div className="muted small" style={{ marginBottom: 8 }}>{rows.length} of {issues.length} issues</div>
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 40 }}>Type</th>
                <th>Key</th>
                <th>Summary</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Assignee</th>
                <th>Reporter</th>
                <th>Sprint</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} className="clickable" onClick={() => openIssue(i.id)}>
                  <td><IssueTypeIcon type={i.type} /></td>
                  <td className="issue-key">{i.key}</td>
                  <td>{i.title}</td>
                  <td><span className={`status status-${i.status}`}>{STATUS_LABELS[i.status]}</span></td>
                  <td><div className="row"><PriorityIcon priority={i.priority} />{PRIORITY_LABELS[i.priority]}</div></td>
                  <td><div className="cell-user"><Avatar user={i.assignee} size={24} />{i.assignee?.name || <span className="muted">Unassigned</span>}</div></td>
                  <td><div className="cell-user"><Avatar user={i.reporter} size={24} />{i.reporter.name}</div></td>
                  <td className="muted">{i.sprintId ? sprintName[i.sprintId] : 'Backlog'}</td>
                  <td className="muted" style={{ whiteSpace: 'nowrap' }}>{formatDate(i.updatedAt)}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={9} className="muted" style={{ textAlign: 'center', padding: 40 }}>No issues found</td></tr>
              )}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
