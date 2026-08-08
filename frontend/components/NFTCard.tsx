"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatEther } from "ethers";
import { fetchMetadata, toGatewayUrl } from "@/lib/ipfs";
import type { NFTMetadata } from "@/lib/contracts";

export default function NFTCard({
  tokenId,
  tokenUri,
  price,
}: {
  tokenId: number;
  tokenUri: string;
  price?: bigint;
}) {
  const [metadata, setMetadata] = useState<NFTMetadata | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchMetadata(tokenUri).then((meta) => {
      if (!cancelled) {
        setMetadata(meta);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [tokenUri]);

  return (
    <Link href={`/nft/${tokenId}`} className="card overflow-hidden hover:border-[#6c5ce7] transition-colors block">
      <div className="aspect-square bg-[#0b0c10] flex items-center justify-center">
        {loading ? (
          <div className="animate-pulse w-full h-full bg-[#1c1d24]" />
        ) : metadata?.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={toGatewayUrl(metadata.image)} alt={metadata.name} className="w-full h-full object-cover" />
        ) : (
          <span className="text-gray-500 text-sm">No image</span>
        )}
      </div>
      <div className="p-4">
        <p className="font-semibold truncate">{metadata?.name || `Token #${tokenId}`}</p>
        <p className="text-xs text-gray-400 mt-1">Token ID {tokenId}</p>
        {price !== undefined && (
          <p className="mt-2 text-[#a29bfe] font-medium">{formatEther(price)} ETH</p>
        )}
      </div>
    </Link>
  );
}
