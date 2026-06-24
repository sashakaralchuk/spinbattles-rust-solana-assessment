"use client";

import bs58 from "bs58";
import { useCallback, useEffect, useState } from "react";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:8081";
const WALLET_MESSAGE = "Verify wallet ownership";

type PhantomProvider = {
  isPhantom?: boolean;
  publicKey?: { toString: () => string };
  connect: () => Promise<{ publicKey: { toString: () => string } }>;
  disconnect: () => Promise<void>;
  signMessage: (
    message: Uint8Array,
    display?: "utf8" | "hex"
  ) => Promise<{ signature: Uint8Array }>;
};

declare global {
  interface Window {
    solana?: PhantomProvider;
  }
}

type BalanceResponse = {
  balance_ui: string;
};

type PendingReward = {
  battle_id: string;
  battle_name: string;
  reward: string;
  reward_lamports: string;
  timestamp: number;
};

type PendingRewardsResponse = {
  pending_rewards: PendingReward[];
};

type SignClaimResponse = {
  success: boolean;
  signature: string;
  signer_pubkey: string;
  battle_id: string;
  amount: string;
  amount_lamports: string;
  expires_at: number;
  usage: string;
};

type ApiErrorResponse = {
  error?: string;
};

function getPhantomProvider() {
  if (typeof window === "undefined") {
    return undefined;
  }

  return window.solana?.isPhantom ? window.solana : undefined;
}

async function getApiErrorMessage(response: Response) {
  try {
    const data = (await response.json()) as ApiErrorResponse;
    if (data.error) {
      return data.error;
    }
  } catch {
    // Fall back to status text below when the response is not JSON.
  }

  return response.statusText || `Request failed with ${response.status}`;
}

