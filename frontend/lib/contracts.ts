// Central place the rest of the app reads contract info from.
// Addresses come from env vars so you never hardcode them - deploy.js
// also writes lib/generated/addresses.json as a reference/backup.

export const NFT_ADDRESS = process.env.NEXT_PUBLIC_NFT_ADDRESS || "";
export const MARKETPLACE_ADDRESS = process.env.NEXT_PUBLIC_MARKETPLACE_ADDRESS || "";

// Sepolia testnet
export const CHAIN_ID_HEX = "0xaa36a7"; // 11155111
export const CHAIN_ID_DECIMAL = 11155111;

export const NFT_ABI = [
  "function mintNFT(string tokenURI) returns (uint256)",
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function tokenURI(uint256 tokenId) view returns (string)",
  "function totalSupply() view returns (uint256)",
  "function approve(address to, uint256 tokenId)",
  "function getApproved(uint256 tokenId) view returns (address)",
  "function isApprovedForAll(address owner, address operator) view returns (bool)",
  "function setApprovalForAll(address operator, bool approved)",
  "event NFTMinted(uint256 indexed tokenId, address indexed creator, string tokenURI)",
  "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)",
];

export const MARKETPLACE_ABI = [
  "function listItem(address nftContract, uint256 tokenId, uint256 price)",
  "function cancelListing(address nftContract, uint256 tokenId)",
  "function updateListingPrice(address nftContract, uint256 tokenId, uint256 newPrice)",
  "function buyItem(address nftContract, uint256 tokenId) payable",
  "function getListing(address nftContract, uint256 tokenId) view returns (tuple(address seller, uint256 price, bool active))",
  "function feeBasisPoints() view returns (uint256)",
  "event Listed(address indexed nftContract, uint256 indexed tokenId, address indexed seller, uint256 price)",
  "event ListingCancelled(address indexed nftContract, uint256 indexed tokenId, address indexed seller)",
  "event Sold(address indexed nftContract, uint256 indexed tokenId, address indexed buyer, address seller, uint256 price)",
];

export interface Listing {
  seller: string;
  price: bigint;
  active: boolean;
}

export interface NFTMetadata {
  name: string;
  description: string;
  image: string;
  attributes?: { trait_type: string; value: string }[];
  creator?: string;
}
