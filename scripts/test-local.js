/**
 * Local test script — run the review logic against a diff WITHOUT
 * posting anywhere on GitHub. Prints the result to your terminal instead.
 *
 * Usage:
 *   1. cp .env.example .env   (see below) and fill in your key(s)
 *   2. Save a real PR's diff to a file, e.g.:
 *        curl -sL https://github.com/OWNER/REPO/pull/123.diff -o sample.diff
 *   3. node scripts/test-local.js sample.diff
 *
 * By default this uses OpenAI (same as the real Action). Set PROVIDER=gemini
 * in your .env to test against Gemini instead — this is ONLY for cheap local
 * iteration; the published Action always uses OpenAI so it stays eligible
 * for the Codex Open Source Fund.
 */

require("dotenv").config();
const fs = require("fs");

async function callOpenAI(diff) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Missing OPENAI_API_KEY in .env");

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.MODEL || "gpt-5.4-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a careful, concise code reviewer. Review the diff for bugs, breaking changes, and missing tests/docs. Respond in English, then a '### 简体中文' section, then a '### 繁體中文' section, each with the same review.",
        },
        { role: "user", content: `\`\`\`diff\n${diff}\n\`\`\`` },
      ],
      temperature: 0.2,
    }),
  });

  if (!res.ok) throw new Error(`OpenAI error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.choices[0].message.content;
}

async function callGemini(diff) {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new Error("Missing GOOGLE_API_KEY in .env");

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `You are a careful, concise code reviewer. Review the diff for bugs, breaking changes, and missing tests/docs. Respond in English, then a '### 简体中文' section, then a '### 繁體中文' section, each with the same review.\n\n\`\`\`diff\n${diff}\n\`\`\``,
              },
            ],
          },
        ],
      }),
    }
  );

  if (!res.ok) throw new Error(`Gemini error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.candidates[0].content.parts[0].text;
}

async function main() {
  const diffPath = process.argv[2];
  if (!diffPath) {
    console.error("Usage: node scripts/test-local.js <path-to-diff-file>");
    process.exit(1);
  }
  const diff = fs.readFileSync(diffPath, "utf8");

  const provider = (process.env.PROVIDER || "openai").toLowerCase();
  console.log(`Using provider: ${provider}\n`);

  const result = provider === "gemini" ? await callGemini(diff) : await callOpenAI(diff);
  console.log(result);
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
