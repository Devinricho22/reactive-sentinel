// Shared helpers for all Reactive Sentinel scripts.
// SAFETY: testnet only. Every provider built here asserts its chain id.
// The hub private key is loaded at runtime from the elysium wallet file and
// is never printed, logged, or written anywhere.
const fs = require('fs');
const path = require('path');
const { ethers } = require('ethers');

const WALLET_FILE = '/home/hatch/workspace/elysium-work/wallet.json';
const HUB = '0x688485685188d6A2982E52582D15eF1E7C0DcaC5';
const MAIN_WALLET = '0x7859230cb1440ebf362c2a9fe57831a777468f66'; // never touch

const CHAINS = {
  sepolia: { id: 11155111, rpc: 'https://ethereum-sepolia-rpc.publicnode.com' },
  lasna: { id: 5318007, rpc: 'https://lasna-rpc.rnk.dev/' },
};

function loadWallet(provider) {
  const raw = JSON.parse(fs.readFileSync(WALLET_FILE, 'utf8'));
  const w = new ethers.Wallet(raw.private_key, provider);
  if (w.address.toLowerCase() !== HUB.toLowerCase()) {
    throw new Error(`wallet mismatch: got ${w.address}, expected hub ${HUB}`);
  }
  return w;
}

async function getWallet(chainName) {
  const cfg = CHAINS[chainName];
  if (!cfg) throw new Error('unknown chain ' + chainName);
  const provider = new ethers.JsonRpcProvider(cfg.rpc, cfg.id);
  const net = await provider.getNetwork();
  const cid = Number(net.chainId);
  if (cid !== cfg.id) {
    throw new Error(`CHAIN ASSERT FAILED: ${chainName} expected ${cfg.id}, RPC reports ${cid}`);
  }
  if (![11155111, 5318007].includes(cid)) {
    throw new Error(`REFUSING non-testnet chain id ${cid}`);
  }
  return { wallet: loadWallet(provider), provider, chainId: cid };
}

function artifact(name) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'artifacts', `${name}.json`), 'utf8'));
}

function saveDeployment(data) {
  const p = path.join(__dirname, '..', 'deployments.json');
  fs.writeFileSync(p, JSON.stringify(data, null, 2));
  return p;
}

function loadDeployment() {
  const p = path.join(__dirname, '..', 'deployments.json');
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

module.exports = { getWallet, artifact, saveDeployment, loadDeployment, HUB, MAIN_WALLET, CHAINS };
