# Agro Setu Workspace Rules

## Automatic Local Git Commits
- **Commit locally after every completed change:** Whenever you finish creating, modifying, or deleting project files, verify the relevant checks (`npm run typecheck`, `npm test`, and `$env:ASTRO_TELEMETRY_DISABLED='1'; npm run build` when code, tests, migrations, or workflows changed) and immediately create a clean local Git commit before ending your response.
- **Stage selectively:** Stage only the files belonging to the current task (`git add <paths>`). Never commit `.env`, `.env.*` (except `.env.example`), secrets, build outputs (`dist/`, `.astro/`), or unrelated pre-existing untracked folders (such as `Agro_setu_Documentation/` unless explicitly requested).
- **Local only by default:** Never run `git push` unless the user explicitly asks to push to GitHub.

## Database & Security Guardrails
- Keep existing Supabase migrations (`supabase/migrations/`) append-only once applied; add forward migrations rather than editing applied history.
- Never place `SUPABASE_SERVICE_ROLE_KEY` or database credentials in `PUBLIC_*` variables, workflows, logs, or client-accessible files.
