'use client';
import Avatar from './Avatar';
import { SearchIcon } from './Icons';

export function matchesFilters(issue, { q, assignees, onlyMine }, me) {
  const s = q.trim().toLowerCase();
  if (s && !issue.title.toLowerCase().includes(s) && !issue.key.toLowerCase().includes(s)) return false;
  if (onlyMine && issue.assigneeId !== me?.id) return false;
  if (assignees.length) {
    const id = issue.assigneeId || 'none';
    if (!assignees.includes(id)) return false;
  }
  return true;
}

export const emptyFilters = { q: '', assignees: [], onlyMine: false };

export default function IssueFilters({ filters, setFilters, members, children }) {
  const toggle = (id) =>
    setFilters((f) => ({
      ...f,
      assignees: f.assignees.includes(id) ? f.assignees.filter((a) => a !== id) : [...f.assignees, id],
    }));
  const active = filters.q || filters.assignees.length || filters.onlyMine;

  return (
    <div className="toolbar">
      <div className="search">
        <SearchIcon />
        <input className="input" placeholder="Search issues" value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} />
      </div>
      <div className="avatar-stack">
        {members.map((m) => (
          <Avatar key={m.id} user={m} size={32} className={filters.assignees.includes(m.id) ? 'selected' : ''} onClick={() => toggle(m.id)} />
        ))}
        <Avatar user={null} size={32} title="Unassigned" className={filters.assignees.includes('none') ? 'selected' : ''} onClick={() => toggle('none')} />
      </div>
      <button className={`btn btn-subtle ${filters.onlyMine ? 'active' : ''}`} onClick={() => setFilters((f) => ({ ...f, onlyMine: !f.onlyMine }))}>
        Only my issues
      </button>
      {children}
      {active ? <button className="btn btn-subtle" onClick={() => setFilters(emptyFilters)}>Clear filters</button> : null}
    </div>
  );
}
