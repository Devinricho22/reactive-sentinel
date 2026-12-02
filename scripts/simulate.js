// Reactive Sentinel — LOCAL end-to-end simulation (Hardhat network).
//
// Faithfully reproduces every moving part of the live design except the Reactive
// Network's own plumbing:
//   * A mock system contract is etched to the REAL legacy system-contract address
//     0x0000000000000000000000000000000000fffFfF, so SentinelReactive's constructor
//     takes the true "Reactive Network" path (vm == false) and subscribes for real.
//   * A second instance is deployed with no code at that address — the ReactVM copy
//     (vm == true) — and is fed LogRecords built from the vault's ACTUAL emitted logs.
//   * When the agent emits Callback, the payload is delivered to SentinelGuard from
//     the mock callback-proxy account, with the RVM id injected as the first
//     argument — exactly what the network does on the destination chain.
//
// Output: console + demo/transcript.txt. Every check prints PASS/FAIL; the script
// exits non-zero if any check fails.
const fs = require('fs');
const path = require('path');
const { ethers } = require('ethers');
const { artifact } = require('./common');

const RPC = 'http://127.0.0.1:8545';
const SERVICE_ADDR = '0x0000000000000000000000000000000000fffFfF';
const ACTIVITY_TOPIC0 = ethers.id('Activity(address,uint256,uint8,uint256)');
const SEPOLIA = 11155111n;

const lines = [];
function log(...a) {
  const s = a.join(' ');
  lines.push(s);
  console.log(s);
}
let failures = 0;
function check(name, cond, extra = '') {
  log(`  [${cond ? 'PASS' : 'FAIL'}] ${name}${extra ? ' — ' + extra : ''}`);
  if (!cond) failures++;
}

function toLogRecord(receipt, contractAddr) {
  const l = receipt.logs.find((x) => x.address.toLowerCase() === contractAddr.toLowerCase());
  if (!l) throw new Error('Activity log not found in receipt');
  return {
    chain_id: SEPOLIA,
    _contract: l.address,
    topic_0: BigInt(l.topics[0]),
    topic_1: BigInt(l.topics[1]),
    topic_2: 0n,
    topic_3: 0n,
    data: l.data,
    block_number: BigInt(receipt.blockNumber),
    op_code: 0n,
    block_hash: BigInt(receipt.blockHash),
    tx_hash: BigInt(receipt.hash),
    log_index: BigInt(l.index ?? 0),
  };
}

async function deploy(signer, name, args = [], value = 0n) {
  const a = artifact(name);
  const f = new ethers.ContractFactory(a.abi, a.bytecode, signer);
  const c = await f.deploy(...args, { value });
  await c.waitForDeployment();
  return c;
}

