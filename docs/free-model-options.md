# Free model options — Night Shift Tirion + Omega (checked 17 Dec 2026)

Constraint: Arsalan has no model tokens/keys and wants zero-cost. Muse cannot hand over an API key for its own tokens — there is no such key to share. So the run must live on free tiers and/or local Ollama, and the architecture must be **quota-shaped**: deterministic Omega steps do most work, LLM calls are spent only where judgement is needed.

## What the tools accept

- **Tirion**: 31 providers — API keys, ChatGPT sign-in, GitHub Copilot sign-in, Claude plan, and local Ollama/LM Studio/vLLM/llama.cpp. Gemini API, Groq, OpenRouter and Cerebras-class OpenAI-compatible providers are in its provider list. Local presets show `local · $0`.
  - https://www.tirioncode.com/docs/
  - http://www.tirioncode.com/reference/models/subscriptions/
  - http://www.tirioncode.com/reference/models/local-and-offline/
- **Omega**: 33 providers, `vendor:model` strings. Relevant: `google:` (GEMINI_API_KEY), `groq:` (GROQ_API_KEY), `openrouter:` (OPENROUTER_API_KEY), `ollama:` (local, no key), plus OAuth for ChatGPT / GitHub Copilot / Gemini / Claude with explicit subscription-terms acknowledgement.
  - https://github.com/future-agi/omega
  - https://docs.futureagi.com/docs/omega/integrations/models

Both tools can therefore share the same free provider. That is convenient but means **one quota feeds both** — budget it as one pool.

## Free tiers as of mid-Dec 2026 (verify in console before the run; limits move fast)

| Option | Free allowance (reported) | Card? | Fit for 6h run |
|---|---|---|---|
| **Gemini API (AI Studio)** Flash-Lite | ~15 req/min, **~500 req/day**, 250k tok/min. Flash (non-Lite) only ~20 req/day. Per project, resets midnight Pacific. Free-tier prompts may be used to improve Google products. | No | **Best single pool.** Flash-Lite only; Flash burns out in an hour. |
| **Groq** GPT-OSS 120B/20B, Qwen 3.8 27B | Cut in Dec 2026 to **10 req/min, 100 req/day, 8k tok/min, 200k tok/day** per model (was 1,000/day in Nov). | No | Strong models, tiny daily budget. 8k tok/min also throttles agent turns. Backup/triage only. |
| **OpenRouter `:free` models** | **20 req/min, 50 req/day** (1,000/day only after buying ≥$10 credits — not zero-cost). Free model list rotates; reliability varies. | No | Emergency fallback only. 50/day is a demo, not a night. |
| **Cerebras** | **No permanent free tier.** One-time $5 trial credit, 30 days, requires verified payment method. gpt-oss-120b trial: 5 req/min, 1M tok/day. | **Yes** | Disqualified for zero-cost/no-card. Only if someone willingly adds a card — do not assume. |
| **GitHub Copilot Free** | 2,000 completions/mo + unpublished AI-credit allowance for chat/agent; auto model selection only; no cloud agent. | No | Try Tirion Copilot sign-in; allowance unknown, cannot plan a 6h run on it. |
| **GitHub Copilot Student** | Free for verified students (GitHub Education): unlimited completions, credit allowance unpublished, auto model only, **no third-party agents**. | No | Worth applying for anyway, but "no third-party agents" may block Tirion/Omega use. Verify before relying. |
| **GitHub Models API** | **Retired 30 Jul 2026.** | — | Dead. Ignore old guides. |
| **ChatGPT Free** | Limited Codex in desktop app (Luna-class model), no published allowance, no cloud tasks. Tirion/Omega ChatGPT sign-in exists. | No | Unplannable quota + subscription-terms acknowledgement in Omega. Opportunistic extra, never the backbone. |
| **Ollama local** | Unlimited, $0, offline. Quality/size tradeoff below. | No | Only truly unlimited option — if hardware allows. |

Sources: Gemini https://en.wadadigitallab.com/blog/gemini-api-key-tsukurikata · Groq https://luciqa.com/blog/groq-free-tier-rate-limits/ · OpenRouter https://byoklist.com/guides/openrouter-free-models · Cerebras https://luciqa.com/blog/is-cerebras-api-still-free/ · Copilot https://aiforgeguide.com/github-copilot-free-tier/ · GitHub Models retirement https://www.iadecider.com/articles/free-ai-api-tiers-index-2026 · ChatGPT Free https://libard.com/blog/chatgpt-free

