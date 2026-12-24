'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/client';
import { Logo } from '@/components/Icons';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/auth/login', { method: 'POST', body: { email, password } });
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
        <h2>Log in to continue</h2>
        {error && <div className="error-box">{error}</div>}
        <div className="field">
          <label>Email</label>
          <input className="input" type="email" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
        </div>
        <div className="field">
          <label>Password</label>
          <input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" />
        </div>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <div className="auth-footer">
          Don&apos;t have an account? <Link href="/register">Sign up</Link>
        </div>
        <div className="demo-hint">
          After seeding the database you can use<br />
          <strong>demo@jira.local</strong> / <strong>password123</strong>
        </div>
      </form>
    </div>
  );
}
