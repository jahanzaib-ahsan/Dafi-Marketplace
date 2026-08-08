import type { NFTMetadata } from "./contracts";

// Converts an ipfs:// URI into a fetchable https gateway URL.
export function toGatewayUrl(ipfsUri: string): string {
  if (!ipfsUri) return "";
  if (ipfsUri.startsWith("ipfs://")) {
    const cid = ipfsUri.replace("ipfs://", "");
    return `https://gateway.pinata.cloud/ipfs/${cid}`;
  }
  return ipfsUri;
}

export async function fetchMetadata(tokenUri: string): Promise<NFTMetadata | null> {
  try {
    const res = await fetch(toGatewayUrl(tokenUri));
    if (!res.ok) return null;
    return (await res.json()) as NFTMetadata;
  } catch (err) {
    console.error("Failed to fetch metadata for", tokenUri, err);
    return null;
  }
}
