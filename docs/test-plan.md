# QA Test Plan: SimpleAuction

## Public Contract Reference

This suite uses the `SimpleAuction` example from Solidity by Example as the practice target:
https://docs.solidity.org/en/latest/solidity-by-example.html#simple-open-auction

The local contract keeps the same core behavior and adds one public `pendingReturns` getter plus a `Withdrawal` event to make automation assertions more transparent.

## Scenario

An auction owner deploys an open auction with a beneficiary and a bidding deadline. Bidders compete by sending ETH. The highest valid bid becomes the leader, the previous leader can withdraw their pending return, and after the deadline the winning bid is transferred to the beneficiary. The auction can only be ended once.

## QA Objectives

- Validate happy-path auction lifecycle from deploy to final settlement.
- Validate negative paths with custom errors and unchanged state.
- Validate event emission for externally observable behavior.
- Validate ETH balance movement for bids, refunds, and beneficiary payout.
- Validate time-dependent boundaries using deterministic Hardhat helpers.

## Requirement Traceability

| ID | Requirement | Automated coverage |
| --- | --- | --- |
| AUC-001 | Deployment stores beneficiary and future end time | `deployment` suite |
| AUC-002 | First valid bid updates highest bidder and amount | `accepts the first valid bid` |
| AUC-003 | Zero, equal, and lower bids revert | `rejects a zero bid`; `rejects equal and lower bids` |
| AUC-004 | Overbid transfers previous bid to pending returns | `moves the previous highest bid` |
| AUC-005 | Overbid bidder can withdraw exactly their refund | `lets an overbid bidder withdraw` |
| AUC-006 | Bids after deadline revert | `rejects bids after the auction deadline` |
| AUC-007 | Auction cannot end before deadline | `rejects ending before the deadline` |
| AUC-008 | End transfers winning bid to beneficiary and emits result | `ends once, emits the result` |
| AUC-009 | Auction cannot be ended twice | `rejects duplicate end calls` |

## Risk Areas

- Time boundary: `block.timestamp == auctionEndTime` is still accepted by `auctionEnd`, while bids fail only after `auctionEndTime`.
- Pull-payment refund flow: previous winners must withdraw; refunds are not pushed automatically.
- External transfer behavior: `auctionEnd` uses `transfer`, which can revert if the beneficiary cannot receive ETH.

## Recommended Next Tests

- Add a malicious beneficiary fixture that rejects ETH to document settlement failure behavior.
- Add fuzz/property checks for random bid sequences where `highestBid` is always monotonic.
- Add static analysis with Slither in CI once Python tooling is available.
