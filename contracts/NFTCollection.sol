// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title NFTCollection
/// @notice Minimal, gas-conscious ERC-721 used by the marketplace.
///         Anyone can mint by paying for gas; the token URI must be an
///         ipfs:// URI pointing to a metadata JSON file already pinned
///         on Pinata.
contract NFTCollection is ERC721URIStorage, Ownable {
    /// @dev Auto-incrementing token id counter. Starts at 1 so token id 0
    ///      can be treated as "does not exist" without extra bookkeeping.
    uint256 private _nextTokenId = 1;

    /// @notice Emitted every time a new token is minted.
    event NFTMinted(uint256 indexed tokenId, address indexed creator, string tokenURI);

    error EmptyTokenURI();

    constructor() ERC721("DaFi Marketplace NFT", "DAFI") Ownable(msg.sender) {}

    /// @notice Mint a new NFT to the caller.
    /// @param _tokenURI ipfs:// URI of the metadata JSON (from Pinata).
    /// @return tokenId The id of the newly minted token.
    function mintNFT(string calldata _tokenURI) external returns (uint256 tokenId) {
        if (bytes(_tokenURI).length == 0) revert EmptyTokenURI();

        tokenId = _nextTokenId++;
        _safeMint(msg.sender, tokenId);
        _setTokenURI(tokenId, _tokenURI);

        emit NFTMinted(tokenId, msg.sender, _tokenURI);
    }

    /// @notice Total number of tokens minted so far.
    function totalSupply() external view returns (uint256) {
        return _nextTokenId - 1;
    }

    // The functions below are required overrides because this contract
    // inherits from two OpenZeppelin extensions that both touch these
    // functions (ERC721 + ERC721URIStorage).
    function tokenURI(uint256 tokenId) public view override(ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC721URIStorage) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
