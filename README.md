# A resume that checks itself

- `resume.json` is the only place the content lives. The page and the MCP server both read it.
- `src/checks.js` runs in the visitor's browser, against the real page.
- `src/bugs.js` and `src/game.js` are the “Stop the release” game. Each bug must be caught by exactly one check.
- `tests/` runs the site and the MCP server in Playwright on every push.
- `card.mjs` draws `src/preview.png`, the picture shown when the link is shared.
- `mcp/server.mjs` is the `nitin-aneja-resume` MCP server. The page explains how to connect it once GitHub Actions has built it.

```bash
npm install
npm start   # http://localhost:4173
npm run preview   # also shows the Ask AI tab, with a placeholder link
npm test
```

Built with Claude. Tested by Nitin.
