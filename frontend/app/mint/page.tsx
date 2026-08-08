"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useWeb3 } from "@/lib/web3";

type Stage = "idle" | "uploading-image" | "uploading-metadata" | "minting" | "done" | "error";

export default function MintPage() {
  const { address, isCorrectNetwork, connect, getNftContract } = useWeb3();
  const router = useRouter();

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [traitType, setTraitType] = useState("");
  const [traitValue, setTraitValue] = useState("");
  const [stage, setStage] = useState<Stage>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [mintedTokenId, setMintedTokenId] = useState<number | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setErrorMsg("Please choose an image file.");
      return;
    }
    setErrorMsg("");
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function handleMint() {
    if (!address) {
      await connect();
      return;
    }
    if (!file || !name.trim() || !description.trim()) {
      setErrorMsg("Please add an image, name, and description.");
      return;
    }

    try {
      setErrorMsg("");

      // 1. Upload image to Pinata
      setStage("uploading-image");
      const imageForm = new FormData();
      imageForm.append("file", file);
      const imageRes = await fetch("/api/pinata/upload-file", { method: "POST", body: imageForm });
      const imageData = await imageRes.json();
      if (!imageRes.ok) throw new Error(imageData.error || "Image upload failed");

      // 2. Build + upload metadata JSON
      setStage("uploading-metadata");
      const metadata = {
        name: name.trim(),
        description: description.trim(),
        image: imageData.uri,
        attributes: traitType && traitValue ? [{ trait_type: traitType, value: traitValue }] : [],
        creator: address,
      };
      const metadataRes = await fetch("/api/pinata/upload-json", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(metadata),
      });
      const metadataData = await metadataRes.json();
      if (!metadataRes.ok) throw new Error(metadataData.error || "Metadata upload failed");

      // 3. Mint on-chain
      setStage("minting");
      const nft = await getNftContract();
      const tx = await nft.mintNFT(metadataData.uri);
      const receipt = await tx.wait();

      const mintedEvent = receipt.logs
        .map((log: any) => {
          try {
            return nft.interface.parseLog(log);
          } catch {
            return null;
          }
        })
        .find((e: any) => e?.name === "NFTMinted");

      const tokenId = mintedEvent ? Number(mintedEvent.args.tokenId) : null;
      setMintedTokenId(tokenId);
      setStage("done");
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.reason || err.message || "Something went wrong while minting.");
      setStage("error");
    }
  }

  if (stage === "done" && mintedTokenId !== null) {
    return (
      <div className="max-w-md mx-auto text-center card p-8">
        <h2 className="text-2xl font-bold mb-2">NFT Minted!</h2>
        <p className="text-gray-400 mb-6">Token #{mintedTokenId} is now in your wallet.</p>
        <div className="flex gap-3 justify-center">
          <button onClick={() => router.push(`/nft/${mintedTokenId}`)} className="btn-primary px-4 py-2 rounded-lg">
            View NFT
          </button>
          <button onClick={() => router.push("/dashboard")} className="px-4 py-2 rounded-lg border border-[#23242c]">
            Go to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const stageLabels: Record<Stage, string> = {
    idle: "Mint NFT",
    "uploading-image": "Uploading image to IPFS...",
    "uploading-metadata": "Uploading metadata to IPFS...",
    minting: "Confirm the transaction in your wallet...",
    done: "Done",
    error: "Try again",
  };

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-2xl font-bold mb-6">Create NFT</h1>

      {!isCorrectNetwork && address && (
        <p className="text-red-400 text-sm mb-4">You're on the wrong network. Switch to Sepolia to mint.</p>
      )}

      <div className="card p-6 space-y-4">
        <div>
          <label className="block text-sm text-gray-400 mb-2">Image</label>
          <label className="flex items-center justify-center h-48 border-2 border-dashed border-[#23242c] rounded-lg cursor-pointer overflow-hidden">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="preview" className="h-full w-full object-cover" />
            ) : (
              <span className="text-gray-500 text-sm">Click to upload an image</span>
            )}
            <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
          </label>
        </div>

        <div>
          <label className="block text-sm text-gray-400 mb-2">Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-[#0b0c10] border border-[#23242c] rounded-lg px-3 py-2"
            placeholder="e.g. Cosmic Voyager #1"
          />
        </div>

        <div>
          <label className="block text-sm text-gray-400 mb-2">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className="w-full bg-[#0b0c10] border border-[#23242c] rounded-lg px-3 py-2"
            placeholder="What makes this NFT interesting?"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm text-gray-400 mb-2">Trait type (optional)</label>
            <input
              value={traitType}
              onChange={(e) => setTraitType(e.target.value)}
              className="w-full bg-[#0b0c10] border border-[#23242c] rounded-lg px-3 py-2"
              placeholder="e.g. Background"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">Trait value (optional)</label>
            <input
              value={traitValue}
              onChange={(e) => setTraitValue(e.target.value)}
              className="w-full bg-[#0b0c10] border border-[#23242c] rounded-lg px-3 py-2"
              placeholder="e.g. Purple"
            />
          </div>
        </div>

        {errorMsg && <p className="text-red-400 text-sm">{errorMsg}</p>}

        <button
          onClick={handleMint}
          disabled={stage === "uploading-image" || stage === "uploading-metadata" || stage === "minting"}
          className="btn-primary w-full py-3 rounded-lg font-medium"
        >
          {address ? stageLabels[stage] : "Connect Wallet to Mint"}
        </button>
      </div>
    </div>
  );
}
