const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export const workspaces = {
  home: {
    title: 'Your workspaces',
    description: 'Each workspace is one building or compound.',
    create: 'Create workspace',
    emptyTitle: "You're not in any workspace yet",
    emptyBody: (email: string) =>
      `Ask your building's admin to invite ${email}, or create a workspace if you manage the building.`,
    owedByUnits: 'Owed by units',
    yourBalance: 'Your balance',
    yourUnits: (numbers: string) => `your unit ${numbers}`,
    buildings: (count: number) => plural(count, 'building', 'buildings'),
    units: (count: number) => plural(count, 'unit', 'units'),
    emailConfirmed: 'Email confirmed',
    profile: 'Profile and security',
    devices: (count: number) => `Signed in on ${plural(count, 'device', 'devices')}`,
    invitedYou: (inviter: string, workspace: string) => `${inviter} invited you to ${workspace}`,
    invitationMeta: (role: string, expires: string) => `As ${role} · expires ${expires}`,
    paginationNoun: 'workspaces',
  },
  balance: { owes: 'owes', paid: 'paid up', credit: 'credit' },
  createDialog: {
    title: 'Create workspace',
    description: "You'll be its first admin. Add buildings and units next.",
    name: 'Name',
    nameHelper: 'Residents see this name in emails and on every screen.',
    namePlaceholder: 'Palm Residence, Sheikh Zayed',
    address: 'Address',
    addressPlaceholder: 'Street, district, city',
    pickOnMap: 'Pick on the map',
    moveOnMap: 'Move the pin',
    pinned: 'Pinned on the map',
    removePin: 'Remove the pin',
    mapTitle: "Where's the building?",
    useAddress: 'Use this address',
    addressNotFound: 'No address was found for that spot. Type it in instead.',
    submit: 'Create workspace',
  },
  invitation: {
    accept: 'Accept',
    acceptAndJoin: 'Accept and join',
    decline: 'Decline',
    signedInAs: (email: string) => `Signed in as ${email} ·`,
    notYou: 'Not you?',
    noLongerValidTitle: 'This invitation is no longer valid',
    expiredOn: (date: string, inviter: string) =>
      `It expired on ${date} or was already used. Ask ${inviter} to send a new one from Members.`,
    expiredGeneric:
      'It expired or was already used. Ask the building admin to send a new one from Members.',
    goToWorkspaces: 'Go to my workspaces',
    invitedTitle: "You've been invited to Sakan",
    invitedBody:
      'Sign in or create an account with the email that was invited to see this invitation.',
    signIn: 'Sign in',
    createAccount: 'Create an account',
    joinTitle: (inviter: string, workspace: string, role: string) =>
      `${inviter} invited you to join ${workspace} as ${role}`,
    joinBody: (place: string, role: string, duties: string) =>
      `${place}. As ${role} you'll ${duties}.`,
    invitedEmail: 'Invited email',
    expires: 'Expires',
    otherAccountTitle: 'This invitation is for another account',
    otherAccountBody:
      'It was sent to a different email. Sign out and sign in with the invited email, or go back to your workspaces.',
  },
};
