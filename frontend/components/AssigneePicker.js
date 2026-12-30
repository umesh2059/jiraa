'use client';
import Avatar from './Avatar';

/** An avatar you can click to choose who the issue is assigned to. */
export default function AssigneePicker({ issue, members, me, onAssign }) {
  const { assignee } = issue;
  const isFormerMember = assignee && !members.some((m) => m.id === assignee.id);
  const label = assignee ? `Assigned to ${assignee.name}. Click to change` : 'Unassigned. Click to assign';
  return (
    <span className="assignee-picker" title={label} onClick={(e) => e.stopPropagation()}>
      <Avatar user={assignee} size={24} title={label} />
      <select
        aria-label={`Assignee for ${issue.key}`}
        value={issue.assigneeId || ''}
        onChange={(e) => onAssign(members.find((m) => m.id === e.target.value) || null)}
      >
        <option value="">Unassigned</option>
        {isFormerMember && <option value={assignee.id} disabled>{assignee.name} (left the project)</option>}
        {members.map((m) => <option key={m.id} value={m.id}>{m.name}{m.id === me?.id ? ' (you)' : ''}</option>)}
      </select>
    </span>
  );
}
