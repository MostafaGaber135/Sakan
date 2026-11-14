export const assistant = {
  name: 'Sakai',
  open: 'Ask Sakai',
  intro: 'I can look up your balance, maintenance requests, announcements, polls and expenses.',
  readOnly:
    'Sakai only reads, it never changes anything, and it can make mistakes. Check important numbers.',
  suggestions: [
    'How much do I owe?',
    'Any open maintenance requests?',
    'What did the building spend this month?',
  ],
  placeholder: 'Ask about your building…',
  send: 'Send',
  newConversation: 'New conversation',
  thinking: 'Thinking…',
  lookingUp: 'Looking it up…',
  truncated: 'The answer was cut short. Ask a narrower question.',
  failures: {
    refused: 'Sakai can’t help with that one.',
    'too-long': 'That took too many steps. Try asking in a simpler way.',
    busy: 'Sakai is busy right now. Try again in a minute.',
    failed: 'Something went wrong. Try again.',
    limited: 'You’ve asked a lot of questions. Try again later.',
  },
};
