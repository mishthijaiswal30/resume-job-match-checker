module.exports = [
  {
    name: 'JS alias matches JavaScript',
    resume: 'I know JS',
    job: 'Requires JavaScript',
    expectMatched: ['javascript'],
  },
  {
    name: 'React with version matches ReactJS and react.js',
    resume: 'React 18',
    job: 'ReactJS and react.js',
    expectMatched: ['react'],
  },
  {
    name: 'Python case and version variants normalize to python',
    resume: 'PYTHON, python3, Python 3.11',
    job: 'Python',
    expectMatched: ['python'],
  },
  {
    name: 'Node.js matches NodeJS',
    resume: 'Node.js',
    job: 'NodeJS',
    expectMatched: ['node'],
  },
  {
    name: 'Special characters in C++ and C# match',
    resume: 'C++ and C#',
    job: 'C++, C#',
    expectMatched: ['c++', 'c#'],
  },
  {
    name: 'Empty resume returns 400',
    resume: '',
    job: 'x',
    expectStatus: 400,
  },
  {
    name: 'No recognized skills in job description returns 0%',
    resume: 'Java',
    job: 'We love teamwork and nothing technical',
    expectPercentage: 0,
  },
];
