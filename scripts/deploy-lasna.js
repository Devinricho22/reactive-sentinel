// LIVE PATH — deploy SentinelReactive to Reactive Lasna and fund the REACT faucet swap.
// Step A (mode=faucet): send 0.05 Sepolia ETH to the Reactive faucet contract on
//   Sepolia; test REACT is credited to the same address on Lasna (rate 100:1,
//   docs "Get Testnet REACT"; never send more than 5 ETH — excess is lost).
// Step B (mode=deploy): deploy the reactive contract on Lasna with REACT cover;
//   its constructor subscribes to the vault's Activity events on Sepolia.
// Requires deployments.json from deploy-sepolia.js. All chain ids asserted.
const { ethers } = require('ethers');
const { getWallet, artifact, loadDeployment, saveDeployment } = require('./common');

const REACT_FAUCET_SEPOLIA = '0x9b9BB25f1A81078C544C829c5EB7822d747Cf434';
const ACTIVITY_TOPIC0 = ethers.id('Activity(address,uint256,uint8,uint256)');
const FAUCET_SEND = ethers.parseEther('0.05'); // -> 5 REACT
const REACT_COVER = ethers.parseEther('4'); // deployed with the contract

async function main() {
  const mode = process.argv[2];
  const dep = loadDeployment();
  if (!dep.sepolia) throw new Error('run deploy-sepolia.js first');

  if (mode === 'faucet') {
    const { wallet, chainId } = await getWallet('sepolia');
    console.log(`chain ${chainId}; sending ${ethers.formatEther(FAUCET_SEND)} ETH -> REACT faucet ${REACT_FAUCET_SEPOLIA}`);
    const tx = await wallet.sendTransaction({ to: REACT_FAUCET_SEPOLIA, value: FAUCET_SEND });
    await tx.wait();
    console.log(`faucet tx ${tx.hash} — REACT should arrive on Lasna within a few minutes`);
    return;
  }

  if (mode === 'deploy') {
    const { wallet, provider, chainId } = await getWallet('lasna');
    const bal = await provider.getBalance(wallet.address);
    console.log(`chain ${chainId}, deployer ${wallet.address}, Lasna balance ${ethers.formatEther(bal)} REACT`);
    if (bal < REACT_COVER) throw new Error('insufficient REACT for cover — run faucet mode first and wait');
    const a = artifact('SentinelReactive');
    const f = new ethers.ContractFactory(a.abi, a.bytecode, wallet);
    const c = await f.deploy(dep.sepolia.vault, dep.sepolia.guard, ACTIVITY_TOPIC0, { value: REACT_COVER });
    await c.waitForDeployment();
    console.log(`SentinelReactive: ${await c.getAddress()}  tx ${c.deploymentTransaction().hash}`);
    dep.lasna = { chainId, reactive: await c.getAddress(), reactiveTx: c.deploymentTransaction().hash, topic0: ACTIVITY_TOPIC0 };
    console.log('saved ->', saveDeployment(dep));
    return;
  }

  console.error('usage: node scripts/deploy-lasna.js [faucet|deploy]');
  process.exit(1);
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
