import { test, expect } from '@playwright/test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

let client;
test.beforeAll(async () => {
  client = new Client({ name: 'tests', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp/server.mjs'] }));
});
test.afterAll(() => client.close());

const call = async (name, args = {}) => JSON.parse((await client.callTool({ name, arguments: args })).content[0].text);

test('carries my name', () => {
  expect(client.getServerVersion().name).toBe('nitin-aneja-resume');
});

test('offers two read-only tools', async () => {
  const { tools } = await client.listTools();
  expect(tools.map(t => t.name).sort()).toEqual(['find_evidence', 'get_resume']);
  expect(tools.every(t => t.annotations.readOnlyHint && t.description)).toBe(true);
});

test('returns every section', async () => {
  for (const section of ['summary', 'jobs', 'projects', 'skills', 'education', 'contact']) {
    expect(await call('get_resume', { section })).toBeTruthy();
  }
  expect((await call('get_resume')).name).toBe('Nitin Aneja');
});

test('cites the source of a match', async () => {
  const { matches } = await call('find_evidence', { term: 'jenkins' });
  expect(matches.map(m => m.source)).toContain('QA Engineer, Capgemini');
});

test('does not mistake JavaScript for Java', async () => {
  const { matches } = await call('find_evidence', { term: 'Java' });
  expect(matches.length).toBeGreaterThan(0);
  for (const m of matches) expect(m.text).toMatch(/\bJava\b/);
});

test('says so when the resume does not mention something', async () => {
  expect(await call('find_evidence', { term: 'Kubernetes' })).toEqual({ term: 'Kubernetes', count: 0, matches: [] });
});

test('treats special characters as text', async () => {
  expect((await call('find_evidence', { term: '.*' })).count).toBe(0);
  expect((await call('find_evidence', { term: 'CI/CD' })).count).toBeGreaterThan(0);
});

test('rejects an empty term', async () => {
  const res = await client.callTool({ name: 'find_evidence', arguments: { term: ' ' } });
  expect(res.isError).toBe(true);
});
