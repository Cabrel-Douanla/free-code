/*--------------------------------------------------------------------------------------
 *  Copyright 2025 Glass Devtools, Inc. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE.txt for more information.
 *--------------------------------------------------------------------------------------*/

import { IServerChannel } from '../../../../base/parts/ipc/common/ipc.js';
import { Emitter, Event } from '../../../../base/common/event.js';
import { getLocalModelInfo, loadLocalModel, unloadLocalModel, downloadLocalModel, onDidChangeLocalModelStatus, autoLoadDownloadedModel, isAnyModelDownloaded } from './localLLMService.js';
import { LocalLLMMainLoadParams, LocalLLMMainDownloadParams, LocalModelInfo } from '../common/localLLMServiceTypes.js';

export class LocalLLMChannel implements IServerChannel {
	private readonly _onDidChangeStatus = new Emitter<LocalModelInfo>();

	constructor() {
		// Forward status changes from the node service to the browser via this Emitter
		onDidChangeLocalModelStatus((info) => {
			this._onDidChangeStatus.fire(info);
		});

		// Automatically try to load a model if one is already downloaded
		autoLoadDownloadedModel().catch(err => {
			console.error('[LocalLLMChannel] Initial auto-load error:', err);
		});
	}

	listen(_: unknown, event: string): Event<any> {
		if (event === 'onDidChangeStatus') {
			return this._onDidChangeStatus.event;
		}
		throw new Error(`Event not found: ${event}`);
	}

	async call(_: unknown, command: string, params?: any): Promise<any> {
		if (command === 'getStatus') {
			return getLocalModelInfo();
		} else if (command === 'isAnyModelDownloaded') {
			return isAnyModelDownloaded();
		} else if (command === 'load') {
			await loadLocalModel((params as LocalLLMMainLoadParams).modelName);
		} else if (command === 'unload') {
			await unloadLocalModel();
		} else if (command === 'download') {
			await downloadLocalModel((params as LocalLLMMainDownloadParams).modelName);
		} else {
			throw new Error(`Command not found: ${command}`);
		}
	}
}
