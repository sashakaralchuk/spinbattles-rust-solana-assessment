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
});
