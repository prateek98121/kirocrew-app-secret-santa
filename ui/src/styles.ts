// Scoped styles. Colors come from the dashboard theme's CSS variables, so the
// page follows light and dark mode and the user's accent.
export const STYLES = `
.ss-root { display: grid; grid-template-columns: 280px 1fr; gap: 20px; padding: 0 24px 32px; min-height: 0; flex: 1; overflow: auto; }
@media (max-width: 860px) { .ss-root { grid-template-columns: 1fr; } }
.ss-side { display: flex; flex-direction: column; gap: 12px; }
.ss-list { display: flex; flex-direction: column; gap: 4px; }
.ss-group-row { text-align: left; display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: 8px;
  border: 1px solid var(--border); background: var(--card); color: var(--text); cursor: pointer; }
.ss-group-row:hover { background: var(--bg-hover); }
.ss-group-row.is-active { border-color: var(--accent); background: var(--accent-subtle); }
.ss-group-name { font-weight: 600; color: var(--text-strong, var(--text)); }
.ss-main { min-width: 0; }
.ss-stack { display: flex; flex-direction: column; gap: 16px; }
.ss-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
.ss-title { font-size: 20px; font-weight: 700; margin: 0 0 6px; color: var(--text-strong, var(--text)); }
.ss-row { display: flex; align-items: center; gap: 8px; }
.ss-wrap { flex-wrap: wrap; }
.ss-top { margin-top: 12px; }
.ss-muted { color: var(--muted); }
.ss-small { font-size: 12.5px; }
.ss-stats { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
.ss-grid3 { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); }
.ss-field { display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; color: var(--muted); }
.ss-span2 { grid-column: span 2; }
@media (max-width: 600px) { .ss-span2 { grid-column: auto; } }
.ss-add { display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; }
.ss-textarea, .ss-select { width: 100%; font: inherit; font-size: 13px; padding: 8px 10px; border-radius: 8px;
  border: 1px solid var(--border); background: var(--bg); color: var(--text); }
.ss-select { width: auto; min-width: 160px; }
.ss-textarea:focus, .ss-select:focus { outline: none; border-color: var(--accent); }
.ss-people { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.ss-person { display: grid; grid-template-columns: 1fr auto auto; align-items: center; gap: 12px; padding: 8px 0;
  border-bottom: 1px solid var(--border); color: var(--text); }
.ss-person:last-child { border-bottom: none; }
.ss-person-name { font-weight: 500; }
.ss-link { background: none; border: none; padding: 0; font: inherit; font-size: 12.5px; color: var(--accent); cursor: pointer; }
.ss-link:hover { text-decoration: underline; }
.ss-danger { color: var(--danger); }
.ss-word { border: 2px dashed var(--accent); background: var(--accent-subtle); color: var(--text); border-radius: 12px; padding: 16px; }
.ss-word-text { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 24px; font-weight: 700; margin: 8px 0;
  color: var(--text-strong, var(--text)); letter-spacing: 0.02em; user-select: all; }
.ss-giftee { font-size: 32px; font-weight: 800; margin: 4px 0 12px; color: var(--accent); }
.ss-wish { background: var(--bg-elevated); color: var(--text); border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; }
.ss-pre { white-space: pre-wrap; margin: 4px 0 0; }
`