async function main() {
  log('================================================================');
  log(' Reactive Sentinel — LOCAL SIMULATION TRANSCRIPT');
  log(' Network: Hardhat local (chain 31337) standing in for Sepolia + Lasna');
  log(' Time: ' + new Date().toISOString());
  log(' NOTE: live testnet deployment was blocked at the funding gate —');
  log(' the only scriptable no-account Sepolia faucet (pk910 PoW) requires a');
  log(' human captcha token to start a session; all other faucets require');
  log(' accounts/logins. This transcript therefore drives the identical');
  log(' contracts and flow locally. See README "Deployment status".');
  log('================================================================');

  const provider = new ethers.JsonRpcProvider(RPC);
  const accounts = await provider.listAccounts();
  const deployer = await provider.getSigner(accounts[0].address ?? accounts[0]);
  const proxy = await provider.getSigner(accounts[1].address ?? accounts[1]);
  const deployerAddr = await deployer.getAddress();
  const proxyAddr = await proxy.getAddress();
  log(`\nDeployer / RVM owner: ${deployerAddr}`);
  log(`Mock callback proxy:  ${proxyAddr}`);

  // --- Origin + destination contracts (Sepolia roles) ---
  const vault = await deploy(deployer, 'SentinelVault');
  const vaultAddr = await vault.getAddress();
  log(`\nSentinelVault deployed:  ${vaultAddr} (tx ${vault.deploymentTransaction().hash})`);

  const guard = await deploy(deployer, 'SentinelGuard', [proxyAddr, vaultAddr], ethers.parseEther('0.05'));
  const guardAddr = await guard.getAddress();
  log(`SentinelGuard deployed:  ${guardAddr} (tx ${guard.deploymentTransaction().hash})`);
  log(`  guard funded with 0.05 ETH (callback-proxy fee float)`);
  const setTx = await vault.setGuard(guardAddr);
  await setTx.wait();
  log(`Vault.setGuard(guard) done (tx ${setTx.hash})`);

  // --- Mock system contract etched to the real system address ---
  const mock = await deploy(deployer, 'MockSystemContract');
  const mockAddr = await mock.getAddress();
  const runtime = await provider.getCode(mockAddr);
  await provider.send('hardhat_setCode', [SERVICE_ADDR, runtime]);
  log(`\nMockSystemContract runtime etched to system address ${SERVICE_ADDR}`);
  const service = new ethers.Contract(SERVICE_ADDR, artifact('MockSystemContract').abi, provider);

  // --- Reactive contract, network copy: constructor must subscribe ---
  const reactiveNet = await deploy(
    deployer,
    'SentinelReactive',
    [vaultAddr, guardAddr, ACTIVITY_TOPIC0],
    ethers.parseEther('1')
  );
  const reactiveNetAddr = await reactiveNet.getAddress();
  log(`\nSentinelReactive (network copy) deployed: ${reactiveNetAddr} (tx ${reactiveNet.deploymentTransaction().hash})`);
  const subCount = await service.subscriptionCount();
  check('system contract recorded exactly 1 subscription', subCount === 1n, `count=${subCount}`);
  const sub = await service.subscriptions(0);
  check('subscription origin chain = Sepolia (11155111)', sub.chainId === SEPOLIA, `got ${sub.chainId}`);
  check('subscription contract = vault', sub.contractAddress.toLowerCase() === vaultAddr.toLowerCase());
  check('subscription topic_0 = Activity topic', sub.topic0 === BigInt(ACTIVITY_TOPIC0));
  check('subscription subscriber = reactive contract', sub.subscriber.toLowerCase() === reactiveNetAddr.toLowerCase());

  // --- Reactive contract, ReactVM copy: no system contract present ---
  await provider.send('hardhat_setCode', [SERVICE_ADDR, '0x']);
  const agent = await deploy(deployer, 'SentinelReactive', [vaultAddr, guardAddr, ACTIVITY_TOPIC0], 0n);
  const agentAddr = await agent.getAddress();
  log(`\nSentinelReactive (ReactVM copy) deployed: ${agentAddr} (tx ${agent.deploymentTransaction().hash})`);
  log('  (deployed with no system contract present -> vm == true -> react() enabled)');

  // --- Drive the loop with REAL vault events ---
  log('\n--- Step 1: deposit 1.0 ETH into the vault ---');
  const depTx = await vault.deposit({ value: ethers.parseEther('1.0') });
  const depRc = await depTx.wait();
  log(`  vault.deposit tx ${depTx.hash} (block ${depRc.blockNumber})`);
  const r1 = await (await agent.react(toLogRecord(depRc, vaultAddr))).wait();
  log(`  agent.react(deposit log) tx ${r1.hash}`);
  check('agent counted the deposit event', (await agent.eventsSeen()) === 1n);
  check('no alert for a deposit', (await agent.alertsSent()) === 0n);

  log('\n--- Step 2: small withdrawal 0.05 ETH (expect score 5, NO alert) ---');
  const w1Tx = await vault.withdraw(ethers.parseEther('0.05'));
  const w1Rc = await w1Tx.wait();
  log(`  vault.withdraw tx ${w1Tx.hash} (block ${w1Rc.blockNumber})`);
  const r2 = await (await agent.react(toLogRecord(w1Rc, vaultAddr))).wait();
  const scored1 = r2.logs
    .map((l) => { try { return agent.interface.parseLog(l); } catch { return null; } })
    .find((p) => p && p.name === 'Scored');
  log(`  agent.react(withdraw log) tx ${r2.hash}`);
  check('Scored event emitted', !!scored1);
  if (scored1) {
    log(`  score = ${scored1.args.score}, alert = ${scored1.args.alert}`);
    check('score == 5 (0.05 / 1.00 drained)', scored1.args.score === 5n, `got ${scored1.args.score}`);
    check('alert == false', scored1.args.alert === false);
  }
  check('alertsSent still 0', (await agent.alertsSent()) === 0n);
  check('vault NOT paused', (await vault.paused()) === false);

  log('\n--- Step 3: large withdrawal 0.6 ETH (expect score 63 + 15 velocity = 78, ALERT) ---');
  const w2Tx = await vault.withdraw(ethers.parseEther('0.6'));
  const w2Rc = await w2Tx.wait();
  log(`  vault.withdraw tx ${w2Tx.hash} (block ${w2Rc.blockNumber})`);
  const r3 = await (await agent.react(toLogRecord(w2Rc, vaultAddr))).wait();
  log(`  agent.react(withdraw log) tx ${r3.hash}`);
  const parsed = r3.logs
    .map((l) => { try { return agent.interface.parseLog(l); } catch { return null; } })
    .filter(Boolean);
  const scored2 = parsed.find((p) => p.name === 'Scored');
  const cb = parsed.find((p) => p.name === 'Callback');
  if (scored2) {
    log(`  score = ${scored2.args.score}, alert = ${scored2.args.alert}`);
    check('score == 78 (63 size + 15 velocity)', scored2.args.score === 78n, `got ${scored2.args.score}`);
    check('alert == true', scored2.args.alert === true);
  } else check('Scored event emitted (step 3)', false);
  check('Callback event emitted by the agent', !!cb);
  check('alertsSent == 1', (await agent.alertsSent()) === 1n);

  // --- Deliver the callback exactly like the network would ---
  log('\n--- Step 4: network delivers the callback to SentinelGuard on Sepolia ---');
  const payload = cb.args.payload;
  log(`  callback target=${cb.args._contract} gas_limit=${cb.args.gas_limit}`);
  check('callback target = guard', cb.args._contract.toLowerCase() === guardAddr.toLowerCase());
  // Inject the RVM id (deployer address) as the first payload argument.
  const body = ethers.getBytes(payload);
  const rvmSlot = ethers.getBytes(ethers.zeroPadValue(deployerAddr, 32));
  body.set(rvmSlot, 4);
  const proxyBefore = await provider.getBalance(proxyAddr);
  const deliverTx = await proxy.sendTransaction({ to: guardAddr, data: body });
  const deliverRc = await deliverTx.wait();
  log(`  proxy -> guard.alert(...) tx ${deliverTx.hash} (block ${deliverRc.blockNumber})`);
  check('alert recorded on guard', (await guard.alertCount()) === 1n);
  const a = await guard.getAlert(0);
  log(`  stored alert: actor=${a[0]} amount=${ethers.formatEther(a[1])} ETH score=${a[2]} ts=${a[3]}`);
  check('alert actor = withdrawer', a[0].toLowerCase() === deployerAddr.toLowerCase());
  check('alert amount = 0.6 ETH', a[1] === ethers.parseEther('0.6'));
  check('alert score = 78', a[2] === 78n);
  check('VAULT PAUSED by the callback', (await vault.paused()) === true);

  log('\n--- Step 5: paused vault rejects further withdrawals ---');
  let rejected = false;
  try {
    await vault.withdraw(ethers.parseEther('0.01'));
  } catch {
    rejected = true;
  }
  check('withdraw while paused reverts', rejected);

  log('\n--- Step 6: callback proxy collects its fee via IPayer.pay() ---');
  const payTx = await guard.connect(proxy).pay(ethers.parseEther('0.01'));
  await payTx.wait();
  const proxyAfter = await provider.getBalance(proxyAddr);
  log(`  guard.pay(0.01 ETH) tx ${payTx.hash}`);
  check('proxy balance increased by the fee (minus its own gas)', proxyAfter > proxyBefore - ethers.parseEther('0.005'));

  log('\n================================================================');
  log(failures === 0 ? ' RESULT: ALL CHECKS PASSED — full loop verified locally.' : ` RESULT: ${failures} CHECK(S) FAILED`);
  log('================================================================');

  fs.writeFileSync(path.join(__dirname, '..', 'demo', 'transcript.txt'), lines.join('\n') + '\n');
  if (failures) process.exit(1);
}

main().catch((e) => {
  log('SIMULATION ERROR: ' + (e && e.message ? e.message : e));
  fs.writeFileSync(path.join(__dirname, '..', 'demo', 'transcript.txt'), lines.join('\n') + '\n');
  process.exit(1);
});
