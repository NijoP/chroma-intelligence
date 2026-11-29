use sha2::{Digest, Sha256};
use hmac::{Hmac, Mac};
use crate::models::{FairnessVerificationRequest, FairnessVerificationResult};

type HmacSha256 = Hmac<Sha256>;

pub fn verify_fairness(req: &FairnessVerificationRequest) -> FairnessVerificationResult {
    let mut hasher = Sha256::new();
    hasher.update(req.server_seed.as_bytes());
    let computed_hash = hex::encode(hasher.finalize());

    let hash_matches = computed_hash.eq_ignore_ascii_case(&req.server_seed_hash);

    let mut derived_number = None;
    let mut derived_color = None;
    let mut audit_details = String::new();

    if hash_matches {
        audit_details.push_str("✓ SHA-256 Pre-image Validated: Server seed exactly reproduces the pre-committed hash.\n");
    } else {
        audit_details.push_str("✗ Hash Mismatch: Revealed server seed does not match the pre-committed hash.\n");
    }

    // If client seed and round id are provided, compute deterministic outcome derivation
    if let (Some(cs), Some(rid)) = (&req.client_seed, &req.round_id) {
        let msg = format!("{}:{}", cs, rid);
        if let Ok(mut mac) = HmacSha256::new_from_slice(req.server_seed.as_bytes()) {
            mac.update(msg.as_bytes());
            let hmac_res = mac.finalize().into_bytes();
            let hmac_hex = hex::encode(&hmac_res);

            // Standard derivation: take first 4 bytes as unsigned big-endian integer modulo 10
            let bytes_4: [u8; 4] = [hmac_res[0], hmac_res[1], hmac_res[2], hmac_res[3]];
            let raw_int = u32::from_be_bytes(bytes_4);
            let num = (raw_int % 10) as i32;

            let color = match num {
                0 => "RED+VIOLET",
                5 => "GREEN+VIOLET",
                1 | 3 | 7 | 9 => "GREEN",
                _ => "RED",
            };

            derived_number = Some(num);
            derived_color = Some(color.to_string());

            audit_details.push_str(&format!(
                "✓ HMAC-SHA256 Derivation: Key='{}', Msg='{}'\n  HMAC Digest: {}...\n  Derived 32-bit Integer: {} -> Modulo 10 Digit: {}\n  Deterministic Color Output: {}\n",
                &req.server_seed, msg, &hmac_hex[0..24], raw_int, num, color
            ));
        }
    } else {
        audit_details.push_str("ℹ Supply client_seed and round_id to compute exact HMAC-SHA256 outcome derivation.\n");
    }

    FairnessVerificationResult {
        hash_matches,
        computed_hash,
        provided_hash: req.server_seed_hash.clone(),
        derived_number,
        derived_color,
        audit_details,
    }
}
