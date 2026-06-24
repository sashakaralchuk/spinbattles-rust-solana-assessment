# Solana Frontend / dApp Track

## Your Assignment

You have been assigned the **Solana Frontend / dApp** track.

## Time Estimate

1 hour.

Focus on wallet UX, backend API integration, and clear local feedback. Do not
modify the backend or Anchor program unless you are documenting an integration
assumption.

## Context

The project includes a minimal Next.js frontend runner in `frontend/`. It
connects Phantom, loads a wallet balance and pending rewards from the Rust
backend, signs `"Verify wallet ownership"`, and requests a backend claim
authorization.

The frontend intentionally stops after displaying the backend authorization.
The on-chain `claim_reward` transaction is handled in the Anchor program track.

## Setup (Required)

Use Node.js 20+. You also need Rust to run the local backend while developing
the frontend.

### 1. Start the backend

```bash
cd backend
cargo run
```

Optional: create `backend/.env` from `backend/.env.example` if you need to
change the backend port, RPC URL, token mint, or signer.

Verify:

```bash
curl http://localhost:8081/health
curl http://localhost:8081/api/rewards/signer-pubkey
```

### 2. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000 and connect Phantom.

The frontend defaults to `http://localhost:8081`. If you change the backend URL,
create `frontend/.env.local` from `frontend/.env.example` and update
`NEXT_PUBLIC_BACKEND_URL`.

---

## Your Tasks

### 1. Required Run Proof

Before submitting, include proof that you ran:

- Backend health check
- Frontend local app
- Wallet connection and reward signature flow
- `npm run build`

### 2. Improve the dApp UX

**File:** `frontend/app/page.tsx`

The starter connects a wallet, loads balance/pending rewards, requests a claim
signature, and displays the raw backend authorization JSON. Improve it so it
feels like a real local dApp runner. Implement at least **two** of the
following:

- Add a reward history section using `GET /api/rewards/:address/history`. History may be empty until a claim is recorded, so include a clear empty state.
- Add per-reward loading state so only the clicked reward shows progress.
- Add a copy-to-clipboard action for the returned claim authorization JSON.
- Add a clear empty/error state that explains whether the backend, wallet, or API request failed.
- Add a small "claim payload preview" showing `battle_id`, `amount_lamports`, `signer_pubkey`, and `expires_at` in a readable layout instead of only raw JSON.

### 3. Build Check

Verify the frontend still builds after your changes:

```bash
cd frontend
npm run build
```

### 4. Summary

Write 3-5 sentences explaining your UX decisions, error handling, and what you
would improve next if this were a production dApp.

---

## What We're Evaluating

- Can you integrate a Solana wallet signing flow correctly?
- Can you build a clear local dApp runner without hiding backend/API failures?
- Is your React state management simple and reliable?
- Can you keep the scope realistic under a 1-hour limit?

---

## Submission

Your submission must include:

1. Updated frontend code
2. Backend/frontend run proof
3. `npm run build` output
4. Summary (3-5 sentences)

**Email subject:** `SpinBattles Assessment - Frontend - [Your Name]`
