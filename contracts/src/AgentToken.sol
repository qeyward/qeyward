// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/// @title Qeyward agent token
/// @notice The fixed-supply ERC-20 of one Qeyward agent. All of it is minted once, when the agent is
/// launched, to the QeywardAgents contract that creates it, which puts the whole supply into the agent's
/// Uniswap v4 pool. There is no owner, no minting after creation, no fee on transfer, no pause and no
/// blocklist. QeywardAgents may move tokens without an allowance; it does so only in a sale through it, and
/// only from the account that sells, so a holder can sell in one transaction without approving anything first.
contract AgentToken {
    string public name;
    string public symbol;
    uint8 public constant decimals = 18;
    uint256 public immutable totalSupply;
    /// @notice The QeywardAgents contract that created this token.
    address public immutable agents;

    mapping(address account => uint256) public balanceOf;
    mapping(address owner => mapping(address spender => uint256)) private _allowances;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    error InsufficientBalance();
    error InsufficientAllowance();
    error ZeroAddress();

    constructor(string memory name_, string memory symbol_, uint256 supply) {
        name = name_;
        symbol = symbol_;
        totalSupply = supply;
        agents = msg.sender;
        balanceOf[msg.sender] = supply;
        emit Transfer(address(0), msg.sender, supply);
    }

    function allowance(address owner, address spender) external view returns (uint256) {
        return spender == agents ? type(uint256).max : _allowances[owner][spender];
    }

    function approve(address spender, uint256 value) external returns (bool) {
        if (spender == address(0)) revert ZeroAddress();
        _allowances[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transfer(address to, uint256 value) external returns (bool) {
        _move(msg.sender, to, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        if (msg.sender != agents) {
            uint256 allowed = _allowances[from][msg.sender];
            if (allowed != type(uint256).max) {
                if (allowed < value) revert InsufficientAllowance();
                unchecked {
                    _allowances[from][msg.sender] = allowed - value;
                }
            }
        }
        _move(from, to, value);
        return true;
    }

    function _move(address from, address to, uint256 value) private {
        if (to == address(0)) revert ZeroAddress();
        uint256 balance = balanceOf[from];
        if (balance < value) revert InsufficientBalance();
        unchecked {
            balanceOf[from] = balance - value;
            balanceOf[to] += value; // cannot overflow: the sum of all balances is totalSupply
        }
        emit Transfer(from, to, value);
    }
}
