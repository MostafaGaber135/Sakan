import { describe, expect, it } from 'vitest';
import {
  avatarPath,
  invitationPath,
  maintenanceRequestPath,
  pollPath,
  unitStatementPath,
  workspacePath,
} from '@/lib/paths';

describe('app paths', () => {
  it('builds a workspace path with or without a section', () => {
    expect(workspacePath('ws1')).toBe('/workspaces/ws1');
    expect(workspacePath('ws1', 'finance')).toBe('/workspaces/ws1/finance');
    expect(workspacePath('ws1', 'units')).toBe('/workspaces/ws1/units');
  });

  it('builds the detail pages inside a workspace', () => {
    expect(maintenanceRequestPath('ws1', 'r1')).toBe('/workspaces/ws1/maintenance/r1');
    expect(pollPath('ws1', 'p1')).toBe('/workspaces/ws1/polls/p1');
    expect(unitStatementPath('ws1', 'u1')).toBe('/workspaces/ws1/units/u1/statement');
  });

  it('builds the invitation and avatar links', () => {
    expect(invitationPath('token123')).toBe('/invitations/token123');
    expect(avatarPath('user1', 1700000000000)).toBe('/api/users/user1/avatar?v=1700000000000');
  });
});
