// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title NFTMarketplace
/// @notice Escrow-free marketplace: the seller keeps custody of the NFT
///         (via approval) until a buyer actually pays. This avoids an
///         extra transfer round-trip and keeps gas costs down.
contract NFTMarketplace is Ownable, ReentrancyGuard {
    struct Listing {
        address seller;
        uint256 price; // in wei
        bool active;
    }

    /// @dev nftContract => tokenId => Listing
    mapping(address => mapping(uint256 => Listing)) public listings;

    /// @notice Marketplace fee in basis points (250 = 2.5%).
    uint256 public feeBasisPoints = 250;
    uint256 public constant MAX_BASIS_POINTS = 10_000;

    /// @notice Accumulated fees available for the owner to withdraw.
    uint256 public accumulatedFees;

    event Listed(address indexed nftContract, uint256 indexed tokenId, address indexed seller, uint256 price);
    event ListingCancelled(address indexed nftContract, uint256 indexed tokenId, address indexed seller);
    event Sold(address indexed nftContract, uint256 indexed tokenId, address indexed buyer, address seller, uint256 price);
    event ListingPriceUpdated(address indexed nftContract, uint256 indexed tokenId, uint256 newPrice);
    event FeeUpdated(uint256 newFeeBasisPoints);
    event FeesWithdrawn(address indexed to, uint256 amount);

    error PriceMustBeAboveZero();
    error NotTokenOwner();
    error MarketplaceNotApproved();
    error AlreadyListed();
    error NotListed();
    error NotSeller();
    error InsufficientPayment();
    error FeeTooHigh();
    error TransferFailed();

    constructor() Ownable(msg.sender) {}

    modifier isTokenOwner(address nftContract, uint256 tokenId) {
        if (IERC721(nftContract).ownerOf(tokenId) != msg.sender) revert NotTokenOwner();
        _;
    }

    /// @notice List an owned NFT for sale. Requires the marketplace to be
    ///         approved (either per-token or via setApprovalForAll) BEFORE
    ///         calling this, so the contract can move the token on sale.
    function listItem(address nftContract, uint256 tokenId, uint256 price)
        external
        isTokenOwner(nftContract, tokenId)
    {
        if (price == 0) revert PriceMustBeAboveZero();
        if (listings[nftContract][tokenId].active) revert AlreadyListed();

        IERC721 nft = IERC721(nftContract);
        if (nft.getApproved(tokenId) != address(this) && !nft.isApprovedForAll(msg.sender, address(this))) {
            revert MarketplaceNotApproved();
        }

        listings[nftContract][tokenId] = Listing({seller: msg.sender, price: price, active: true});
        emit Listed(nftContract, tokenId, msg.sender, price);
    }

    /// @notice Cancel an active listing. Only the original seller may cancel.
    function cancelListing(address nftContract, uint256 tokenId) external {
        Listing memory listing = listings[nftContract][tokenId];
        if (!listing.active) revert NotListed();
        if (listing.seller != msg.sender) revert NotSeller();

        delete listings[nftContract][tokenId];
        emit ListingCancelled(nftContract, tokenId, msg.sender);
    }

    /// @notice Update the price of an existing listing.
    function updateListingPrice(address nftContract, uint256 tokenId, uint256 newPrice) external {
        Listing storage listing = listings[nftContract][tokenId];
        if (!listing.active) revert NotListed();
        if (listing.seller != msg.sender) revert NotSeller();
        if (newPrice == 0) revert PriceMustBeAboveZero();

        listing.price = newPrice;
        emit ListingPriceUpdated(nftContract, tokenId, newPrice);
    }

    /// @notice Buy a listed NFT. Splits payment between the seller and the
    ///         marketplace fee, then transfers the NFT to the buyer.
    ///         Follows checks-effects-interactions and is reentrancy-guarded.
    function buyItem(address nftContract, uint256 tokenId) external payable nonReentrant {
        Listing memory listing = listings[nftContract][tokenId];
        if (!listing.active) revert NotListed();
        if (msg.value < listing.price) revert InsufficientPayment();

        // Effects: clear the listing before any external calls.
        delete listings[nftContract][tokenId];

        uint256 fee = (listing.price * feeBasisPoints) / MAX_BASIS_POINTS;
        uint256 sellerProceeds = listing.price - fee;
        accumulatedFees += fee;

        // Interactions
        IERC721(nftContract).safeTransferFrom(listing.seller, msg.sender, tokenId);

        (bool sentToSeller, ) = payable(listing.seller).call{value: sellerProceeds}("");
        if (!sentToSeller) revert TransferFailed();

        // Refund any overpayment.
        if (msg.value > listing.price) {
            (bool refunded, ) = payable(msg.sender).call{value: msg.value - listing.price}("");
            if (!refunded) revert TransferFailed();
        }

        emit Sold(nftContract, tokenId, msg.sender, listing.seller, listing.price);
    }

    /// @notice Convenience view for the frontend.
    function getListing(address nftContract, uint256 tokenId) external view returns (Listing memory) {
        return listings[nftContract][tokenId];
    }

    // ------------------------------------------------------------------
    // Admin functions
    // ------------------------------------------------------------------

    function setFee(uint256 newFeeBasisPoints) external onlyOwner {
        if (newFeeBasisPoints > 1000) revert FeeTooHigh(); // hard cap at 10%
        feeBasisPoints = newFeeBasisPoints;
        emit FeeUpdated(newFeeBasisPoints);
    }

    function withdrawFees() external onlyOwner nonReentrant {
        uint256 amount = accumulatedFees;
        accumulatedFees = 0;
        (bool sent, ) = payable(owner()).call{value: amount}("");
        if (!sent) revert TransferFailed();
        emit FeesWithdrawn(owner(), amount);
    }
}
