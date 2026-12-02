// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import "../lib/reactive-lib/abstract-base/AbstractCallback.sol";

interface ISentinelVault {
    function pause() external;
}

/// @title SentinelGuard — destination-side callback receiver on Ethereum Sepolia.
/// @notice Extends the official `AbstractCallback` from reactive-lib. A callback is
///         accepted only if (a) it arrives through the official Sepolia callback
///         proxy (an authorized sender, registered in the AbstractCallback
///         constructor) and (b) the RVM id embedded as the first payload argument
///         by the Reactive Network matches this contract's authorized RVM id
///         (the deployer of the reactive contract — the same account that deployed
///         this guard). On a valid alert the guard pauses the vault and records
///         the alert on-chain.
/// @dev The contract holds a small ETH balance: the callback proxy collects its
///      delivery fee from this contract via `IPayer.pay()` (see AbstractPayer).
contract SentinelGuard is AbstractCallback {
    struct Alert {
        address actor;
        uint256 amount;
        uint256 score;
        uint256 timestamp;
    }

    event AlertRaised(address indexed actor, uint256 amount, uint256 score, uint256 timestamp);

    ISentinelVault public vault;
    Alert[] public alerts;

    constructor(address _callbackProxy, address _vault) AbstractCallback(_callbackProxy) payable {
        vault = ISentinelVault(_vault);
    }

    /// @notice Callback entry point invoked by the callback proxy.
    /// @param _rvmId RVM id injected by the Reactive Network as the first argument.
    function alert(
        address _rvmId,
        address actor,
        uint256 amount,
        uint256 score
    ) external authorizedSenderOnly rvmIdOnly(_rvmId) {
        alerts.push(Alert({actor: actor, amount: amount, score: score, timestamp: block.timestamp}));
        vault.pause();
        emit AlertRaised(actor, amount, score, block.timestamp);
    }

    function alertCount() external view returns (uint256) {
        return alerts.length;
    }

    function getAlert(uint256 ix) external view returns (address, uint256, uint256, uint256) {
        Alert storage a = alerts[ix];
        return (a.actor, a.amount, a.score, a.timestamp);
    }
}
