# Anchor Program Track

## Your Assignment

You have been assigned the **Anchor Program** track.

## Time Estimate

1 hour.

Focus on the highest-value program improvement first. A strong submission proves
the project runs locally, fixes one real Anchor/Solana issue, adds one focused
test, and explains the tradeoff clearly.

## Context

`program/src/lib.rs` uses the **authorized signer pattern**: every
`claim_reward` instruction must include a signature from the backend. The
backend is the trusted off-chain authority that verifies battle results before
signing.

The baseline includes:

- Backend Ed25519 authorization via the **instructions sysvar** (`verify_ed25519_signature`)
- Basic claim validation (`amount > 0`, player token account owner/mint checks)
- `claim_record` PDA with double-claim protection
- Vault constraint tied to `config.vault`
- A local claim runner in `frontend/` that produces backend authorization data

Your job is to **harden the Anchor program and prove the flow runs**. Do not
re-implement the backend or frontend.

Run the backend and frontend claim flow before completing the task.
`initialize` needs the backend signer pubkey, and `claim_reward` needs a
signature from `POST /api/rewards/sign`.

## Setup (Required)

Use Rust 1.75+, Node.js 20+, Solana CLI 1.18.x, and Anchor CLI 0.29.x.

### 1. Start the backend

Keep this terminal running while you use the frontend or run Anchor tests.

```bash
cd backend
cargo run
```

The backend auto-generates an ephemeral signer if `BACKEND_SIGNER_PRIVATE_KEY`
is empty. For a stable signer across restarts, run `cargo run --bin keygen`,
create `backend/.env` from `backend/.env.example`, copy the printed private key
into it, and restart the backend.

Verify:

```bash
curl http://localhost:8081/health
curl http://localhost:8081/api/rewards/signer-pubkey
```

### 2. Generate claim authorization data

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000, connect Phantom, load pending rewards, and request
a backend claim signature for one reward. Use that payload as the concrete
authorization shape your program change must preserve.

The frontend defaults to `http://localhost:8081`. If you change the backend URL,
create `frontend/.env.local` from `frontend/.env.example` and update
`NEXT_PUBLIC_BACKEND_URL`.

### 3. Run the program tests

Run the included lightweight program checks:

```bash
cd program
npm install
npm test
```

These checks do not require a validator. If you add validator-backed localnet
tests, include the `anchor test` output and briefly document any setup steps.

---

## Your Tasks

### 1. Required Run Proof

Before submitting, include proof that you ran:

- Backend health check
- Frontend-generated claim authorization payload
- Program test output

This can be command output plus a short note or screenshot.

### 2. Program Security Fix

**File:** `program/src/lib.rs`

Review the program for remaining vulnerabilities and implement **one or two**
high-value fixes. Choose quality over quantity.

Examples to investigate:

- Can a claim drain more tokens than the vault holds?
- Is there a sensible maximum reward cap per claim?
- Does `initialize` validate that the vault token account uses the expected mint and authority?
- Can the same backend authorization be abused across unintended contexts?
- Are account constraints on `ClaimReward` complete and minimal?

Add brief comments only where the security reasoning would not be obvious.

### 3. Anchor Test

**File:** `program/tests/spinbattles.ts`

Keep or add at least **one meaningful passing test** for your program change.
Prefer behavior-oriented tests. If you use a lightweight deterministic test
instead of a localnet integration test, explain what it proves and what it does
not prove.

Good focused tests include:

- invalid backend signature rejection
- double-claim prevention
- invalid vault or token account rejection
- successful claim with a valid backend signature

Full backend-integrated claim flow is a strong bonus, not required for the
1-hour scope. The frontend signs `"Verify wallet ownership"` exactly.

### 4. Ed25519 Transaction Construction

`claim_reward` expects a **prior Ed25519 verify instruction** in the same
transaction. Your client/test code must prepend that instruction correctly.

The backend-signed message layout is:

```text
player_pubkey (32) || battle_id_hash (32) || amount_lamports (8 LE)
```

---

## What We're Evaluating

- Can you identify real Solana/Anchor vulnerabilities beyond the baseline?
- Do you understand the authorized signer pattern and the Ed25519 sysvar flow?
- Can you integrate with the backend-generated claim authorization flow?
- Is your Rust idiomatic and your Anchor usage correct?
- Can you make good tradeoffs under a 1-hour limit?

---

## Submission

Your submission must include:

1. Updated `program/src/lib.rs`
2. Updated `program/tests/spinbattles.ts`
3. Backend health check output
4. Frontend-generated claim authorization proof
5. Program test output (`npm test`, plus `anchor test` if you added localnet tests)
6. Summary (3-5 sentences): vulnerability found, fix applied, test coverage, tradeoff

**Email subject:** `SpinBattles Assessment - Anchor - [Your Name]`
