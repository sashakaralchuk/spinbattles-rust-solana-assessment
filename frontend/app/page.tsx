"use client";

import bs58 from "bs58";
import { useCallback, useEffect, useRef, useState } from "react";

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

type BalanceResponse = { balance_ui: string };
type PendingReward = {
  battle_id: string;
  battle_name: string;
  reward: string;
  reward_lamports: string;
  timestamp: number;
};
type PendingRewardsResponse = { pending_rewards: PendingReward[] };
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
type ClaimHistoryRecord = {
  battle_id: string;
  amount: string;
  tx_signature: string;
  timestamp: number;
  status: string;
};
type HistoryResponse = { history: ClaimHistoryRecord[] };
type ApiErrorResponse = { error?: string };

function getPhantomProvider() {
  if (typeof window === "undefined") return undefined;
  return window.solana?.isPhantom ? window.solana : undefined;
}

async function getApiErrorMessage(response: Response) {
  try {
    const data = (await response.json()) as ApiErrorResponse;
    if (data.error) return data.error;
  } catch { /* fall through */ }
  return response.statusText || `Request failed with status ${response.status}`;
}

function formatExpiry(ts: number) {
  return new Date(ts * 1000).toLocaleTimeString();
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={handleCopy}
      className="rounded-md bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-600"
    >
      {copied ? "✓ Copied" : "Copy JSON"}
    </button>
  );
}

