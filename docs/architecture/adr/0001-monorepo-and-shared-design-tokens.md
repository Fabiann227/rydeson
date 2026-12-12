# 0001. One repository with npm workspaces and a shared design-token package

|        |            |
| ------ | ---------- |
| Status | Accepted   |
| Date   | 2026-11-25 |
| Scope  | Repository |

## Context

RYDESON needs a company website, a growing set of portfolio applications that are each
maintainable and deployable on their own, a single brand, and one set of AI development
standards (rules, skills, agents) that applies to all of it. The project started from an empty
directory containing only brand assets.

## Decision

We keep everything in one git repository organised with npm workspaces:

- `apps/<name>/` — one folder per application, each with its own dependencies, build and
  deployment. Apps never import from each other.
- `packages/design-tokens/` — the brand and semantic tokens as plain CSS custom properties, with
  a Tailwind CSS v4 mapping. Raw colour values exist only here.
- `.claude/`, `docs/`, `templates/` at the root, shared by all apps.

Each app may use a different stack. The token package is plain CSS so any stack can consume it.

## Alternatives considered

| Option                                                   | Why it was not chosen                                                                                                                                                 |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One repository per application                           | Rules, skills, agents, docs and tokens would have to be copied or published and would drift. The AI system works because it sees the standards and the code together. |
| A build orchestrator (Turborepo, Nx) from day one        | No need yet with one app. npm workspaces are enough; an orchestrator can be added when build times call for it.                                                       |
| Tokens as a JavaScript or JSON package with a build step | A build step for five colours is overhead. CSS variables work everywhere without one.                                                                                 |

## Consequences

- A new application starts with the standards already in place.
- Applications stay independent because nothing but tokens is shared. Shared code is extracted
  to `packages/` only after two real consumers exist.
- A client project that must live in the client's own repository can copy the token package
  and the relevant `.claude/` files; the monorepo is the default, not a constraint.
- One `node_modules` install covers everything, so an app with heavy dependencies slows
  installs for all. Revisit if that becomes a problem.
