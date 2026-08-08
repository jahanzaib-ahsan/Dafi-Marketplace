import { NextRequest, NextResponse } from "next/server";

// Keeps the Pinata JWT on the server. Client sends the raw file as
// multipart/form-data; we forward it to Pinata and return the CID.
export async function POST(req: NextRequest) {
  const jwt = process.env.PINATA_JWT;
  if (!jwt) {
    return NextResponse.json({ error: "PINATA_JWT is not set on the server" }, { status: 500 });
  }

  const incomingForm = await req.formData();
  const file = incomingForm.get("file");
  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const pinataForm = new FormData();
  pinataForm.append("file", file);

  const res = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
    method: "POST",
    headers: { Authorization: `Bearer ${jwt}` },
    body: pinataForm,
  });

  if (!res.ok) {
    const text = await res.text();
    return NextResponse.json({ error: `Pinata upload failed: ${text}` }, { status: 502 });
  }

  const data = await res.json();
  return NextResponse.json({ cid: data.IpfsHash, uri: `ipfs://${data.IpfsHash}` });
}