export default function Home() {
  const [provider, setProvider] = useState<PhantomProvider | undefined>();
  const [address, setAddress] = useState("");
  const [balance, setBalance] = useState("");
  const [pendingRewards, setPendingRewards] = useState<PendingReward[]>([]);
  const [claimAuths, setClaimAuths] = useState<Map<string, SignClaimResponse>>(new Map());
  const [loadingRewardId, setLoadingRewardId] = useState<string | null>(null);
  const [history, setHistory] = useState<ClaimHistoryRecord[]>([]);
  const [globalStatus, setGlobalStatus] = useState<{ msg: string; kind: "info" | "error" }>(
    { msg: "Install or connect Phantom to start.", kind: "info" }
  );
  const [loadingRewards, setLoadingRewards] = useState(false);
  const [backendReachable, setBackendReachable] = useState<boolean | null>(null);

  const hasFetched = useRef(false);

  const detectWallet = useCallback(() => {
    const phantom = getPhantomProvider();
    setProvider(phantom);
    if (phantom?.publicKey) {
      setAddress(phantom.publicKey.toString());
      setGlobalStatus({ msg: "Phantom connected.", kind: "info" });
    } else if (!phantom) {
      setGlobalStatus({ msg: "Phantom wallet not found. Install the Phantom browser extension.", kind: "error" });
    }
    return phantom;
  }, []);

  useEffect(() => {
    detectWallet();
    const t = window.setTimeout(detectWallet, 750);
    return () => window.clearTimeout(t);
  }, [detectWallet]);

  const fetchJson = useCallback(async <T,>(path: string, init?: RequestInit): Promise<T> => {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
    if (!res.ok) throw new Error(await getApiErrorMessage(res));
    return res.json() as Promise<T>;
  }, []);

  const refreshRewards = useCallback(async () => {
    if (!address) { setBalance(""); setPendingRewards([]); return; }
    setLoadingRewards(true);
    try {
      const [balanceData, pendingData, historyData] = await Promise.all([
        fetchJson<BalanceResponse>(`/api/wallet/${address}/balance`),
        fetchJson<PendingRewardsResponse>(`/api/rewards/pending/${address}`),
        fetchJson<HistoryResponse>(`/api/rewards/${address}/history`),
      ]);
      setBackendReachable(true);
      setBalance(balanceData.balance_ui);
      setPendingRewards(pendingData.pending_rewards);
      setHistory(historyData.history ?? []);
      hasFetched.current = true;
      setGlobalStatus({ msg: "Rewards loaded.", kind: "info" });
    } catch (err) {
      setBackendReachable(false);
      setGlobalStatus({
        msg: err instanceof Error
          ? `Backend error: ${err.message}. Is the backend running at ${BACKEND_URL}?`
          : `Could not reach backend at ${BACKEND_URL}.`,
        kind: "error",
      });
    } finally {
      setLoadingRewards(false);
    }
  }, [address, fetchJson]);

  const connectWallet = async () => {
    const wallet = provider ?? detectWallet();
    if (!wallet) { setGlobalStatus({ msg: "Phantom not found in this browser.", kind: "error" }); return; }
    try {
      const res = await wallet.connect();
      setProvider(wallet);
      setAddress(res.publicKey.toString());
      setGlobalStatus({ msg: "Phantom connected. Loading rewards…", kind: "info" });
    } catch (err) {
      setGlobalStatus({ msg: err instanceof Error ? err.message : "Failed to connect Phantom.", kind: "error" });
    }
  };

  const disconnectWallet = async () => {
    await provider?.disconnect();
    setAddress(""); setBalance(""); setPendingRewards([]); setHistory([]);
    setClaimAuths(new Map()); hasFetched.current = false;
    setGlobalStatus({ msg: "Wallet disconnected.", kind: "info" });
  };

  useEffect(() => { if (address) void refreshRewards(); }, [address, refreshRewards]);

  const requestClaimSignature = async (battleId: string) => {
    if (!address || !provider) {
      setGlobalStatus({ msg: "Connect a wallet before requesting a signature.", kind: "error" });
      return;
    }
    setLoadingRewardId(battleId);
    try {
      const encoded = new TextEncoder().encode(WALLET_MESSAGE);
      const { signature: walletSig } = await provider.signMessage(encoded, "utf8");
      const auth = await fetchJson<SignClaimResponse>("/api/rewards/sign", {
        method: "POST",
        body: JSON.stringify({
          address,
          wallet_signature: bs58.encode(walletSig),
          wallet_message: WALLET_MESSAGE,
          battle_id: battleId,
        }),
      });
      setClaimAuths((prev) => new Map(prev).set(battleId, auth));
      setGlobalStatus({ msg: `Claim authorization received for ${battleId}.`, kind: "info" });
    } catch (err) {
      setGlobalStatus({
        msg: err instanceof Error ? `Signature request failed: ${err.message}` : "Signature request failed.",
        kind: "error",
      });
    } finally {
      setLoadingRewardId(null);
    }
  };

  const btn = "rounded-lg bg-violet-600 px-4 py-2.5 font-bold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50 text-sm";
  const card = "my-4 rounded-2xl border border-slate-700 bg-slate-900/90 p-5";
  const mono = "break-all font-mono text-xs text-slate-400";

  return (
    <main className="mx-auto max-w-4xl bg-[radial-gradient(circle_at_top_left,#1c2850,#0b1020_42%)] min-h-screen px-4 py-8 text-slate-100 sm:px-8">
      <section className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-violet-300">SpinBattles Rewards</p>
          <h1 className="my-2 text-4xl font-black leading-none sm:text-5xl">Reward Claim Runner</h1>
          <p className="max-w-xl text-sm text-slate-400">
            Connect Phantom, review pending rewards, and request an authorized backend signature for on-chain claims.
          </p>
        </div>
        <div className="shrink-0">
          {address
            ? <button className={btn} onClick={disconnectWallet}>Disconnect</button>
            : <button className={btn} onClick={connectWallet}>Connect Phantom</button>}
        </div>
      </section>

      <div className={`rounded-xl border px-4 py-3 text-sm ${globalStatus.kind === "error" ? "border-red-700 bg-red-950/60 text-red-300" : "border-slate-700 bg-slate-900/80 text-slate-300"}`}>
        <span className="font-semibold">{globalStatus.kind === "error" ? "⚠ " : "● "}</span>
        {globalStatus.msg}
      </div>

      {address && (
        <div className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Connected Wallet</p>
              <p className={mono}>{address}</p>
              {balance && <p className="mt-1 text-base font-bold text-violet-300">{balance}</p>}
              {backendReachable === false && (
                <p className="mt-1 text-xs text-red-400">Backend unreachable — reward data may be stale.</p>
              )}
            </div>
            <button className={btn} disabled={loadingRewards} onClick={refreshRewards}>
              {loadingRewards ? "Refreshing…" : "Refresh"}
            </button>
          </div>
        </div>
      )}

      <section className={card}>
        <h2 className="mb-3 text-xl font-bold">Pending Rewards</h2>
        {!address && (
          <div className="rounded-lg border border-slate-700 bg-slate-800/50 px-4 py-6 text-center text-slate-400 text-sm">
            Connect a Phantom wallet to load your pending rewards.
          </div>
        )}
        {address && !loadingRewards && hasFetched.current && pendingRewards.length === 0 && (
          <div className="rounded-lg border border-slate-700 bg-slate-800/50 px-4 py-6 text-center text-slate-400 text-sm">
            No pending rewards found for this wallet. All caught up!
          </div>
        )}
        {address && loadingRewards && (
          <div className="text-slate-400 text-sm">Loading rewards…</div>
        )}
        <div className="mt-2 grid gap-4">
          {pendingRewards.map((reward) => {
            const auth = claimAuths.get(reward.battle_id);
            const isLoading = loadingRewardId === reward.battle_id;
            return (
              <article key={reward.battle_id} className="rounded-xl border border-slate-700 bg-slate-800/60 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-bold text-white">{reward.battle_name}</p>
                    <p className={mono}>{reward.battle_id}</p>
                    <p className="mt-1 text-sm text-slate-300">
                      <span className="font-semibold text-violet-300">{reward.reward} SBR</span>
                      <span className="ml-2 text-slate-500 text-xs">({reward.reward_lamports} lamports)</span>
                    </p>
                  </div>
                  <button
                    className={btn}
                    disabled={isLoading || loadingRewardId !== null}
                    onClick={() => requestClaimSignature(reward.battle_id)}
                  >
                    {isLoading ? "Signing…" : auth ? "Re-sign" : "Request Signature"}
                  </button>
                </div>

                {auth && (
                  <div className="mt-4 rounded-lg border border-violet-800/50 bg-slate-950/70 p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-violet-400">Claim Authorization</p>
                      <CopyButton text={JSON.stringify(auth, null, 2)} />
                    </div>
                    <dl className="grid grid-cols-1 gap-y-2 sm:grid-cols-2 text-xs">
                      <div>
                        <dt className="text-slate-500">Battle ID</dt>
                        <dd className={mono}>{auth.battle_id}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Amount (lamports)</dt>
                        <dd className="font-semibold text-green-400">{auth.amount_lamports}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Signer Pubkey</dt>
                        <dd className={mono}>{auth.signer_pubkey}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Expires At</dt>
                        <dd className="text-yellow-400">{formatExpiry(auth.expires_at)}</dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-slate-500">Signature</dt>
                        <dd className={mono}>{auth.signature}</dd>
                      </div>
                    </dl>
                    <p className="mt-3 text-xs text-slate-500">{auth.usage}</p>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {address && (
        <section className={card}>
          <h2 className="mb-3 text-xl font-bold">Claim History</h2>
          {history.length === 0 ? (
            <div className="rounded-lg border border-slate-700 bg-slate-800/50 px-4 py-6 text-center text-slate-400 text-sm">
              No claims recorded yet. History will appear after a successful on-chain claim.
            </div>
          ) : (
            <div className="grid gap-3">
              {history.map((rec, i) => (
                <div key={i} className="rounded-lg border border-slate-700 bg-slate-800/50 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <p className={mono}>{rec.battle_id}</p>
                    <span className="rounded-full bg-green-900/60 px-2 py-0.5 text-green-400 font-semibold">{rec.status}</span>
                  </div>
                  <p className="mt-1 text-slate-300">Amount: <span className="font-bold text-green-400">{rec.amount} lamports</span></p>
                  <p className={`mt-0.5 ${mono}`}>TX: {rec.tx_signature}</p>
                  <p className="mt-0.5 text-slate-500">{new Date(rec.timestamp * 1000).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <p className="mt-8 text-center text-xs text-slate-600">
        Backend: {BACKEND_URL} · SpinBattles Assessment
      </p>
    </main>
  );
}
