export const search = {
  title: 'Search',
  resultsFor: (query: string) => `Results for “${query}”`,
  minLength: (count: number) =>
    `Type at least ${count} characters to search units, people, requests, announcements and polls.`,
  nothingMatches: (query: string) => `Nothing matches “${query}”`,
  emptyBody: 'Try a unit number, part of a name or a word from the title.',
  units: 'Units',
  unitMeta: (building: string, floor: number) => `${building} · floor ${floor}`,
  people: 'People',
  requests: 'Maintenance requests',
  announcements: 'Announcements',
  polls: 'Polls',
  pollCloses: (date: string) => `Closes ${date}`,
};