export default function Home() {
  const [provider, setProvider] = useState<PhantomProvider | undefined>();
  const [address, setAddress] = useState<string>("");
  const [balance, setBalance] = useState<string>("");
  const [pendingRewards, setPendingRewards] = useState<PendingReward[]>([]);
  const [claimAuth, setClaimAuth] = useState<SignClaimResponse | null>(null);
  const [status, setStatus] = useState<string>("Install or connect Phantom to start.");
  const [loading, setLoading] = useState(false);

  const detectWallet = useCallback(() => {
    const phantom = getPhantomProvider();
    setProvider(phantom);

    if (phantom?.publicKey) {
      setAddress(phantom.publicKey.toString());
      setStatus("Phantom connected.");
    } else if (!phantom) {
      setStatus("Phantom wallet was not found in this browser.");
    }

    return phantom;
  }, []);

  useEffect(() => {
    detectWallet();
    const timer = window.setTimeout(detectWallet, 750);
    return () => window.clearTimeout(timer);
  }, [detectWallet]);

  const fetchJson = useCallback(async <T,>(path: string, init?: RequestInit): Promise<T> => {
    const response = await fetch(`${BACKEND_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers
      }
    });

    if (!response.ok) {
      throw new Error(await getApiErrorMessage(response));
    }

    return response.json() as Promise<T>;
  }, []);

  const refreshRewards = useCallback(async () => {
    if (!address) {
      setBalance("");
      setPendingRewards([]);
      return;
    }

    setLoading(true);
    setStatus("Loading local reward data...");

    try {
      const [balanceData, pendingData] = await Promise.all([
        fetchJson<BalanceResponse>(`/api/wallet/${address}/balance`),
        fetchJson<PendingRewardsResponse>(`/api/rewards/pending/${address}`)
      ]);

      setBalance(balanceData.balance_ui);
      setPendingRewards(pendingData.pending_rewards);
      setStatus("Rewards loaded. Request a claim signature to continue.");
    } catch (error) {
      setStatus(
        error instanceof Error
          ? `Could not load reward data: ${error.message}`
          : "Could not load reward data."
      );
    } finally {
      setLoading(false);
    }
  }, [address, fetchJson]);

  const connectWallet = async () => {
    const wallet = provider ?? detectWallet();
    if (!wallet) {
      setStatus("Phantom wallet was not found in this browser.");
      return;
    }

    setLoading(true);
    setStatus("Connecting Phantom...");

    try {
      const response = await wallet.connect();
      setProvider(wallet);
      setAddress(response.publicKey.toString());
      setStatus("Phantom connected. Loading rewards...");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to connect Phantom.");
    } finally {
      setLoading(false);
    }
  };

  const disconnectWallet = async () => {
    await provider?.disconnect();
    setAddress("");
    setBalance("");
    setPendingRewards([]);
    setClaimAuth(null);
    setStatus("Wallet disconnected.");
  };

  useEffect(() => {
    if (address) {
      void refreshRewards();
    }
  }, [address, refreshRewards]);

  const requestClaimSignature = async (battleId: string) => {
    if (!address || !provider) {
      setStatus("Wallet does not support message signing.");
      return;
    }

    setClaimAuth(null);
    setLoading(true);
    setStatus("Signing wallet ownership message...");

    try {
      const encodedMessage = new TextEncoder().encode(WALLET_MESSAGE);
      const { signature } = await provider.signMessage(encodedMessage, "utf8");

      setStatus("Requesting backend claim authorization...");
      const auth = await fetchJson<SignClaimResponse>("/api/rewards/sign", {
        method: "POST",
        body: JSON.stringify({
          address,
          wallet_signature: bs58.encode(signature),
          wallet_message: WALLET_MESSAGE,
          battle_id: battleId
        })
      });

      setClaimAuth(auth);
      setStatus("Backend claim authorization received.");
    } catch (error) {
      setStatus(
        error instanceof Error
          ? `Claim signature request failed: ${error.message}`
          : "Claim signature request failed."
      );
    } finally {
      setLoading(false);
    }
  };

  const buttonClass =
    "rounded-lg bg-violet-600 px-4 py-3 font-bold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50";
  const cardClass = "my-4 rounded-2xl border border-slate-700 bg-slate-900/90 p-5";
  const monoClass = "break-words font-mono text-sm text-slate-300";

  return (
    <main className="mx-auto max-w-5xl bg-[radial-gradient(circle_at_top_left,#1c2850,#0b1020_42%)] px-4 py-8 text-slate-100 sm:px-8">
      <section className="mb-6 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-violet-300">
            SpinBattles Rewards
          </p>
          <h1 className="my-4 text-4xl font-black leading-none sm:text-6xl">
            Reward Claim Demo
          </h1>
          <p className="max-w-2xl text-slate-300">
            Connect a wallet, review pending battle rewards, and request a
            backend authorization for an on-chain claim.
          </p>
        </div>
        <div>
          {address ? (
            <button className={buttonClass} disabled={loading} onClick={disconnectWallet}>
              Disconnect
            </button>
          ) : (
            <button className={buttonClass} disabled={loading} onClick={connectWallet}>
              Connect Phantom
            </button>
          )}
        </div>
      </section>

      <section className={cardClass}>
        <h2 className="mb-3 text-2xl font-bold">Local Status</h2>
        <p className="text-slate-300">{status}</p>
        <p className={monoClass}>Backend: {BACKEND_URL}</p>
        {address ? <p className={monoClass}>Wallet: {address}</p> : null}
        {balance ? <p className="text-slate-300">SBR balance: {balance}</p> : null}
        <button className={buttonClass} disabled={!address || loading} onClick={refreshRewards}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </section>

      <section className={cardClass}>
        <h2 className="mb-3 text-2xl font-bold">Pending Rewards</h2>
        {!address ? <p className="text-slate-300">Connect a wallet to load rewards.</p> : null}
        {address && pendingRewards.length === 0 ? (
          <p className="text-slate-300">No pending rewards loaded.</p>
        ) : null}
        <div className="grid gap-4">
          {pendingRewards.map((reward) => (
            <article
              className="flex flex-col gap-4 rounded-xl border border-slate-700 p-4 sm:flex-row sm:items-center sm:justify-between"
              key={reward.battle_id}
            >
              <div>
                <strong>{reward.battle_name}</strong>
                <p className={monoClass}>{reward.battle_id}</p>
                <p className="text-slate-300">
                  {reward.reward} SBR ({reward.reward_lamports} lamports)
                </p>
              </div>
              <button
                className={buttonClass}
                disabled={loading}
                onClick={() => requestClaimSignature(reward.battle_id)}
              >
                Request Signature
              </button>
            </article>
          ))}
        </div>
      </section>

      {claimAuth ? (
        <section className={cardClass}>
          <h2 className="mb-3 text-2xl font-bold">Claim Authorization</h2>
          <p className="text-slate-300">
            Pass this signature and amount into the Anchor `claim_reward`
            transaction with the required Ed25519 verify instruction.
          </p>
          <pre className="mt-4 overflow-x-auto rounded-xl border border-slate-700 bg-slate-950 p-4">
            {JSON.stringify(claimAuth, null, 2)}
          </pre>
        </section>
      ) : null}
    </main>
  );
}
