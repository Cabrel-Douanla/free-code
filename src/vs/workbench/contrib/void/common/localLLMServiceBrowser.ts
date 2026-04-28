/*--------------------------------------------------------------------------------------
 *  Copyright 2025 Glass Devtools, Inc. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE.txt for more information.
 *--------------------------------------------------------------------------------------*/

import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { registerSingleton, InstantiationType } from '../../../../platform/instantiation/common/extensions.js';
import { IChannel } from '../../../../base/parts/ipc/common/ipc.js';
import { IMainProcessService } from '../../../../platform/ipc/common/mainProcessService.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { Event } from '../../../../base/common/event.js';
import { LocalLLMMainDownloadParams, LocalLLMMainLoadParams, LocalModelInfo, LocalModelName, LocalModelStatus } from './localLLMServiceTypes.js';

export const ILocalLLMService = createDecorator<ILocalLLMService>('localLLMService');

export interface ILocalLLMService {
	readonly _serviceBrand: undefined;
	
	/** the current status, populated after first sync */
	readonly status: LocalModelStatus;
	/** the latest full info object */
	readonly info: LocalModelInfo | null;
	
	/** event fired when the local model changes state or download progress */
	readonly onDidChangeStatus: Event<LocalModelInfo>;

	load(modelName: LocalModelName): Promise<void>;
	unload(): Promise<void>;
	download(modelName: LocalModelName): Promise<void>;
	isAnyModelDownloaded(): Promise<boolean>;
	refreshStatus(): Promise<void>;
}

export class LocalLLMService extends Disposable implements ILocalLLMService {
	readonly _serviceBrand: undefined;
	private readonly channel: IChannel;

	private _info: LocalModelInfo | null = null;
	
	public get status() { return this._info?.status ?? 'unloaded'; }
	public get info() { return this._info; }

	constructor(
		@IMainProcessService private readonly mainProcessService: IMainProcessService,
	) {
		super();
		this.channel = this.mainProcessService.getChannel('void-channel-localLLM');

		this._register(this.onDidChangeStatus((info) => {
			this._info = info;
		}));

		// Initial fetch
		this.refreshStatus();
	}

	get onDidChangeStatus(): Event<LocalModelInfo> {
		return this.channel.listen('onDidChangeStatus');
	}

	async refreshStatus(): Promise<void> {
		const info = await this.channel.call('getStatus') as LocalModelInfo;
		this._info = info;
	}

	async load(modelName: LocalModelName): Promise<void> {
		await this.channel.call('load', { modelName } satisfies LocalLLMMainLoadParams);
	}

	async unload(): Promise<void> {
		await this.channel.call('unload');
	}

	async download(modelName: LocalModelName): Promise<void> {
		await this.channel.call('download', { modelName } satisfies LocalLLMMainDownloadParams);
	}

	async isAnyModelDownloaded(): Promise<boolean> {
		return await this.channel.call('isAnyModelDownloaded');
	}
}

registerSingleton(ILocalLLMService, LocalLLMService, InstantiationType.Eager);
