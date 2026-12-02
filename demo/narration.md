# Reactive Sentinel — demo narration (Aria, avocado_v2:MAI_01)
1. Reactive Sentinel is an autonomous guardian agent for a vault — built for the Reactive Omni Buildathon, Reactive Meets AI track.
2. When a vault gets drained, it happens in a handful of blocks. Human monitoring is too slow, and keeper bots are just centralized servers that can go down. Sentinel puts the watcher, the decision, and the response entirely on-chain.
3. A demo vault on Ethereum Sepolia emits an Activity event for every deposit and withdrawal. A Reactive Contract on Lasna subscribes to those events through the Reactive system contract. And a guard contract, back on Sepolia, receives its commands.
4. Inside react, the agent scores every withdrawal: the share of the vault being drained, plus a velocity bonus when the same actor withdraws again within fifty blocks. At a score of fifty or more, it fires a cross-chain callback.
5. In our verified run, a small withdrawal of zero point zero five ether scored just five, and was ignored. The subscription itself was confirmed first: Sepolia origin, our vault, the exact event topic.
6. Then a zero point six ether withdrawal scored seventy-eight. The agent emitted its callback, the guard recorded the alert, and the vault paused itself. Every further withdrawal reverted. All twenty-four checks in the run passed.
7. The full loop is verified end-to-end locally. The live testnet deployment scripts are finished, and ready to run the moment faucet funding lands. Reactive Sentinel: the vault that watches itself. Code and the full transcript are in the repository.
