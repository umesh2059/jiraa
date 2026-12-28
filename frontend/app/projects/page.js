'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { api, colorFor } from '@/lib/client';
import Avatar from '@/components/Avatar';
import Modal from '@/components/Modal';
import { SearchIcon } from '@/components/Icons';

export default function ProjectsPage() {
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const router = useRouter();

  useEffect(() => {
    api('/api/projects').then((d) => setProjects(d.projects)).catch((e) => setError(e.message));
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (projects || []).filter((p) => !s || p.name.toLowerCase().includes(s) || p.key.toLowerCase().includes(s));
  }, [projects, q]);

  return (
    <div className="page">
      <div className="page-header">
        <h1>Projects</h1>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>Create project</button>
      </div>

      {error && <div className="error-box">{error}</div>}

      {!projects && !error && <div className="loading"><div className="spinner" />Loading projects…</div>}

      {projects && projects.length === 0 && (
        <div className="card-panel empty-state">
          <h3>You don&apos;t have any projects yet</h3>
          <p>Create a project to start planning and tracking work with your team.</p>
          <button className="btn btn-primary" onClick={() => setCreating(true)}>Create project</button>
        </div>
      )}

      {projects && projects.length > 0 && (
        <>
          <div className="toolbar">
            <div className="search">
              <SearchIcon />
              <input className="input" placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Key</th>
                <th>Lead</th>
                <th>Issues</th>
                <th>Members</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id} className="clickable" onClick={() => router.push(`/projects/${p.key}/board`)}>
                  <td>
                    <div className="row">
                      <span className="project-avatar" style={{ background: colorFor(p.key), width: 24, height: 24, fontSize: 11 }}>{p.key[0]}</span>
                      <Link href={`/projects/${p.key}/board`} onClick={(e) => e.stopPropagation()} style={{ fontWeight: 500 }}>{p.name}</Link>
                    </div>
                  </td>
                  <td>{p.key}</td>
                  <td><div className="cell-user"><Avatar user={p.lead} size={24} />{p.lead.name}</div></td>
                  <td>{p._count.issues}</td>
                  <td>{p._count.members}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={5} className="muted" style={{ textAlign: 'center', padding: 30 }}>No projects match “{q}”</td></tr>
              )}
            </tbody>
          </table>
        </>
      )}

      {creating && <CreateProjectModal onClose={() => setCreating(false)} onCreated={(p) => router.push(`/projects/${p.key}/board`)} />}
    </div>
  );
}

function suggestKey(name) {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  let key = words.length > 1 ? words.map((w) => w[0]).join('') : words[0].slice(0, 4);
  if (key.length < 2) key = words[0].slice(0, 3);
  key = key.replace(/^[0-9]+/, '');
  return key.slice(0, 10);
}

function CreateProjectModal({ onClose, onCreated }) {
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [keyTouched, setKeyTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e?.preventDefault();
    setBusy(true);
    setError('');
    try {
      const d = await api('/api/projects', { method: 'POST', body: { name, key, description } });
      onCreated(d.project);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Create project"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-subtle" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={busy || !name.trim() || !key}>{busy ? 'Creating…' : 'Create project'}</button>
        </>
      }
    >
      <form className="modal-body" onSubmit={submit}>
        {error && <div className="error-box">{error}</div>}
        <div className="field">
          <label>Name <span className="required">*</span></label>
          <input
            className="input"
            autoFocus
            value={name}
            placeholder="e.g. Mobile App"
            onChange={(e) => {
              setName(e.target.value);
              if (!keyTouched) setKey(suggestKey(e.target.value));
            }}
          />
        </div>
        <div className="field">
          <label>Key <span className="required">*</span></label>
          <input
            className="input"
            value={key}
            maxLength={10}
            onChange={(e) => { setKeyTouched(true); setKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')); }}
          />
          <div className="hint">Used as the prefix of issue keys, e.g. {key || 'KEY'}-1. 2–10 characters, starts with a letter.</div>
        </div>
        <div className="field">
          <label>Description</label>
          <textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
