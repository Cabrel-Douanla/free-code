# Flit - Open Source AI Editor (Offline-First)

Flit is a fork of [Void Editor](https://github.com/voideditor/void) (which is itself a fork of VS Code/Code-OSS). While it inherits the robust AI-assisted editing capabilities of Void, its primary mission is the integration of high-performance, local, and offline LLMs.

## Project Overview

- **Core Mission:** Integrate lightweight open-source LLMs that run locally without an internet connection, providing a privacy-first, zero-latency alternative or complement to cloud providers.
- **Project Name:** Flit (formerly a Void fork).
- **Core Technology:** Electron, TypeScript, React, and `node-llama-cpp` for local inference.
- **Key Directory:** `src/vs/workbench/contrib/void/` (Inherited from Void, containing the core AI logic).

## Local LLM Architecture (The Flit Engine)

- **Models:** Primarily uses `Qwen2.5-Coder` (1.5B and 7B variants) in GGUF format (Q4_K_M).
- **Inference Runtime:** Powered by `llama.cpp` via the `node-llama-cpp` library.
- **Storage:**
  - **Development:** `models/` directory in the project root.
  - **Production:** `app.getPath('userData')/models/`.
- **Inference Process:** LLM execution occurs in the **Main Process** to ensure system access and avoid renderer-side constraints.
- **Fallback:** If a local model is not loaded, Flit gracefully falls back to configured cloud providers.

## Development & Build

### Prerequisites
- **Node.js:** Version `20.18.2` (Strict adherence to `.nvmrc`).
- **Build Tools:** Requires C++ build tools for `node-llama-cpp` and VS Code internals.
  - **Windows:** VS 2022 with "Desktop development with C++" and "Node.js build tools".

### Key Commands
- **Install:** `npm install`
- **Build & Watch:** `npm run watch` (Builds both client and extensions).
- **Run Flit:**
  - Windows: `./scripts/code.bat`
  - Mac/Linux: `./scripts/code.sh`
- **React UI Development:** `npm run buildreact` (for the chat and settings panels).

## Architecture & Conventions

### Local Provider Implementation
- **Provider System:** The "Local (Offline)" provider follows the same conventions as cloud providers (OpenAI, Anthropic).
- **Status Reporting:** The UI (Settings/Statusbar) communicates with `localLLMService.ts` in the main process to track model loading and download progress.
- **Settings:** Local model selection and downloads are managed in a dedicated "Local Model" section within the existing settings architecture.

### Maintenance & Guidelines
- **Zero Network Dependency:** The local inference path must never require internet access once the model is downloaded.
- **Consistency:** Always follow the existing VS Code/Void TypeScript conventions.
- **Imports:** Ensure all relative imports in the `src` directory end with `.js` to satisfy the ESM requirements of the codebase.
- **Documentation:** Refer to `FREE_CODE_BRIEF.md` for the core functional requirements and `VOID_CODEBASE_GUIDE.md` for architectural deep-dives.
