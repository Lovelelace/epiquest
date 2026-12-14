# 05 — Tests

## Principles

- **TEST-01** — All business logic code (pure packages) MUST be covered by unit tests.
- **TEST-02** — Every bug fix MUST add a test that fails without the fix.
- **TEST-03** — All tests run with **a single command** at the root (`pnpm test`). Running a single test or a single package is documented in the README.
- **TEST-04** — Tests are deterministic: same result on every run. Randomness and the clock are injected (see `ARCH-10`) and fixed in tests.
- **TEST-05** — A flaky test (one that sometimes fails) is fixed or deleted the same day. CI is not rerun "until it passes".

## What to test, and where

| Level       | What                                                      | Where                         |
| ----------- | --------------------------------------------------------- | ----------------------------- |
| Unit        | Pure functions: calculations, rules, validations, parsers | Next to the code, `*.test.ts` |
| Integration | API routes and real-time events with a real test database | `apps/server/test/`           |
| Component   | Behavior and accessibility of interface components        | Next to the component         |
| End-to-end  | Complete critical flows                                   | `e2e/`                        |

- **TEST-06** — Each server route or event SHOULD have at least one integration test for the nominal case and one for each permission denial.
- **TEST-07** — All filtering of hidden information MUST have tests proving that the hidden data is **not** present in what is sent (see `SEC-08`).
- **TEST-08** — Interface components are tested with an automatic accessibility check (axe).

## Writing tests

- **TEST-09** — A test checks a single behavior, and its name describes it as a sentence: `it("applies half damage when the saving throw succeeds")`.
- **TEST-10** — Test observable behavior, not internal implementation.
- **TEST-11** — Reference cases (values computed by hand and checked) are stored in data files (fixtures), reviewed by the other member.
- **TEST-12** — Random code is tested in two ways: with a fixed source of randomness (exact result) and with a statistical distribution test over a large number of draws.

## Coverage and CI

- **TEST-13** — Coverage of business logic packages SHOULD stay above 80%. Coverage is an indicator, not a goal: a test without a useful assertion does not count.
- **TEST-14** — CI runs the server, web, packages and mobile tests on every PR. A red PR is not merged.
