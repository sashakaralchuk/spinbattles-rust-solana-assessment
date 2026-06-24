# Rust Solana Backend Track

## Your Assignment

You have been assigned the **Rust Solana Backend** track.

## Time Estimate

1 hour.

Focus on backend correctness around wallet verification, Solana-aware reward
data, and safe claim authorization. Do not modify the Anchor program unless you
need to explain an integration assumption.

## Context

The backend is the trusted off-chain authority for reward claims. It verifies
wallet ownership, checks deterministic mock battle rewards, and signs the exact
claim payload that the Anchor program later verifies on-chain.

The important flow is:

1. Frontend asks the wallet to sign `"Verify wallet ownership"`.
2. Backend verifies that wallet signature.
3. Backend verifies the selected battle reward.
4. Backend signs `player_pubkey || battle_id_hash || amount_lamports`.
5. Program verifies the backend signature before transferring rewards.

## Setup (Required)

Use Rust 1.75+ and Node.js 20+. Solana CLI and Anchor CLI are only needed if
you choose to run or inspect the program locally.

### 1. Start the backend

```bash
cd backend
cargo run
```

Optional: create `backend/.env` from `backend/.env.example` if you need to
change the port, RPC URL, token mint, or persistent backend signer.

Verify:

```bash
curl http://localhost:8081/health
curl http://localhost:8081/api/rewards/signer-pubkey
```

### 2. Generate a claim request

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000, connect Phantom, and request a claim signature for
one pending reward. This exercises the backend with the same wallet-signed
request shape used by the full claim flow.

The frontend defaults to `http://localhost:8081`. If you change the backend URL,
create `frontend/.env.local` from `frontend/.env.example` and update
`NEXT_PUBLIC_BACKEND_URL`.

---

## Your Tasks

### 1. Required Run Proof

Before submitting, include proof that you ran:

- Backend health check
- Wallet-signed claim request from the frontend
- Your backend verification command or test

### 2. Backend Claim Hardening

**Files:** `backend/src/routes/rewards.rs` or `backend/src/services/reward_service.rs`

Harden `/api/rewards/sign` so the backend only accepts the exact wallet message:

```text
Verify wallet ownership
```

Reject any other `wallet_message` before signing a claim. Return a clear
client-safe error.

### 3. Choose One Solana Backend Improvement

Choose **one** of these and implement it cleanly:

- Implement the real SPL token balance path in `backend/src/services/wallet_service.rs` when `SOLANA_RPC_URL` and `SBR_TOKEN_MINT` are configured. The starter always returns deterministic mock balances, so keep that fallback when RPC settings are missing.
- Improve `/api/rewards/claim` validation so recorded claims are tied more closely to the reward that was authorized.
- Add a focused backend test that proves invalid wallet messages are rejected and valid signed messages still work.

### 4. Summary

Write 3-5 sentences explaining what you changed, why it matters for the
authorized-signer pattern, and what you would improve next.

---

## What We're Evaluating

- Can you write idiomatic Rust backend code?
- Do you understand wallet signature verification and backend-authorized claims?
- Can you handle Solana data carefully without trusting client input?
- Do your errors help developers without leaking secrets?
- Can you keep changes focused under a 1-hour limit?

---

## Submission

Your submission must include:

1. Updated backend code
2. Proof of the local claim request flow
3. `cargo test` output or another focused backend verification command
4. Summary (3-5 sentences)

**Email subject:** `SpinBattles Assessment - Backend - [Your Name]`
