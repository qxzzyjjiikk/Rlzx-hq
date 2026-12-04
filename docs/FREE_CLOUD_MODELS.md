# Hosted free models for RLZX HQ

Status: **Partial — configuration installed; API key required for activation.**

RLZX HQ can use cloud inference without running a local AI model or installing model weights. The prepared profile is **RLZX Free Cloud**, using OpenRouter's Free Models Router through OpenCode's existing `@opencode/ai/providers/openrouter` adapter.

## What was configured

- Portable preset: `config/rlzx-free-cloud.json`.
- Active project setting: local ignored `opencode.json` in this checkout.
- Selected route: `openrouter/openrouter/free` (provider/model reference).
- No hardcoded list of changing model versions: the official free router chooses available free models compatible with the request, including tool calling.
- Published input/output token prices were checked live as zero on 2026-11-24. Model metadata is not fabricated: the setup aborts if the route is absent, prices stop being zero, or tool calling is not advertised.
- Conservative text-only profile budget: 32,000 context tokens, 4,096 output tokens. These are working caps, not a guarantee of any particular underlying model's context window. The router may serve different models.
- Model-level provider routing sets maximum prompt, completion, request and image prices to zero and requires supported request parameters. No alternative paid model is configured as a fallback. Other existing providers remain available for deliberate selection.
- No API key is stored in the source preset. Existing model/provider authentication and credential storage are reused.

## Activate

1. Create an OpenRouter account and API key at <https://openrouter.ai/settings/keys>.
2. In RLZX HQ, open **Settings → Providers**, connect **OpenRouter**, and enter the key there. Do not put the key in chat, a tracked file or a public frontend environment variable.
3. Select **RLZX Free Cloud** in the composer. A saved session's explicit model may override the project default.

This setup has not submitted an inference request. Configuration and catalog validation passed; end-to-end responses and tool calls remain unverified until the account is connected. A free plan has usage limits; no unlimited capacity or permanent free availability is promised. Check the account's actual limits rather than relying on a fixed request count in application code.

## Install or refresh the preset

From the RLZX HQ source checkout, with its existing Bun dependencies installed:

```sh
bun packages/cli/script/free-cloud-config.ts --install
```

The script fetches the public model catalog, validates pricing/capabilities using the existing schema dependencies, saves the portable profile and merges its selected model into the local checkout's `opencode.json`. Existing unrelated configuration is retained; an existing local config is backed up to the ignored `opencode.json.rlzx-backup`. Without `--install`, it only refreshes the portable preset.

To use the preset for other projects or a VPS backend, set `OPENCODE_CONFIG` to the absolute path of `config/rlzx-free-cloud.json` when starting that RLZX backend. This is server-side configuration; retain the backend's existing authentication and workspace restrictions. The installed desktop application's global defaults were not overwritten, and no server was restarted by setup.

## Findings and sources

| Service | Free hosted option | Setup |
| --- | --- | --- |
| OpenRouter | Free Models Router selects compatible free models | Account/API key; quota/capacity limits apply. Prepared here. |
| Groq | Free developer access, subject to organization/model limits | Separate Groq key; existing OpenCode adapter, not activated here. |
| Gemini API | Free tier for eligible models/regions | Separate Google AI Studio key; existing adapter, not activated here. |

OpenCode's current docs restrict free-tier chat models to OpenCode clients. This delivery does not bypass that restriction or present those models as a guaranteed free white-label API for RLZX.

Primary sources, checked 2026-11-24:

- <https://openrouter.ai/openrouter/free> — free router, zero prompt/completion pricing and feature-aware routing.
- <https://openrouter.ai/api/v1/models> — live model metadata used by the setup script.
- <https://openrouter.ai/docs/api_reference/limits> — rate/credit limits and account checks.
- <https://openrouter.ai/docs/guides/routing/provider-selection> — request-level maximum price filters.
- <https://console.groq.com/docs/rate-limits> — free/developer rate limits vary by organization/model.
- <https://ai.google.dev/gemini-api/docs/pricing> — model-specific Gemini free/paid tiers.
- <https://opencode.ai/docs/console/models/> — OpenCode free-tier client restriction.

## Verification

- The generated preset validates against this checkout's real `Config.Info` schema.
- The actual authenticated, source-built engine loads the preset and retains its zero price ceilings.
- With an isolated empty credential store, the engine exposes no authenticated OpenRouter models. Activation is correctly pending a key; no successful response is claimed.
- CLI TypeScript and root lint pass. No app/desktop source rebuild is required for a configuration-only addition and setup script.
- Logs, metadata and the engine smoke are saved in `docs/free-cloud-evidence/`. Initial module-location and catalog-shape errors are retained alongside the passing results.
