// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/// @title SentinelVault — demo vault watched by the Reactive Sentinel agent.
/// @notice Holds test ETH on Ethereum Sepolia. Every deposit and withdrawal emits
///         an `Activity` event. The event carries the vault balance *after* the
///         operation so the reactive agent can score "share of vault drained"
///         purely from the log record, with no cross-chain state reads.
/// @dev Only the SentinelGuard contract can pause the vault. The owner (deployer)
///      can unpause and set the guard once.
contract SentinelVault {
    /// @notice kind: 0 = deposit, 1 = withdraw. vaultBalance = balance after this op.
    event Activity(address indexed actor, uint256 amount, uint8 kind, uint256 vaultBalance);
    event GuardSet(address indexed guard);
    event Paused(address indexed by);
    event Unpaused(address indexed by);

    address public owner;
    address public guard;
    bool public paused;
    mapping(address => uint256) public balances;

    constructor() {
        owner = msg.sender;
    }

    function setGuard(address _guard) external {
        require(msg.sender == owner, "owner only");
        require(guard == address(0), "guard already set");
        guard = _guard;
        emit GuardSet(_guard);
    }

    function deposit() external payable {
        require(!paused, "vault paused");
        require(msg.value > 0, "zero deposit");
        balances[msg.sender] += msg.value;
        emit Activity(msg.sender, msg.value, 0, address(this).balance);
    }

    function withdraw(uint256 amount) external {
        require(!paused, "vault paused");
        require(amount > 0, "zero amount");
        require(balances[msg.sender] >= amount, "insufficient balance");
        balances[msg.sender] -= amount;
        (bool ok, ) = msg.sender.call{value: amount}("");
        require(ok, "transfer failed");
        emit Activity(msg.sender, amount, 1, address(this).balance);
    }

    /// @notice Called by SentinelGuard when the agent raises an alert.
    function pause() external {
        require(msg.sender == guard, "guard only");
        paused = true;
        emit Paused(msg.sender);
    }

    function unpause() external {
        require(msg.sender == owner, "owner only");
        paused = false;
        emit Unpaused(msg.sender);
    }

    receive() external payable {}
}
