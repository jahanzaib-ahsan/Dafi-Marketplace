"use client";

import Link from "next/link";
import { useWeb3 } from "@/lib/web3";

function shortAddress(addr: string) {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export default function Navbar() {
  const { address, connecting, isCorrectNetwork, connect, switchToSepolia } = useWeb3();

  return (
    <nav className="border-b border-[#23242c]">
      <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-bold text-lg">DaFi Marketplace</Link>
          <Link href="/" className="text-sm text-gray-300 hover:text-white">Marketplace</Link>
          <Link href="/mint" className="text-sm text-gray-300 hover:text-white">Mint</Link>
          <Link href="/dashboard" className="text-sm text-gray-300 hover:text-white">Dashboard</Link>
        </div>

        <div className="flex items-center gap-3">
          {address && !isCorrectNetwork && (
            <button
              onClick={switchToSepolia}
              className="text-sm px-3 py-2 rounded-lg bg-red-600 hover:bg-red-500"
            >
              Wrong network - switch to Sepolia
            </button>
          )}
          <button
            onClick={connect}
            disabled={connecting}
            className="btn-primary text-sm px-4 py-2 rounded-lg"
          >
            {address ? shortAddress(address) : connecting ? "Connecting..." : "Connect Wallet"}
          </button>
        </div>
      </div>
    </nav>
  );
}
