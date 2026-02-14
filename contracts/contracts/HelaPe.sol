// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title PayStream
 * @notice A salary streaming contract for the HeLa Network.
 * @dev Enables second-by-second salary payments with tax withholding and simple yield logic.
 */
contract HelaPe is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    struct Stream {
        address sender;
        address recipient;
        uint256 deposit;
        uint256 ratePerSecond; // Amount of tokens to stream per second
        uint256 startTime;
        uint256 stopTime;
        uint256 remainingBalance;
        uint256 withdrawnAmount;
        bool isEntity;
        bool isPaused;
        uint256 totalPausedTime;
        uint256 lastPauseTime;
    }

    // -- State Variables --
    IERC20 public immutable paymentToken;
    
    // Tax Configuration
    address public taxVault;
    uint256 public taxRate; // Basis points: 1000 = 10%
    uint256 public constant MAX_BPS = 10000;

    // Stream Storage
    mapping(uint256 => Stream) public streams;
    uint256 public nextStreamId;

    // Events
    event StreamCreated(uint256 indexed streamId, address indexed sender, address indexed recipient, uint256 deposit, uint256 startTime, uint256 stopTime);
    event StreamCancelled(uint256 indexed streamId, address indexed sender, address indexed recipient, uint256 senderRefund, uint256 recipientBalance);
    event StreamPaused(uint256 indexed streamId);
    event StreamResumed(uint256 indexed streamId);
    event Withdrawn(uint256 indexed streamId, address indexed recipient, uint256 amount, uint256 taxAmount);
    event BonusTriggered(address indexed recipient, uint256 amount, uint256 taxAmount);
    event TaxConfigUpdated(address indexed newVault, uint256 newRate);

    constructor(address _paymentToken, address _taxVault, uint256 _taxRate) Ownable(msg.sender) {
        require(_paymentToken != address(0), "Invalid token");
        require(_taxVault != address(0), "Invalid tax vault");
        require(_taxRate <= 2000, "Tax rate too high"); // Max 20% validation

        paymentToken = IERC20(_paymentToken);
        taxVault = _taxVault;
        taxRate = _taxRate;
    }

    // -- Stream Management --

    /**
     * @notice Create a new salary stream.
     * @param recipient Employee address.
     * @param ratePerSecond Tokens per second.
     * @param startTime Start timestamp (0 for now).
     */
    function createStream(address recipient, uint256 ratePerSecond, uint256 startTime) external nonReentrant returns (uint256) {
        require(recipient != address(0), "Invalid recipient");
        require(ratePerSecond > 0, "Rate must be > 0");
        
        // Define standard duration as 1 month (30 days) for MVP "Monthly Salary" input
        // Or we could take duration as arg. The user said "Sets salary rate and start time".
        // Implies duration is fixed (Monthly?) or calculated.
        // Let's stick to 30 days (2,592,000 seconds) as per user prompt context.
        uint256 duration = 2592000; 
        
        uint256 depositAmount = ratePerSecond * duration;
        require(depositAmount > 0, "Deposit too small");

        // Transfer tokens from sender to contract
        paymentToken.safeTransferFrom(msg.sender, address(this), depositAmount);

        uint256 streamId = nextStreamId;
        
        // Handle Start Time
        uint256 actualStartTime = startTime;
        if (actualStartTime < block.timestamp) {
            actualStartTime = block.timestamp;
        }
        
        uint256 stopTime = actualStartTime + duration;

        streams[streamId] = Stream({
            sender: msg.sender,
            recipient: recipient,
            deposit: depositAmount,
            ratePerSecond: ratePerSecond,
            startTime: actualStartTime,
            stopTime: stopTime,
            remainingBalance: depositAmount,
            withdrawnAmount: 0,
            isEntity: true,
            isPaused: false,
            totalPausedTime: 0,
            lastPauseTime: 0
        });

        nextStreamId++;

        emit StreamCreated(streamId, msg.sender, recipient, depositAmount, actualStartTime, stopTime);
        return streamId;
    }

    /**
     * @notice Pause a stream. Stops accrual.
     */
    function pauseStream(uint256 streamId) external nonReentrant {
        Stream storage stream = streams[streamId];
        require(stream.isEntity, "Stream does not exist");
        require(msg.sender == stream.sender, "Only sender can pause");
        require(!stream.isPaused, "Already paused");
        require(block.timestamp < stream.stopTime, "Stream ended"); 

        stream.isPaused = true;
        stream.lastPauseTime = block.timestamp;

        emit StreamPaused(streamId);
    }

    /**
     * @notice Resume a paused stream.
     */
    function resumeStream(uint256 streamId) external nonReentrant {
        Stream storage stream = streams[streamId];
        require(stream.isEntity, "Stream does not exist");
        require(msg.sender == stream.sender, "Only sender can resume");
        require(stream.isPaused, "Not paused");

        uint256 pauseDuration = block.timestamp - stream.lastPauseTime;
        stream.totalPausedTime += pauseDuration;
        stream.lastPauseTime = 0;
        stream.isPaused = false;
        
        // Extend stop time by the pause duration
        stream.stopTime += pauseDuration;

        emit StreamResumed(streamId);
    }

    /**
     * @notice Withdraw available funds from a stream.
     * @dev Calculates vested amount, subtracts already withdrawn amount, applies tax, and transfers.
     * @param streamId ID of the stream.
     */
    function withdrawFromStream(uint256 streamId) external nonReentrant {
        Stream storage stream = streams[streamId];
        require(stream.isEntity, "Stream does not exist");
        require(msg.sender == stream.recipient, "Only recipient can withdraw");

        uint256 availableBalance = _calculateVestedAmount(streamId) - stream.withdrawnAmount;
        require(availableBalance > 0, "No funds available");

        stream.withdrawnAmount += availableBalance;
        stream.remainingBalance -= availableBalance;

        // Calculate Tax
        (uint256 payout, uint256 tax) = _calculateTax(availableBalance);

        // Transfers
        if (tax > 0) {
            paymentToken.safeTransfer(taxVault, tax);
        }
        paymentToken.safeTransfer(stream.recipient, payout);

        emit Withdrawn(streamId, stream.recipient, payout, tax);
    }

    /**
     * @notice Cancel a stream and return unvested funds to sender.
     * @param streamId ID of the stream.
     */
    function cancelStream(uint256 streamId) external nonReentrant {
        Stream memory stream = streams[streamId]; // Read into memory to preserve data after delete
        require(stream.isEntity, "Stream does not exist");
        require(msg.sender == stream.sender || msg.sender == stream.recipient, "Unauthorized");

        uint256 vestedAmount = _calculateVestedAmount(streamId);
        uint256 unvestedAmount = stream.deposit - vestedAmount;
        
        // Settlement for Recipient (if any unwithdrawn vested funds exist)
        uint256 recipientClaimable = vestedAmount - stream.withdrawnAmount;
        
        // Remove stream from storage
        delete streams[streamId];

        // Payouts
        if (recipientClaimable > 0) {
           (uint256 payout, uint256 tax) = _calculateTax(recipientClaimable);
           // Re-read taxVault from storage as it's not in the struct
           if (tax > 0) paymentToken.safeTransfer(taxVault, tax);
           paymentToken.safeTransfer(stream.recipient, payout);
        }

        if (unvestedAmount > 0) {
            paymentToken.safeTransfer(stream.sender, unvestedAmount);
        }

        emit StreamCancelled(streamId, stream.sender, stream.recipient, unvestedAmount, recipientClaimable);
    }

    // -- Bonus Feature --

    function triggerBonus(address recipient, uint256 amount) external nonReentrant {
        require(amount > 0, "Amount must be > 0");
        
        paymentToken.safeTransferFrom(msg.sender, address(this), amount);

        (uint256 payout, uint256 tax) = _calculateTax(amount);

        if (tax > 0) {
            paymentToken.safeTransfer(taxVault, tax);
        }
        paymentToken.safeTransfer(recipient, payout);

        emit BonusTriggered(recipient, payout, tax);
    }

    // -- Admin Functions --
    
    function setTaxConfig(address _taxVault, uint256 _taxRate) external onlyOwner {
        require(_taxVault != address(0), "Invalid vault");
        require(_taxRate <= 2000, "Tax rate too high");
        taxVault = _taxVault;
        taxRate = _taxRate;
        emit TaxConfigUpdated(_taxVault, _taxRate);
    }

    // -- Internal Views --

    function _calculateVestedAmount(uint256 streamId) internal view returns (uint256) {
        Stream memory stream = streams[streamId];
        if (block.timestamp <= stream.startTime) return 0;
        
        // Calculate effective time passed
        uint256 effectiveNow = block.timestamp;
        if (stream.isPaused) {
            effectiveNow = stream.lastPauseTime;
        }
        
        // Adjust for previous pauses
        uint256 timeDelta;
        if (effectiveNow <= stream.startTime) {
            timeDelta = 0;
        } else {
            timeDelta = effectiveNow - stream.startTime - stream.totalPausedTime;
        }

        // The total duration of the stream, adjusted for pauses, is (stream.stopTime - stream.startTime).
        // The original duration was (original_stopTime - original_startTime).
        // When resumed, stream.stopTime is extended by pauseDuration.
        // So, (stream.stopTime - stream.startTime - stream.totalPausedTime) should equal the original duration.
        // We need to cap the vested amount at the total deposit.
        
        uint256 vestedAmount = timeDelta * stream.ratePerSecond;

        // Ensure vested amount does not exceed the total deposit or the effective max duration cap
        // uint256 maxVestedAtStopTime = (stream.stopTime - stream.startTime - stream.totalPausedTime) * stream.ratePerSecond;
        
        // Simpler check: Vested cannot exceed deposit
        if (vestedAmount > stream.deposit) {
            return stream.deposit;
        }
        
        return vestedAmount;
    }

    function _calculateTax(uint256 amount) internal view returns (uint256 payout, uint256 tax) {
        tax = (amount * taxRate) / MAX_BPS;
        payout = amount - tax;
    }

    /**
     * @notice View function to see claimable balance for a stream
     */
    function getClaimableBalance(uint256 streamId) external view returns (uint256) {
        Stream memory stream = streams[streamId];
        if (!stream.isEntity) return 0;
        uint256 vested = _calculateVestedAmount(streamId);
        return vested - stream.withdrawnAmount;
    }
}
