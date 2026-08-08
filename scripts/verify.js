const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

// Reads deployments/<network>.json (written by deploy.js) and verifies
// both contracts on Etherscan. Both contracts take no constructor
// arguments, so no extra args are needed.
async function main() {
  const network = hre.network.name;
  const filePath = path.join(__dirname, "..", "deployments", `${network}.json`);

  if (!fs.existsSync(filePath)) {
    throw new Error(`No deployment file found for network "${network}". Run deploy.js first.`);
  }

  const { nftCollection, marketplace } = JSON.parse(fs.readFileSync(filePath, "utf8"));

  console.log("Verifying NFTCollection at", nftCollection);
  await hre.run("verify:verify", { address: nftCollection, constructorArguments: [] });

  console.log("Verifying NFTMarketplace at", marketplace);
  await hre.run("verify:verify", { address: marketplace, constructorArguments: [] });

  console.log("\nDone. Copy the Etherscan links into your submission checklist.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
