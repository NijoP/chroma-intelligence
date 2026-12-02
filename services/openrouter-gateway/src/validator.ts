import { AgentRole, GatewayRequestPayload, ResearchOutput, ValidationVerdict } from "./types.js";

const VALID_ROLES = new Set<AgentRole>([
  "OBSERVATION_INTELLIGENCE",
  "PATTERN_RESEARCH",
  "MATHEMATICAL_CHALLENGER",
  "PERFORMANCE_AUDITOR",
  "INTELLIGENCE_COORDINATOR",
]);

const VALID_VERDICTS = new Set<ValidationVerdict>([
  "SUPPORTS_ESTIMATE",
  "PARTIALLY_SUPPORTS_ESTIMATE",
  "CHALLENGES_ESTIMATE",
  "INSUFFICIENT_EVIDENCE",
  "AI_VALIDATION_UNAVAILABLE",
]);

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function asStringArray(value: unknown, fieldName: string): string[] {
  if (!Array.isArray(value)) {
    throw new Error(`Field '${fieldName}' must be an array of strings`);
  }
  return value.map((item, idx) => {
    if (typeof item !== "string") {
      throw new Error(`Field '${fieldName}[${idx}]' must be a string`);
    }
    return item.trim();
  });
}

export function validateStructuredResearchOutput(
  rawText: string,
  expected: GatewayRequestPayload,
  expectedModelId: string,
  streamCompleted: boolean
): ResearchOutput {
  if (!streamCompleted) {
    throw new Error("Incomplete streamed response rejected");
  }
  if (!rawText || rawText.trim().length === 0) {
    throw new Error("Empty OpenRouter response rejected");
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(extractJsonObject(rawText)) as Record<string, unknown>;
  } catch (err) {
    throw new Error(`Invalid JSON research output: ${(err as Error).message}`);
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Structured output must be a JSON object");
  }

  const targetRoundId = typeof parsed.target_round_id === "string" ? parsed.target_round_id.trim() : "";
  if (!targetRoundId) {
    throw new Error("Missing target_round_id in structured output");
  }
  if (targetRoundId !== expected.target_round_id) {
    throw new Error(
      `Target round mismatch: expected '${expected.target_round_id}', got '${targetRoundId}'`
    );
  }

  const snapshotVersion =
    typeof parsed.input_snapshot_version === "string" ? parsed.input_snapshot_version.trim() : "";
  if (!snapshotVersion) {
    throw new Error("Missing input_snapshot_version in structured output");
  }
  if (snapshotVersion !== expected.input_snapshot_version) {
    throw new Error(
      `Stale snapshot rejected: expected '${expected.input_snapshot_version}', got '${snapshotVersion}'`
    );
  }

  const role = parsed.agent_role as AgentRole;
  if (!VALID_ROLES.has(role) || role !== expected.agent_role) {
    throw new Error(`Invalid or mismatched agent_role: '${String(parsed.agent_role)}'`);
  }

  const verdict = parsed.validation_verdict as ValidationVerdict;
  if (!VALID_VERDICTS.has(verdict)) {
    throw new Error(`Invalid validation_verdict: '${String(parsed.validation_verdict)}'`);
  }

  const findings = asStringArray(parsed.findings, "findings");
  const hypotheses = asStringArray(parsed.hypotheses, "hypotheses");
  const evidenceRefs = asStringArray(parsed.evidence_refs, "evidence_refs");
  const alternativeExplanations = asStringArray(
    parsed.alternative_explanations,
    "alternative_explanations"
  );
  const uncertainties = asStringArray(parsed.uncertainties, "uncertainties");
  const recommendedTests = asStringArray(parsed.recommended_tests, "recommended_tests");

  // Reject invented observation round references if known_observation_ids was supplied
  if (expected.known_observation_ids && expected.known_observation_ids.length > 0) {
    const knownSet = new Set(expected.known_observation_ids);
    for (const refText of evidenceRefs) {
      const roundMatches = refText.match(/\b\d{11,18}\b/g);
      if (roundMatches) {
        for (const rid of roundMatches) {
          if (rid !== expected.target_round_id && !knownSet.has(rid)) {
            throw new Error(`Invented observation reference rejected: '${rid}'`);
          }
        }
      }
    }
  }

  // Reject any explicitly unsupported probabilities > 100% or < 0% in findings/hypotheses
  const allStatements = [...findings, ...hypotheses];
  for (const stmt of allStatements) {
    const pctMatches = stmt.match(/-?\d+(?:\.\d+)?%/g);
    if (pctMatches) {
      for (const pctStr of pctMatches) {
        const val = Number.parseFloat(pctStr.slice(0, -1));
        if (Number.isFinite(val) && (val < 0 || val > 100)) {
          throw new Error(`Unsupported probability value rejected: '${pctStr}'`);
        }
      }
    }
  }

  return {
    session_id:
      typeof parsed.session_id === "string" && parsed.session_id.trim()
        ? parsed.session_id.trim()
        : expected.session_id,
    target_round_id: targetRoundId,
    input_snapshot_version: snapshotVersion,
    model_id: expectedModelId,
    agent_role: role,
    status: "COMPLETED",
    findings,
    hypotheses,
    evidence_refs: evidenceRefs,
    alternative_explanations: alternativeExplanations,
    uncertainties,
    recommended_tests: recommendedTests,
    validation_verdict: verdict,
  };
}
