use crate::{
    errors::AppError,
    models::{ClaimRecord, PendingBattle},
    services::battle_service,
    state::AppState,
};
use solana_sdk::signature::Signature;
use std::str::FromStr;
use std::sync::Arc;

/// Reward Service
///
/// Handles reward claim authorization and history tracking.
/// `get_pending_rewards()` fetches deterministic mock battle data from the
/// in-process battle source used by this assessment.
/// The sign flow is required by the on-chain program.

/// Generate a backend-signed authorization for a reward claim.
///
/// This is the critical integration point between the backend and the Solana program.
/// The program's `claim_reward` instruction requires a valid signature from this service —
/// it will fail with `InvalidBackendSignature` unless you pass a signature obtained here.
///
/// Flow:
///   1. Verify the player's wallet signature (proves they own the address)
///   2. Look up the battle and verify the player is eligible
///   3. Check the reward hasn't already been claimed
///   4. Sign and return the authorization
pub async fn authorize_claim_signature(
    state: &Arc<AppState>,
    player_address: &str,
    wallet_signature: &str,
    wallet_message: &str,
    battle_id: &str,
) -> Result<(String, String, String, i64), AppError> {
    // Step 1: Verify wallet ownership.
    const EXPECTED_WALLET_MESSAGE: &str = "Verify wallet ownership";
    if wallet_message != EXPECTED_WALLET_MESSAGE {
        return Err(AppError::BadRequest(
            "wallet_message must be exactly \"Verify wallet ownership\"".into(),
        ));
    }

    let verified = crate::services::wallet_service::verify_signature(
        player_address,
        wallet_signature,
        wallet_message,
    )?;
    if !verified {
        return Err(AppError::SignatureVerificationFailed);
    }

    // Step 2: Look up the battle and verify eligibility.
    // Production would use the real game service or database here.
    let pending = battle_service::get_pending_battles(player_address).await?;
    let battle = pending
        .iter()
        .find(|b| b.battle_id == battle_id)
        .ok_or_else(|| {
            AppError::NotFound(format!(
                "Battle {} not found or not eligible for this address",
                battle_id
            ))
        })?;

    // Confirm the battle result is valid with the assessment battle source.
    let verification = battle_service::verify_battle(battle_id).await?;
    if !verification.eligible {
        return Err(AppError::NotFound(format!(
            "Battle {} is not eligible for reward claim",
            battle_id
        )));
    }

    // Step 3: Check for duplicate claim
    let claim_key = format!("{}-{}", player_address.to_lowercase(), battle_id);
    {
        let history = state.claim_history.lock().unwrap();
        if history.contains_key(&claim_key) {
            return Err(AppError::AlreadyClaimed);
        }
    }

    // Step 4: Sign the authorization
    let keypair = state.signer.as_ref().ok_or(AppError::SignerNotConfigured)?;
    let amount_lamports: u64 = battle
        .reward_lamports
        .parse()
        .map_err(|_| AppError::BadRequest("Invalid reward_lamports in battle data".into()))?;

    let (signature, expires_at) = crate::services::signer_service::sign_claim_authorization(
        keypair,
        player_address,
        battle_id,
        amount_lamports,
    )
    .map_err(AppError::Internal)?;

    Ok((
        signature,
        battle.reward.clone(),
        battle.reward_lamports.clone(),
        expires_at,
    ))
}

/// Record a completed claim (called after the on-chain tx is confirmed).
pub async fn record_claim(
    state: &Arc<AppState>,
    address: &str,
    battle_id: &str,
    amount: &str,
    tx_signature: &str,
) -> Result<String, AppError> {
    let amount_lamports = amount
        .parse::<u64>()
        .map_err(|_| AppError::BadRequest("amount must be a valid u64 string".into()))?;
    if amount_lamports == 0 {
        return Err(AppError::BadRequest(
            "amount must be greater than zero".into(),
        ));
    }
    if amount_lamports > 10_000_000_000_000 {
        return Err(AppError::BadRequest(
            "amount exceeds maximum allowed value".into(),
        ));
    }

    let parsed_sig = Signature::from_str(tx_signature)
        .map_err(|_| AppError::BadRequest("tx_signature must be valid base58".into()))?;
    let sig_len = bs58::decode(tx_signature)
        .into_vec()
        .map_err(|_| AppError::BadRequest("tx_signature must be valid base58".into()))?
        .len();
    if sig_len != 64 {
        return Err(AppError::BadRequest(
            "tx_signature must decode to 64 bytes".into(),
        ));
    }

    {
        let history = state.claim_history.lock().unwrap();
        if history
            .values()
            .any(|record| record.tx_signature == parsed_sig.to_string())
        {
            return Err(AppError::BadRequest("tx_signature already recorded".into()));
        }
    }

    tracing::info!(
        "Recording claim: address={}, battle={}, amount={}",
        address,
        battle_id,
        amount
    );

    let claim_key = format!("{}-{}", address.to_lowercase(), battle_id);

    let record = ClaimRecord {
        address: address.to_string(),
        battle_id: battle_id.to_string(),
        amount: amount.to_string(),
        tx_signature: tx_signature.to_string(),
        timestamp: chrono::Utc::now().timestamp(),
        status: "confirmed",
    };

    state
        .claim_history
        .lock()
        .unwrap()
        .insert(claim_key, record);

    Ok(tx_signature.to_string())
}

