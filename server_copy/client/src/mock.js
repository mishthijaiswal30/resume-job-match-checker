export const USE_MOCK = true;

export const MOCK_RESULT = {
  matchPercentage: 62,
  matched: [
    { skill: 'javascript', importance: 9 },
    { skill: 'react', importance: 8 },
  ],
  missing: [
    { skill: 'docker', importance: 8, priority: 1 },
    { skill: 'aws', importance: 6, priority: 2 },
  ],
  suggestions: ['Add Docker first: appears 4 times in the JD'],
};
