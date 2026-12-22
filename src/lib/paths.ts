import { DIALOG_PARAM, RECORD_EXPENSE_DIALOG } from '@/lib/dialogs';
export const HOME_PATH = '/';
export const SIGN_IN_PATH = '/sign-in';
export const PROFILE_PATH = '/profile';
export const ONBOARDING_PATH = '/onboarding';
export const NOTIFICATIONS_PATH = '/notifications';
export const PRIVACY_PATH = '/privacy';

type WorkspaceSection =
  | 'members'
  | 'units'
  | 'finance'
  | 'expenses'
  | 'maintenance'
  | 'announcements'
  | 'polls'
  | 'audit'
  | 'search'
  | 'chat';

export function workspacePath(workspaceId: string, section?: WorkspaceSection) {
  const base = `/workspaces/${workspaceId}`;
  return section ? `${base}/${section}` : base;
}

export function maintenanceRequestPath(workspaceId: string, requestId: string) {
  return `${workspacePath(workspaceId, 'maintenance')}/${requestId}`;
}

export function pollPath(workspaceId: string, pollId: string) {
  return `${workspacePath(workspaceId, 'polls')}/${pollId}`;
}

export function chatPath(workspaceId: string, chatId: string) {
  return `${workspacePath(workspaceId, 'chat')}/${chatId}`;
}

export function chatStarredPath(workspaceId: string) {
  return `${workspacePath(workspaceId, 'chat')}/starred`;
}

/** The version keeps browsers from showing an old photo after it changes. */
export function chatPhotoPath(workspaceId: string, chatId: string, version: string) {
  return `/api/workspaces/${workspaceId}/chat/${chatId}/photo?v=${encodeURIComponent(version)}`;
}

export function chatUploadPath(workspaceId: string, chatId: string) {
  return `/api/workspaces/${workspaceId}/chat/${chatId}/upload`;
}

export function chatMediaPath(
  workspaceId: string,
  chatId: string,
  messageId: string,
  options: { download?: boolean } = {},
) {
  const path = `/api/workspaces/${workspaceId}/chat/${chatId}/media/${messageId}`;
  return options.download ? `${path}?download=1` : path;
}

export function chatActivityPath(workspaceId: string) {
  return `/api/workspaces/${workspaceId}/chat/activity`;
}

export function unitStatementPath(workspaceId: string, unitId: string) {
  return `${workspacePath(workspaceId, 'units')}/${unitId}/statement`;
}

export function invitationPath(token: string) {
  return `/invitations/${token}`;
}

export function avatarPath(userId: string, version: number) {
  return `/api/users/${userId}/avatar?v=${version}`;
}

export function attachmentPath(workspaceId: string, attachmentId: string) {
  return `${workspacePath(workspaceId)}/attachments/${attachmentId}`;
}

export const PROFILE_FROM_PARAM = 'from';

export function recordExpensePath(workspaceId: string) {
  return `${workspacePath(workspaceId, 'expenses')}?${DIALOG_PARAM}=${RECORD_EXPENSE_DIALOG}`;
}
