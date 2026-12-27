import {readFileSync} from 'node:fs';
import {previewInvoiceAsset} from './four.mjs';
import assert from 'node:assert/strict';

export async function fixturePreview() {
  const data = JSON.parse(readFileSync(new URL('./four.fixture.json', import.meta.url), 'utf8'));
  const {token,helper}=data.invoicePreview.asset;
  const read=async(method,params)=>{
    assert.deepEqual(params,data.requests.find(r=>r.method===method)?.params);
    if(method==='eth_chainId')return '0x61';
    if(method==='eth_call')return data.simulatedResponse;
    throw Error('Unsupported fixture request');
  };
  const preview=await previewInvoiceAsset({token,helper,read});
  assert.deepEqual(preview,data.invoicePreview.asset);
  return preview;
}
