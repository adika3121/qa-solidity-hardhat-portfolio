# QA Solidity Testing Portfolio

[![Hardhat QA](https://github.com/adika3121/qa-solidity-hardhat-portfolio/actions/workflows/test.yml/badge.svg)](https://github.com/adika3121/qa-solidity-hardhat-portfolio/actions/workflows/test.yml)

Hardhat project showcasing QA automation for a Solidity smart contract. The target is the public `SimpleAuction` practice contract from Solidity by Example, selected because it covers event-driven behavior, custom errors, ETH transfers, refund accounting, and time-based state transitions.

Reference contract: https://docs.solidity.org/en/latest/solidity-by-example.html#simple-open-auction

## Why This Repo Exists

This is built as a GitHub portfolio sample for QA roles that need Solidity literacy plus automation discipline. It demonstrates:

- Test planning before automation.
- Requirement-to-test traceability.
- Positive, negative, boundary, and state-transition coverage.
- Event and custom error assertions.
- ETH balance assertions with Hardhat network helpers.
- A clean TypeScript Hardhat setup that can be extended into CI.

## Test Scenario

An auction is deployed with a beneficiary and a deadline. Users submit ETH bids. The highest valid bid wins, overbid users withdraw their pending returns, and the auction transfers the winning bid to the beneficiary after the deadline. The suite verifies that invalid bids, early finalization, late bids, and duplicate finalization are rejected.

See the detailed plan in [docs/test-plan.md](docs/test-plan.md).

## Tech Stack

- Solidity `0.8.28`
- Hardhat
- TypeScript
- Ethers
- Chai matchers
- Hardhat network helpers
- Solidity coverage

## Getting Started

```bash
npm install
npm run compile
npm test
```

Optional coverage:

```bash
npm run test:coverage
```

## Useful Commands

```bash
npm run compile
npm test
npm run test:coverage
npm run test:gas
```

## Portfolio Talking Points

- I used a public practice contract so reviewers can focus on my QA strategy rather than learning a custom domain.
- I separated the QA plan from the tests to show traceability and intent.
- I covered observable behavior through events, state, custom errors, and balance changes.
- I used deterministic time manipulation instead of brittle sleeps.
- I documented risk areas and next steps, mirroring how I would report QA gaps in a real project.
