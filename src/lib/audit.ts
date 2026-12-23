const AUDIT_ACTIONS = {
  'member.invited': 'Invited a member',
  'member.role_changed': 'Changed a member role',
  'member.removed': 'Removed a member',
  'invitation.renewed': 'Sent an invitation again',
  'invitation.deleted': 'Revoked an invitation',
  'invitation.declined': 'Declined an invitation',
  'resident.added': 'Added a resident to a unit',
  'resident.ended': 'Ended a residency',
  'resident.representative_set': 'Changed the unit representative',
  'resident.move_in_changed': 'Corrected a move-in date',
  'fees.plan_set': 'Changed the fee plan',
  'fees.charges_generated': 'Generated monthly charges',
  'payment.recorded': 'Recorded a payment',
  'payment.receipt_attached': 'Attached a payment receipt',
  'payment.voided': 'Cancelled a payment',
  'charge.voided': 'Cancelled a charge',
  'charge.recharged': 'Charged a month again',
  'expense.recorded': 'Recorded an expense',
  'expense.voided': 'Cancelled an expense',
  'building.created': 'Added a building',
  'unit.created': 'Added a unit',
  'unit.updated': 'Edited a unit',
  'maintenance.created': 'Reported a maintenance request',
  'maintenance.assigned': 'Assigned a maintenance request',
  'maintenance.status_changed': 'Changed a maintenance status',
  'announcement.posted': 'Posted an announcement',
  'announcement.updated': 'Edited an announcement',
  'announcement.deleted': 'Deleted an announcement',
  'poll.created': 'Created a poll',
  'poll.closed': 'Closed a poll',
} as const;

export type AuditAction = keyof typeof AUDIT_ACTIONS;

export type AuditDetails = Record<string, string | number | boolean | null>;

export function getAuditLabel(action: string) {
  return AUDIT_ACTIONS[action as AuditAction] ?? action;
}
