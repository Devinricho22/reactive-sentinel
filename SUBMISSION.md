# DoraHacks Submission — Reactive Omni Buildathon

**Project title:** Reactive Sentinel

**Tagline:** An autonomous on-chain guardian agent: a Reactive Contract that watches a Sepolia vault, scores every withdrawal with an on-chain risk model, and pauses the vault by cross-chain callback when a drain is detected.

**Track:** Reactive Meets AI

**Builder:** Devin Rico — DoraHacks @devinricho · GitHub @Devinricho22 · X @DevinRicho22

**GitHub repo:** https://github.com/Devinricho22/reactive-sentinel

**Demo video:** https://www.youtube.com/watch?v=-UIbSlIMmg8

## Description

Reactive Sentinel turns a Reactive Contract into a security agent for a vault.

1. **Origin (Ethereum Sepolia):** `SentinelVault` holds test ETH and emits an
   `Activity(actor, amount, kind, vaultBalance)` event on every deposit and withdrawal.
2. **Agent (Reactive Lasna):** `SentinelReactive`, built on the official reactive-lib,
   subscribes to those events through the legacy system contract
   (0x0000000000000000000000000000000000fffFfF). Inside `react()` it scores each
   withdrawal with a transparent rule-based risk model: size score = share of the
   vault drained, plus a velocity bonus for rapid repeat withdrawals by the same
   actor. At score ≥ 50 it emits a `Callback`.
3. **Destination (Ethereum Sepolia):** the network delivers `alert(...)` through the
   official Sepolia callback proxy (0xc9f36411C9897e7F959D99ffca2a0Ba7ee0D7bDA) to
   `SentinelGuard`, which — secured by `AbstractCallback`'s authorized-sender and
   RVM-id checks — pauses the vault and records the alert (actor, amount, score,
   timestamp) on-chain.

No servers, keepers, or humans in the loop: monitoring, decision, and response all
happen on-chain, and the scoring rules are public and auditable — an "AI agent"
whose brain is a verifiable scoring function rather than a black box.

## How Reactive Network is used

Event subscriptions via `ISubscriptionService` (legacy system contract), ReactVM
execution of `react(LogRecord)`, the `Callback` event mechanism for cross-chain
execution, `AbstractReactive` / `AbstractCallback` / `AbstractPayer` from the
official reactive-lib (subscription management, callback authorization by proxy +
RVM id, and the `IPayer.pay()` fee flow), and the documented Sepolia→Lasna testnet
REACT faucet contract for funding the agent's cover.

## Verification status (honest)

The complete loop is **verified end-to-end on a local network** — all 24 checks in
`demo/transcript.txt` pass: the constructor subscription is recorded by a mock
system contract etched to the real system-contract address; the agent scores real
vault logs exactly as designed (0.05 ETH withdrawal → score 5, no alert; 0.6 ETH
withdrawal → score 78, callback); the delivered callback pauses the vault and
stores the alert; a paused withdrawal reverts; the proxy collects its fee.

Live testnet deployment scripts are finished and chain-asserted, but the live
deployment itself is **pending faucet funding**: the build wallet holds 0 Sepolia
ETH, the one scriptable no-account faucet (pk910 PoW) gates session start behind a
human captcha, and all other faucets require accounts — which the build rules
forbid creating. Given Sepolia ETH, going live is three commands
(`deploy-sepolia.js` → `deploy-lasna.js faucet` + `deploy` → `drive-loop.js`).

## Deployed addresses / simulation status

- **Live testnets:** not yet deployed (funding gate above). No addresses are claimed.
- **Local simulation (Hardhat, chain 31337)** — from `demo/transcript.txt`:
  - SentinelVault: `0x5FbDB2315678afecb367f032d93F642f64180aa3`
  - SentinelGuard: `0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512`
  - SentinelReactive (network copy): `0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9`
  - SentinelReactive (ReactVM copy): `0x5FC8d32690cc91D4c39d9d3abcBD16989F875707`
  - Alert delivered tx: `0xc7055caa984a655b1131ea5c5bff7f013626fef3c4160531ddb646e173f4abce`
  - Stored alert: actor 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266, 0.6 ETH, score 78; vault paused = true

## Tech stack

Solidity 0.8.26 · reactive-lib (official) · ethers v6 + solc (compile/deploy scripts) ·
Hardhat (local simulation) · Node.js
