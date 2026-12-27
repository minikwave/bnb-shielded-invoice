// Shielded Invoice Settlement — shared constants.
// BNB Privacy Hackathon: Shielded Labs x NoirWallet track (core) + alpha stubs
// (Hinkal, Flap, Four.meme). Keep this file free of secrets.

export const APP = Object.freeze({
  name: 'Shielded Invoice Settlement',
  shortName: 'shielded-invoice',
  version: '0.1.0',
  invoiceVersion: 'sis-invoice/v1',
  receiptVersion: 'sis-receipt/v1',
});

export const ZCASH = Object.freeze({
  network: 'mainnet',
  chainId: 'zcash:mainnet',
  currency: 'ZEC',
  decimals: 8,
  memoMaxBytes: 512,
  // Memo prefix written into the encrypted shielded memo: "SIS1:" + 16-byte tag.
  memoTagPrefix: 'SIS1:',
  memoTagBytes: 16,
  // 64 hex chars (no 0x) — Zcash txids are 32-byte hashes in display byte order.
  txidPattern: /^[0-9a-fA-F]{64}$/,
});

export const BNB = Object.freeze({
  mainnetChainId: 56,
  testnetChainId: 97,
  mainnetRpc: 'https://bsc-dataseed.bnbchain.org',
  testnetRpc: 'https://bsc-testnet-rpc.publicnode.com',
  explorerMainnet: 'https://bscscan.com',
  explorerTestnet: 'https://testnet.bscscan.com',
});

// Flap Pool Launch protocol (docs.flap.sh deployed-contract-addresses, fetched 2026-12-26).
// Pool Launch Portal has the SAME address on BNB Chain and BNB Chain Testnet.
export const FLAP = Object.freeze({
  poolLaunchPortal: '0x000042108465206185A077Edc3F3fd2b49060000',
  allocationStrategy: '0x000051353ef814E4779B692cb2Bb3A6Cb3710000',
  tokenDockRouter: '0x000048E888aBf09f690a952E1b386b2D031a0000',
  openTokenDock: '0x0000E34C74b9eC7b52F35528249Aa9C4AdE00000',
  verifiedTokenDock: '0x00004B06D90Df7a39491264744BF187D90Df0000',
  taxTokenHelperMainnet: '0x53841c73217735F37BC1775538b03b23feFD8346',
  taxTokenHelperTestnet: '0xD64441e5FcD02D342B8cf6eBA10Ef6E40d0dA90f',
  directTaxTokenImpl: '0x7777c57ff7dc441c1715b2e36fa581c48B782222',
  testnetChainId: 97,
  mainnetChainId: 56,
  testnetPreviewUrlTemplate: 'https://flap.sh/create/launcher?chain=bnb-testnet&factory={factory}',
  docsUrl: 'https://docs.flap.sh/en/flap/v2/developers/pool-launch/build-on-pool-launch',
  exampleRepo: 'https://github.com/flap-sh/FlapPoolLaunchVaultExample',
  // Mainnet beta: a LauncherFactory must be audited & enabled on the Portal by Flap.
  mainnetRequiresFlapEnablement: true,
});

// Hinkal private transactions on BNB Chain (hinkal.io/docs, fetched 2026-12-26).
// BNB Chain (56) is mainnet-live. There is no BNB testnet: the only testnets are
// Arc Testnet (5042002) and Tron Nile (3448148188).
export const HINKAL = Object.freeze({
  apiBase: 'https://api.hinkal.io',
  sdkPackage: '@hinkal/common',
  sdkVersionChecked: '0.4.2',
  mainnetChainId: 56,
  supportedTestnets: Object.freeze([5042002, 3448148188]),
  // Pre-approval gate defaults: tiny real-money probe only.
  amountFloorUsd: 1,
  amountCapUsd: 5,
  // Hard switch: this scaffold never moves real funds. Execution is disabled by design.
  realFundsAllowed: false,
  flows: Object.freeze([
    'public-to-private',
    'private-to-private',
    'private-to-public',
    'public-to-public-private-routing',
  ]),
  docs: Object.freeze({
    comparison: 'https://hinkal.io/docs/choose-your-integration-comparison',
    sdk: 'https://hinkal.io/docs/hinkal-sdk-hinkal-sdk',
    api: 'https://hinkal.io/docs/hinkal-api-api-reference',
    waas: 'https://hinkal.io/docs/hinkal-waas-quick-start',
    mcp: 'https://hinkal.io/docs/hinkal-mcp-overview',
    supportedChains: 'https://hinkal.io/docs/ecosystem-supported-chains',
  }),
});

// Four.meme / OpenFour: simulation-only stub (no mainnet deployment, no token purchase).
export const FOURMEME = Object.freeze({
  mode: 'SIMULATION_ONLY',
  openFourDocsRepo: 'https://github.com/four-meme-community/openfour-docs',
  openFourSite: 'https://openfour.dev',
  fourMemeSite: 'https://four.meme',
});

// Placeholder for the BNB Chain anchor contract (contracts/ShieldedInvoiceAnchor.sol).
// NOT deployed (no funds, no key). anchor payloads are built locally only.
export const ANCHOR = Object.freeze({
  contractSource: 'contracts/ShieldedInvoiceAnchor.sol',
  placeholderAddress: null,
  targetChainId: 97,
  functionName: 'anchor',
});
