# Ollama support — 0.4.7

Start Ollama with an installed local text model. In SRP, open **Settings → AI Connection → Ollama**, choose **Find available models**, then select a model. No API key is required. SRP remembers the choice separately from LM Studio and remote connections.

Continuation, paragraph/selection revisions, Writing Directions, and continuity context use the same controls as other providers. Story Discovery can bind to Ollama through **Use Selected Writing Model**. Its connection and budget remain independent once bound; rebind after changing those settings if Discovery should follow them.

## Local connection and model controls

The default endpoint is `http://127.0.0.1:11434`. `SRP_OLLAMA_URL` can override the loopback endpoint before starting SRP. `SRP_PROVIDER=ollama` can make it the environment default, with `SRP_BASE_URL` as its endpoint override. No new browser origin permissions, remote credentials, or services are required.

The native adapter uses `/api/tags`, `/api/show`, `/api/ps`, and streaming `/api/chat`. Catalog discovery does not download or load models. Starting generation may load the model selected by the writer. Models identified as cloud-backed or embedding-only are excluded from this local connection, and capabilities are checked again before sending prose. Model metadata must advertise text completion; older servers without capability metadata should be updated.

Thinking controls come from `/api/show`'s advertised `thinking.values`. Recognized on/off or low/medium/high choices are exposed; unsupported choices are never guessed. Older servers without this metadata use the model default. When available, Ollama's public `message.thinking` output appears in the existing collapsible details pane, never the manuscript. Discovery uses model-default thinking and requests JSON output.

## Context and output limits

SRP uses the running model's `context_length`, then its configured `num_ctx`, or an explicit **8,192-token request default** when neither is available. It does not equate the architecture's maximum with loaded capacity. The **Context & Memory** disclosure in AI Connection links to Writing Context, where the writer can change the per-model budget. Larger requests can require more RAM/VRAM. A loaded 4k model may be too small for SRP's instructions and conservative context estimate; increase the budget if the fit check reports that problem.

Every writing, revision and discovery request sends the chosen capacity as `options.num_ctx` and output/reasoning reserve as `options.num_predict`. A known architecture maximum is checked before generation. Ollama does not expose a supported pre-generation tokenizer counter here, so SRP uses its existing conservative UTF-8 byte budgeting. Model-default templates and implementation-specific behavior still warrant live validation; there is no claim of exact token counting. Unchanged manuscript persistence and retrieval remain independent of Ollama.

## Verification

- Native stream fixtures cover split UTF-8, CRLF, a final line without a newline, completion, output limits, separate thinking, unsupported settings, cancellation, missing completion, tool output, and sanitized errors.
- Local HTTP integration covers provider selection, model discovery, continuation, selection editing, JSON Discovery, and context propagation.
- `npm run test:ollama` runs an isolated hidden Electron window and synthetic Ollama server: model selection, thinking defaults, context shortcut, writing onto the manuscript, and Discovery. Midnight/Paper captures are saved to `.local/ollama-check/`.
- 165 regression tests passed during this implementation. No Ollama service was available on this development PC, so a live model run remains unverified. No real manuscript or suspended continuity test was used.

Official references: [Chat API](https://docs.ollama.com/api/chat), [model listing](https://docs.ollama.com/api/tags), [running model context](https://docs.ollama.com/api/ps), [thinking controls](https://docs.ollama.com/capabilities/thinking), and [API types](https://github.com/ollama/ollama/blob/main/api/types.go).
