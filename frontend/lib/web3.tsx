"use client";

import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";
import { BrowserProvider, JsonRpcSigner, Contract } from "ethers";
import { CHAIN_ID_HEX, NFT_ABI, NFT_ADDRESS, MARKETPLACE_ABI, MARKETPLACE_ADDRESS } from "./contracts";

interface Web3ContextValue {
  address: string | null;
  chainId: string | null;
  connecting: boolean;
  isCorrectNetwork: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
  getSigner: () => Promise<JsonRpcSigner>;
  getNftContract: (signerOrProvider?: any) => Promise<Contract>;
  getMarketplaceContract: (signerOrProvider?: any) => Promise<Contract>;
  switchToSepolia: () => Promise<void>;
}

const Web3Context = createContext<Web3ContextValue | null>(null);

export function Web3Provider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [chainId, setChainId] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  const getEthereum = () => (typeof window !== "undefined" ? (window as any).ethereum : undefined);

  const connect = useCallback(async () => {
    const eth = getEthereum();
    if (!eth) {
      alert("MetaMask not detected. Please install it from metamask.io");
      return;
    }
    setConnecting(true);
    try {
      const accounts: string[] = await eth.request({ method: "eth_requestAccounts" });
      const currentChainId: string = await eth.request({ method: "eth_chainId" });
      setAddress(accounts[0] ?? null);
      setChainId(currentChainId);
    } catch (err) {
      console.error("Wallet connection failed", err);
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    setAddress(null);
  }, []);

  const switchToSepolia = useCallback(async () => {
    const eth = getEthereum();
    if (!eth) return;
    try {
      await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_ID_HEX }] });
    } catch (err: any) {
      // 4902 = chain not added to MetaMask yet
      if (err?.code === 4902) {
        await eth.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: CHAIN_ID_HEX,
              chainName: "Sepolia",
              nativeCurrency: { name: "SepoliaETH", symbol: "ETH", decimals: 18 },
              rpcUrls: ["https://rpc.sepolia.org"],
              blockExplorerUrls: ["https://sepolia.etherscan.io"],
            },
          ],
        });
      } else {
        console.error("Network switch failed", err);
      }
    }
  }, []);

  useEffect(() => {
    const eth = getEthereum();
    if (!eth) return;

    const handleAccountsChanged = (accounts: string[]) => setAddress(accounts[0] ?? null);
    const handleChainChanged = (newChainId: string) => setChainId(newChainId);

    eth.on?.("accountsChanged", handleAccountsChanged);
    eth.on?.("chainChanged", handleChainChanged);

    // Restore silently if already authorized (no popup).
    eth.request({ method: "eth_accounts" }).then((accounts: string[]) => {
      if (accounts[0]) setAddress(accounts[0]);
    });
    eth.request({ method: "eth_chainId" }).then(setChainId);

    return () => {
      eth.removeListener?.("accountsChanged", handleAccountsChanged);
      eth.removeListener?.("chainChanged", handleChainChanged);
    };
  }, []);

  const getSigner = useCallback(async () => {
    const eth = getEthereum();
    if (!eth) throw new Error("No wallet found");
    const provider = new BrowserProvider(eth);
    return provider.getSigner();
  }, []);

  const getNftContract = useCallback(async (signerOrProvider?: any) => {
    const runner = signerOrProvider ?? (await getSigner());
    return new Contract(NFT_ADDRESS, NFT_ABI, runner);
  }, [getSigner]);

  const getMarketplaceContract = useCallback(async (signerOrProvider?: any) => {
    const runner = signerOrProvider ?? (await getSigner());
    return new Contract(MARKETPLACE_ADDRESS, MARKETPLACE_ABI, runner);
  }, [getSigner]);

  const value: Web3ContextValue = {
    address,
    chainId,
    connecting,
    isCorrectNetwork: chainId === CHAIN_ID_HEX,
    connect,
    disconnect,
    getSigner,
    getNftContract,
    getMarketplaceContract,
    switchToSepolia,
  };

  return <Web3Context.Provider value={value}>{children}</Web3Context.Provider>;
}

export function useWeb3() {
  const ctx = useContext(Web3Context);
  if (!ctx) throw new Error("useWeb3 must be used inside Web3Provider");
  return ctx;
}
