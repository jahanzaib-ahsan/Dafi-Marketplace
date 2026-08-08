"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { parseEther, formatEther } from "ethers";
import { useWeb3 } from "@/lib/web3";
import { NFT_ADDRESS, MARKETPLACE_ADDRESS, Listing, NFTMetadata } from "@/lib/contracts";
import { fetchMetadata, toGatewayUrl } from "@/lib/ipfs";

type TxState = "idle" | "pending" | "confirming" | "success" | "error";

export default function NFTDetailPage() {
  const { id } = useParams<{ id: string }>();
  const tokenId = Number(id);
  const { address, getSigner, getNftContract, getMarketplaceContract } = useWeb3();

  const [owner, setOwner] = useState<string | null>(null);
  const [tokenUri, setTokenUri] = useState<string>("");
  const [metadata, setMetadata] = useState<NFTMetadata | null>(null);
  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);

  const [listPrice, setListPrice] = useState("");
  const [txState, setTxState] = useState<TxState>("idle");
  const [txError, setTxError] = useState("");

  async function refresh() {
    setLoading(true);
    try {
      const signer = await getSigner().catch(() => null);
      const nft = await getNftContract(signer ?? undefined);
      const marketplace = await getMarketplaceContract(signer ?? undefined);

      const [tokenOwner, uri, currentListing] = await Promise.all([
        nft.ownerOf(tokenId),
        nft.tokenURI(tokenId),
        marketplace.getListing(NFT_ADDRESS, tokenId),
      ]);

      setOwner(tokenOwner);
      setTokenUri(uri);
      setListing(currentListing);
      setMetadata(await fetchMetadata(uri));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!isNaN(tokenId)) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenId, address]);

  const isOwner = address && owner && address.toLowerCase() === owner.toLowerCase();
  const isSeller = address && listing?.active && address.toLowerCase() === listing.seller.toLowerCase();

  async function handleApproveAndList() {
    if (!listPrice || Number(listPrice) <= 0) {
      setTxError("Enter a valid price in ETH.");
      return;
    }
    try {
      setTxError("");
      setTxState("pending");
      const nft = await getNftContract();
      const marketplace = await getMarketplaceContract();

      const approvedAddress = await nft.getApproved(tokenId);
      if (approvedAddress.toLowerCase() !== MARKETPLACE_ADDRESS.toLowerCase()) {
        const approveTx = await nft.approve(MARKETPLACE_ADDRESS, tokenId);
        setTxState("confirming");
        await approveTx.wait();
      }

      setTxState("pending");
      const listTx = await marketplace.listItem(NFT_ADDRESS, tokenId, parseEther(listPrice));
      setTxState("confirming");
      await listTx.wait();

      setTxState("success");
      await refresh();
    } catch (err: any) {
      console.error(err);
      setTxError(err.reason || err.message || "Listing failed.");
      setTxState("error");
    }
  }

  async function handleCancel() {
    try {
      setTxError("");
      setTxState("pending");
      const marketplace = await getMarketplaceContract();
      const tx = await marketplace.cancelListing(NFT_ADDRESS, tokenId);
      setTxState("confirming");
      await tx.wait();
      setTxState("success");
      await refresh();
    } catch (err: any) {
      console.error(err);
      setTxError(err.reason || err.message || "Cancel failed.");
      setTxState("error");
    }
  }

  async function handleBuy() {
    if (!listing) return;
    try {
      setTxError("");
      setTxState("pending");
      const marketplace = await getMarketplaceContract();
      const tx = await marketplace.buyItem(NFT_ADDRESS, tokenId, { value: listing.price });
      setTxState("confirming");
      await tx.wait();
      setTxState("success");
      await refresh();
    } catch (err: any) {
      console.error(err);
      setTxError(err.reason || err.message || "Purchase failed. It may have been sold already.");
      setTxState("error");
    }
  }

  if (loading) return <p className="text-gray-400">Loading...</p>;

  return (
    <div className="grid md:grid-cols-2 gap-8">
      <div className="card overflow-hidden aspect-square">
        {metadata?.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={toGatewayUrl(metadata.image)} alt={metadata.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-500">No image</div>
        )}
      </div>

      <div>
        <h1 className="text-2xl font-bold">{metadata?.name || `Token #${tokenId}`}</h1>
        <p className="text-gray-400 mt-2">{metadata?.description}</p>

        <div className="mt-4 text-sm text-gray-400 space-y-1">
          <p>Token ID: {tokenId}</p>
          <p>Contract: {NFT_ADDRESS}</p>
          <p>Owner: {owner}</p>
          <p>
            Status:{" "}
            {listing?.active ? (
              <span className="text-green-400">Listed for {formatEther(listing.price)} ETH</span>
            ) : (
              <span className="text-gray-500">Not listed</span>
            )}
          </p>
        </div>

        {metadata?.attributes && metadata.attributes.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {metadata.attributes.map((a, i) => (
              <span key={i} className="text-xs px-3 py-1 rounded-full border border-[#23242c] text-gray-300">
                {a.trait_type}: {a.value}
              </span>
            ))}
          </div>
        )}

        <div className="mt-6 card p-5">
          {!address && <p className="text-gray-400 text-sm">Connect your wallet to buy, list, or manage this NFT.</p>}

          {address && isOwner && !listing?.active && (
            <div className="space-y-3">
              <label className="block text-sm text-gray-400">List for sale (ETH)</label>
              <input
                value={listPrice}
                onChange={(e) => setListPrice(e.target.value)}
                placeholder="0.05"
                className="w-full bg-[#0b0c10] border border-[#23242c] rounded-lg px-3 py-2"
              />
              <button
                onClick={handleApproveAndList}
                disabled={txState === "pending" || txState === "confirming"}
                className="btn-primary w-full py-2 rounded-lg"
              >
                {txState === "pending" && "Confirm approval in wallet..."}
                {txState === "confirming" && "Waiting for confirmation..."}
                {(txState === "idle" || txState === "success" || txState === "error") && "List NFT"}
              </button>
            </div>
          )}

          {address && isSeller && listing?.active && (
            <button
              onClick={handleCancel}
              disabled={txState === "pending" || txState === "confirming"}
              className="w-full py-2 rounded-lg border border-red-500 text-red-400 hover:bg-red-500/10"
            >
              Cancel Listing
            </button>
          )}

          {address && !isOwner && listing?.active && (
            <button
              onClick={handleBuy}
              disabled={txState === "pending" || txState === "confirming"}
              className="btn-primary w-full py-2 rounded-lg"
            >
              {txState === "pending" && "Confirm purchase in wallet..."}
              {txState === "confirming" && "Waiting for confirmation..."}
              {(txState === "idle" || txState === "success" || txState === "error") &&
                `Buy for ${formatEther(listing.price)} ETH`}
            </button>
          )}

          {txError && <p className="text-red-400 text-sm mt-3">{txError}</p>}
          {txState === "success" && <p className="text-green-400 text-sm mt-3">Transaction confirmed.</p>}
        </div>
      </div>
    </div>
  );
}
