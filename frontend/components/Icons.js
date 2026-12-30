import { PRIORITY_LABELS, TYPE_LABELS } from '@/lib/constants';

const TYPE_COLORS = { TASK: '#4bade8', BUG: '#e5493a', STORY: '#63ba3c', EPIC: '#904ee2' };

export function IssueTypeIcon({ type, size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" style={{ flexShrink: 0 }}>
      <title>{TYPE_LABELS[type]}</title>
      <rect width="16" height="16" rx="3" fill={TYPE_COLORS[type] || TYPE_COLORS.TASK} />
      {type === 'TASK' && (
        <path d="M4.5 8.2l2.3 2.3 4.7-5" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {type === 'BUG' && <circle cx="8" cy="8" r="3.2" fill="#fff" />}
      {type === 'STORY' && <path d="M5 3.5h6v9l-3-2.2-3 2.2z" fill="#fff" />}
      {type === 'EPIC' && <path d="M9 2.8L4.8 9h3l-1 4.2L11.2 7h-3z" fill="#fff" />}
    </svg>
  );
}

const PRIORITY = {
  HIGHEST: { color: '#cd1317', d: 'M3 8l5-5 5 5M3 13l5-5 5 5' },
  HIGH: { color: '#e9494a', d: 'M3 10.5l5-5 5 5' },
  MEDIUM: { color: '#e97f33', d: 'M3 6h10M3 10h10' },
  LOW: { color: '#2d8738', d: 'M3 5.5l5 5 5-5' },
  LOWEST: { color: '#57a55a', d: 'M3 3l5 5 5-5M3 8l5 5 5-5' },
};

export function PriorityIcon({ priority, size = 16 }) {
  const p = PRIORITY[priority] || PRIORITY.MEDIUM;
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" style={{ flexShrink: 0 }}>
      <title>{PRIORITY_LABELS[priority]}</title>
      <path d={p.d} stroke={p.color} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2684ff" />
          <stop offset="1" stopColor="#0052cc" />
        </linearGradient>
      </defs>
      <path d="M16 2 L30 16 L16 30 L2 16 Z" fill="url(#lg)" />
      <path d="M16 9 L23 16 L16 23 L9 16 Z" fill="#fff" />
      <path d="M16 12.5 L19.5 16 L16 19.5 L12.5 16 Z" fill="#2684ff" />
    </svg>
  );
}

export function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="7" cy="7" r="5" />
      <path d="M11 11l3.5 3.5" strokeLinecap="round" />
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

export function NavIcon({ name }) {
  const paths = {
    summary: 'M2 9h3v5H2zM6.5 2h3v12h-3zM11 6h3v8h-3z',
    board: 'M2 3h3.5v10H2zM6.5 3H10v7H6.5zM11 3h3.5v5H11z',
    sprint: 'M13 8a5 5 0 1 1-1.5-3.5M12 1.5v3.2H8.8',
    backlog: 'M2 3h12v2H2zM2 7h12v2H2zM2 11h12v2H2z',
    issues: 'M3 2h10v12H3zM5.5 5h5M5.5 8h5M5.5 11h3',
    settings: 'M8 5.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.5 1.5M11.5 11.5L13 13M3 13l1.5-1.5M11.5 4.5L13 3',
  };
  const filled = name === 'summary' || name === 'board' || name === 'backlog';
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill={filled ? 'currentColor' : 'none'} stroke={filled ? 'none' : 'currentColor'} strokeWidth="1.5" strokeLinecap="round">
      <path d={paths[name]} />
    </svg>
  );
}
