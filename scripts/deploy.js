const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);

  const NFTCollection = await hre.ethers.getContractFactory("NFTCollection");
  const nft = await NFTCollection.deploy();
  await nft.waitForDeployment();
  const nftAddress = await nft.getAddress();
  console.log("NFTCollection deployed to:", nftAddress);

  const NFTMarketplace = await hre.ethers.getContractFactory("NFTMarketplace");
  const marketplace = await NFTMarketplace.deploy();
  await marketplace.waitForDeployment();
  const marketplaceAddress = await marketplace.getAddress();
  console.log("NFTMarketplace deployed to:", marketplaceAddress);

  // Save addresses + ABIs where the frontend expects them.
  const network = hre.network.name;
  const deploymentInfo = {
    network,
    nftCollection: nftAddress,
    marketplace: marketplaceAddress,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
  };

  const outDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);
  fs.writeFileSync(
    path.join(outDir, `${network}.json`),
    JSON.stringify(deploymentInfo, null, 2)
  );

  // Also copy straight into the frontend so it always has the latest
  // addresses + ABIs without any manual copy-pasting.
  const frontendDir = path.join(__dirname, "..", "frontend", "lib", "generated");
  if (!fs.existsSync(frontendDir)) fs.mkdirSync(frontendDir, { recursive: true });

  fs.writeFileSync(
    path.join(frontendDir, "addresses.json"),
    JSON.stringify(
      { [network]: { nftCollection: nftAddress, marketplace: marketplaceAddress } },
      null,
      2
    )
  );

  const nftArtifact = await hre.artifacts.readArtifact("NFTCollection");
  const marketplaceArtifact = await hre.artifacts.readArtifact("NFTMarketplace");
  fs.writeFileSync(
    path.join(frontendDir, "NFTCollection.json"),
    JSON.stringify(nftArtifact.abi, null, 2)
  );
  fs.writeFileSync(
    path.join(frontendDir, "NFTMarketplace.json"),
    JSON.stringify(marketplaceArtifact.abi, null, 2)
  );

  console.log("\nSaved deployment info to deployments/" + network + ".json");
  console.log("Copied addresses + ABIs into frontend/lib/generated/");
  console.log("\nNext steps:");
  console.log("1. If this was Sepolia, run: npm run verify:sepolia");
  console.log("2. Set NEXT_PUBLIC_NFT_ADDRESS and NEXT_PUBLIC_MARKETPLACE_ADDRESS in frontend/.env.local");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
