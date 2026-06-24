# SpinBattles Assessment Frontend

Next.js runner for the Rust + Solana assessment.

This app proves the backend is running and the wallet-signing reward flow works
before deeper track-specific changes.

The frontend stops after displaying the backend claim authorization. The
on-chain `claim_reward` transaction is part of the Anchor Program track.

## Starter Features

- Phantom wallet connect/disconnect
- SBR balance and pending reward loading
- Wallet message signing
- Raw backend claim authorization JSON

## Setup

```bash
npm install
npm run dev
```

Open http://localhost:3000.

By default the frontend calls the backend at `http://localhost:8081`. To change
it, create `.env.local` from `.env.example` and edit `NEXT_PUBLIC_BACKEND_URL`.

## Required Check

1. Connect Phantom.
2. Confirm balance and pending rewards load.
3. Click `Request Signature` on one pending reward.
4. Confirm the backend claim authorization JSON appears.
5. Run `npm run build`.
