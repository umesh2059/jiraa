'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/client';
import { Logo } from '@/components/Icons';

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/auth/register', { method: 'POST', body: form });
      window.location.href = '/projects';
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-logo"><Logo size={32} /> Jira Clone</div>
        <h2>Sign up to continue</h2>
        {error && <div className="error-box">{error}</div>}
        <div className="field">
          <label>Full name</label>
          <input className="input" autoFocus required value={form.name} onChange={set('name')} placeholder="Jane Doe" />
        </div>
        <div className="field">
          <label>Email</label>
          <input className="input" type="email" required value={form.email} onChange={set('email')} placeholder="you@company.com" />
        </div>
        <div className="field">
          <label>Password</label>
          <input className="input" type="password" required minLength={6} value={form.password} onChange={set('password')} placeholder="At least 6 characters" />
        </div>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Creating account…' : 'Sign up'}</button>
        <div className="auth-footer">
          Already have an account? <Link href="/login">Log in</Link>
        </div>
      </form>
    </div>
  );
}
