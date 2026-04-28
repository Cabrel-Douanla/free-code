/*--------------------------------------------------------------------------------------
 *  Copyright 2025 Glass Devtools, Inc. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE.txt for more information.
 *--------------------------------------------------------------------------------------*/

// disable foreign import complaints
/* eslint-disable */
import * as fs from 'fs'
import * as path from 'path'
/* eslint-enable */

import { app } from 'electron'
import { LocalModelInfo, LocalModelName, LocalModelStatus, ggufFilenameOfLocalModel, huggingFaceUrlOfLocalModel } from '../common/localLLMServiceTypes.js'
import { OnError, OnFinalMessage, OnText } from '../common/sendLLMMessageTypes.js'

// ---- Types for streaming ----

export type LocalLLMStreamParams = {
	prompt: string
	onText: OnText
	onFinalMessage: OnFinalMessage
	onError: OnError
	_setAborter: (abort: () => void) => void
}

export type LocalLLMFIMParams = {
	prefix: string
	suffix: string
	stopTokens: string[]
	onFinalMessage: OnFinalMessage
	onError: OnError
	_setAborter: (abort: () => void) => void
}

// ---- Singleton state ----

// We use `any` for node-llama-cpp objects to avoid compile-time issues in
// the browser bundle. These values only exist in the main process at runtime.
type LoadedModelState = {
	llama: any
	model: any
	context: any
	modelName: LocalModelName
}

let _state: LoadedModelState | null = null
let _status: LocalModelStatus = 'unloaded'
let _errorMessage: string | undefined
let _downloadProgress: number | undefined
let _loadedModelName: string | undefined

// Callbacks registered by the IPC channel to push status updates to the browser.
const _statusListeners: Array<(info: LocalModelInfo) => void> = []

export const onDidChangeLocalModelStatus = (cb: (info: LocalModelInfo) => void): (() => void) => {
	_statusListeners.push(cb)
	return () => {
		const idx = _statusListeners.indexOf(cb)
		if (idx !== -1) _statusListeners.splice(idx, 1)
	}
}

const _emitStatus = () => {
	const info = getLocalModelInfo()
	for (const cb of _statusListeners) cb(info)
}

// ---- Helpers ----

/**
 * Returns the directory where GGUF files are stored.
 * - Dev:  <projectRoot>/models/
 * - Prod: <userData>/models/
 */
export const getModelsDir = (): string => {
	let dir: string
	if (app.isPackaged && !process.env['VSCODE_DEV']) {
		dir = path.join(app.getPath('userData'), 'models')
	} else {
		// In dev, use the project root directory.
		dir = path.join(process.cwd(), 'models')
	}
	if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
	return dir
}

export const getGgufPath = (modelName: LocalModelName): string => {
	return path.join(getModelsDir(), ggufFilenameOfLocalModel[modelName])
}

export const isModelDownloaded = (modelName: LocalModelName): boolean => {
	return fs.existsSync(getGgufPath(modelName))
}

export const isAnyModelDownloaded = (): boolean => {
	return ['Qwen2.5-Coder-0.5B-Instruct-GGUF', 'Qwen2.5-Coder-1.5B-Instruct-GGUF', 'Qwen2.5-Coder-7B-Instruct-GGUF'].some(m => isModelDownloaded(m as LocalModelName))
}


// ---- Public API ----

export const getLocalModelInfo = (): LocalModelInfo => ({
	status: _status,
	errorMessage: _errorMessage,
	loadedModelName: _loadedModelName,
	downloadProgress: _downloadProgress,
})

