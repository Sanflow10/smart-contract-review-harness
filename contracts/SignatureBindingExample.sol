// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.20;

// Synthetic teaching code for an educational PoC. No live target, no
// third-party code. Both vaults release ETH only against a signature from a
// trusted operator. The difference is what the signature binds.

/// @title VulnerableVault
/// @notice The operator signs over `amount` only. Nothing binds the recipient,
///         a nonce, a deadline, this chain, or this contract. So a signature
///         authorizing one payout can be presented for a different recipient
///         and replayed while funds remain.
contract VulnerableVault {
    address public immutable operator;

    error BadSignature();
    error TransferFailed();

    constructor(address _operator) payable {
        operator = _operator;
    }

    receive() external payable {}

    function withdraw(uint256 amount, address payable recipient, bytes calldata sig) external {
        bytes32 inner = keccak256(abi.encode(amount)); // the bug: binds only amount
        bytes32 ethHash = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", inner));
        if (_recover(ethHash, sig) != operator) revert BadSignature();

        (bool ok,) = recipient.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    function _recover(bytes32 h, bytes calldata sig) internal pure returns (address) {
        if (sig.length != 65) return address(0);
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(sig.offset)
            s := calldataload(add(sig.offset, 32))
            v := byte(0, calldataload(add(sig.offset, 64)))
        }
        return ecrecover(h, v, r, s);
    }
}

/// @title FixedVault
/// @notice Same flow, but the signed digest binds chain id, this contract, the
///         recipient, the amount, a nonce and a deadline, and each nonce is
///         spent once. Redirecting to another recipient, replaying a used
///         authorization, or presenting an expired one all revert.
contract FixedVault {
    address public immutable operator;
    mapping(uint256 => bool) public nonceUsed;

    error BadSignature();
    error Expired();
    error NonceUsed();
    error TransferFailed();

    constructor(address _operator) payable {
        operator = _operator;
    }

    receive() external payable {}

    function withdraw(
        uint256 amount,
        address payable recipient,
        uint256 nonce,
        uint256 deadline,
        bytes calldata sig
    ) external {
        if (block.timestamp > deadline) revert Expired();
        if (nonceUsed[nonce]) revert NonceUsed();

        bytes32 inner = keccak256(abi.encode(block.chainid, address(this), recipient, amount, nonce, deadline));
        bytes32 ethHash = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", inner));
        if (_recover(ethHash, sig) != operator) revert BadSignature();

        nonceUsed[nonce] = true;

        (bool ok,) = recipient.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    function _recover(bytes32 h, bytes calldata sig) internal pure returns (address) {
        if (sig.length != 65) return address(0);
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(sig.offset)
            s := calldataload(add(sig.offset, 32))
            v := byte(0, calldataload(add(sig.offset, 64)))
        }
        return ecrecover(h, v, r, s);
    }
}
