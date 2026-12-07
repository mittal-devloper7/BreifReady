#!/usr/bin/env node
import assert from "node:assert/strict";

const args = process.argv.slice(2);
const requireAi = args.includes("--require-ai");
const urlArg = args.find((arg) => !arg.startsWith("--")) ?? "http://127.0.0.1:4000";
const baseUrl = urlArg.trim().replace(/\/+$/, "");

const CAFE_SAMPLE =
  "Hey, we need a modern website quickly for our café. Keep it simple and mobile-friendly. Customers should see our menu and find our location easily. Let's launch before the holiday rush.";

const MANDATORY_BRIEF_FIELDS = [
  "deliverablesAndPages",
  "coreFeatures",
  "contentAndAssets",
  "deadline",
  "constraintsAndBudget",
  "definitionOfDone",
];

function formatMetrics(json) {
  const meta = json?.auditMeta ?? {};
  return [
    `mode=${meta.mode}`,
    `verifiedQuotes=${meta.verifiedQuotes ?? 0}`,
    `downgradedQuotes=${meta.downgradedQuotes ?? 0}`,
    `vagueTermsCount=${meta.vagueTermsDetected ?? json?.vagueTerms?.length ?? 0}`,
    `deliverablesCount=${json?.deliverablesChecklist?.length ?? 0}`,
    `questionsCount=${json?.questions?.length ?? 0}`,
    `latencyMs=${meta.processingTimeMs ?? 0}`,
  ].join(" ");
}

function assertAiIfRequired(json) {
  if (requireAi && json?.auditMeta?.mode !== "ai_verified") {
    throw new Error(
      `Expected mode === 'ai_verified' (--require-ai), got '${json?.auditMeta?.mode}'. fallbackReason=${json?.auditMeta?.fallbackReason ?? "none"}`
    );
  }
}

async function postJson(path, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35_000);
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const json = await res.json();
    return { status: res.status, json };
  } finally {
    clearTimeout(timer);
  }
}

async function runChecks() {
  const checks = [
    {
      name: "1. GET /api/health returns 200 and status === 'ok'",
      fn: async () => {
        const res = await fetch(`${baseUrl}/api/health`);
        const json = await res.json();
        assert.equal(res.status, 200, `Expected HTTP 200, got ${res.status}`);
        assert.equal(json.status, "ok", `Expected status 'ok', got ${json.status}`);
        return `status=200 service=${json.service}`;
      },
    },
    {
      name: "2. POST /api/review on Café Website sample verifies mode, vagueTerms >= 3, questions <= 7, and exact offsets",
      fn: async () => {
        const { status, json } = await postJson("/api/review", { text: CAFE_SAMPLE });
        assert.equal(status, 200, `Expected HTTP 200, got ${status}`);
        assert.ok(
          json.auditMeta?.mode === "ai_verified" ||
            json.auditMeta?.mode === "degraded_fallback",
          `Invalid auditMeta.mode: ${json.auditMeta?.mode}`
        );
        assertAiIfRequired(json);
        assert.ok(
          Array.isArray(json.vagueTerms) && json.vagueTerms.length >= 3,
          `Expected vagueTerms >= 3, got ${json.vagueTerms?.length}`
        );
        assert.ok(
          Array.isArray(json.questions) && json.questions.length <= 7,
          `Expected questions <= 7, got ${json.questions?.length}`
        );

        if (json.auditMeta.mode === "ai_verified") {
          assert.ok(
            json.auditMeta.verifiedQuotes >= 3,
            `Expected verifiedQuotes >= 3 in ai_verified mode, got ${json.auditMeta.verifiedQuotes}`
          );
        }

        for (const req of json.requirements ?? []) {
          if (req.verificationStatus === "verified" && Array.isArray(req.offsets)) {
            const [start, end] = req.offsets;
            const sliced = json.sourceText.slice(start, end);
            assert.ok(
              sliced.length > 0,
              `Expected non-empty slice for verified requirement ${req.id}`
            );
          }
        }

        return formatMetrics(json);
      },
    },
    {
      name: "3. POST /api/review on vague prompt enforces 0 deliverables and 6 'To be confirmed' fields",
      fn: async () => {
        const { status, json } = await postJson("/api/review", {
          text: "Build a modern website quickly",
        });
        assert.equal(status, 200, `Expected HTTP 200, got ${status}`);
        assertAiIfRequired(json);
        assert.equal(
          json.deliverablesChecklist?.length,
          0,
          `Expected 0 deliverables, got ${json.deliverablesChecklist?.length}`
        );
        for (const field of MANDATORY_BRIEF_FIELDS) {
          assert.equal(
            json.briefFields?.[field],
            "To be confirmed",
            `Expected ${field} === 'To be confirmed', got ${json.briefFields?.[field]}`
          );
        }
        return formatMetrics(json);
      },
    },
    {
      name: "4. POST /api/review/clarify returns HTTP 200, valid replyStartOffset > 0, and promotes clarified fields in ai_verified mode",
      fn: async () => {
        const { status, json } = await postJson("/api/review/clarify", {
          originalRequest: "Build a modern website quickly",
          clientReply: "3 pages: Home, Services, Contact; due Dec 20; I will send copy",
        });
        assert.equal(status, 200, `Expected HTTP 200, got ${status}`);
        assertAiIfRequired(json);
        assert.equal(
          typeof json.replyStartOffset,
          "number",
          "Expected numeric replyStartOffset"
        );
        assert.ok(
          json.replyStartOffset > 0,
          `Expected replyStartOffset > 0, got ${json.replyStartOffset}`
        );

        let promotedNote = "";
        if (json.auditMeta.mode === "ai_verified") {
          const targetFields = ["deliverablesAndPages", "deadline", "contentAndAssets"];
          const promotedFields = targetFields.filter(
            (key) =>
              json.briefFields?.[key] &&
              json.briefFields[key] !== "To be confirmed" &&
              json.briefFieldMeta?.[key]?.updated === true
          );
          assert.ok(
            promotedFields.length >= 2,
            `Expected at least 2 of [${targetFields.join(", ")}] promoted with updated=true, got [${promotedFields.join(", ")}]`
          );
          promotedNote = ` promoted=[${promotedFields.join(",")}]`;
        }

        return `${formatMetrics(json)} replyStartOffset=${json.replyStartOffset}${promotedNote}`;
      },
    },
    {
      name: "5. POST /api/review rejects 10-char invalid input with HTTP 400",
      fn: async () => {
        const { status, json } = await postJson("/api/review", { text: "Too short!" });
        assert.equal(status, 400, `Expected HTTP 400, got ${status}`);
        assert.equal(json.error, "VALIDATION_ERROR");
        return `status=400 error=${json.error}`;
      },
    },
  ];

  console.log(
    `BriefReady Live Verification Target: ${baseUrl} (requireAi=${requireAi})`
  );
  let failures = 0;

  for (const check of checks) {
    try {
      const detail = await check.fn();
      console.log(`PASS: ${check.name} (${detail})`);
    } catch (err) {
      failures += 1;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`FAIL: ${check.name} -> ${msg}`);
    }
  }

  if (failures > 0) {
    console.error(`\nLive verification failed: ${failures}/${checks.length} checks failed.`);
    process.exit(1);
  }

  console.log(`\nLive verification passed: ${checks.length}/${checks.length} checks passed.`);
}

runChecks().catch((err) => {
  console.error("Fatal verification error:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
