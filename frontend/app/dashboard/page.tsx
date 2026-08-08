"use client";

import { useEffect, useState } from "react";
import { useWeb3 } from "@/lib/web3";
import { NFT_ADDRESS } from "@/lib/contracts";
import NFTCard from "@/components/NFTCard";

interface OwnedToken {
  tokenId: number;
  tokenUri: string;
  listed: boolean;
  price?: bigint;
}

type Tab = "owned" | "listed" | "sold";

export default function DashboardPage() {
  const { address, connect, getNftContract, getMarketplaceContract } = useWeb3();
  const [tab, setTab] = useState<Tab>("owned");
  const [owned, setOwned] = useState<OwnedToken[]>([]);
  const [sold, setSold] = useState<{ tokenId: number; price: bigint }[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!address) return;
    const walletAddress = address; // non-null copy so TypeScript doesn't complain inside the async closure

    async function load() {
      setLoading(true);
      try {
        const nft = await getNftContract();
        const marketplace = await getMarketplaceContract();
        const totalSupply: bigint = await nft.totalSupply();

        const ownedResults: OwnedToken[] = [];
        const soldResults: { tokenId: number; price: bigint }[] = [];

        // Scans every token. Fine for a class assignment's scale; a real
        // production app would use an indexer (e.g. The Graph) instead.
        for (let id = 1; id <= Number(totalSupply); id++) {
          const currentOwner: string = await nft.ownerOf(id).catch(() => null);
          const listing = await marketplace.getListing(NFT_ADDRESS, id);

          if (currentOwner?.toLowerCase() === walletAddress.toLowerCase()) {
            const tokenUri: string = await nft.tokenURI(id);
            ownedResults.push({ tokenId: id, tokenUri, listed: listing.active, price: listing.price });
          }

          // "Sold" here means: this wallet was the seller on a listing
          // that is no longer active and it's no longer the owner - a
          // simple heuristic without needing a Sold-event indexer.
          if (
            !listing.active &&
            listing.seller?.toLowerCase() === walletAddress.toLowerCase() &&
            currentOwner?.toLowerCase() !== walletAddress.toLowerCase()
          ) {
            soldResults.push({ tokenId: id, price: listing.price });
          }
        }

        setOwned(ownedResults);
        setSold(soldResults);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [address]);

  if (!address) {
    return (
      <div className="text-center py-16">
        <p className="text-gray-400 mb-4">Connect your wallet to see your NFTs.</p>
        <button onClick={connect} className="btn-primary px-4 py-2 rounded-lg">
          Connect Wallet
        </button>
      </div>
    );
  }

  const listedOnly = owned.filter((t) => t.listed);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">My Dashboard</h1>

      <div className="flex gap-4 mb-6 border-b border-[#23242c]">
        {(["owned", "listed", "sold"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`pb-3 px-1 text-sm capitalize ${
              tab === t ? "border-b-2 border-[#6c5ce7] text-white" : "text-gray-500"
            }`}
          >
            {t} {t === "owned" ? `(${owned.length})` : t === "listed" ? `(${listedOnly.length})` : `(${sold.length})`}
          </button>
        ))}
      </div>

      {loading && <p className="text-gray-400">Loading your NFTs...</p>}

      {!loading && tab === "owned" && (
        owned.length === 0 ? (
          <p className="text-gray-400">You don't own any NFTs yet. Mint one to get started.</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {owned.map((t) => (
              <NFTCard key={t.tokenId} tokenId={t.tokenId} tokenUri={t.tokenUri} price={t.listed ? t.price : undefined} />
            ))}
          </div>
        )
      )}

      {!loading && tab === "listed" && (
        listedOnly.length === 0 ? (
          <p className="text-gray-400">You don't have any active listings.</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {listedOnly.map((t) => (
              <NFTCard key={t.tokenId} tokenId={t.tokenId} tokenUri={t.tokenUri} price={t.price} />
            ))}
          </div>
        )
      )}

      {!loading && tab === "sold" && (
        sold.length === 0 ? (
          <p className="text-gray-400">No sales yet.</p>
        ) : (
          <ul className="space-y-2">
            {sold.map((s) => (
              <li key={s.tokenId} className="card p-4 flex justify-between">
                <span>Token #{s.tokenId}</span>
                <span className="text-[#a29bfe]">{(Number(s.price) / 1e18).toFixed(4)} ETH</span>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}