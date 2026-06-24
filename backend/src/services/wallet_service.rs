use crate::errors::AppError;
use solana_sdk::{pubkey::Pubkey, signature::Signature};
use std::str::FromStr;

/// Wallet Service
///
/// Handles wallet signature verification and token balance checking.

/// Verify that an Ed25519 wallet signature is valid.
///
/// A Solana wallet signs arbitrary messages using Ed25519. To verify:
///   1. Decode the base58 public key into a `Pubkey`
///   2. Decode the base58 signature into a `Signature`
///   3. Call `signature.verify(pubkey.as_ref(), message.as_bytes())`
///
/// Useful types:
///   - `solana_sdk::pubkey::Pubkey`
///   - `solana_sdk::signature::Signature`
///
/// # Arguments
/// * `address`   - Base58-encoded Solana public key (the claimed wallet)
/// * `signature` - Base58-encoded Ed25519 signature
/// * `message`   - The original plaintext message that was signed
///
/// Returns `Ok(true)` if valid, `Ok(false)` if the signature does not match.
pub fn verify_signature(address: &str, signature: &str, message: &str) -> Result<bool, AppError> {
    tracing::debug!("verify_signature called for address: {}", address);

    let pubkey = match Pubkey::from_str(address) {
        Ok(v) => v,
        Err(_) => {
            tracing::warn!("Invalid pubkey in verify_signature");
            return Ok(false);
        }
    };

    let sig = match Signature::from_str(signature) {
        Ok(v) => v,
        Err(_) => {
            tracing::warn!("Invalid base58 signature in verify_signature");
            return Ok(false);
        }
    };

    Ok(sig.verify(pubkey.as_ref(), message.as_bytes()))
}

/// Validate that a string is a valid base58 Solana public key.
pub fn is_valid_pubkey(address: &str) -> bool {
    use solana_sdk::pubkey::Pubkey;
    use std::str::FromStr;
    Pubkey::from_str(address).is_ok()
}

/// Get the SBR token balance for a wallet address.
///
/// This local assessment uses deterministic mock balances so it can run without
/// an RPC account, token mint, or funded associated token account.
///
/// Returns `(lamports_string, ui_string)` e.g. ("1500000000000", "1500.00 SBR")
pub async fn get_token_balance(address: &str) -> Result<(String, String), AppError> {
    tracing::debug!("Using mock balance for: {}", address);
    Ok(crate::mock_data::get_mock_balance(address))
}
