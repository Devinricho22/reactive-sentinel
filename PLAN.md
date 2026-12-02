# Reactive Sentinel — PLAN

**Event:** Reactive Omni Buildathon (DoraHacks), track **"Reactive Meets AI"**
**Deadline:** 6 Dec 2026 ±03:00 WIB
**Builder:** Devin Rico (@devinricho on DoraHacks, GitHub Devinricho22)

## Concept
An autonomous on-chain **guardian agent** for a vault. A Reactive Contract on Lasna
watches vault activity on Ethereum Sepolia in real time, scores every withdrawal with a
transparent rule-based risk model, and — when the score crosses the alert threshold —
fires a cross-chain callback to Sepolia that pauses the vault and records an alert.
No keeper, no server, no human in the loop: the "agent" lives entirely on-chain.

## Architecture
| Piece | Chain | Contract | Role |
|---|---|---|---|
| Origin | Ethereum Sepolia (11155111) | `SentinelVault` | Demo vault holding test ETH; emits `Activity(actor, amount, kind)` on deposit (0) / withdraw (1) |
| Agent | Reactive Lasna (5318007) | `SentinelReactive` | Subscribes to `Activity` via the legacy system contract `0x0000000000000000000000000000000000fffFfF`; scores events in `react()`; emits `Callback` when score >= threshold |
| Destination | Ethereum Sepolia (11155111) | `SentinelGuard` | Accepts callbacks only from the Sepolia callback proxy `0xc9f36411C9897e7F959D99ffca2a0Ba7ee0D7bDA` and only for our RVM id; pauses the vault + stores the alert |

## Risk model (on-chain, transparent)
For a withdrawal of `amount` from a vault with balance `balance` (balance read from the
event payload context — see contract notes):
- size score: share of vault drained (amount * 100 / (balance + amount))
- velocity score: repeated withdrawals by same actor inside a window add weight
- score >= 50 → callback (pause + alert). All parameters are public state variables.

## Funding path (testnet only, hub wallet 0x6884...DcaC5)
1. Sepolia ETH for hub via a no-account faucet (pk910 PoW faucet, scripted).
2. Send 0.05 Sepolia ETH to the Reactive faucet contract `0x9b9BB25f1A81078C544C829c5EB7822d747Cf434` (Sepolia) → test REACT credited on Lasna.
3. Deploy Sepolia contracts; deploy reactive contract on Lasna with REACT cover; verify subscription.
4. Drive the loop: deposit → small withdraw (no alert) → large withdraw (alert) → verify vault paused + alert recorded on Sepolia.

## Safety rails
- Every script asserts chain ID ∈ {11155111, 5318007} and refuses anything else.
- Only the hub wallet is used; the main wallet is never touched.
- Private key is read from `~/workspace/elysium-work/wallet.json` at runtime, never printed or committed.

## Fallback
If Sepolia ETH cannot be obtained: Hardhat local network, mocked system contract +
mocked callback proxy, full loop driven locally, complete transcript saved to
`demo/transcript.txt`; README/SUBMISSION state the status honestly.

## Deliverables
- [x] Contracts compile (solc via npm)
- [x] Fallback: local end-to-end simulation, 24/24 checks PASS, transcript saved (live deployment blocked at faucet funding gate — captcha)
- [x] Demo video `demo/reactive-sentinel-demo.mp4` (≤ 3 min)
- [x] Public GitHub repo `reactive-sentinel`
- [x] `SUBMISSION.md` with all DoraHacks fields (video link = PENDING-UPLOAD for parent)
