# DaFi NFT Marketplace — Session 3 Assignment

ERC-721 NFT + escrow-free marketplace (mint, list, buy, cancel, resell),
Hardhat tests, Sepolia deployment scripts, and a Next.js frontend.

## What's here vs. what you still need to do

**Already built for you (working code):**
- `contracts/NFTCollection.sol` — ERC-721 mint contract
- `contracts/NFTMarketplace.sol` — listing/buying/cancel/resell + fees + reentrancy guard
- `test/*.test.js` — Hardhat tests covering all required success/failure cases
- `scripts/deploy.js` / `scripts/verify.js` — deploy + auto-verify + auto-copy ABIs/addresses to the frontend
- `frontend/` — Next.js app: connect wallet, mint (with Pinata upload), marketplace browse, NFT detail (list/buy/cancel), dashboard

**You still need to do (needs your own accounts/credentials — I can't do this part for you):**
1. Create a free Pinata account and get a JWT
2. Get a free Sepolia RPC URL (Alchemy or Infura) and some Sepolia test ETH
3. Run everything locally, deploy to Sepolia, verify on Etherscan
4. Deploy the frontend to Vercel
5. Record the demo video, write the LinkedIn post, fill out the submission checklist

Everything below is the exact sequence to go from these files to a finished submission.

---

## Step 1 — Install dependencies

```bash
# from the project root (contracts)
npm install

# frontend
cd frontend
npm install
cd ..
```

## Step 2 — Run tests locally (no accounts needed yet)

```bash
npm run compile
npm test
```

All tests in `test/NFTCollection.test.js` and `test/NFTMarketplace.test.js` should pass.
This alone satisfies the "Hardhat tests" requirement — do this first before touching testnets.

## Step 3 — Get your accounts (do this while tests run)

**Pinata (for IPFS uploads):**
1. Sign up free at https://app.pinata.cloud
2. Go to Developers → API Keys → New Key → give it pinning permissions
3. Copy the **JWT** (not the API key/secret) — you'll paste it into `frontend/.env.local`

**Sepolia RPC (for deployment):**
1. Sign up free at https://www.alchemy.com (or infura.io)
2. Create an app on the **Sepolia** network, copy the HTTPS RPC URL
3. Get free Sepolia test ETH from a faucet, e.g. https://sepoliafaucet.com or https://www.alchemy.com/faucets/ethereum-sepolia (you need a small amount to pay gas for deployment + minting)

**Etherscan API key (for contract verification):**
1. Sign up free at https://etherscan.io/register → https://etherscan.io/myapikey

## Step 4 — Configure environment variables

```bash
cp .env.example .env
```
Fill in `SEPOLIA_RPC_URL`, `PRIVATE_KEY` (export from MetaMask — use a wallet with only test ETH, never your main wallet), and `ETHERSCAN_API_KEY`.

## Step 5 — Deploy to Sepolia

```bash
npm run deploy:sepolia
```

This deploys both contracts and **automatically writes** the addresses and ABIs into
`frontend/lib/generated/` — no manual copy-pasting needed. Then verify:

```bash
npm run verify:sepolia
```

Save the two Etherscan links it gives you — you need them for the submission checklist.

## Step 6 — Connect the frontend

```bash
cd frontend
cp .env.local.example .env.local
```

Open `.env.local` and fill in:
- `NEXT_PUBLIC_NFT_ADDRESS` / `NEXT_PUBLIC_MARKETPLACE_ADDRESS` — copy from `deployments/sepolia.json` (or `frontend/lib/generated/addresses.json`) at the project root
- `PINATA_JWT` — from Step 3

```bash
npm run dev
```

Open http://localhost:3000, connect MetaMask (make sure it's on Sepolia), and run through the flow:
mint → list → switch MetaMask account → buy → dashboard.

## Step 7 — Deploy the frontend to Vercel

1. Push this whole folder to a GitHub repo
2. Go to https://vercel.com → New Project → import the repo
3. **Set the root directory to `frontend`** (important — the Hardhat project and Next.js app are separate)
4. Add the same three environment variables from `.env.local` in Vercel's project settings
5. Deploy

## Step 8 — Test end-to-end on the live site

Use two different MetaMask accounts (both funded with Sepolia ETH) to mint from one and buy from the other, confirming the full lifecycle actually works on the deployed site, not just localhost.

---

## How the pieces connect (for your video/LinkedIn explanation)

1. **Mint**: frontend uploads image → Pinata (`/api/pinata/upload-file`) → gets an image CID → builds metadata JSON → uploads that → Pinata (`/api/pinata/upload-json`) → gets a metadata CID → calls `NFTCollection.mintNFT(ipfs://metadataCID)`.
2. **List**: seller calls `approve()` on the NFT (or the marketplace checks `isApprovedForAll`), then `NFTMarketplace.listItem(nftAddress, tokenId, price)`. The NFT stays in the seller's wallet — only approval is granted.
3. **Buy**: buyer calls `buyItem()` with `msg.value >= price`. The contract deletes the listing, transfers the NFT via `safeTransferFrom`, pays the seller (price minus the marketplace fee), and refunds any overpayment — all reentrancy-guarded.
4. **Resell**: since ownership actually transferred to the buyer, they can immediately call `listItem()` again on the same token — no special "resell" function needed, it's the same `listItem` flow.
5. **Frontend reads**: `NFTCollection.totalSupply()` gives the token count; the marketplace and dashboard pages loop over token ids and call `getListing()` / `ownerOf()` to build the UI. (This is a simple approach appropriate for a class project — a production app would use an event indexer instead of looping.)

## Troubleshooting

| Problem | Fix |
|---|---|
| MetaMask won't connect | Make sure it's installed and unlocked; check browser console |
| "Wrong network" banner | Click it to auto-switch/add Sepolia in MetaMask |
| Mint button does nothing | Open dev tools → check for a Pinata error (usually a missing/invalid `PINATA_JWT`) |
| `MarketplaceNotApproved` revert | Approval transaction didn't confirm before listing — the app handles this automatically, but check the first tx confirmed |
| Listings not showing up | Confirm `NEXT_PUBLIC_NFT_ADDRESS`/`NEXT_PUBLIC_MARKETPLACE_ADDRESS` match what you deployed, and that you're connected to Sepolia |
| Vercel build fails | Make sure the project root is set to `frontend`, not the repo root |

## Still on you before Tuesday

- [ ] Record the demo video (script is basically Section 8 of the assignment PDF, in order)
- [ ] Write the LinkedIn post, tag DaFi Labs and EmpRadar.ai
- [ ] Fill in the final README with your live Vercel link, contract addresses, and Etherscan links
- [ ] Double check nothing in `.env` / `.env.local` got committed to GitHub (both are already gitignored below)
