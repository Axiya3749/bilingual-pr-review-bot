import * as core from "@actions/core";
import * as github from "@actions/github";
import OpenAI from "openai";

/**
 * Bilingual PR Review Bot
 * ------------------------
 * Runs on every pull request. It:
 *   1. Reads the code changes (the "diff") from the PR.
 *   2. Sends that diff to OpenAI and asks for a short review.
 *   3. Posts the review back as a comment, in English, Simplified Chinese, and Traditional Chinese.
 *
 * This file is intentionally written with lots of comments since
 * it's a learning project as much as a real tool.
 */

async function run(): Promise<void> {
  try {
    // ---- 1. Read the inputs defined in action.yml ----
    const openaiApiKey = core.getInput("openai_api_key");
    const githubToken = core.getInput("github_token", { required: true });
    const model = core.getInput("model") || "gpt-5.4-mini";
    const maxDiffChars = parseInt(core.getInput("max_diff_chars") || "12000", 10);

    // If this PR came from a fork, GitHub does not expose repo secrets to
    // `pull_request`-triggered workflows, for security reasons. Skip quietly
    // instead of crashing with a red X on external contributors' PRs.
    if (!openaiApiKey) {
      core.info(
        "OPENAI_API_KEY was not available for this run (common for PRs from forks, where GitHub withholds secrets). Skipping review."
      );
      return;
    }

    // ---- 2. Figure out which PR triggered this run ----
    const context = github.context;
    const pullRequest = context.payload.pull_request;

    if (!pullRequest) {
      core.info("No pull_request found in the event payload. Skipping (this action only runs on PR events).");
      return;
    }

    const owner = context.repo.owner;
    const repo = context.repo.repo;
    const pullNumber = pullRequest.number;

    const octokit = github.getOctokit(githubToken);

    // ---- 3. Fetch the diff for this PR ----
    // GitHub lets us ask for the raw diff format directly.
    const diffResponse = await octokit.rest.pulls.get({
      owner,
      repo,
      pull_number: pullNumber,
      mediaType: { format: "diff" },
    });

    // The API returns the diff as plain text when we ask for format "diff".
    let diff = diffResponse.data as unknown as string;

    if (!diff || diff.trim().length === 0) {
      core.info("Diff is empty, nothing to review.");
      return;
    }

    // Keep the diff bounded so we don't send huge PRs (costs + token limits).
    let truncated = false;
    if (diff.length > maxDiffChars) {
      diff = diff.slice(0, maxDiffChars);
      truncated = true;
    }

    // ---- 4. Ask OpenAI to review the diff ----
    const openai = new OpenAI({ apiKey: openaiApiKey });

    const systemPrompt = `You are a careful, concise code reviewer for open source pull requests.
Review the given diff and produce a SHORT review covering:
- Likely bugs or correctness issues
- Breaking changes to public APIs
- Missing tests or docs for new behavior
- Anything genuinely risky (do not nitpick style)

If the diff looks fine, say so briefly instead of inventing issues.
Respond in this exact format, with all three sections saying the SAME thing:

### English
<your review in English, using bullet points>

### 简体中文
<the SAME review translated into natural, fluent Simplified Chinese>

### 繁體中文
<the SAME review translated into natural, fluent Traditional Chinese>`;

    const completion = await openai.chat.completions.create({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `Here is the pull request diff${truncated ? " (truncated)" : ""}:\n\n\`\`\`diff\n${diff}\n\`\`\``,
        },
      ],
      temperature: 0.2,
    });

    const review = completion.choices[0]?.message?.content?.trim();

    if (!review) {
      core.warning("OpenAI returned an empty response, skipping comment.");
      return;
    }

    // ---- 5. Post the review as a comment on the PR ----
    // Split the model's three sections so we can collapse both Chinese
    // variants — keeps the comment short by default, one click to expand.
    const [englishPart, rest] = review.split("### 简体中文");
    const [simplifiedPart, traditionalPart] = (rest || "").split("### 繁體中文");

    const body = [
      "**🤖 Bilingual PR Review Bot**",
      "",
      (englishPart || "").replace("### English", "").trim(),
      "",
      simplifiedPart
        ? ["<details>", "<summary>简体中文</summary>", "", simplifiedPart.trim(), "", "</details>"].join("\n")
        : "",
      traditionalPart
        ? ["<details>", "<summary>繁體中文</summary>", "", traditionalPart.trim(), "", "</details>"].join("\n")
        : "",
      "",
      truncated ? "_Note: this diff was large and was truncated before review._" : "",
    ]
      .filter(Boolean)
      .join("\n");

    await octokit.rest.issues.createComment({
      owner,
      repo,
      issue_number: pullNumber, // PR comments use the issues endpoint
      body,
    });

    core.info("Review comment posted.");
  } catch (error) {
    // Never let the action crash silently — surface the real error in the logs.
    if (error instanceof Error) {
      core.setFailed(error.message);
    } else {
      core.setFailed("Unknown error occurred.");
    }
  }
}

run();
