// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import {ShieldedInvoiceAnchor} from "../contracts/ShieldedInvoiceAnchor.sol";

/// @dev Read-only constructor simulation. Return ABI words instead of persistent code.
contract Probe {
    constructor(bytes32 receipt, bytes32 criteria) {
        require(block.chainid == 97 && block.timestamp > 0);
        ShieldedInvoiceAnchor target = new ShieldedInvoiceAnchor();
        require(target.anchoredAt(receipt) == 0);
        target.anchor(receipt, criteria);
        uint64 at = target.anchoredAt(receipt);
        require(at == block.timestamp);
        (bool duplicate, bytes memory err) = address(target).call(
            abi.encodeCall(target.anchor, (receipt, bytes32(uint256(criteria) ^ 1)))
        );
        require(!duplicate && bytes4(err) == ShieldedInvoiceAnchor.AlreadyAnchored.selector);
        (bool zero, bytes memory err2) = address(target).call(abi.encodeCall(target.anchor, (bytes32(0), criteria)));
        require(!zero && bytes4(err2) == ShieldedInvoiceAnchor.ZeroHash.selector);
        bytes memory result = abi.encode(block.chainid, block.number, receipt, criteria, at, duplicate, zero);
        assembly ("memory-safe") {
            return(add(result, 32), mload(result))
        }
    }
}
