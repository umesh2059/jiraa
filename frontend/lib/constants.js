// Shared between server and client.
export const ISSUE_TYPES = ['TASK', 'BUG', 'STORY', 'EPIC'];
export const ISSUE_STATUSES = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];
export const ISSUE_PRIORITIES = ['HIGHEST', 'HIGH', 'MEDIUM', 'LOW', 'LOWEST'];

export const TYPE_LABELS = { TASK: 'Task', BUG: 'Bug', STORY: 'Story', EPIC: 'Epic' };
export const STATUS_LABELS = {
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  IN_REVIEW: 'In Review',
  DONE: 'Done',
};
export const PRIORITY_LABELS = {
  HIGHEST: 'Highest',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
  LOWEST: 'Lowest',
};