/** Load a GGUF model into memory via node-llama-cpp. Runs in main process. */
export const loadLocalModel = async (modelName: LocalModelName): Promise<void> => {
	if (_status === 'loading') return
	if (_state?.modelName === modelName && _status === 'loaded') return

	if (_state) await unloadLocalModel()

	_status = 'loading'
	_errorMessage = undefined
	_loadedModelName = undefined
	_downloadProgress = undefined
	_emitStatus()

	const ggufPath = getGgufPath(modelName)
	if (!fs.existsSync(ggufPath)) {
		_status = 'error'
		_errorMessage = `Model file not found at ${ggufPath}. Please download it first.`
		_emitStatus()
		return
	}

	try {
		console.log(`[LocalLLM] Loading model: ${modelName} from ${ggufPath}`);
		// Dynamic import keeps node-llama-cpp out of the browser bundle.
		const { getLlama } = await import('node-llama-cpp')
		console.log(`[LocalLLM] getLlama imported, initializing...`);
		const llama = await getLlama()
		console.log(`[LocalLLM] llama initialized, loading model...`);
		const model = await llama.loadModel({ modelPath: ggufPath })
		console.log(`[LocalLLM] model loaded, creating context...`);
		const context = await model.createContext()
		console.log(`[LocalLLM] context created, success!`);

		_state = { llama, model, context, modelName }
		_status = 'loaded'
		_loadedModelName = modelName
		_emitStatus()
	} catch (e: unknown) {
		console.error(`[LocalLLM] loadLocalModel failed:`, e);
		_status = 'error'
		_errorMessage = e instanceof Error ? e.message : String(e)
		_state = null
		_emitStatus()
	}
}

/** Automatically detect if any supported models are present on disk and load the first one found. */
export const autoLoadDownloadedModel = async (): Promise<void> => {
	// Don't auto-load if already loading or loaded
	if (_status !== 'unloaded') return

	const dir = getModelsDir()
	console.log(`[LocalLLM] Checking for models in ${dir}...`)

	for (const modelName of ['Qwen2.5-Coder-7B-Instruct-GGUF', 'Qwen2.5-Coder-1.5B-Instruct-GGUF', 'Qwen2.5-Coder-0.5B-Instruct-GGUF'] as LocalModelName[]) {
		if (isModelDownloaded(modelName)) {
			console.log(`[LocalLLM] Auto-detected model: ${modelName}. Starting auto-load...`)
			// Don't await here to avoid blocking callers, but start the async load
			loadLocalModel(modelName).catch(err => {
				console.error(`[LocalLLM] Auto-load failed for ${modelName}:`, err)
			})
			return
		}
	}
	console.log(`[LocalLLM] No models detected in ${dir}.`)
}

/** Release the loaded model from memory. */
export const unloadLocalModel = async (): Promise<void> => {
	if (!_state) return
	try {
		await _state.context.dispose()
		await _state.model.dispose()
	} catch (_) {
		// ignore dispose errors
	}
	_state = null
	_status = 'unloaded'
	_loadedModelName = undefined
	_errorMessage = undefined
	_emitStatus()
}

/** Download a GGUF model from HuggingFace with progress reporting. */
export const downloadLocalModel = async (modelName: LocalModelName): Promise<void> => {
	const dest = getGgufPath(modelName)
	const url = huggingFaceUrlOfLocalModel[modelName]

	console.log(`[LocalLLM] Starting download: ${url} to ${dest}`)
	_downloadProgress = 0
	_emitStatus()

	try {
		const response = await fetch(url, {
			// HuggingFace redirects to S3, fetch handles this automatically
			redirect: 'follow',
		})

		if (!response.ok) {
			throw new Error(`Failed to download model: HTTP ${response.status} ${response.statusText}`)
		}

		const totalBytes = parseInt(response.headers.get('content-length') ?? '0', 10)
		let downloadedBytes = 0

		if (!response.body) {
			throw new Error('Response body is empty')
		}

		const reader = response.body.getReader()
		const fileStream = fs.createWriteStream(dest)

		while (true) {
			const { done, value } = await reader.read()
			if (done) break

			if (value) {
				downloadedBytes += value.length
				fileStream.write(value)

				if (totalBytes > 0) {
					const newProgress = Math.round((downloadedBytes / totalBytes) * 100)
					if (newProgress !== _downloadProgress) {
						_downloadProgress = newProgress
						_emitStatus()
					}
				}
			}
		}

		await new Promise<void>((resolve, reject) => {
			fileStream.end((err?: Error | null) => {
				if (err) reject(err)
				else resolve()
			})
		})

		console.log(`[LocalLLM] Download complete: ${dest}`)
		_downloadProgress = undefined
		_emitStatus()

	} catch (err: any) {
		console.error(`[LocalLLM] Download failed:`, err)
		if (fs.existsSync(dest)) {
			try { fs.unlinkSync(dest) } catch (_) { }
		}
		_downloadProgress = undefined
		_emitStatus()
		throw err
	}
}

