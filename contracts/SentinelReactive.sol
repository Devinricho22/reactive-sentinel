// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import "../lib/reactive-lib/abstract-base/AbstractReactive.sol";

/// @title SentinelReactive — the guardian agent. A Reactive Contract on Lasna.
/// @notice Subscribes (in the constructor, Reactive-Network side only) to the
///         SentinelVault `Activity` events on Ethereum Sepolia through the legacy
///         system contract. Every log is scored by a transparent rule-based risk
///         model inside `react()`; when the score reaches `threshold`, the agent
///         emits a `Callback` event, and the Reactive Network delivers an
///         `alert(...)` call to SentinelGuard on Sepolia, which pauses the vault.
///
/// Risk model (all inputs come from the log record itself):
///   base score  = share of the vault drained by this withdrawal, in percent:
///                 amount * 100 / (vaultBalanceAfter + amount)
///   velocity    = +15 if the same actor already withdrew within the previous
///                 `VELOCITY_WINDOW` origin blocks (rapid-fire draining)
///   score       = min(100, base + velocity)
///   alert when  score >= threshold (default 50)
/// Deposits are observed (counted) but never alerted.
contract SentinelReactive is AbstractReactive {
    uint256 public constant ORIGIN_CHAIN_ID = 11155111; // Ethereum Sepolia
    uint256 public constant DESTINATION_CHAIN_ID = 11155111; // Ethereum Sepolia
    uint64 public constant CALLBACK_GAS_LIMIT = 1_000_000;
    uint256 public constant VELOCITY_WINDOW = 50; // origin blocks
    uint256 public constant VELOCITY_BONUS = 15;

    address public immutable vault;
    address public immutable guard;

    uint256 public threshold = 50;
    uint256 public eventsSeen;
    uint256 public withdrawalsSeen;
    uint256 public alertsSent;

    mapping(address => uint256) public lastWithdrawBlock;
    mapping(address => uint256) public withdrawCount;

    event Scored(address indexed actor, uint256 amount, uint256 score, bool alert);
    event Observed(address indexed actor, uint256 amount, uint8 kind);

    /// @param _vault SentinelVault address on Sepolia.
    /// @param _guard SentinelGuard address on Sepolia.
    /// @param _activityTopic0 keccak256("Activity(address,uint256,uint8,uint256)")
    constructor(address _vault, address _guard, uint256 _activityTopic0) payable {
        vault = _vault;
        guard = _guard;
        if (!vm) {
            service.subscribe(
                ORIGIN_CHAIN_ID,
                _vault,
                _activityTopic0,
                REACTIVE_IGNORE,
                REACTIVE_IGNORE,
                REACTIVE_IGNORE
            );
        }
    }

    /// @notice Called by the ReactVM for every subscribed log.
    function react(LogRecord calldata log) external vmOnly {
        // topic_1 is the indexed actor; data = abi.encode(amount, kind, vaultBalance)
        address actor = address(uint160(log.topic_1));
        (uint256 amount, uint8 kind, uint256 vaultBalance) = abi.decode(
            log.data,
            (uint256, uint8, uint256)
        );

        eventsSeen++;
        emit Observed(actor, amount, kind);
        if (kind != 1) {
            return; // deposits never alert
        }

        withdrawalsSeen++;
        uint256 score = (amount * 100) / (vaultBalance + amount);
        uint256 last = lastWithdrawBlock[actor];
        if (last != 0 && log.block_number >= last && log.block_number - last <= VELOCITY_WINDOW) {
            score += VELOCITY_BONUS;
        }
        if (score > 100) {
            score = 100;
        }
        lastWithdrawBlock[actor] = log.block_number;
        withdrawCount[actor]++;

        bool alert = score >= threshold;
        emit Scored(actor, amount, score, alert);

        if (alert) {
            bytes memory payload = abi.encodeWithSignature(
                "alert(address,address,uint256,uint256)",
                address(0), // replaced by the network with this contract's RVM id
                actor,
                amount,
                score
            );
            emit Callback(DESTINATION_CHAIN_ID, guard, CALLBACK_GAS_LIMIT, payload);
            alertsSent++;
        }
    }
}
