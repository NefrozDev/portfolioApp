# AGENTS.md

Instructions for AI coding agents working in this repository.

## Repository Layout

- `portfolio/` is the Angular frontend application.
- `Backend/` is the Express/TypeScript backend API.
- `Common/` contains shared TypeScript models, enums, constants, and exports used across the project.
- Root `package.json` provides convenience scripts for frontend and backend tasks.

## Architecture

### Frontend

- The frontend uses a standalone Angular application architecture.
- `portfolio/src/main.ts` bootstraps `AppComponent` with `appConfig`; there is no Angular NgModule root.
- `portfolio/src/app/components/app/app.ts` is the application shell and composes persistent layout pieces such as the site header, mobile bottom navigation, and `RouterOutlet`.
- Routing is centralized in `portfolio/src/app/components/app/app.routes.ts`.
- Routes are language-prefixed with `/:lang`, protected by `languageGuard`, and page components are lazy-loaded with `loadComponent`.
- Page-level components belong in `portfolio/src/app/components/pages/`.
- Reusable UI and display components belong in `portfolio/src/app/components/shared/`.
- Cross-cutting frontend behavior belongs in `services/`, `guards/`, and `pipes/`.
- API access is handled through injectable Angular services under `portfolio/src/app/services/api/`.
- Shared contracts should come from `Common/`, preferably through the configured `@common/*` TypeScript path alias.

### Backend

- The backend uses a modular Express API architecture written in TypeScript.
- `Backend/app.ts` creates and configures the Express app, including middleware and route mounting.
- `Backend/src/server.ts` is the runtime entry point and only starts the HTTP listener.
- API routes are mounted under `/api/*` and implemented as focused routers in `Backend/src/routes/`.
- Keep route files responsible for HTTP request/response behavior; move reusable domain, data, or validation logic out when it grows.
- Environment configuration belongs in `Backend/config/`.
- Static or seed-like backend data belongs in `Backend/data/`.
- Backend route tests live next to the route modules using the existing `.spec.ts` pattern.
- Backend DTOs and response shapes should use shared models from `Common/` when they are also consumed by the frontend.

## Common Commands

Run commands from the repository root unless noted otherwise.

- Frontend development server: `npm run start:front`
- Frontend build: `npm run build:front`
- Frontend tests: `npm run test:front`
- Frontend accessibility in Chromium: `npm run test:e2e:front` (once: `npm --prefix portfolio run e2e:install`)
- Backend development server: `npm run start:back`
- Backend build: `npm run build:back`
- Backend tests: `npm run test:back`
- Build frontend and backend: `npm run build`
- Test frontend and backend: `npm test`

When working inside a subproject directly:

- Frontend: use `npm --prefix portfolio run <script>`
- Backend: use `npm --prefix Backend run <script>`

## Coding Guidelines

- Keep changes scoped to the requested area and avoid unrelated refactors.
- Preserve the existing TypeScript style and file organization.
- Prefer updating or adding focused tests near the code being changed.
- When building or changing code, add or update the matching unit tests in the relevant `.spec.ts` file as part of the same change.
- The site meets WCAG 2.2 AA. `portfolio/e2e` (Playwright, in CI) opens the prerendered pages and their states (`support/screens.ts`), with the API and the identity service mocked, and checks the automated axe rules (desktop and phone, every state in English and French and every page in all six languages), the keyboard (each focus stop has an indicator at 3:1 and is not hidden; the global ring is `#a5b4fc`), and reflow and text spacing at 320px in all six languages. A new page or state goes into `screens.ts`. Screen readers and the wording of texts still need a manual check.
- Do not edit generated build output, dependency folders, or lockfiles unless the task requires it.
- Be careful with shared code in `Common/`; changes there can affect both frontend and backend behavior.

## Commits

- Commit as soon as a task is finished, without waiting to be asked.
- When the user reports that something in that work is off or needs to change, amend the commit that introduced it instead of adding a new commit. If that commit has already been pushed, add a new commit instead, unless the user explicitly asks to rewrite the pushed history.

## Commit Messages

