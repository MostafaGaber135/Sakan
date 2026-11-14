export const assistant = {
  name: 'Sakai',
  open: 'Ask Sakai',
  intro: 'I can look up your balance, maintenance requests, announcements, polls and expenses.',
  readOnly:
    'Sakai only reads, it never changes anything, and it can make mistakes. Check important numbers.',
  suggestions: {
    ADMIN: [
      'Which units owe the most?',
      'Any open maintenance requests?',
      'What did the building spend this month?',
      'How do I add a resident to a unit?',
      'How do I start a poll?',
    ],
    TREASURER: [
      'Which units owe the most?',
      'What did the building spend this month?',
      'How do I record a payment?',
      'How are the monthly fees calculated?',
    ],
    STAFF: ['What is assigned to me?', 'Any new announcements?', 'How do I update a request?'],
    RESIDENT: [
      'How much do I owe?',
      'Is my maintenance request done?',
      'What did the building spend this month?',
      'Any polls I haven’t voted in?',
      'How do I report a problem?',
    ],
  },
  moreQuestions: 'Suggested questions',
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
