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
    let rpc_url = std::env::var("SOLANA_RPC_URL").unwrap_or_default();
    let mint = std::env::var("SBR_TOKEN_MINT").unwrap_or_default();

    if !rpc_url.is_empty() && !mint.is_empty() {
        match fetch_rpc_token_balance(address, &rpc_url, &mint).await {
            Ok(result) => {
                tracing::debug!("RPC balance for {}: {}", address, result.0);
                return Ok(result);
            }
            Err(e) => {
                tracing::warn!(
                    "RPC token balance fetch failed for {} (falling back to mock): {}",
                    address,
                    e
                );
            }
        }
    } else {
        tracing::debug!("SOLANA_RPC_URL or SBR_TOKEN_MINT not set — using mock balance for: {}", address);
    }

    Ok(crate::mock_data::get_mock_balance(address))
}

async fn fetch_rpc_token_balance(
    address: &str,
    rpc_url: &str,
    mint: &str,
) -> Result<(String, String), anyhow::Error> {
    use serde_json::{json, Value};

    let client = reqwest::Client::new();

    let payload = json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "getTokenAccountsByOwner",
        "params": [
            address,
            { "mint": mint },
            { "encoding": "jsonParsed" }
        ]
    });

    let response: Value = client
        .post(rpc_url)
        .json(&payload)
        .timeout(std::time::Duration::from_secs(10))
        .send()
        .await?
        .json()
        .await?;

    if let Some(err) = response.get("error") {
        return Err(anyhow::anyhow!("RPC error: {}", err));
    }

    let accounts = response
        .get("result")
        .and_then(|r| r.get("value"))
        .and_then(|v| v.as_array())
        .ok_or_else(|| anyhow::anyhow!("Unexpected RPC response shape"))?;

    if accounts.is_empty() {
        return Ok(("0".to_string(), "0.00 SBR".to_string()));
    }

    let token_amount = accounts[0]
        .get("account")
        .and_then(|a| a.get("data"))
        .and_then(|d| d.get("parsed"))
        .and_then(|p| p.get("info"))
        .and_then(|i| i.get("tokenAmount"))
        .ok_or_else(|| anyhow::anyhow!("Could not parse tokenAmount from RPC response"))?;

    let amount_str = token_amount
        .get("amount")
        .and_then(|a| a.as_str())
        .unwrap_or("0")
        .to_string();

    let ui_amount = token_amount
        .get("uiAmountString")
        .and_then(|u| u.as_str())
        .unwrap_or("0.00");

    let ui_string = format!("{} SBR", ui_amount);

    Ok((amount_str, ui_string))
}
