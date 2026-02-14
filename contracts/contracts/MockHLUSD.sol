// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract MockHLUSD is ERC20 {
    constructor() ERC20("HeLa USD", "HLUSD") {
        _mint(msg.sender, 1000000 * 10 ** decimals());
    }

    function faucet() external {
        _mint(msg.sender, 1000 * 10 ** decimals());
    }
}
