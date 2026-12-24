'use client';
import { colorFor } from '@/lib/client';

export default function Avatar({ user, size = 24, className = '', onClick, title }) {
  if (!user) {
    return (
      <span className={`avatar avatar-unassigned ${className}`} style={{ width: size, height: size }} title={title || 'Unassigned'} onClick={onClick}>
        <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 16 16" fill="currentColor">
          <circle cx="8" cy="5" r="3" />
          <path d="M2 15c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5z" />
        </svg>
      </span>
    );
  }
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
  return (
    <span
      className={`avatar ${className}`}
      style={{ width: size, height: size, background: colorFor(user.email || user.name), fontSize: Math.max(size * 0.4, 10) }}
      title={title || user.name}
      onClick={onClick}
    >
      {initials}
    </span>
  );
}
