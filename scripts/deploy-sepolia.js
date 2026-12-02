// LIVE PATH — deploy SentinelVault + SentinelGuard to Ethereum Sepolia.
// Requires: hub funded with Sepolia ETH (see README "Deployment status").
// The script asserts chain id 11155111 before sending anything.
const { ethers } = require('ethers');
const { getWallet, artifact, saveDeployment, loadDeployment } = require('./common');

const SEPOLIA_CALLBACK_PROXY = '0xc9f36411C9897e7F959D99ffca2a0Ba7ee0D7bDA'; // docs: Origins & Destinations
const GUARD_FEE_FLOAT = ethers.parseEther('0.02');

async function deploy(wallet, name, args = [], value = 0n) {
  const a = artifact(name);
  const f = new ethers.ContractFactory(a.abi, a.bytecode, wallet);
  const c = await f.deploy(...args, { value });
  await c.waitForDeployment();
  console.log(`${name}: ${await c.getAddress()}  tx ${c.deploymentTransaction().hash}`);
  return c;
}

async function main() {
  const { wallet, chainId } = await getWallet('sepolia');
  console.log(`chain ${chainId}, deployer ${wallet.address}`);
  const bal = await wallet.provider.getBalance(wallet.address);
  console.log(`hub Sepolia balance: ${ethers.formatEther(bal)} ETH`);
  if (bal < ethers.parseEther('0.03')) throw new Error('insufficient Sepolia ETH (need >= 0.03)');

  const vault = await deploy(wallet, 'SentinelVault');
  const guard = await deploy(wallet, 'SentinelGuard', [SEPOLIA_CALLBACK_PROXY, await vault.getAddress()], GUARD_FEE_FLOAT);
  const tx = await vault.setGuard(await guard.getAddress());
  await tx.wait();
  console.log(`vault.setGuard(guard) tx ${tx.hash}`);

  let dep = {};
  try { dep = loadDeployment(); } catch {}
  dep.sepolia = {
    chainId,
    vault: await vault.getAddress(),
    guard: await guard.getAddress(),
    callbackProxy: SEPOLIA_CALLBACK_PROXY,
    vaultTx: vault.deploymentTransaction().hash,
    guardTx: guard.deploymentTransaction().hash,
  };
  console.log('saved ->', saveDeployment(dep));
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