// ---- Streaming helpers ----

/** Build a Qwen2.5-Instruct ChatML prompt. */
const buildChatPrompt = (systemMessage: string | undefined, userMessage: string): string => {
	const sys = systemMessage ? `<|im_start|>system\n${systemMessage}<|im_end|>\n` : ''
	return `${sys}<|im_start|>user\n${userMessage}<|im_end|>\n<|im_start|>assistant\n`
}

export { buildChatPrompt }

/** Stream a chat completion from the local model. */
export const sendLocalChatStream = async ({
	prompt,
	onText,
	onFinalMessage,
	onError,
	_setAborter,
}: LocalLLMStreamParams): Promise<void> => {
	if (!_state || _status !== 'loaded') {
		onError({ message: 'Local model is not loaded. Please load it in Settings first, or select a cloud provider.', fullError: null })
		return
	}

	const { LlamaCompletion } = await import('node-llama-cpp')

	let aborted = false
	let fullText = ''

	try {
		const sequence = await _state.context.getSequence()
		const completion = new LlamaCompletion({ contextSequence: sequence })

		_setAborter(() => {
			aborted = true
			completion.dispose()
		})

		await completion.generateCompletionWithMeta(prompt, {
			maxTokens: 4096,
			// @ts-ignore
			stopGenerationTriggers: [{ trigger: '<|im_end|>' }],
			onToken: (tokens: number[]) => {
				if (aborted) return
				const piece: string = _state!.model.detokenize(tokens)
				fullText += piece
				onText({ fullText, fullReasoning: '', toolCall: undefined })
			},
		})

		if (!aborted) {
			if (!fullText) {
				onError({ message: 'Void: Local model returned an empty response.', fullError: null })
			} else {
				onFinalMessage({ fullText, fullReasoning: '', anthropicReasoning: null })
			}
		}
	} catch (e: unknown) {
		if (!aborted) {
			onError({ message: e instanceof Error ? e.message : String(e), fullError: e instanceof Error ? e : null })
		}
	}
}

/**
 * Stream a FIM (fill-in-middle) completion from the local Qwen2.5-Coder model.
 * Uses the special tokens: <|fim_prefix|> <|fim_suffix|> <|fim_middle|>
 */
export const sendLocalFIMStream = async ({
	prefix,
	suffix,
	stopTokens,
	onFinalMessage,
	onError,
	_setAborter,
}: LocalLLMFIMParams): Promise<void> => {
	if (!_state || _status !== 'loaded') {
		onError({ message: 'Local model is not loaded. Please load it in Settings first.', fullError: null })
		return
	}

	const { LlamaCompletion } = await import('node-llama-cpp')

	let aborted = false
	let fullText = ''

	const fimPrompt = `<|fim_prefix|>${prefix}<|fim_suffix|>${suffix}<|fim_middle|>`

	const stopTriggers = stopTokens.map((t: string) => ({ trigger: t }))
	stopTriggers.push({ trigger: '<|fim_pad|>' })

	try {
		const sequence = await _state.context.getSequence()
		const completion = new LlamaCompletion({ contextSequence: sequence })

		_setAborter(() => {
			aborted = true
			completion.dispose()
		})

		await completion.generateCompletionWithMeta(fimPrompt, {
			maxTokens: 300,
			// @ts-ignore
			stopGenerationTriggers: stopTriggers,
			onToken: (tokens: number[]) => {
				if (aborted) return
				const piece: string = _state!.model.detokenize(tokens)
				fullText += piece
			},
		})

		if (!aborted) {
			onFinalMessage({ fullText, fullReasoning: '', anthropicReasoning: null })
		}
	} catch (e: unknown) {
		if (!aborted) {
			onError({ message: e instanceof Error ? e.message : String(e), fullError: e instanceof Error ? e : null })
		}
	}
}
