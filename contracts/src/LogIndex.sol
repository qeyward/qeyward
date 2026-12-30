// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/// @title Log index
/// @notice Records, for each value that a reader looks a contract's events up by (a wallet, an identity, an
/// agent's number), the blocks in which the contract logged an event with that value.
/// @dev X Layer's public RPC endpoints answer eth_getLogs for at most 100 blocks per request, so a browser
/// cannot scan a contract's history. With this index it reads the block numbers here and asks for each
/// block's logs on its own (fromBlock = toBlock). A block is recorded once per key, however many events
/// the contract logs in it under that key.
abstract contract LogIndex {
    /// @notice The key under which a contract records every block in which it logged any indexed event.
    bytes32 public constant ALL_LOGS = keccak256("all");

    mapping(bytes32 key => uint64[]) private _logBlocks;

    /// @notice How many blocks are recorded under `key`.
    function logBlockCount(bytes32 key) external view returns (uint256) {
        return _logBlocks[key].length;
    }

    /// @notice Up to `count` of the blocks recorded under `key`, oldest first, starting at position `start`.
    function logBlocks(bytes32 key, uint256 start, uint256 count) external view returns (uint64[] memory list) {
        uint64[] storage all = _logBlocks[key];
        uint256 size = all.length;
        uint256 end = start >= size ? start : (size - start < count ? size : start + count);
        list = new uint64[](end - start);
        for (uint256 i = start; i < end; i++) list[i - start] = all[i];
    }

    /// Records the current block under `key`, unless it is already the last block recorded there.
    function _logAt(bytes32 key) internal {
        uint64[] storage all = _logBlocks[key];
        uint256 size = all.length;
        if (size == 0 || all[size - 1] != block.number) all.push(uint64(block.number));
    }

    /// The key of an address-valued event field: the address as its topic, left-padded to 32 bytes.
    function _addressKey(address account) internal pure returns (bytes32) {
        return bytes32(uint256(uint160(account)));
    }
}
