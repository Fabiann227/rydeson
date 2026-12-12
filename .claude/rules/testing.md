---
paths:
  - 'apps/**/*.{test,spec}.{ts,tsx,js,jsx,mjs}'
  - 'apps/**/tests/**'
  - 'apps/**/test/**'
  - 'apps/**/e2e/**'
  - 'apps/**/__tests__/**'
  - 'apps/**/test_*.py'
---

# Testing

Method for deciding what to test is in the `testing-strategy` skill.

- Test behaviour through public interfaces. A test that breaks on a refactor that changed no
  behaviour is testing the wrong thing.
- Weight toward the cheapest test that gives real confidence: unit tests for rules and
  calculations, integration tests for handlers with a real database, a small number of
  end-to-end tests for the primary user journeys.
- Always cover: money and quantity arithmetic, permission checks, validation boundaries, state
  transitions, and every bug that has been fixed (regression test first, then the fix).
- Name tests as a statement of behaviour: `rejects a checkout when stock is insufficient`.
- Arrange, act, assert — one behaviour per test. No logic (loops, conditionals) in tests.
- Tests are independent and repeatable: no shared mutable state, no reliance on order, real
  clocks or the network. Fake only what you do not own (third-party services, time, randomness).
- Do not mock the database for integration tests; use a disposable real one.
- A failing test is information. Never weaken, skip, or delete a test to get a green run
  without saying so and explaining why.
- Use the test runner the app already has. Do not introduce a second one.