- Write commit titles as `Type: lowercase description`, for example `Impr: changed developer's mail address`. Types include `Feat`, `Impr`, `Refa`, `Chore`, and `Bugfix`.
- When the title alone does not make the change self-explanatory, add a commit body after a blank line.
- Keep every commit body line at 72 characters or fewer.

## Frontend Notes

- The frontend uses Angular 20 with SCSS.
- Components live under `portfolio/src/app/components/`.
- Shared UI components live under `portfolio/src/app/components/shared/`.
- Page components live under `portfolio/src/app/components/pages/`.
- Services, guards, and pipes each have their own folders under `portfolio/src/app/`.
- Keep templates, styles, specs, and component TypeScript files together using the existing naming pattern.
- The header offers an optional sign-in with the Synapse account (the `synapse-auth` identity service shared by Synapse Engineering apps). The portfolio signs in from the browser as the public OpenID Connect client `portfolio` (code flow with PKCE, `oauth4webapi`, loaded on demand) through `services/synapse-account.ts`; the identity service sends the browser back to `/auth/callback` (`sign-in-callback` page, outside the language prefix). Only the username, name and e-mail address (scopes `openid profile email`) are kept, in `sessionStorage`, until the ID token expires; the contact form starts with the name and e-mail address filled in, still editable, and nothing goes to the portfolio API unless the person sends the form. `environment.identityIssuer` names the service, and `siteUrl` must match the redirect URI registered in synapse-auth's clients files.
- `app-account-menu` skips hydration: prerendered pages cannot know who is signed in.
- The terms of use and privacy policy are shared by every Synapse Engineering app and served by synapse-auth at `/terms` (`SYNAPSE_TERMS_URL` and `SYNAPSE_PRIVACY_URL` in `services/synapse-account.ts`, derived from `environment.identityIssuer`). The site footer (`app-site-footer`, shown with the header) links them, and the contact form links their `#privacy` part under its submit button. On larger screens the projects page fills at least the window above `--footer-height`, and scrolls as a whole when the window is too low for its list and detail; the experiences page scrolls as a whole on every screen (both in `e2e/scroll.spec.ts`); on phones the footer clears the bottom navigation.

## Backend Notes

- The backend uses Express with TypeScript.
- API route handlers live under `Backend/src/routes/`.
- Static or seed-like data lives under `Backend/data/`.
- Server setup is split between `Backend/app.ts` and `Backend/src/server.ts`.
- Contact messages are kept at most three years, as the shared privacy policy promises: Vercel Cron calls `GET /api/maintenance/purge-contact-messages` daily (`Backend/vercel.json`), authenticated with `CRON_SECRET`. See the backend README.
- Keep backend tests next to the route or module they cover using the existing `.spec.ts` pattern.

## Shared Code Notes

- Shared public exports should be maintained through `Common/index.ts`.
- Keep shared models and enums framework-agnostic.
- Avoid importing Angular or Express-specific code into `Common/`.

## Translation and Glossary Guidelines

- When adding an experience or a project, add in the same change every technology it uses to its tags, and a glossary entry for each one that has none yet: the key in `Common/constants/glossary.ts` and the text in all six `Common/i18n/*.json` files. Do not leave a technology out of the tags because it lacks a glossary entry.

- Translate every interface text in all six languages. `Backend/src/translations.spec.ts` fails on a text left identical to English; when a word is genuinely spelled the same in that language (for example `Design` in German), add it to that language's list in the spec.
- Keep English technical terminology unchanged.
- In non-English glossary copy, translate `framework` using the natural local equivalent of the French concept `boîte à outils` rather than retaining the English word.
- Start every glossary explanation by stating what the term is (for example, a language, tool, protocol, platform, or practice), then briefly explain what it does.
- Give each glossary explanation enough context for the type of term:
  - For a technology, explain at least what it does.
  - For a programming language, explain its main purpose or common use.
  - For an alternative or complement to another product, explain why someone might choose or add it. For example, Gerrit complements Git with a code-review and approval workflow rather than replacing Git.
  - For a framework or library, name the main programming language or ecosystem it relates to.
- Use direct, factual wording and remove adjectives that do not add necessary meaning.
