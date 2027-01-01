// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface ILaunchVault {
    function fourCore() external view returns (address);
    function token() external view returns (address);
    function phase() external view returns (uint8);
    function remainingForSale() external view returns (uint256);
}

// Local mechanism for one synthetic round. No token or settlement operations.
contract ProbeBidBook {
    enum Decision { Accepted, Closed, DuplicateCommit, WrongWindow, Mismatch, DuplicateReveal }
    string private round;
    address private immutable coordinator;
    uint256 private immutable supply;
    bool private revealing;
    mapping(address => bytes32) private bids;
    mapping(address => bool) private revealed;

    constructor(string memory roundId, uint256 available) {
        round = roundId;
        supply = available;
        coordinator = msg.sender;
    }

    function commit(bytes32 digest) external returns (Decision) {
        if (supply == 0) return Decision.Closed;
        if (revealing) return Decision.WrongWindow;
        if (bids[msg.sender] != 0) return Decision.DuplicateCommit;
        require(digest != 0);
        bids[msg.sender] = digest;
        return Decision.Accepted;
    }

    function beginReveal() external {
        require(msg.sender == coordinator && !revealing);
        revealing = true;
    }

    function reveal(uint256 amount, bytes32 salt) external returns (Decision) {
        if (!revealing) return Decision.WrongWindow;
        if (revealed[msg.sender]) return Decision.DuplicateReveal;
        if (amount == 0 || amount > supply ||
            bids[msg.sender] != keccak256(abi.encode(round, msg.sender, amount, salt))) {
            return Decision.Mismatch;
        }
        revealed[msg.sender] = true;
        return Decision.Accepted;
    }
}

// Constructor-only test harness. Run via unsigned eth_call on chain 97.
contract OpenFourBidProbe {
    ILaunchVault private constant MORE = ILaunchVault(0xCaDb6AF7945F1adf43e90E61a76306F15C9Da801);
    string private constant ROUND = "bwl/openfour/evm/synthetic/v1";

    struct Result {
        uint256 chain;
        uint256 height;
        address vault;
        uint8 phase;
        uint256 remaining;
        address caller;
        bytes32 digest;
        ProbeBidBook.Decision closed;
        ProbeBidBook.Decision committed;
        ProbeBidBook.Decision duplicate;
        ProbeBidBook.Decision early;
        ProbeBidBook.Decision late;
        ProbeBidBook.Decision changed;
        ProbeBidBook.Decision valid;
        ProbeBidBook.Decision replay;
    }

    constructor() {
        require(block.chainid == 97);
        require(MORE.fourCore() == 0xB969FcaE60ff652Dd59A014a89B16053D619e4ba);
        require(MORE.token() == 0x54cFa364f251c062cd018216Ba26fa99b5868bEE);
        Result memory r;
        r.chain = block.chainid;
        r.height = block.number;
        r.vault = address(MORE);
        r.phase = MORE.phase();
        r.remaining = MORE.remainingForSale();
        require(r.phase == 3 && r.remaining == 0);
        ProbeBidBook closed = new ProbeBidBook("MORE/migrated", r.remaining);
        r.closed = closed.commit(keccak256("closed-round-control"));

        ProbeBidBook study = new ProbeBidBook(ROUND, 25e17);
        r.caller = address(this);
        bytes32 salt = bytes32(uint256(42)); // public fixture
        uint256 amount = 4e17;
        r.digest = keccak256(abi.encode(ROUND, r.caller, amount, salt));
        r.committed = study.commit(r.digest);
        r.duplicate = study.commit(r.digest);
        r.early = study.reveal(amount, salt);
        study.beginReveal();
        r.late = study.commit(r.digest);
        r.changed = study.reveal(amount + 1, salt);
        r.valid = study.reveal(amount, salt);
        r.replay = study.reveal(amount, salt);
        bytes memory output = abi.encode(r);
        assembly ("memory-safe") { return(add(output, 32), mload(output)) }
    }
}
