use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GameRuleConfig {
    pub profile_id: String,
    pub provider: String,
    pub game_name: String,
    pub version: String,
    pub digit_mapping: HashMap<i32, DigitRule>,
    pub theoretical_digit_prob: f64,    // 0.10
    pub theoretical_red_prob: f64,      // 0.50
    pub theoretical_green_prob: f64,    // 0.50
    pub theoretical_violet_prob: f64,   // 0.20
    pub evidence_provenance: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DigitRule {
    pub digit: i32,
    pub primary_color: String,  // "RED" or "GREEN"
    pub has_violet: bool,       // true for 0 and 5
    pub payout_multiplier: f64, // 9.0 for exact digit
}

impl Default for GameRuleConfig {
    fn default() -> Self {
        let mut mapping = HashMap::new();
        let rules = [
            (0, "RED", true),
            (1, "GREEN", false),
            (2, "RED", false),
            (3, "GREEN", false),
            (4, "RED", false),
            (5, "GREEN", true),
            (6, "RED", false),
            (7, "GREEN", false),
            (8, "RED", false),
            (9, "GREEN", false),
        ];

        for (d, color, violet) in rules {
            mapping.insert(
                d,
                DigitRule {
                    digit: d,
                    primary_color: color.to_string(),
                    has_violet: violet,
                    payout_multiplier: 9.0,
                },
            );
        }

        Self {
            profile_id: "DEFAULT_CP_V1".to_string(),
            provider: "Standard iGaming Provider".to_string(),
            game_name: "Color Prediction Standard".to_string(),
            version: "1.0.0".to_string(),
            digit_mapping: mapping,
            theoretical_digit_prob: 0.10,
            theoretical_red_prob: 0.50,
            theoretical_green_prob: 0.50,
            theoretical_violet_prob: 0.20,
            evidence_provenance: "REA reverse-engineered public rule specification".to_string(),
        }
    }
}

impl GameRuleConfig {
    pub fn evaluate_digit(&self, digit: i32) -> (String, Option<String>, String) {
        if let Some(rule) = self.digit_mapping.get(&digit) {
            let sec = if rule.has_violet {
                Some("VIOLET".to_string())
            } else {
                None
            };
            let display = if rule.has_violet {
                format!("{}+VIOLET", rule.primary_color)
            } else {
                rule.primary_color.clone()
            };
            (rule.primary_color.clone(), sec, display)
        } else {
            // Fallback for unexpected digits
            let color = if digit % 2 == 0 { "RED" } else { "GREEN" };
            (color.to_string(), None, color.to_string())
        }
    }

    pub fn payout_multiplier_for_color(&self, color: &str, is_dual_round: bool) -> f64 {
        match color {
            "RED" | "GREEN" => {
                if is_dual_round {
                    1.47 // 50% split reduction (e.g. 1.5x minus 2% house fee)
                } else {
                    1.96 // standard 2.0x minus 2% fee
                }
            }
            "VIOLET" => 4.50,
            _ => 9.00,
        }
    }
}
