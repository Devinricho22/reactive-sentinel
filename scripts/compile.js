// Compile all contracts with solc (standard JSON, sources keyed by relative path
// so the vendored reactive-lib relative imports resolve naturally).
const fs = require('fs');
const path = require('path');
const solc = require('solc');

const ROOT = path.join(__dirname, '..');

function collect(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) collect(p, out);
    else if (e.name.endsWith('.sol')) out.push(p);
  }
  return out;
}

function main() {
  const files = [...collect(path.join(ROOT, 'contracts')), ...collect(path.join(ROOT, 'lib'))];
  const sources = {};
  for (const f of files) {
    sources[path.relative(ROOT, f)] = { content: fs.readFileSync(f, 'utf8') };
  }
  const input = {
    language: 'Solidity',
    sources,
    settings: {
      optimizer: { enabled: true, runs: 200 },
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
    },
  };
  const out = JSON.parse(solc.compile(JSON.stringify(input)));
  const errors = (out.errors || []).filter((e) => e.severity === 'error');
  if (errors.length) {
    for (const e of errors) console.error(e.formattedMessage);
    process.exit(1);
  }
  for (const e of out.errors || []) {
    if (e.severity === 'warning') console.warn('WARN:', e.message.slice(0, 160));
  }
  fs.mkdirSync(path.join(ROOT, 'artifacts'), { recursive: true });
  const wanted = ['SentinelVault', 'SentinelGuard', 'SentinelReactive', 'MockSystemContract'];
  for (const src of Object.values(out.contracts)) {
    for (const [name, c] of Object.entries(src)) {
      if (wanted.includes(name)) {
        fs.writeFileSync(
          path.join(ROOT, 'artifacts', `${name}.json`),
          JSON.stringify({ abi: c.abi, bytecode: '0x' + c.evm.bytecode.object }, null, 2)
        );
        console.log('compiled', name, 'bytecode bytes:', c.evm.bytecode.object.length / 2);
      }
    }
  }
}

main();
