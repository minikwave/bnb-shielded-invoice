import assert from 'node:assert/strict';

// Pin the broadcast receipt independently of later local dry runs.
export function publicAnchor(record) {
  const {network, chainId, contract, contractUrl, deployment, anchor, receiptHash, criteriaHash, anchoredAt, anchoredAtUTC} = record;
  const explorer = 'https://testnet.bscscan.com/';
  assert.equal(network, 'BSC testnet');
  assert.equal(chainId, 97);
  assert.equal(contract, '0x201b71b83e49efd540f20ad5eb8ba277b1766afa');
  assert.equal(contractUrl, explorer + 'address/' + contract + '#code');
  assert.equal(record.bothRpcResultsEqual, true);
  assert.equal(record.exactBytecodeMatch, true);
  assert.equal(record.runtime.bytes, 433);
  assert.equal(deployment.txHash, '0xa0ab9ab44084a25ebc9427ce40c9dcf5a8de29f2fe5b3b776f40a54caa3c3a13');
  assert.equal(anchor.txHash, '0x71933306b48e96ef77d653a580bf74ae38c8510c47a4164c20122904bc6bc172');
  assert.equal(deployment.block, 151733592);
  assert.equal(anchor.block, 151733763);
  assert.ok(Number.isSafeInteger(record.finalized) && record.finalized >= anchor.block);
  assert.equal(receiptHash, '0x65034979bad2c8dc06e3d56d3dff363845ef2819345084bd6ca66baf694081de');
  assert.equal(criteriaHash, '0x6d5d14318ee5ad5176ec4ac9dde59d04ee84d05cfa92d3e61da9f78871fcc6c3');
  assert.equal(anchoredAt, 1798742134);
  assert.equal(anchoredAtUTC, new Date(anchoredAt * 1000).toISOString());
  const tx = ({txHash, txUrl, block}) => {
    assert.equal(txUrl, explorer + 'tx/' + txHash);
    return {url:txUrl, block};
  };
  const date = new Date(anchoredAtUTC).toLocaleDateString('en-GB', {timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
  return {
    contract, contractUrl, deployment:tx(deployment), anchor:tx(anchor),
    receiptHash, criteriaHash, anchoredAt, anchoredAtUTC,
    time:date + ' · ' + anchoredAtUTC.slice(11,19) + ' UTC',
  };
}
