// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title ShieldedInvoiceAnchor
/// @notice Anchors a Shielded Invoice receipt hash on BNB Chain so anyone can
///         verify that a receipt existed at a certain time — without learning
///         the invoice amount, the recipient, or the payer.
/// @dev    NOT deployed. Source only (no compiler run, no key, no funds).
///         Permissionless: anyone may anchor a receiptHash once. The contract
///         stores no amount, no address, no memo — only two 32-byte hashes.
contract ShieldedInvoiceAnchor {
    error AlreadyAnchored(bytes32 receiptHash);
    error ZeroHash();

    event ReceiptAnchored(
        bytes32 indexed receiptHash,
        bytes32 indexed invoiceCommitment,
        address indexed anchorer,
        uint64 anchoredAt
    );

    /// @notice receiptHash => unix timestamp of the anchor (0 = not anchored).
    mapping(bytes32 => uint64) public anchoredAt;

    /// @notice Anchor a receipt commitment. Callable by anyone, once per receiptHash.
    function anchor(bytes32 receiptHash, bytes32 invoiceCommitment) external {
        if (receiptHash == bytes32(0) || invoiceCommitment == bytes32(0)) revert ZeroHash();
        if (anchoredAt[receiptHash] != 0) revert AlreadyAnchored(receiptHash);
        uint64 at = uint64(block.timestamp);
        anchoredAt[receiptHash] = at;
        emit ReceiptAnchored(receiptHash, invoiceCommitment, msg.sender, at);
    }
}
