export const toolGroupPaths = {
  branch:
    'M6 6v12m12-9a6 6 0 0 1-6 6H6M6 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM18 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  server:
    'M4 3h16a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm0 12h16a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1ZM7 6h.01M7 18h.01',
  code: 'm8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18',
  sparkles: 'M10 3c0 5-2 7-7 7 5 0 7 2 7 7 0-5 2-7 7-7-5 0-7-2-7-7Zm8 11v6m-3-3h6m-2-15v4m-2-2h4',
}

// Brand assets from Simple Icons, Lobe Icons, and the installed applications.
export const toolLogos: Readonly<Partial<Record<string, { file: string; mono?: boolean }>>> = {
  Git: { file: 'git.svg' },
  GitHub: { file: 'github.svg', mono: true },
  Gitee: { file: 'gitee.svg' },
  'Grok Build': { file: 'grok.svg', mono: true },
  Goland: { file: 'goland.png' },
  DataGrip: { file: 'datagrip.png' },
  Zed: { file: 'zed.png' },
  Trae: { file: 'trae.png' },
  ApiFox: { file: 'apifox.png' },
  Orca: { file: 'orca.png' },
  'Claude Code': { file: 'claude.svg' },
  Codex: { file: 'codex.svg', mono: true },
  Antigravity: { file: 'antigravity.svg' },
  WorkBuddy: { file: 'workbuddy.svg' },
  'DeepSeek Harness': { file: 'deepseek.svg' },
}
