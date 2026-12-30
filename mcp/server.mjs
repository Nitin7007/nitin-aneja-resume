#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { findEvidence } from './evidence.mjs';

const resume = JSON.parse(readFileSync(new URL('../resume.json', import.meta.url), 'utf8'));
const reply = data => ({ content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] });
const annotations = { readOnlyHint: true, openWorldHint: false };
const server = new McpServer({ name: 'nitin-aneja-resume', title: 'Nitin Aneja resume', version: '1.0.0' });

server.registerTool('get_resume', {
  description: `Read ${resume.name}'s resume: the whole of it, or one section. Dates are YYYY-MM; an end of null means current.`,
  inputSchema: { section: z.enum(['all', 'summary', 'jobs', 'projects', 'skills', 'education', 'contact']).default('all') },
  annotations,
}, ({ section }) => {
  const { name, role, location, email, linkedin } = resume;
  if (section === 'contact') return reply({ name, role, location, email, linkedin });
  return reply(section === 'all' ? resume : resume[section]);
});

server.registerTool('find_evidence', {
  description: 'Find every resume line that mentions a skill, tool or topic, with the job or project it came from. '
    + 'Matches whole words only and does not know synonyms, so try other wordings. '
    + 'No matches means the resume does not mention it: say that, and do not guess.',
  inputSchema: { term: z.string().trim().min(1).max(60).describe('One skill or topic, for example "Playwright"') },
  annotations,
}, ({ term }) => {
  const matches = findEvidence(resume, term);
  return reply({ term, count: matches.length, matches });
});

await server.connect(new StdioServerTransport());
