'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useProject } from '@/components/ProjectContext';
import Avatar from '@/components/Avatar';
import { ConfirmModal } from '@/components/Modal';
import { api } from '@/lib/client';

export default function SettingsPage() {
  const { project, members, me, canManage, reload } = useProject();
  const router = useRouter();
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description || '');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('MEMBER');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [msgSection, setMsgSection] = useState('top'); // where the message box shows: 'top' | 'people'
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isLead = project.leadId === me.id;

  async function run(fn, success, section = 'top') {
    setBusy(true);
    setMsgSection(section);
    setError('');
    setMsg('');
    try {
      await fn();
      await reload();
      if (success) setMsg(success);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const saveDetails = (e) => {
    e.preventDefault();
    run(() => api(`/api/projects/${project.key}`, { method: 'PATCH', body: { name, description } }), 'Project details saved');
  };

  const addMember = async (e) => {
    e.preventDefault();
    if (await run(() => api(`/api/projects/${project.key}/members`, { method: 'POST', body: { email, role } }), 'Member added', 'people')) setEmail('');
  };

  const removeMember = (m) => {
    const self = m.id === me.id;
    if (!window.confirm(self ? 'Leave this project?' : `Remove ${m.name} from the project?`)) return;
    run(() => api(`/api/projects/${project.key}/members?userId=${m.id}`, { method: 'DELETE' }), 'Member removed', 'people').then((ok) => {
      if (ok && self) router.push('/projects');
    });
  };

  const deleteProject = async () => {
    setBusy(true);
    try {
      await api(`/api/projects/${project.key}`, { method: 'DELETE' });
      router.push('/projects');
    } catch (e) {
      setError(e.message);
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  const messages = (
    <>
      {error && <div className="error-box">{error}</div>}
      {msg && <div className="error-box" style={{ background: '#dcfff1', color: 'var(--success)' }}>{msg}</div>}
    </>
  );

  return (
    <div style={{ maxWidth: 760 }}>
      <div className="breadcrumbs">
        <Link href="/projects">Projects</Link> / {project.name}
      </div>
      <div className="page-header"><h1>Project settings</h1></div>
      {msgSection === 'top' && messages}

      <form className="card-panel" onSubmit={saveDetails}>
        <h3 style={{ marginBottom: 16 }}>Details</h3>
        <div className="field">
          <label>Name</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} disabled={!canManage} />
        </div>
        <div className="field">
          <label>Key</label>
          <input className="input" value={project.key} disabled />
          <div className="hint">The project key can’t be changed because it’s part of every issue key.</div>
        </div>
        <div className="field">
          <label>Description</label>
          <textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} disabled={!canManage} />
        </div>
        <div className="field">
          <label>Project lead</label>
          <div className="cell-user"><Avatar user={project.lead} size={24} />{project.lead?.name}</div>
        </div>
        {canManage && <button className="btn btn-primary" disabled={busy}>Save</button>}
      </form>

      <div className="card-panel">
        <h3 style={{ marginBottom: 16 }}>People ({members.length})</h3>
        {msgSection === 'people' && messages}
        {canManage && (
          <form className="row" style={{ marginBottom: 16 }} onSubmit={addMember}>
            <input className="input" type="email" required placeholder="Add people by email (they must have an account)" value={email} onChange={(e) => setEmail(e.target.value)} />
            <select className="select" style={{ width: 120 }} value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="MEMBER">Member</option>
              <option value="ADMIN">Admin</option>
            </select>
            <button className="btn btn-primary" disabled={busy}>Add</button>
          </form>
        )}
        <table className="table">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th /></tr></thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <td><div className="cell-user"><Avatar user={m} size={28} />{m.name}{m.id === me.id && <span className="muted">(you)</span>}</div></td>
                <td className="muted">{m.email}</td>
                <td>{m.id === project.leadId ? 'Lead' : m.role === 'ADMIN' ? 'Admin' : 'Member'}</td>
                <td style={{ textAlign: 'right' }}>
                  {m.id !== project.leadId && (canManage || m.id === me.id) && (
                    <button className="btn btn-subtle btn-sm" onClick={() => removeMember(m)}>{m.id === me.id ? 'Leave' : 'Remove'}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isLead && (
        <div className="card-panel" style={{ borderColor: '#f5b9b4' }}>
          <h3 style={{ marginBottom: 8 }}>Danger zone</h3>
          <p className="muted">Deleting a project removes all its issues, sprints and comments. This cannot be undone.</p>
          <button className="btn btn-danger" onClick={() => setConfirmDelete(true)}>Delete project</button>
        </div>
      )}

      {confirmDelete && (
        <ConfirmModal
          title={`Delete ${project.name}?`}
          message="All issues, sprints and comments in this project will be permanently deleted."
          confirmLabel="Delete project"
          danger
          busy={busy}
          onConfirm={deleteProject}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </div>
  );
}
