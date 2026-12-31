// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ProbeBidBook} from "../contracts/OpenFourBidProbe.sol";

// Isolated actors, no external fork, wallet or token.
contract ReviewBidder {
    function place(ProbeBidBook book, string memory round, uint256 amount, bytes32 salt) external {
        bytes32 digest = keccak256(abi.encode(round, address(this), amount, salt));
        require(book.commit(digest) == ProbeBidBook.Decision.Accepted);
    }

    function open(ProbeBidBook book, uint256 amount, bytes32 salt) external returns (ProbeBidBook.Decision) {
        return book.reveal(amount, salt);
    }
}

contract OpenFourBidBookTest {
    string constant ROUND = "bwl/local-review";
    uint256 constant SUPPLY = 1 ether;

    function testTwoBiddersCanRevealInReverseOrder() public {
        ProbeBidBook book = new ProbeBidBook(ROUND, SUPPLY);
        ReviewBidder a = new ReviewBidder();
        ReviewBidder b = new ReviewBidder();
        a.place(book, ROUND, 0.4 ether, bytes32(uint256(1)));
        b.place(book, ROUND, 0.6 ether, bytes32(uint256(2)));
        book.beginReveal();
        require(b.open(book, 0.6 ether, bytes32(uint256(2))) == ProbeBidBook.Decision.Accepted);
        require(a.open(book, 0.4 ether, bytes32(uint256(1))) == ProbeBidBook.Decision.Accepted);
        require(a.open(book, 0.4 ether, bytes32(uint256(1))) == ProbeBidBook.Decision.DuplicateReveal);
    }

    function testZeroInventoryClosesEveryCommit() public {
        ProbeBidBook book = new ProbeBidBook(ROUND, 0);
        require(book.commit(bytes32(uint256(1))) == ProbeBidBook.Decision.Closed);
        require(book.commit(bytes32(uint256(2))) == ProbeBidBook.Decision.Closed);
    }

    function testFuzzAmountBounds(uint128 input, bytes32 salt) public {
        uint256 amount = uint256(input) % (2 * SUPPLY + 1);
        ProbeBidBook book = new ProbeBidBook(ROUND, SUPPLY);
        ReviewBidder bidder = new ReviewBidder();
        bidder.place(book, ROUND, amount, salt);
        book.beginReveal();
        ProbeBidBook.Decision expected = (amount > 0 && amount <= SUPPLY)
            ? ProbeBidBook.Decision.Accepted : ProbeBidBook.Decision.Mismatch;
        require(bidder.open(book, amount, salt) == expected);
    }
}
