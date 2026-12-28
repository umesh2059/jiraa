'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';
import { Logo } from './Icons';
import Avatar from './Avatar';

export default function TopNav() {
  const [user, setUser] = useState(null);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    api('/api/auth/me').then((d) => setUser(d.user)).catch(() => {});
  }, []);

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  async function logout() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    window.location.href = '/login';
  }

  return (
    <header className="topnav">
      <Link href="/projects" className="brand">
        <Logo /> Jira Clone
      </Link>
      <nav className="topnav-links">
        <Link href="/projects" className="topnav-link">Projects</Link>
      </nav>
      <div className="spacer" />
      <div className="user-menu" ref={ref}>
        <button className="icon-btn" style={{ width: 36, height: 36 }} onClick={() => setOpen((o) => !o)} aria-label="Account">
          <Avatar user={user} size={30} />
        </button>
        {open && user && (
          <div className="dropdown">
            <div className="dropdown-header">
              <div style={{ fontWeight: 600 }}>{user.name}</div>
              <div className="muted small">{user.email}</div>
            </div>
            <button className="dropdown-item" onClick={logout}>Log out</button>
          </div>
        )}
      </div>
    </header>
  );
}
