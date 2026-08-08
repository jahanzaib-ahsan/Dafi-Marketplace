const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("NFTCollection", function () {
  let nft, owner, alice, bob;
  const SAMPLE_URI = "ipfs://bafybeigsampleexamplecid/metadata.json";

  beforeEach(async function () {
    [owner, alice, bob] = await ethers.getSigners();
    const NFTCollection = await ethers.getContractFactory("NFTCollection");
    nft = await NFTCollection.deploy();
  });

  describe("Minting", function () {
    it("mints a token to the caller with the given URI", async function () {
      await expect(nft.connect(alice).mintNFT(SAMPLE_URI))
        .to.emit(nft, "NFTMinted")
        .withArgs(1, alice.address, SAMPLE_URI);

      expect(await nft.ownerOf(1)).to.equal(alice.address);
      expect(await nft.tokenURI(1)).to.equal(SAMPLE_URI);
    });

    it("increments token ids across multiple mints", async function () {
      await nft.connect(alice).mintNFT(SAMPLE_URI);
      await nft.connect(bob).mintNFT(SAMPLE_URI);

      expect(await nft.ownerOf(1)).to.equal(alice.address);
      expect(await nft.ownerOf(2)).to.equal(bob.address);
      expect(await nft.totalSupply()).to.equal(2);
    });

    it("reverts when the token URI is empty", async function () {
      await expect(nft.connect(alice).mintNFT("")).to.be.revertedWithCustomError(nft, "EmptyTokenURI");
    });
  });

  describe("Ownership & transfers", function () {
    it("allows the owner to transfer the token", async function () {
      await nft.connect(alice).mintNFT(SAMPLE_URI);
      await nft.connect(alice).transferFrom(alice.address, bob.address, 1);
      expect(await nft.ownerOf(1)).to.equal(bob.address);
    });

    it("reverts when a non-owner tries to transfer", async function () {
      await nft.connect(alice).mintNFT(SAMPLE_URI);
      await expect(
        nft.connect(bob).transferFrom(alice.address, bob.address, 1)
      ).to.be.reverted;
    });

    it("supports the ERC721 interface", async function () {
      const ERC721_INTERFACE_ID = "0x80ac58cd";
      expect(await nft.supportsInterface(ERC721_INTERFACE_ID)).to.equal(true);
    });
  });
});
