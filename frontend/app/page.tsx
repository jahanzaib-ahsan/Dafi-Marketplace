"use client";

import { useEffect, useState } from "react";
import { JsonRpcProvider } from "ethers";
import { useWeb3 } from "@/lib/web3";
import { NFT_ABI, NFT_ADDRESS, MARKETPLACE_ABI, MARKETPLACE_ADDRESS } from "@/lib/contracts";
import { Contract } from "ethers";
import NFTCard from "@/components/NFTCard";

interface ActiveListing {
  tokenId: number;
  tokenUri: string;
  price: bigint;
}

export default function MarketplacePage() {
  const { getSigner } = useWeb3();
  const [listings, setListings] = useState<ActiveListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        // Read-only calls don't need a connected wallet, but MetaMask's
        // injected provider works fine as a read provider too.
        const runner =
          typeof window !== "undefined" && (window as any).ethereum
            ? new (await import("ethers")).BrowserProvider((window as any).ethereum)
            : null;

        if (!NFT_ADDRESS || !MARKETPLACE_ADDRESS) {
          setError("Contract addresses are not configured yet. Set NEXT_PUBLIC_NFT_ADDRESS and NEXT_PUBLIC_MARKETPLACE_ADDRESS in frontend/.env.local.");
          setLoading(false);
          return;
        }
        if (!runner) {
          setError("Install MetaMask to browse the marketplace.");
          setLoading(false);
          return;
        }

        const nft = new Contract(NFT_ADDRESS, NFT_ABI, runner);
        const marketplace = new Contract(MARKETPLACE_ADDRESS, MARKETPLACE_ABI, runner);

        const totalSupply: bigint = await nft.totalSupply();
        const results: ActiveListing[] = [];

        for (let id = 1; id <= Number(totalSupply); id++) {
          const listing = await marketplace.getListing(NFT_ADDRESS, id);
          if (listing.active) {
            const tokenUri: string = await nft.tokenURI(id);
            results.push({ tokenId: id, tokenUri, price: listing.price });
          }
        }

        setListings(results);
      } catch (err) {
        console.error(err);
        setError("Failed to load listings. Check that contracts are deployed and addresses are set.");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Marketplace</h1>
        <p className="text-gray-400 mt-2">Browse NFTs currently listed for sale on Sepolia.</p>
      </div>

      {error && <p className="text-red-400">{error}</p>}

      {loading && !error && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="card aspect-square animate-pulse bg-[#1c1d24]" />
          ))}
        </div>
      )}

      {!loading && !error && listings.length === 0 && (
        <p className="text-gray-400">No active listings yet. Be the first to mint and list an NFT.</p>
      )}

      {!loading && !error && listings.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {listings.map((l) => (
            <NFTCard key={l.tokenId} tokenId={l.tokenId} tokenUri={l.tokenUri} price={l.price} />
          ))}
        </div>
      )}
    </div>
  );
}
