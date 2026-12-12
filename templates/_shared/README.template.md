# <Application name>

One or two sentences: what this application is and who it is for.

|               |                                                    |
| ------------- | -------------------------------------------------- |
| Status        | Planned / In development / Demo available / Live   |
| Project type  | Concept / Internal Product / Client Project        |
| Live demo     | <verified URL, or "Not deployed">                  |
| Specification | [docs/products/<app>/](../../docs/products/<app>/) |

> **Demo data.** State plainly what is simulated: sample records, payments, emails, external
> systems. Delete this note only if nothing is simulated.

## Features

- …

## Stack

| Layer | Technology |
| ----- | ---------- |
|       |            |

The reasons are in ADR [NNNN](../../docs/architecture/adr/NNNN-title.md).

## Prerequisites

- Node.js <version>
- …

## Setup

```sh
# from the repository root
npm install
cp apps/<app>/.env.example apps/<app>/.env   # then fill in the values
npm run dev --workspace @rydeson/<app>
```

Setup verified on YYYY-MM-DD from a clean checkout.

## Commands

| Command         | What it does |
| --------------- | ------------ |
| `npm run dev`   |              |
| `npm run build` |              |
| `npm run test`  |              |
| `npm run check` |              |

## Environment variables

| Variable | Required | Purpose | Example |
| -------- | -------- | ------- | ------- |
|          |          |         |         |

Names and descriptions only. Real values never go in this file.

## Demo accounts

| Role | Username | Notes                                                   |
| ---- | -------- | ------------------------------------------------------- |
|      |          | Password is set by the seed script; see `.env.example`. |

## Project structure

```
apps/<app>/
  src/
  …
```

## Documentation

- API: [docs/api.md](docs/api.md)
- Database: [docs/database.md](docs/database.md)
- Deployment: [docs/deployment.md](docs/deployment.md)

## Known limitations

- …
