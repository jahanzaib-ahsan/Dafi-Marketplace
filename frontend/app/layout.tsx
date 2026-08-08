import type { Metadata } from "next";
import "./globals.css";
import { Web3Provider } from "@/lib/web3";
import Navbar from "@/components/Navbar";

export const metadata: Metadata = {
  title: "DaFi NFT Marketplace",
  description: "ERC-721 NFT Marketplace - DaFi Labs Session 3 Assignment",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <Web3Provider>
          <Navbar />
          <main className="max-w-6xl mx-auto px-4 py-8">{children}</main>
        </Web3Provider>
      </body>
    </html>
  );
}
