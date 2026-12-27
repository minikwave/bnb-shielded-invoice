// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import {ShieldedInvoiceAnchor} from "../contracts/ShieldedInvoiceAnchor.sol";

interface Vm {
    function warp(uint256 t) external;
    function expectEmit(bool, bool, bool, bool, address) external;
    function deal(address account, uint256 value) external;
    function prank(address sender) external;
}
contract AnchorTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    bytes32 constant R = keccak256("synthetic receipt");
    bytes32 constant C = keccak256("synthetic invoice");
    ShieldedInvoiceAnchor registry;
    event ReceiptAnchored(bytes32 indexed receipt, bytes32 indexed criteria, address indexed anchorer, uint64 at);

    function setUp() public {
        vm.warp(1798400000);
        registry = new ShieldedInvoiceAnchor();
    }
    function testReceiptEventAndTimestamp() public {
        require(registry.anchoredAt(R) == 0);
        vm.expectEmit(true, true, true, true, address(registry));
        emit ReceiptAnchored(R, C, address(this), uint64(block.timestamp));
        registry.anchor(R,C);
        require(registry.anchoredAt(R) == block.timestamp);
    }
    function failsWith(bytes32 r, bytes32 c, bytes4 expected) internal {
        (bool ok, bytes memory err) = address(registry).call(abi.encodeCall(registry.anchor,(r,c)));
        require(!ok && bytes4(err) == expected);
    }
    function testDuplicateRejected() public {
        registry.anchor(R,C);
        failsWith(R,C,ShieldedInvoiceAnchor.AlreadyAnchored.selector);
    }
    function testSecondSenderCannotOverwrite() public {
        registry.anchor(R,C);
        uint64 first = registry.anchoredAt(R);
        vm.warp(block.timestamp + 30);
        vm.prank(address(1));
        failsWith(R,R,ShieldedInvoiceAnchor.AlreadyAnchored.selector);
        require(registry.anchoredAt(R) == first);
    }
    function testZeroReceiptRejected() public {
        failsWith(bytes32(0),C,ShieldedInvoiceAnchor.ZeroHash.selector);
    }
    function testZeroCriteriaRejected() public {
        failsWith(R,bytes32(0),ShieldedInvoiceAnchor.ZeroHash.selector);
    }
    function testNoValueAccepted() public {
        vm.deal(address(this), 2);
        (bool ok,) = address(registry).call{value: 1}(abi.encodeCall(registry.anchor,(R,C)));
        (bool plain,) = address(registry).call{value: 1}("");
        require(!ok && !plain && address(registry).balance == 0);
    }
    function testFuzzDistinctReceipt(bytes32 other) public {
        if (other == R || other == bytes32(0)) return;
        registry.anchor(R,C);
        require(registry.anchoredAt(other) == 0);
        registry.anchor(other,C);
        require(registry.anchoredAt(other) == block.timestamp);
    }
}
