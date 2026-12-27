import { previewInvoiceAsset } from './four.mjs';

// Synthetic addresses and return data. No HTTP transport or production contracts.
const token = '0x' + '11'.repeat(20);
const helper = '0x' + '22'.repeat(20);
const manager = '0x' + '33'.repeat(20);
const words = [2, manager, 0, 100n, 100, 0, 1000, 20, 100, 80, 100, 0];
const response = '0x' + words.map(n => BigInt(n).toString(16).padStart(64, '0')).join('');
const requests = [];
async function read(method, params) {
  requests.push({ method, params });
  if (method === 'eth_chainId') return '0x61';
  if (method === 'eth_call') return response;
  throw new Error('Unexpected method');
}

const asset = await previewInvoiceAsset({ token, helper, read });
console.log(JSON.stringify({
  mode: 'offline fixture', networkRequests: 0, requests, simulatedResponse: response,
  invoicePreview: { asset }, broadcast: false
}, null, 2));
