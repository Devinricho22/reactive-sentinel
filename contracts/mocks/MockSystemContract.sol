// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/// @title MockSystemContract — LOCAL SIMULATION ONLY (not deployed to any live chain).
/// @notice Stands in for the Reactive Network legacy system contract at
///         0x0000000000000000000000000000000000fffFfF on a local Hardhat network
///         (its runtime code is etched to that address by the simulation script).
///         It records every subscription so the transcript can prove that
///         SentinelReactive's constructor subscribed with the right criteria.
contract MockSystemContract {
    struct Subscription {
        uint256 chainId;
        address contractAddress;
        uint256 topic0;
        uint256 topic1;
        uint256 topic2;
        uint256 topic3;
        address subscriber;
    }

    Subscription[] public subscriptions;

    function subscribe(
        uint256 chainId,
        address contractAddress,
        uint256 topic0,
        uint256 topic1,
        uint256 topic2,
        uint256 topic3
    ) external {
        subscriptions.push(
            Subscription(chainId, contractAddress, topic0, topic1, topic2, topic3, msg.sender)
        );
    }

    function unsubscribe(
        uint256,
        address,
        uint256,
        uint256,
        uint256,
        uint256
    ) external {}

    function subscriptionCount() external view returns (uint256) {
        return subscriptions.length;
    }

    function debt(address) external pure returns (uint256) {
        return 0;
    }

    receive() external payable {}
}
