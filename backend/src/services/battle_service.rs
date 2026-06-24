use crate::{errors::AppError, models::PendingBattle};
use sha2::{Digest, Sha256};

/// Internal battle source used by the assessment backend.
///
/// A production system would call the real game service or database here. For
/// this local assessment we keep deterministic mock battles in-process so the
/// project runs with a single Rust server.

const BATTLE_TEMPLATES: &[(&str, u64)] = &[
    ("Arena Duel", 50),
    ("Tournament Finals", 250),
    ("Guild War", 150),
    ("Ranked Match", 75),
    ("Championship", 500),
    ("Quick Battle", 25),
];

#[derive(Debug)]
pub struct VerifyResponse {
    pub eligible: bool,
    #[allow(dead_code)]
    pub reward_lamports: String,
}

fn seeded_rand(seed: &str, index: u64) -> u64 {
    let input = format!("{}-{}", seed, index);
    let hash = Sha256::digest(input.as_bytes());
    u64::from_be_bytes(
        hash[24..32]
            .try_into()
            .expect("sha256 slice is always 8 bytes"),
    )
}

fn derive_reward_from_battle_id(battle_id: &str) -> String {
    let hash = Sha256::digest(battle_id.as_bytes());
    let base = u64::from_be_bytes(
        hash[24..32]
            .try_into()
            .expect("sha256 slice is always 8 bytes"),
    ) % 500
        + 25;
    (base * 1_000_000_000).to_string()
}

/// Fetch deterministic pending won battles for a player.
pub async fn get_pending_battles(address: &str) -> Result<Vec<PendingBattle>, AppError> {
    let addr = address.to_lowercase();
    let count = (seeded_rand(&addr, 0) % 3) + 2;
    let mut battles = Vec::new();

    for i in 0..count {
        let template_index = (seeded_rand(&addr, i + 1) % BATTLE_TEMPLATES.len() as u64) as usize;
        let (name, base_reward) = BATTLE_TEMPLATES[template_index];
        let variance = seeded_rand(&addr, i + 10) % 50;
        let reward_sbr = base_reward + variance;
        let battle_num = seeded_rand(&addr, i + 20) % 9000 + 1000;
        let hours_ago = (seeded_rand(&addr, i + 30) % 48) + 1;

        battles.push(PendingBattle {
            battle_id: format!("battle_{}", battle_num),
            battle_name: name.to_string(),
            reward: reward_sbr.to_string(),
            reward_lamports: (reward_sbr * 1_000_000_000).to_string(),
            timestamp: chrono::Utc::now().timestamp() - (hours_ago as i64 * 3600),
            status: "unclaimed",
        });
    }

    Ok(battles)
}

/// Verify a specific battle result.
pub async fn verify_battle(battle_id: &str) -> Result<VerifyResponse, AppError> {
    if !battle_id.starts_with("battle_") {
        return Ok(VerifyResponse {
            eligible: false,
            reward_lamports: "0".to_string(),
        });
    }

    Ok(VerifyResponse {
        eligible: true,
        reward_lamports: derive_reward_from_battle_id(battle_id),
    })
}
