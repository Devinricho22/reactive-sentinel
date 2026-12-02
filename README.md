# Reactive Sentinel — an autonomous on-chain guardian agent

**Reactive Omni Buildathon · Track: "Reactive Meets AI"**
Built by Devin Rico ([@devinricho](https://dorahacks.io/builder/devinricho) · GitHub [Devinricho22](https://github.com/Devinricho22))

## What it is

A vault that watches itself. **Reactive Sentinel** is a Reactive Contract on the
Reactive Network (Lasna testnet) that subscribes to every deposit and withdrawal of a
demo vault on Ethereum Sepolia, scores each withdrawal with a transparent, rule-based
**risk model executed on-chain inside `react()`**, and — the moment a withdrawal looks
like a drain — fires a cross-chain callback to Sepolia that **pauses the vault and
records an alert**. No keeper bot, no server, no human in the loop: the agent is a
smart contract, and its "AI" is an auditable scoring function anyone can read.

```
 Ethereum Sepolia                          Reactive Lasna                     Ethereum Sepolia
┌────────────────┐   Activity event   ┌───────────────────┐    Callback    ┌────────────────┐
│ SentinelVault  │ ─────────────────▶ │ SentinelReactive  │ ─────────────▶ │ SentinelGuard  │
│ (holds ETH,    │                    │ react(): risk     │  alert(...)    │ pauses vault,  │
│  emits logs)   │                    │ score 0–100       │                │ stores alert   │
└────────────────┘                    └───────────────────┘                └────────────────┘
```

## The risk model (the "agent brain")

Every input comes from the log record itself — reactive contracts cannot read origin-chain
state, so the vault's `Activity` event carries the post-operation vault balance:

- **Size score** — share of the vault this withdrawal drains:
  `amount * 100 / (vaultBalanceAfter + amount)` (0–100)
- **Velocity bonus** — `+15` if the same actor already withdrew within the previous
  50 origin blocks (rapid-fire draining)
- **Decision** — `score >= threshold` (default **50**) → callback. Deposits are
  observed and counted, never alerted.

Worked example from the verified run below: a 0.05 ETH withdrawal from a 1.0 ETH vault
scores **5** (ignored); minutes later a 0.6 ETH withdrawal scores **63 + 15 = 78** →
alert, vault paused, further withdrawals revert.

## How Reactive Network is used

- Built on the **official reactive-lib** (vendored under `lib/reactive-lib/`):
  `AbstractReactive` for the agent, `AbstractCallback` for the destination contract.
- The agent subscribes in its constructor through the **legacy system contract**
  `0x0000000000000000000000000000000000fffFfF` to
  `Activity(address,uint256,uint8,uint256)` on Sepolia (chain 11155111), topics 1–3 ignored.
- On alert it emits the `Callback` event; the network delivers `alert(address,address,uint256,uint256)`
  to `SentinelGuard` through the official **Sepolia callback proxy**
  `0xc9f36411C9897e7F959D99ffca2a0Ba7ee0D7bDA`, injecting the RVM id as the first
  argument. The guard accepts the call only from that proxy (`authorizedSenderOnly`)
  and only for its RVM id (`rvmIdOnly`), then pauses the vault and stores the alert.
  The proxy collects its delivery fee from the guard's balance via `IPayer.pay()`.

## Deployment status — read this first (honesty note)

**The full loop is implemented and verified end-to-end on a local network; the live
testnet deployment is written, scripted, and pending only faucet funding.**

What happened: the hub wallet used for this build holds 0 Sepolia ETH and 0 Lasna REACT.
The only scriptable, no-account Sepolia faucet — the pk910 PoW faucet — now requires a
**human captcha token** to start a mining session (`captcha.requiredForStart = true` in
its live config), and every other Sepolia faucet requires an account/login, a browser
wallet connection, or a mainnet balance. Per the build rules (no faucet accounts, no
credentials), the on-chain path stops there. Everything else is done:

- ✅ All three contracts compile (solc 0.8.26) and follow the official docs flow.
- ✅ **Local end-to-end simulation — all 24 checks PASS** (`demo/transcript.txt`):
  a mock system contract etched to the *real* system-contract address proves the
  constructor subscription (origin chain, vault, topic, subscriber all asserted);
  a ReactVM copy of the agent is fed the vault's **actual emitted logs**; scores come
  out exactly as designed (5 → no alert; 78 → `Callback`); the callback is delivered
  from a mock proxy account with the RVM id injected, the alert is stored, the vault
  pauses, a paused withdrawal reverts, and the proxy collects its fee via `pay()`.
- ✅ Live deploy scripts are ready and chain-asserted (`scripts/deploy-sepolia.js`,
  `scripts/deploy-lasna.js`, `scripts/drive-loop.js`): deploy vault + guard, swap
  0.05 Sepolia ETH → 5 REACT via the documented faucet contract
  `0x9b9BB25f1A81078C544C829c5EB7822d747Cf434`, deploy the agent with REACT cover,
  drive the loop, poll for the alert. The moment the wallet holds Sepolia ETH,
  going live is three commands.

## Reproduce the verified run

```bash
npm install
node scripts/compile.js          # compiles contracts/ + lib/ with solc
npx hardhat node                 # terminal 1 (local chain 31337)
node scripts/simulate.js         # terminal 2 — writes demo/transcript.txt
```

## Contracts

| Contract | Role |
|---|---|
| `contracts/SentinelVault.sol` | Sepolia demo vault; emits `Activity(actor, amount, kind, vaultBalance)`; pausable by the guard only |
| `contracts/SentinelReactive.sol` | The agent (Lasna): subscription, risk scoring in `react()`, `Callback` emission, public counters (`eventsSeen`, `alertsSent`) |
| `contracts/SentinelGuard.sol` | Sepolia destination: `AbstractCallback`-secured `alert()` → pause + alert record |
| `contracts/mocks/MockSystemContract.sol` | Local-simulation stand-in for the system contract (never deployed live) |

## Demo

`demo/reactive-sentinel-demo.mp4` (≤ 3 min) walks through the architecture and the
verified simulation run — every address, hash, and score shown is taken from
`demo/transcript.txt`.

## Safety

All live scripts assert chain ID ∈ {11155111, 5318007} and refuse anything else; the
deployer key is loaded at runtime from a local wallet file and never logged or committed.
