// LIVE PATH — drive the loop on Sepolia and watch the agent react.
// Deposit 0.1 ETH, withdraw 0.005 (score ~5, no alert), withdraw 0.06
// (score ~63 + 15 velocity = ~78 -> alert). Then poll SentinelGuard until the
// callback lands (alert recorded + vault paused). Requires deploy-sepolia.js
// and deploy-lasna.js to have run, and the reactive contract to be live.
const { ethers } = require('ethers');
const { getWallet, artifact, loadDeployment } = require('./common');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const dep = loadDeployment();
  if (!dep.sepolia || !dep.lasna) throw new Error('deployments incomplete');
  const { wallet } = await getWallet('sepolia');
  const vault = new ethers.Contract(dep.sepolia.vault, artifact('SentinelVault').abi, wallet);
  const guard = new ethers.Contract(dep.sepolia.guard, artifact('SentinelGuard').abi, wallet);

  console.log('deposit 0.1 ETH');
  await (await vault.deposit({ value: ethers.parseEther('0.1') })).wait();
  console.log('withdraw 0.005 ETH (expect no alert)');
  await (await vault.withdraw(ethers.parseEther('0.005'))).wait();
  await sleep(5000);
  console.log('alerts so far:', (await guard.alertCount()).toString(), '| paused:', await vault.paused());
  console.log('withdraw 0.06 ETH (expect ALERT)');
  await (await vault.withdraw(ethers.parseEther('0.06'))).wait();

  for (let i = 0; i < 40; i++) {
    await sleep(15000);
    const n = await guard.alertCount();
    const paused = await vault.paused();
    console.log(`poll ${i}: alerts=${n} paused=${paused}`);
    if (n >= 1n && paused) {
      const a = await guard.getAlert(0);
      console.log(`ALERT LANDED: actor=${a[0]} amount=${ethers.formatEther(a[1])} ETH score=${a[2]}`);
      return;
    }
  }
  throw new Error('callback did not land within polling window');
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
