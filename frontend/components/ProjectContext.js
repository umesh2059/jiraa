'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/client';

const ProjectCtx = createContext(null);

export function ProjectProvider({ projectKey, children }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [issuesVersion, setIssuesVersion] = useState(0);
  const [openIssueId, setOpenIssueId] = useState(null);
  const [createState, setCreateState] = useState(null); // null | { defaults }

  const reload = useCallback(async () => {
    try {
      setData(await api(`/api/projects/${projectKey}`));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [projectKey]);

  useEffect(() => {
    reload();
  }, [reload]);

  const value = {
    ...(data || {}),
    loaded: !!data,
    error,
    projectKey,
    reload,
    issuesVersion,
    bumpIssues: () => setIssuesVersion((v) => v + 1),
    openIssueId,
    openIssue: setOpenIssueId,
    closeIssue: () => setOpenIssueId(null),
    createState,
    openCreate: (defaults = {}) => setCreateState({ defaults }),
    closeCreate: () => setCreateState(null),
  };

  return <ProjectCtx.Provider value={value}>{children}</ProjectCtx.Provider>;
}

export function useProject() {
  return useContext(ProjectCtx);
}

/** Loads all issues of the current project and reloads when they change. */
export function useIssues() {
  const { projectKey, issuesVersion } = useProject();
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const d = await api(`/api/projects/${projectKey}/issues`);
      setIssues(d.issues);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [projectKey]);

  useEffect(() => {
    load();
  }, [load, issuesVersion]);

  return { issues, setIssues, loading, error, reload: load };
}
