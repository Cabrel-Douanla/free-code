/*--------------------------------------------------------------------------------------
 *  Copyright 2025 Glass Devtools, Inc. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE.txt for more information.
 *--------------------------------------------------------------------------------------*/

// Types shared between electron-main and browser for the local LLM provider.

export type LocalModelStatus = 'unloaded' | 'loading' | 'loaded' | 'error'

export type LocalModelInfo = {
	status: LocalModelStatus
	errorMessage?: string
	loadedModelName?: string
	downloadProgress?: number // 0–100, present only while downloading
}

// The two GGUF model variants the user can choose from.
export type LocalModelName =
	| 'Qwen2.5-Coder-0.5B-Instruct-GGUF'
	| 'Qwen2.5-Coder-1.5B-Instruct-GGUF'
	| 'Qwen2.5-Coder-7B-Instruct-GGUF'

export const localModelNames: LocalModelName[] = [
	'Qwen2.5-Coder-0.5B-Instruct-GGUF',
	'Qwen2.5-Coder-1.5B-Instruct-GGUF',
	'Qwen2.5-Coder-7B-Instruct-GGUF',
]

// The filename stored on disk for each model.
export const ggufFilenameOfLocalModel: Record<LocalModelName, string> = {
	'Qwen2.5-Coder-0.5B-Instruct-GGUF': 'qwen2.5-coder-0.5b-instruct-q4_k_m.gguf',
	'Qwen2.5-Coder-1.5B-Instruct-GGUF': 'qwen2.5-coder-1.5b-instruct-q4_k_m.gguf',
	'Qwen2.5-Coder-7B-Instruct-GGUF': 'qwen2.5-coder-7b-instruct-q4_k_m.gguf',
}

// Direct download URLs from HuggingFace (Apache 2.0, commercial use free).
export const huggingFaceUrlOfLocalModel: Record<LocalModelName, string> = {
	'Qwen2.5-Coder-0.5B-Instruct-GGUF':
		'https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF/resolve/main/qwen2.5-coder-0.5b-instruct-q4_k_m.gguf',
	'Qwen2.5-Coder-1.5B-Instruct-GGUF':
		'https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/main/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf',
	'Qwen2.5-Coder-7B-Instruct-GGUF':
		'https://huggingface.co/Qwen/Qwen2.5-Coder-7B-Instruct-GGUF/resolve/main/qwen2.5-coder-7b-instruct-q4_k_m.gguf',
}

// Approximate download sizes shown in the UI.
export const sizeGbOfLocalModel: Record<LocalModelName, string> = {
	'Qwen2.5-Coder-0.5B-Instruct-GGUF': '~400 MB',
	'Qwen2.5-Coder-1.5B-Instruct-GGUF': '~1 GB',
	'Qwen2.5-Coder-7B-Instruct-GGUF': '~4.4 GB',
}

// IPC channel names used between main and browser.
export const LOCAL_LLM_CHANNEL_NAME = 'localLLM'

export type LocalLLMMainGetStatusResult = LocalModelInfo

export type LocalLLMMainLoadParams = { modelName: LocalModelName }
export type LocalLLMMainDownloadParams = { modelName: LocalModelName }
export type LocalLLMMainUnloadParams = Record<string, never>
