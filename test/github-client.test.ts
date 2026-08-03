import assert from 'node:assert/strict';
import test from 'node:test';
import * as githubClient from '../src/lib/github-client';

test('classifies claude bot commits as agent commits', () => {
  const isAgentLogin = (githubClient as typeof githubClient & {
    isAgentLogin?: (login: string) => boolean;
  }).isAgentLogin;

  assert.equal(isAgentLogin?.('claude[bot]'), true);
});

test('counts claude bot agent contributions by day', () => {
  const countAgentCommitsByDay = (githubClient as typeof githubClient & {
    countAgentCommitsByDay?: (commits: Array<{ date: string; aiTool: string }>) => Record<string, number>;
  }).countAgentCommitsByDay;

  assert.deepEqual(
    countAgentCommitsByDay?.([
      { date: '2026-07-09T08:00:00Z', aiTool: 'agent' },
      { date: '2026-07-09T12:00:00Z', aiTool: 'agent' },
      { date: '2026-07-09T14:00:00Z', aiTool: 'claude-coauthor' },
    ]),
    { '2026-07-09': 2 },
  );
});
