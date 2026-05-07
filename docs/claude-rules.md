# Assistant Rules Reference

This repository uses one shared rule source for both Claude and Cursor:

- Authoritative rules: `CLAUDE.md`
- System standards: `docs/project-standards.md`
- Detailed rules:
  - Cross-cutting:
    - `docs/rules/01-architecture.md`
    - `docs/rules/02-design-patterns.md`
    - `docs/rules/03-security-audit.md`
    - `docs/rules/04-testing.md`
  - Frontend (`document-fe`):
    - `docs/rules/frontend/01-architecture.md`
    - `docs/rules/frontend/02-design-patterns.md`
    - `docs/rules/frontend/03-security.md`
    - `docs/rules/frontend/04-testing.md`
  - Backend (`document-be`):
    - `docs/rules/backend/01-architecture.md`
    - `docs/rules/backend/02-design-patterns.md`
    - `docs/rules/backend/03-security-audit.md`
    - `docs/rules/backend/04-testing.md`

If a local assistant/session instruction conflicts with these docs, prefer these repository docs unless the project owner gives explicit written override.
