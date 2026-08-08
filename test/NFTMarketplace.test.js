const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("NFTMarketplace", function () {
  let nft, marketplace, owner, seller, buyer, other;
  const SAMPLE_URI = "ipfs://bafybeigsampleexamplecid/metadata.json";
  const PRICE = ethers.parseEther("1");

  async function mintAndApprove(signer, tokenId = 1) {
    await nft.connect(signer).mintNFT(SAMPLE_URI);
    await nft.connect(signer).approve(await marketplace.getAddress(), tokenId);
  }

  beforeEach(async function () {
    [owner, seller, buyer, other] = await ethers.getSigners();

    const NFTCollection = await ethers.getContractFactory("NFTCollection");
    nft = await NFTCollection.deploy();

    const NFTMarketplace = await ethers.getContractFactory("NFTMarketplace");
    marketplace = await NFTMarketplace.deploy();
  });

  describe("Listing", function () {
    it("lists an owned, approved NFT", async function () {
      await mintAndApprove(seller);
      await expect(marketplace.connect(seller).listItem(await nft.getAddress(), 1, PRICE))
        .to.emit(marketplace, "Listed")
        .withArgs(await nft.getAddress(), 1, seller.address, PRICE);

      const listing = await marketplace.getListing(await nft.getAddress(), 1);
      expect(listing.seller).to.equal(seller.address);
      expect(listing.price).to.equal(PRICE);
      expect(listing.active).to.equal(true);
    });

    it("reverts if the caller does not own the token", async function () {
      await mintAndApprove(seller);
      await expect(
        marketplace.connect(other).listItem(await nft.getAddress(), 1, PRICE)
      ).to.be.revertedWithCustomError(marketplace, "NotTokenOwner");
    });

    it("reverts if the marketplace is not approved", async function () {
      await nft.connect(seller).mintNFT(SAMPLE_URI);
      await expect(
        marketplace.connect(seller).listItem(await nft.getAddress(), 1, PRICE)
      ).to.be.revertedWithCustomError(marketplace, "MarketplaceNotApproved");
    });

    it("reverts on zero price", async function () {
      await mintAndApprove(seller);
      await expect(
        marketplace.connect(seller).listItem(await nft.getAddress(), 1, 0)
      ).to.be.revertedWithCustomError(marketplace, "PriceMustBeAboveZero");
    });

    it("reverts if the token is already listed", async function () {
      await mintAndApprove(seller);
      await marketplace.connect(seller).listItem(await nft.getAddress(), 1, PRICE);
      await expect(
        marketplace.connect(seller).listItem(await nft.getAddress(), 1, PRICE)
      ).to.be.revertedWithCustomError(marketplace, "AlreadyListed");
    });
  });

  describe("Cancelling", function () {
    beforeEach(async function () {
      await mintAndApprove(seller);
      await marketplace.connect(seller).listItem(await nft.getAddress(), 1, PRICE);
    });

    it("lets the seller cancel their own listing", async function () {
      await expect(marketplace.connect(seller).cancelListing(await nft.getAddress(), 1))
        .to.emit(marketplace, "ListingCancelled")
        .withArgs(await nft.getAddress(), 1, seller.address);

      const listing = await marketplace.getListing(await nft.getAddress(), 1);
      expect(listing.active).to.equal(false);
    });

    it("reverts if a non-seller tries to cancel", async function () {
      await expect(
        marketplace.connect(other).cancelListing(await nft.getAddress(), 1)
      ).to.be.revertedWithCustomError(marketplace, "NotSeller");
    });

    it("reverts when cancelling a non-listed token", async function () {
      await marketplace.connect(seller).cancelListing(await nft.getAddress(), 1);
      await expect(
        marketplace.connect(seller).cancelListing(await nft.getAddress(), 1)
      ).to.be.revertedWithCustomError(marketplace, "NotListed");
    });
  });

  describe("Buying", function () {
    beforeEach(async function () {
      await mintAndApprove(seller);
      await marketplace.connect(seller).listItem(await nft.getAddress(), 1, PRICE);
    });

    it("transfers the NFT and splits payment between seller and fees", async function () {
      const sellerBalanceBefore = await ethers.provider.getBalance(seller.address);

      await expect(
        marketplace.connect(buyer).buyItem(await nft.getAddress(), 1, { value: PRICE })
      )
        .to.emit(marketplace, "Sold")
        .withArgs(await nft.getAddress(), 1, buyer.address, seller.address, PRICE);

      expect(await nft.ownerOf(1)).to.equal(buyer.address);

      const fee = (PRICE * 250n) / 10000n;
      const expectedSellerProceeds = PRICE - fee;
      const sellerBalanceAfter = await ethers.provider.getBalance(seller.address);
      expect(sellerBalanceAfter - sellerBalanceBefore).to.equal(expectedSellerProceeds);

      expect(await marketplace.accumulatedFees()).to.equal(fee);
    });

    it("clears the listing after purchase", async function () {
      await marketplace.connect(buyer).buyItem(await nft.getAddress(), 1, { value: PRICE });
      const listing = await marketplace.getListing(await nft.getAddress(), 1);
      expect(listing.active).to.equal(false);
    });

    it("reverts on insufficient payment", async function () {
      await expect(
        marketplace.connect(buyer).buyItem(await nft.getAddress(), 1, { value: PRICE / 2n })
      ).to.be.revertedWithCustomError(marketplace, "InsufficientPayment");
    });

    it("reverts when buying a non-listed token", async function () {
      await marketplace.connect(buyer).buyItem(await nft.getAddress(), 1, { value: PRICE });
      await expect(
        marketplace.connect(other).buyItem(await nft.getAddress(), 1, { value: PRICE })
      ).to.be.revertedWithCustomError(marketplace, "NotListed");
    });

    it("refunds overpayment", async function () {
      const overpay = PRICE + ethers.parseEther("0.5");
      const buyerBalanceBefore = await ethers.provider.getBalance(buyer.address);

      const tx = await marketplace.connect(buyer).buyItem(await nft.getAddress(), 1, { value: overpay });
      const receipt = await tx.wait();
      const gasCost = receipt.gasUsed * receipt.gasPrice;

      const buyerBalanceAfter = await ethers.provider.getBalance(buyer.address);
      // Buyer should only be down PRICE + gas, not the full overpay amount.
      expect(buyerBalanceBefore - buyerBalanceAfter).to.equal(PRICE + gasCost);
    });
  });

  describe("Reselling", function () {
    it("allows a buyer to relist a purchased NFT", async function () {
      await mintAndApprove(seller);
      await marketplace.connect(seller).listItem(await nft.getAddress(), 1, PRICE);
      await marketplace.connect(buyer).buyItem(await nft.getAddress(), 1, { value: PRICE });

      const resalePrice = ethers.parseEther("2");
      await nft.connect(buyer).approve(await marketplace.getAddress(), 1);
      await expect(marketplace.connect(buyer).listItem(await nft.getAddress(), 1, resalePrice))
        .to.emit(marketplace, "Listed")
        .withArgs(await nft.getAddress(), 1, buyer.address, resalePrice);
    });
  });

  describe("Admin", function () {
    it("lets the owner update the fee within the cap", async function () {
      await marketplace.connect(owner).setFee(500);
      expect(await marketplace.feeBasisPoints()).to.equal(500);
    });

    it("reverts if fee exceeds the hard cap", async function () {
      await expect(marketplace.connect(owner).setFee(1500)).to.be.revertedWithCustomError(
        marketplace,
        "FeeTooHigh"
      );
    });

    it("reverts if a non-owner tries to update the fee", async function () {
      await expect(marketplace.connect(other).setFee(500)).to.be.reverted;
    });

    it("lets the owner withdraw accumulated fees", async function () {
      await mintAndApprove(seller);
      await marketplace.connect(seller).listItem(await nft.getAddress(), 1, PRICE);
      await marketplace.connect(buyer).buyItem(await nft.getAddress(), 1, { value: PRICE });

      const fee = (PRICE * 250n) / 10000n;
      await expect(marketplace.connect(owner).withdrawFees())
        .to.emit(marketplace, "FeesWithdrawn")
        .withArgs(owner.address, fee);

      expect(await marketplace.accumulatedFees()).to.equal(0);
    });
  });
});
