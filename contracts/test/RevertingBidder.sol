// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface IAuction {
    function bid() external payable;
    function withdraw() external returns (bool);
}

contract RevertingBidder {
    bool private rejectEther;

    function placeBid(address auction) external payable {
        IAuction(auction).bid{value: msg.value}();
    }

    function withdrawFrom(address auction) external returns (bool) {
        rejectEther = true;
        bool success = IAuction(auction).withdraw();
        rejectEther = false;
        return success;
    }

    receive() external payable {
        if (rejectEther) {
            revert("ETH rejected");
        }
    }
}
