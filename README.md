# Aftercut

**[Live demo on Vercel](https://aftercut-studio-tau.vercel.app/)** · [Run locally](#run-locally) · [AI setup](#ai-setup)

A YouTube copy editor for short films and music videos. Enter a topic or select a clip, check the proposed brief, and generate three complete packages in each of three directions. Familiar follows common release formats. Creative uses the story or emotion. Hybrid keeps recognizable keywords with a new hook. Generate opens /results. Desktop shows three editable options side by side. Download all (.txt) exports every group including your edits. Edit prompt or browser Back returns to the editor. View previous drafts restores the latest set until you generate again.

Try the demo with a sample topic or a short video. If the cloud provider is unavailable, Aftercut labels the results as template drafts. You can use your own Gemini key in **AI connection** for generative copy.

## Run locally

Use Node.js 24. Run `npm ci`, `npm run build`, then `npm run dev`. Open http://127.0.0.1:3000. Run `npm test` for the contract and behavior checks. The build downloads the pinned onnx-community/whisper-tiny multilingual model, Google MobileNet v1 0.25 and bundles the browser workers. Speech recognition downloads about 55 MB on first use and can reuse cached assets.

## AI setup

Use one provider. Keep secrets out of source control.

- Set GEMINI_API_KEY in .env.local or the Vercel project, or enter a key in the AI connection control for the current tab. That key is passed through the server to Google on each request.
- Alternatively enable Vercel AI Gateway for the deployment. The AI SDK uses the deployment's OIDC credentials. For local Gateway testing set AI_GATEWAY_API_KEY.
- Optional YOUTUBE_API_KEY enables YouTube Data API search. Gateway mode can also search YouTube through Exa. Saved examples are explicitly labeled when live search is unavailable.

Cloud requests use Gemini 3.1 Flash Lite. Provider usage may incur charges. Rate limiting is per running function instance. Set provider spending limits before broader distribution.

## Scope

Selecting a video starts on-device transcription. The app samples 3–10 JPEG frames and sends them with the brief and speech text to the AI endpoint. The original audio and video stay on the device. The raw transcript stays in memory while the video is selected and is excluded from TXT downloads and session storage. Remove or reload to clear it. Inferred topics and results may contain information from the speech. For transcripts over 24,000 characters the app takes excerpts from the beginning, middle and end.

Transcription uses Whisper Tiny in a web worker. WebCodecs supports incremental decoding. Where unavailable, a whole-file audio decoder is tried for videos up to 96 MiB. Unsupported, silent or unreadable audio leaves visual analysis available. Verify inferred topics, especially for music, noisy audio and multilingual clips. The app uses browser session storage for your current brief and latest drafts so a refresh can restore your work. It does not persist video files or keys. External AI and search providers may have their own retention policies. Use authorized footage. Review inferred details and supply song context, artist names and credits yourself.

If the gateway is unavailable, local analysis uses color, frame changes and optional MobileNet predictions. English templates provide nine editable starting points. They only respond to a limited set of instructions. They are labeled separately from generative AI. Local analysis is a fallback after a cloud request, not a privacy mode.

## Design notes

One short form works with or without footage. The gradient and small yellow suggestion icon borrow the reference artwork's contrast. A dedicated comparison page keeps editing, copying and export together. Speech automatically informs the topic, writing suggestions and all three output categories. Template mode ranks connected phrases from speech for titles, descriptions and tags. The visual summary stays separate from the editable topic so a custom brief can use both sources. Raw speech and separate frame context are kept in memory only. After a reload reselect the video before regenerating to include both sources.

Built with HTML, CSS, JavaScript, Node.js, Vercel AI SDK, Zod, TensorFlow.js and Codex. Browser checks used Chrome with Playwright. Automated Gemini contract tests use mocked network responses.

