# Project Development Rules

## 1. Project Overview

This is a TypeScript Monorepo project.

Technology stack:
- Frontend: React + TypeScript + Vite
- Backend: Node.js + Fastify + TypeScript
- Database: MySQL
- ORM: Prisma
- Package manager: pnpm
- API contract: OpenAPI
- Testing: Vitest + Playwright

## 2. Directory Ownership

- apps/web: Frontend ownership
- apps/api: Backend ownership
- packages/shared: Shared ownership
- contracts: Shared API contracts
- tests/e2e: Shared integration tests

Do not modify another developer's owned modules without coordination.

## 3. General Rules

- Use TypeScript.
- Avoid unnecessary dependencies.
- Follow existing project architecture.
- Do not duplicate existing functionality.
- Do not introduce breaking API changes without approval.
- Never commit secrets, API keys or database passwords.
- Never modify production data during development.
- Do not run destructive database operations without explicit approval.

## 4. API Rules

- Follow contracts/openapi.yaml.
- Use RESTful API conventions.
- Validate all incoming data.
- Return consistent response structures.
- Handle errors explicitly.
- Keep authentication and authorization on the server.

## 5. Database Rules

- Use Prisma migrations.
- Never manually modify production database schema.
- Do not delete or rewrite existing migrations.
- Review migration SQL before applying it.
- Use transactions for operations requiring atomicity.

## 6. Git Rules

- Never develop directly on main.
- Use feature branches.
- Keep commits focused.
- Use conventional commit messages.
- Never force-push shared branches.
- Submit changes through Pull Requests.
- Never commit another developer's unfinished changes.

## 7. Testing

Before completing a task:
- Run relevant tests.
- Run TypeScript type checking.
- Run lint.
- Run production build when applicable.
- Report all commands and their results.

## 8. Completion Report

Every task must report:
1. Files changed.
2. Features implemented.
3. Tests executed.
4. Test results.
5. Known issues.
6. Follow-up requirements.

Do not claim tests passed unless they actually passed.