/// Get claim history for an address.
pub fn get_reward_history(state: &Arc<AppState>, address: &str) -> Vec<ClaimRecord> {
    let prefix = format!("{}-", address.to_lowercase());
    state
        .claim_history
        .lock()
        .unwrap()
        .iter()
        .filter(|(k, _)| k.starts_with(&prefix))
        .map(|(_, v)| v.clone())
        .collect()
}

/// Get pending (unclaimed) rewards for an address.
/// Fetches from the assessment battle source and filters out already-claimed battles.
pub async fn get_pending_rewards(
    state: &Arc<AppState>,
    address: &str,
) -> Result<Vec<PendingBattle>, AppError> {
    let all = battle_service::get_pending_battles(address).await?;
    let history = state.claim_history.lock().unwrap();
    Ok(all
        .into_iter()
        .filter(|b| {
            let key = format!("{}-{}", address.to_lowercase(), b.battle_id);
            !history.contains_key(&key)
        })
        .collect())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::state::AppState;
    use std::sync::Arc;
    use solana_sdk::{signature::Keypair};

    fn test_state() -> Arc<AppState> {
        Arc::new(AppState::new().expect("AppState::new should not fail in tests"))
    }

    #[tokio::test]
    async fn rejects_wrong_wallet_message() {
        let state = test_state();
        let result = authorize_claim_signature(
            &state,
            "11111111111111111111111111111111",
            "fakesig",
            "wrong message",
            "battle_1",
        )
        .await;

        match result {
            Err(AppError::BadRequest(msg)) => {
                assert!(
                    msg.contains("Verify wallet ownership"),
                    "error should mention expected message, got: {msg}"
                );
            }
            other => panic!("expected BadRequest, got {:?}", other),
        }
    }

    #[tokio::test]
    async fn rejects_empty_wallet_message() {
        let state = test_state();
        let result = authorize_claim_signature(
            &state,
            "11111111111111111111111111111111",
            "fakesig",
            "",
            "battle_1",
        )
        .await;

        assert!(
            matches!(result, Err(AppError::BadRequest(_))),
            "empty wallet_message must be rejected"
        );
    }

    #[tokio::test]
    async fn rejects_valid_message_but_bad_signature() {
        let state = test_state();
        let result = authorize_claim_signature(
            &state,
            "11111111111111111111111111111111",
            "not-a-real-signature",
            "Verify wallet ownership",
            "battle_1",
        )
        .await;

        assert!(
            matches!(
                result,
                Err(AppError::SignatureVerificationFailed) | Err(AppError::BadRequest(_))
            ),
            "bad signature must be rejected, got {:?}",
            result
        );
    }

    #[test]
    fn verify_signature_rejects_wrong_message() {
        use crate::services::wallet_service::verify_signature;
        use solana_sdk::signer::Signer;

        let kp = Keypair::new();
        let address = kp.pubkey().to_string();

        let msg = b"Verify wallet ownership";
        let sig = kp.sign_message(msg);
        let sig_b58 = bs58::encode(sig.as_ref()).into_string();

        assert_eq!(
            verify_signature(&address, &sig_b58, "Verify wallet ownership").unwrap(),
            true,
            "valid signature for correct message must verify"
        );

        assert_eq!(
            verify_signature(&address, &sig_b58, "Different message").unwrap(),
            false,
            "valid signature must not verify against a different message"
        );
    }

    #[test]
    fn verify_signature_rejects_invalid_pubkey() {
        use crate::services::wallet_service::verify_signature;
        let result = verify_signature("not-a-pubkey", "fakesig", "Verify wallet ownership");
        assert_eq!(result.unwrap(), false);
    }
}
