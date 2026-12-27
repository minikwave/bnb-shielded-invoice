// "Meaningful connection to BNB Chain": anchor the receipt hash on BNB Chain.
//
// This module only BUILDS the anchor payload (ABI calldata) and the pending
// anchor record. It never sends a transaction — contracts/ShieldedInvoiceAnchor.sol
// is not deployed (no key, no funds). Deploying it on BNB Chain testnet (97) and
// sending anchor(receiptHash, invoiceCommitment) is the next E2E step.
import { encodeFunctionData, decodeFunctionData, keccak256 } from 'viem';
import { ANCHOR } from './config.mjs';
import { attachAnchor } from './receipt.mjs';

export const ANCHOR_ABI = Object.freeze([
  {
    type: 'function',
    name: 'anchor',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'receiptHash', type: 'bytes32' },
      { name: 'invoiceCommitment', type: 'bytes32' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'anchoredAt',
    stateMutability: 'view',
    inputs: [{ name: 'receiptHash', type: 'bytes32' }],
    outputs: [{ name: '', type: 'uint64' }],
  },
  {
    type: 'event',
    name: 'ReceiptAnchored',
    inputs: [
      { indexed: true, name: 'receiptHash', type: 'bytes32' },
      { indexed: true, name: 'invoiceCommitment', type: 'bytes32' },
      { indexed: true, name: 'anchorer', type: 'address' },
      { indexed: false, name: 'anchoredAt', type: 'uint64' },
    ],
  },
]);

export function buildAnchorCalldata({ receiptHash, criteriaHash }) {
  if (!/^0x[0-9a-fA-F]{64}$/.test(receiptHash ?? '')) throw new Error('invalid receiptHash');
  if (!/^0x[0-9a-fA-F]{64}$/.test(criteriaHash ?? '')) throw new Error('invalid criteriaHash');
  return encodeFunctionData({
    abi: ANCHOR_ABI,
    functionName: 'anchor',
    args: [receiptHash, criteriaHash],
  });
}

export function decodeAnchorCalldata(data) {
  const decoded = decodeFunctionData({ abi: ANCHOR_ABI, data });
  if (decoded.functionName !== 'anchor') throw new Error('not an anchor() calldata');
  return { receiptHash: decoded.args[0], criteriaHash: decoded.args[1] };
}

/**
 * Build the pending anchor record for a receipt (matches the ReceiptSchema
 * bnbAnchor shape). `contract` stays null until a testnet deployment exists.
 */
export function createAnchorRecord(receipt, { chainId = ANCHOR.targetChainId, contract = ANCHOR.placeholderAddress } = {}) {
  const calldata = buildAnchorCalldata({
    receiptHash: receipt.receiptHash,
    criteriaHash: receipt.invoice.criteriaHash,
  });
  return {
    status: 'PENDING_ANCHOR',
    chainId,
    contract: contract ?? null,
    functionName: ANCHOR.functionName,
    receiptHash: receipt.receiptHash,
    criteriaHash: receipt.invoice.criteriaHash,
    calldataHash: keccak256(calldata),
    txHash: null,
    blockNumber: null,
    anchoredAt: null,
  };
}

export function attachAnchorRecord(receipt, options) {
  return attachAnchor(receipt, createAnchorRecord(receipt, options));
}

/** Build the record once a real BNB Chain testnet anchor tx is confirmed (used after approval). */
export function createAnchoredRecord(receipt, { chainId, contract, txHash, blockNumber, anchoredAt }) {
  const calldata = buildAnchorCalldata({
    receiptHash: receipt.receiptHash,
    criteriaHash: receipt.invoice.criteriaHash,
  });
  return {
    status: 'ANCHORED',
    chainId,
    contract,
    functionName: ANCHOR.functionName,
    receiptHash: receipt.receiptHash,
    criteriaHash: receipt.invoice.criteriaHash,
    calldataHash: keccak256(calldata),
    txHash,
    blockNumber,
    anchoredAt: new Date(anchoredAt).toISOString(),
  };
}
