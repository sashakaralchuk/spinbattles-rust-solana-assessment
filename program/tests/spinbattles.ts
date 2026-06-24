import * as anchor from "@coral-xyz/anchor";
import { ed25519 } from "@noble/curves/ed25519.js";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

/**
 * SpinBattles Program Tests
 *
 * These deterministic tests cover the client-side pieces that must line up with
 * the on-chain authorized-signer checks. They intentionally do not require a
 * running validator, so `npm test` gives quick feedback while you work.
 */

const MAX_CLAIM_AMOUNT = 1_000_000n * 1_000_000_000n; // 1 000 000 tokens with 9 decimals

function buildMessage(
  player: anchor.web3.PublicKey,
  battleIdHash: Buffer,
  amount: bigint
): Buffer {
  const amountBytes = Buffer.alloc(8);
  amountBytes.writeBigUInt64LE(amount);
  return Buffer.concat([player.toBuffer(), battleIdHash, amountBytes]);
}

describe("spinbattles", () => {
  it("builds the exact backend authorization message verified by claim_reward", () => {
    const backendSigner = anchor.web3.Keypair.generate();
    const player = anchor.web3.Keypair.generate();
    const battleIdHash = createHash("sha256").update("battle_1234").digest();
    const amount = 75_000_000_000n;
    const amountBytes = Buffer.alloc(8);
    amountBytes.writeBigUInt64LE(amount);

    const message = Buffer.concat([
      player.publicKey.toBuffer(),
      battleIdHash,
      amountBytes,
    ]);
    const signature = Buffer.from(
      ed25519.sign(message, backendSigner.secretKey.slice(0, 32))
    );

    const verifyIx = anchor.web3.Ed25519Program.createInstructionWithPublicKey({
      publicKey: backendSigner.publicKey.toBytes(),
      message,
      signature,
    });

    assert.equal(message.length, 72);
    assert.deepEqual(message.subarray(0, 32), player.publicKey.toBuffer());
    assert.deepEqual(message.subarray(32, 64), battleIdHash);
    assert.deepEqual(message.subarray(64), amountBytes);
    assert.equal(
      verifyIx.programId.toBase58(),
      anchor.web3.Ed25519Program.programId.toBase58()
    );
    assert.ok(
      verifyIx.data.includes(Buffer.from(backendSigner.publicKey.toBytes()))
    );
    assert.ok(verifyIx.data.includes(signature));
    assert.ok(verifyIx.data.includes(message));
    assert.equal(signature.length, 64);
    assert.equal(
      ed25519.verify(signature, message, backendSigner.publicKey.toBytes()),
      true
    );
  });

  it("rejects a signature produced by a different backend signer", () => {
    const authorizedSigner = anchor.web3.Keypair.generate();
    const attackerSigner  = anchor.web3.Keypair.generate();
    const player          = anchor.web3.Keypair.generate();
    const battleIdHash    = createHash("sha256").update("battle_5678").digest();
    const amount          = 10_000_000_000n;

    const message = buildMessage(player.publicKey, battleIdHash, amount);

    const attackerSignature = Buffer.from(
      ed25519.sign(message, attackerSigner.secretKey.slice(0, 32))
    );

    const valid = ed25519.verify(
      attackerSignature,
      message,
      authorizedSigner.publicKey.toBytes()
    );
    assert.equal(valid, false, "attacker signature must not verify against authorized signer");
  });

  it("a valid signature only verifies against the exact message it signed", () => {
    const backendSigner = anchor.web3.Keypair.generate();
    const player        = anchor.web3.Keypair.generate();
    const battleIdHash  = createHash("sha256").update("battle_A").digest();
    const amount        = 5_000_000_000n;

    const message   = buildMessage(player.publicKey, battleIdHash, amount);
    const signature = Buffer.from(
      ed25519.sign(message, backendSigner.secretKey.slice(0, 32))
    );

    assert.equal(
      ed25519.verify(signature, message, backendSigner.publicKey.toBytes()),
      true
    );

    const tamperedAmount = Buffer.alloc(8);
    tamperedAmount.writeBigUInt64LE(amount + 1n);
    const tamperedMessage = Buffer.concat([
      player.publicKey.toBuffer(),
      battleIdHash,
      tamperedAmount,
    ]);
    assert.equal(
      ed25519.verify(signature, tamperedMessage, backendSigner.publicKey.toBytes()),
      false,
      "signature must not verify against a tampered amount"
    );

    const differentHash = createHash("sha256").update("battle_B").digest();
    const differentMessage = buildMessage(player.publicKey, differentHash, amount);
    assert.equal(
      ed25519.verify(signature, differentMessage, backendSigner.publicKey.toBytes()),
      false,
      "signature must not verify against a different battle_id"
    );
  });

  it("allows a claim at exactly the maximum allowed amount", () => {
    const backendSigner = anchor.web3.Keypair.generate();
    const player        = anchor.web3.Keypair.generate();
    const battleIdHash  = createHash("sha256").update("battle_max").digest();
    const amount        = MAX_CLAIM_AMOUNT; // exactly at the cap

    const message   = buildMessage(player.publicKey, battleIdHash, amount);
    const signature = Buffer.from(
      ed25519.sign(message, backendSigner.secretKey.slice(0, 32))
    );

    assert.equal(
      ed25519.verify(signature, message, backendSigner.publicKey.toBytes()),
      true,
      "claim at MAX_CLAIM_AMOUNT must produce a valid signature"
    );
  });

  it("documents the maximum claim amount boundary enforced on-chain", () => {
    assert.equal(
      MAX_CLAIM_AMOUNT,
      1_000_000n * 1_000_000_000n,
      "MAX_CLAIM_AMOUNT must be 1 000 000 tokens with 9 decimals"
    );
  });

  it("constructs a valid Ed25519Program instruction for the transaction", () => {
    const backendSigner = anchor.web3.Keypair.generate();
    const player        = anchor.web3.Keypair.generate();
    const battleIdHash  = createHash("sha256").update("battle_ix").digest();
    const amount        = 100_000_000_000n;

    const message   = buildMessage(player.publicKey, battleIdHash, amount);
    const signature = Buffer.from(
      ed25519.sign(message, backendSigner.secretKey.slice(0, 32))
    );

    const verifyIx = anchor.web3.Ed25519Program.createInstructionWithPublicKey({
      publicKey: backendSigner.publicKey.toBytes(),
      message,
      signature,
    });

    assert.equal(
      verifyIx.programId.toBase58(),
      "Ed25519SigVerify111111111111111111111111111"
    );
    assert.equal(verifyIx.keys.length, 0);
    assert.ok(verifyIx.data.includes(Buffer.from(backendSigner.publicKey.toBytes())));
    assert.ok(verifyIx.data.includes(signature));
    assert.ok(verifyIx.data.includes(message));
  });
});
