/** One part of the policy: a heading, paragraphs, then an optional list. */
export type PolicySection = {
  id: string;
  title: string;
  paragraphs: readonly string[];
  items?: readonly string[];
};

export const privacy = {
  link: 'Privacy',
  metaTitle: 'Privacy policy',
  title: 'Privacy policy',
  updated: 'Last updated: 23 December 2026',
  intro:
    'Sakan is an app for running residential buildings and compounds: fees, payments, expenses, maintenance, announcements, polls and chat. This page explains what Sakan stores about you, why, who can see it, and which outside services handle it.',
  contents: 'On this page',
  sections: [
    {
      id: 'collect',
      title: 'What we collect and why',
      paragraphs: [],
      items: [
        'Your account: your name, email address and password, so you can sign in and other members know who you are. The password is stored only as a one-way hash, never as plain text. We also store your language choice, an optional profile photo, and when you were last active.',
        'Google sign-in: if you use “Continue with Google”, Google shares your name, email address, whether Google has verified that email, your Google account ID and your profile photo. We copy the photo into Sakan’s storage only if you have no photo yet. We ask Google only for basic profile access, and we do not keep Google access tokens, so Sakan cannot reach your Gmail, Drive or contacts.',
        'Sign-in security: each signed-in device keeps a session with its IP address and browser details, so you can see and sign out your devices. A session ends after 7 days without use. We also use IP addresses and email addresses to limit repeated attempts, and we send one-time codes by email.',
        'Your building: the name, address and map location, the buildings and units (number, floor, area and number of occupants), which units you are linked to and whether as owner or tenant, and your role.',
        'Payments and expenses: fee plans, payments recorded against each unit, unit balances, building expenses, and any receipts attached. Sakan does not take card payments. Admins and treasurers enter payments by hand.',
        'Maintenance, announcements and polls: requests you open, their comments and photos, announcements, and poll votes. Votes are recorded per unit, and other members do not see which option a unit chose.',
        'Chat: the messages you send, with any photos, videos, voice messages, files or locations, plus reactions, stars, replies and edits. Others in a chat can see when you are typing and when you were last active.',
        'Notifications: a list of notifications inside the app. If you allow browser notifications, we store the delivery address your browser gives us.',
        'Activity log: actions taken in a building (who did what, and when), so admins can review changes.',
      ],
    },
    {
      id: 'visibility',
      title: 'Who can see your information inside a building',
      paragraphs: [
        'A building on Sakan is shared only with its members. People outside the building cannot see its data.',
      ],
      items: [
        'Every member sees the other members’ names, email addresses, roles and photos, plus announcements, poll results, building expenses and the building-wide chat.',
        'Private and group chats are visible only to the people in them.',
        'Residents see their own units, statements and balances.',
        'A resident sees their unit’s account from the day they moved in, as set by the building’s admin. Everything before that shows as one carried-over balance, without earlier residents’ payments or receipts. Someone who left and came back sees their own stays, and one line for the time between. The assistant, Sakai, follows the same rule.',
        'Admins and treasurers see the fees, payments and balances of every unit.',
        'Admins and staff see all maintenance requests. Other members see the requests they opened, requests for their own units, and requests for shared areas.',
        'Only admins see the activity log and manage members, units and invitations.',
        'The person who runs Sakan has technical access to the database for running and supporting the service.',
      ],
    },
    {
      id: 'services',
      title: 'Outside services that handle your data',
      paragraphs: ['Sakan uses these services to work. Each handles only what is listed here.'],
      items: [
        'Vercel hosts the app and stores uploaded files (profile photos, receipts, maintenance photos and chat media) in private storage. Every request to the app passes through Vercel.',
        'Neon hosts the database that holds everything described above.',
        'Resend sends our emails. It receives your email address and name and the email content: sign-in and verification codes, invitations, announcements, payment reminders showing the amount due, and security notices.',
        'Pusher delivers live chat updates. It receives chat IDs, user IDs and the name of the person who is typing. Message text does not pass through Pusher.',
        'Google handles sign-in, only if you choose “Continue with Google”.',
        'Anthropic’s Claude API runs the assistant, Sakai, and only when you ask it something. We send your question, your earlier questions and answers in the same conversation, your name, role, building name, today’s date and your language. When the assistant needs facts, we also send results from your building’s data, limited to what your role can already see: units, statements, units that owe money, maintenance requests, announcements, polls, expenses and the fund balance. The assistant cannot read chat messages. Sakan does not save your conversations with the assistant: they stay in your browser. We record only how many tokens each building uses.',
        'OpenStreetMap supplies the map pictures, which your browser loads directly when a map is shown. When you pick your building’s location on the map, your browser sends the pin’s coordinates to OpenStreetMap’s address lookup service. OpenStreetMap can see your IP address.',
        'Your browser’s push service (from Google, Mozilla, Apple or Microsoft, depending on your browser) delivers browser notifications. The content (sender, chat name and the start of the message) is encrypted so the push service cannot read it.',
        'A shared location includes a link to Google Maps. Google receives the location only if you open the link.',
      ],
    },
    {
      id: 'cookies',
      title: 'Cookies',
      paragraphs: [
        'Sakan uses a cookie to keep you signed in, and cookies to remember your language and theme. Sakan has no ads and no analytics or tracking scripts, and does not sell your data.',
      ],
    },
    {
      id: 'choices',
      title: 'Your choices',
      paragraphs: [],
      items: [
        'Change your name, photo, email address and password on your profile page.',
        'See the devices signed in to your account and sign any of them out.',
        'Turn browser notifications off in your browser settings at any time.',
        'Delete your account from your profile page. You must first hand over any building where you are the only admin.',
      ],
    },
    {
      id: 'deletion',
      title: 'What happens when you delete your account',
      paragraphs: [
        'Deleting your account signs you out everywhere and removes your sign-in methods, your membership in every building, your links to units, invitations sent to your email, your browser notification subscriptions, and your profile photo. Your name and email address are removed from your account.',
        'Some records stay, because the building still needs them: payments, expenses and other records you took part in remain, shown as “Deleted user”. The chat messages and files you sent, and your notifications, are not deleted.',
      ],
    },
    {
      id: 'retention',
      title: 'How long we keep data',
      paragraphs: [
        'We have not set fixed retention periods. Data stays in Sakan until it is deleted, either by you, by a building admin, or when an account is deleted as described above. Sessions end after 7 days without use, and records of repeated attempts are cleared daily.',
      ],
    },
    {
      id: 'changes',
      title: 'Changes to this page',
      paragraphs: ['When this policy changes, we will update this page and its date.'],
    },
  ] satisfies readonly PolicySection[] as readonly PolicySection[],
  contactTitle: 'Contact',
  contactBody: 'Questions about your data? Email us at',
  contactEmail: 'mostafagaber1234560@gmail.com',
  back: 'Back to Sakan',
};
