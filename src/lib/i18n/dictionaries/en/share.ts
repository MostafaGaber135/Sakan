export const share = {
  title: 'Sakan · Building management',
  description: 'Fees, expenses, maintenance and announcements for your building, in one place.',
  imageAlt: 'Sakan, building management',
  imageTitle: 'Run your building in one place',
  invitedYou: (inviter: string) => `${inviter} invited you to join`,
  onSakan: 'on Sakan',
  invitationTitle: (inviter: string, workspace: string) =>
    `${inviter} invited you to ${workspace} on Sakan`,
  invitationDescription: (workspace: string) =>
    `Join ${workspace} on Sakan to follow your fees, maintenance requests and announcements.`,
};
