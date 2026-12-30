'use client';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { ProjectProvider, useProject } from '@/components/ProjectContext';
import IssueModal from '@/components/IssueModal';
import CreateIssueModal from '@/components/CreateIssueModal';
import { NavIcon } from '@/components/Icons';
import { colorFor } from '@/lib/client';

export default function ProjectLayout({ children }) {
  const { key } = useParams();
  return (
    <ProjectProvider projectKey={key}>
      <ProjectShell>{children}</ProjectShell>
    </ProjectProvider>
  );
}

function ProjectShell({ children }) {
  const { project, loaded, error, openIssueId, createState } = useProject();
  const pathname = usePathname();

  if (error && !loaded) {
    return (
      <div className="page">
        <div className="card-panel empty-state">
          <h3>{error}</h3>
          <p>The project may not exist, or you may not have access to it.</p>
          <Link href="/projects" className="btn btn-primary">Back to projects</Link>
        </div>
      </div>
    );
  }
  if (!loaded) return <div className="loading"><div className="spinner" />Loading project…</div>;

  const base = `/projects/${project.key}`;
  const links = [
    { href: `${base}/summary`, label: 'Summary', icon: 'summary' },
    { href: `${base}/kanban`, label: 'Kanban board', icon: 'board' },
    { href: `${base}/board`, label: 'Sprint board', icon: 'sprint' },
    { href: `${base}/backlog`, label: 'Backlog', icon: 'backlog' },
    { href: `${base}/issues`, label: 'Issues', icon: 'issues' },
  ];

  return (
    <div className="project-shell">
      <aside className="sidebar">
        <div className="sidebar-project">
          <span className="project-avatar" style={{ background: colorFor(project.key) }}>{project.key[0]}</span>
          <div>
            <div className="sidebar-project-name">{project.name}</div>
            <div className="muted small">Software project</div>
          </div>
        </div>
        <div className="sidebar-section">Planning</div>
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={`sidebar-link ${pathname === l.href ? 'active' : ''}`}>
            <NavIcon name={l.icon} /> {l.label}
          </Link>
        ))}
        <div className="sidebar-section">Development</div>
        <Link href={`${base}/settings`} className={`sidebar-link ${pathname === `${base}/settings` ? 'active' : ''}`}>
          <NavIcon name="settings" /> Project settings
        </Link>
      </aside>
      <main className="project-main">{children}</main>
      {openIssueId && <IssueModal key={openIssueId} issueId={openIssueId} />}
      {createState && <CreateIssueModal />}
    </div>
  );
}
