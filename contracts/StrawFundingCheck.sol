// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface ITestUSD {
    function mint(address to, uint256 amount) external;
    function balanceOf(address owner) external view returns (uint256);
    function approve(address spender, uint256 amount) external returns (bool);
    function allowance(address owner, address spender) external view returns (uint256);
}

// Constructor-only simulation for eth_call. No ticket function or transfer.
contract StrawFundingCheck {
    constructor() {
        require(block.chainid == 97, "BSC testnet only");
        ITestUSD token = ITestUSD(0x190C989D5665a0e404B444b53CAE9AbCfb600157);
        address draw = address(bytes20(hex"5dc57579028b8ed1705083ec72a00b2698538e65"));
        address self = address(this);
        uint256[9] memory result;
        result[0] = block.chainid;
        result[1] = block.number;
        result[2] = token.balanceOf(self);
        result[3] = token.allowance(self, draw);
        token.mint(self, 1000 * 10**18);
        result[4] = token.balanceOf(self);
        result[5] = token.balanceOf(draw);
        require(token.approve(draw, 500 * 10**18));
        result[6] = token.allowance(self, draw);
        require(token.approve(draw, 0));
        result[7] = token.allowance(self, draw);
        result[8] = token.balanceOf(draw);
        bytes memory reply = abi.encode(result);
        assembly { return(add(reply, 32), mload(reply)) }
    }
}
