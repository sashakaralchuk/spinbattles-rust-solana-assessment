# SpinBattles Rust + Solana Assessment

## About

This is a 1-hour technical assessment for Rust, Solana, and dApp developers.
You will work with a simplified battle rewards system:

- `backend/` signs reward claims after checking deterministic mock battle data.
- `program/` contains the Anchor reward program.
- `frontend/` is the local claim runner for wallet signing and claim authorization.

**Time estimate:** 1 hour per assigned track

## Prerequisites

- All tracks: Node.js 20+
- All tracks: Phantom wallet or another browser wallet with message signing
- Backend track: Rust 1.75+ recommended
- Frontend track: Rust 1.75+ recommended to run the local backend
- Anchor track: Rust 1.75+, Solana CLI 1.18.x, Anchor CLI 0.29.x
- Linux backend/Anchor setup: `pkg-config` and `libssl-dev` or equivalent
- Anchor/Solana CLI development is recommended on macOS, Linux, or WSL2.

## Your Task

Complete only the task file assigned to you:

- `tasks/TASK_ANCHOR_PROGRAM.md` — Anchor program developer
- `tasks/TASK_BACKEND_SOLANA.md` — Rust Solana backend developer
- `tasks/TASK_FRONTEND_DAPP.md` — Solana frontend / dApp developer

All tracks use the same local claim flow. Use the frontend to generate a
wallet-signed claim request, but only frontend-track submissions should modify
frontend code.

## Quick Start

### 1. Start Backend

Keep this terminal running while using the frontend.

```bash
cd backend
cargo run
```

Verify: `curl http://localhost:8081/health`

By default, the backend listens on port `8081` and auto-generates a local signer.

### 2. Start Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000 and connect Phantom.

The frontend defaults to `http://localhost:8081`. If you change the backend URL,
create `frontend/.env.local` from `frontend/.env.example` and update
`NEXT_PUBLIC_BACKEND_URL`.

## Project Structure

```
├── backend/            # Rust/Axum REST API and mock battle source
├── frontend/           # Next.js local claim runner
├── program/            # Solana/Anchor reward program
└── tasks/              # Track assignments
```

### How It Works

1. The backend exposes pending mock battle rewards.
2. The frontend connects a wallet and requests a claim authorization.
3. The backend verifies wallet ownership and signs the reward claim.
4. The Anchor program verifies the backend signature and claim record before
   distributing rewards.

## Submission

**Choose ONE method:**

### Option 1: GitHub Repository (Recommended)
1. Create a new public GitHub repository
2. Copy this project and complete your task
3. Email the link to: **tech@spinbattles.com**

### Option 2: File Sharing
1. Complete your task and create a ZIP file
2. Upload to Google Drive, Dropbox, or WeTransfer
3. Email the link to: **tech@spinbattles.com**

**Email format:**
```
Subject: SpinBattles Assessment - [Track] - [Your Name]

Repository/Download Link: [link]

Summary: [3-5 sentences describing your work]

Test Commands:
[how to verify your solution]
```

## Tips

- Read only your assigned task file carefully.
- Keep changes inside your assigned track unless the task explicitly says otherwise.
- Include proof that the local claim flow and your track-specific checks ran.
- Do not spend more than 1 hour.
- Push your solution before the deadline and keep the repository public for review.

## Common Issues

**Port in use:** Change `PORT` in `backend/.env` and set the same port in
`frontend/.env.local` as `NEXT_PUBLIC_BACKEND_URL=http://localhost:<port>`.

**Frontend cannot reach backend:** Confirm the backend health check works at
`http://localhost:8081/health`, then restart the frontend if you changed env
files.

**Need persistent signer key:** Run `cargo run --bin keygen` in `backend/` and add the key to `.env`.

## Questions?

Email: **tech@spinbattles.com**

---

© SpinBattles. For evaluation purposes only.
