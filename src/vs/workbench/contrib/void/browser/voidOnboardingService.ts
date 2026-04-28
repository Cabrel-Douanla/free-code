/*--------------------------------------------------------------------------------------
 *  Copyright 2025 Glass Devtools, Inc. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE.txt for more information.
 *--------------------------------------------------------------------------------------*/

import { Disposable, toDisposable } from '../../../../base/common/lifecycle.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { ServicesAccessor } from '../../../../editor/browser/editorExtensions.js';
import { mountVoidOnboarding } from './react/out/void-onboarding/index.js'
import { h, getActiveWindow } from '../../../../base/browser/dom.js';
import { ILocalLLMService } from '../common/localLLMServiceBrowser.js';
import { IVoidSettingsService } from '../common/voidSettingsService.js';

// Onboarding contribution that mounts the component at startup
export class OnboardingContribution extends Disposable implements IWorkbenchContribution {
	static readonly ID = 'workbench.contrib.voidOnboarding';

	constructor(
		@IInstantiationService private readonly instantiationService: IInstantiationService,
	) {
		super();
		this.initialize();
	}

	private async initialize(): Promise<void> {
		// Get the active window reference for multi-window support
		const targetWindow = getActiveWindow();

		// Check if we should force onboarding
		await this.instantiationService.invokeFunction(async (accessor: ServicesAccessor) => {
			const localLLMService = accessor.get(ILocalLLMService);
			const settingsService = accessor.get(IVoidSettingsService);
			
			const hasModel = await localLLMService.isAnyModelDownloaded();
			if (!hasModel) {
				console.log('[Onboarding] No local model found. Forcing onboarding.');
				settingsService.setGlobalSetting('isOnboardingComplete', false);
			}
		});

		// Find the monaco-workbench element using the proper window reference
		const workbench = targetWindow.document.querySelector('.monaco-workbench');

		if (workbench) {
			console.log('[Onboarding] Found workbench, mounting container...');
			const onboardingContainer = h('div.void-onboarding-container').root;
			workbench.appendChild(onboardingContainer);
			this.instantiationService.invokeFunction((accessor: ServicesAccessor) => {
				console.log('[Onboarding] Calling mountVoidOnboarding...');
				const result = mountVoidOnboarding(onboardingContainer, accessor);
				console.log('[Onboarding] Mount result:', result);
				if (result && typeof result.dispose === 'function') {
					this._register(toDisposable(result.dispose));
				}
			});
			// Register cleanup for the DOM element
			this._register(toDisposable(() => {
				if (onboardingContainer.parentElement) {
					onboardingContainer.parentElement.removeChild(onboardingContainer);
				}
			}));
		}
	}
}

// Register the contribution to be initialized during the AfterRestored phase
registerWorkbenchContribution2(OnboardingContribution.ID, OnboardingContribution, WorkbenchPhase.AfterRestored);