## Ollama reality check

- This VM: 7.8 GiB RAM total, ~0.25 GiB available at check time. **No local coder model runs here.** Do not plan the 6h run in this VM with Ollama.
- Arsalan's Windows laptop specs unknown — ask RAM/GPU before choosing. Rough ladder (Q4 quant, plus KV cache for context; coding agents want ≥32k context, ideally 64k):
  - 8 GB RAM: qwen2.5-coder 7B class (~4.7 GB) — runs, slow, weak tool use. Triage/summaries only.
  - 16 GB RAM: 14B class (~9 GB) — usable for small fixes, still below hosted Flash-Lite quality.
  - 32 GB+ / 24 GB GPU: qwen3-coder 30B-A3B (19 GB download) — genuinely good, but unlikely on a student laptop.
- Ollama default context can be as low as 4k on small VRAM — must explicitly raise `num_ctx`, which costs more RAM. Tirion docs warn tiny local models struggle.
- Windows: Omega support is partial; WSL2/Linux preferred for the overnight run. Laptop must stay awake/plugged in 6h.

## Quota maths for the 6-hour run (the part that decides everything)

A coding-agent fix is not 1 request. One Tirion issue fix ≈ 5–15 model requests (read, edit, test, retry). Omega orchestration must therefore be **deterministic code** (Scout = SonarQube API + ranking rules, Verifier = tests + gate check, Reporter = template) with LLM only for: fix attempts (Tirion) and maybe a short morning-report summary.

Realistic zero-cost budget on Gemini Flash-Lite (~500 req/day):
- Reserve ~100 req for daytime dev/demo rehearsal. Night pool ≈ 400.
- At ~10 req/fix → **~30–40 fix attempts** across 6 hours, paced 1 issue per ~10 min. That matches the seeded-queue design if max items ≈ 25–30 with retries capped at 2.
- Heartbeats, polling, checkpointing, flaky-test reruns, PR watching: all deterministic, zero LLM cost — these fill the 6 hours honestly while the model sleeps between issues.
- Groq (100/day, 200k tok/day) as overflow for hard issues only; OpenRouter :free (50/day) as last-resort fallback. Failover order in code: Gemini → Groq → OpenRouter → park issue as needs-human. Never rotate accounts/keys to evade limits.
- Hard stops in code: max items, max retries, per-issue request cap, daily request counter persisted in checkpoint, exponential backoff on 429, spend cap $0 (no billing account attached to the Gemini project — free tier only, so overspend is impossible).

Quality risk: Flash-Lite is a small model. Mitigate by seeding fixable issue classes (unused imports, duplication extraction, complexity splits, missing tests for simple functions, hotspot reviews) and letting Verifier reject bad fixes — honest skipped/needs-human entries in the morning report are a feature, not a failure.

## Recommendation

1. **Primary: Gemini API free tier, Flash-Lite model, one AI Studio project, no billing attached.** Same key in Tirion (builder) and Omega (only where an LLM step is unavoidable). Check the project's actual RPD in AI Studio on setup day — if Flash-Lite is not ~500/day on his project, shrink max items accordingly.
2. **Backups: Groq free (hard issues) + OpenRouter :free (emergency)**, wired as provider failover, each teammate's own legit account only if they volunteer it for their own module work — no quota pooling schemes.
3. **Parallel free wins:** apply for GitHub Education / Copilot Student (useful regardless; test whether Tirion sign-in works under Student terms), and test ChatGPT-free sign-in in Tirion for daytime building — but plan the judged 6h run only on quotas we can count.
4. **Ollama only if laptop ≥16 GB RAM**, as an offline fallback for triage/report drafting, not the main fixer. Not in this VM.
5. **No Cerebras** (card required), **no GitHub Models** (retired), **no $10 OpenRouter top-up** unless Arsalan explicitly decides to spend — that breaks the zero-cost constraint he set.

Setup-day checklist for Arsalan (no keys shared in chat, he creates them himself): AI Studio key → check Rate Limit page numbers → Groq key → OpenRouter key → GitHub Education application → tell us laptop RAM/GPU. Keys go in local `.env` / Tirion credential store / `omega login`, never committed.
