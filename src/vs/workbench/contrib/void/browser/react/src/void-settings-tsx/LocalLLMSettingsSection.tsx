import React, { useCallback, useMemo } from 'react';
import { useAccessor, useLocalLLMServiceState } from '../util/services.js';
import { LocalModelName, localModelNames, sizeGbOfLocalModel } from '../../../../common/localLLMServiceTypes.js';

const Button = ({ className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
	<button
		className={`px-3 py-1 bg-flit-bg-1 hover:bg-flit-bg-2 border border-flit-border-2 rounded text-flit-fg-1 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
		{...props}
	/>
);

export const LocalLLMSettingsSection = () => {
	const accessor = useAccessor();
	const localLLMService = accessor.get('ILocalLLMService');

	const statusInfo = useLocalLLMServiceState();

	const onDownload = useCallback((modelName: LocalModelName) => {
		localLLMService.download(modelName);
	}, [localLLMService]);

	const onLoad = useCallback((modelName: LocalModelName) => {
		localLLMService.load(modelName);
	}, [localLLMService]);

	const onUnload = useCallback(() => {
		localLLMService.unload();
	}, [localLLMService]);

	const isReady = statusInfo?.status === 'loaded';
	const isDownloading = statusInfo?.status === 'loading' && statusInfo.downloadProgress !== undefined;
	const isLoading = statusInfo?.status === 'loading' && statusInfo.downloadProgress === undefined;

	return (
		<div className="flex flex-col gap-4 mt-2 mb-6">
			{/* Status / Active Model */}
			<div className="flex items-center justify-between bg-flit-bg-2 p-3 rounded border border-flit-border-1">
				<div className="flex flex-col">
					<span className="text-xs text-flit-fg-3 uppercase font-bold tracking-wider">Status</span>
					<div className="flex items-center gap-2 mt-1">
						<div className={`w-2 h-2 rounded-full ${isReady ? 'bg-green-500' : isLoading || isDownloading ? 'bg-yellow-500' : 'bg-flit-fg-3'}`} />
						<span className="text-sm font-medium">
							{isReady ? `Ready: ${statusInfo?.loadedModelName}` :
								isLoading ? `Loading model...` :
									isDownloading ? `Downloading: ${statusInfo?.downloadProgress}%` :
										'No model loaded'}
						</span>
					</div>
				</div>
				{isReady && (
					<Button onClick={onUnload} className="text-xs">
						Unload
					</Button>
				)}
			</div>

			<div className="flex flex-col gap-2">
				<div className="text-sm font-semibold text-flit-fg-1">Native Flit Models (Offline)</div>
				<div className="text-xs text-flit-fg-3 mb-2">Download and load models to run completely offline. These use node-llama-cpp and don't require Ollama.</div>

				{localModelNames.map((modelName) => {
					const isModelLoaded = statusInfo?.loadedModelName === modelName;
					const isThisModelLoading = statusInfo?.status === 'loading' && statusInfo.downloadProgress === undefined; // approximate
					
					return (
						<div key={modelName} className="flex items-center justify-between bg-flit-bg-1 border border-flit-border-1 p-3 rounded hover:border-flit-border-2 transition-colors">
							<div className="flex flex-col">
								<div className="text-sm font-medium">{modelName.replace('-GGUF', '')}</div>
								<div className="text-xs text-flit-fg-3">{sizeGbOfLocalModel[modelName]}</div>
							</div>
							<div className="flex items-center gap-2">
								{isModelLoaded ? (
									<span className="text-xs text-green-500 font-medium px-2 py-1 bg-green-500/10 rounded">Active</span>
								) : (
									<Button 
										onClick={() => onLoad(modelName)} 
										disabled={isLoading || isDownloading || isReady}
										className="text-xs"
									>
										Load
									</Button>
								)}
								<Button 
									onClick={() => onDownload(modelName)} 
									disabled={isDownloading || isLoading}
									className="text-xs"
								>
									{isDownloading && statusInfo?.downloadProgress !== undefined ? `Downloading...` : 'Download'}
								</Button>
							</div>
						</div>
					);
				})}
			</div>

			{statusInfo?.errorMessage && (
				<div className="text-xs text-red-500 bg-red-500/10 p-2 rounded border border-red-500/20">
					Error: {statusInfo.errorMessage}
				</div>
			)}
		</div>
	);
};
