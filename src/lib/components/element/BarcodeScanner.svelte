<script lang="ts">
	import { Button } from '$components/element';
	import { AlertDialog } from '$components/element';
	import { toast } from '$components/element';
	import { onMount, onDestroy, tick } from 'svelte';
	import { ensureBarcodeDetector, playBeep, vibratePattern, primeAudio } from '$modules/barcode';
	import type { BarcodeDetectorResult } from '$modules/barcode';
	import { client } from '$store/basic.svelte';
	import { styleSynced } from '$modules';
	import type { Color, Size } from '$components/interface';
	import type { SvelteHTMLElements } from 'svelte/elements';
	import type { ButtonVariants } from '$components/element/button/_interface';

	// Props
	let {
		mode = 'modal', // 'fullscreen' | 'modal'
		onDetect,
		torch = false,
		zoom = 1,
		facingMode = 'environment',
		formats,
		disabled = false,
		...props
	}: {
		mode?: 'fullscreen' | 'modal';
		onDetect?: (code: string) => void | Promise<void>;
		torch?: boolean;
		zoom?: number;
		facingMode?: 'environment' | 'user';
		formats?: string[];
		disabled?: boolean;
		class?: string | (string | undefined)[];
		as?: keyof SvelteHTMLElements;
		variant?: ButtonVariants;
		size?: Size;
		color?: Color;
		overwriteDefaultStyles?: boolean;
		[key: string]: unknown;
	} = $props();

	// State
	let scanOpen = $state(false);
	let scanError = $state('');
	let scanFrozen = $state(false);
	let scanPaused = $state(false);
	let scanResults: BarcodeDetectorResult[] = $state([]);
	let videoEl: HTMLVideoElement | undefined;
	let overlayEl: HTMLDivElement | undefined;
	let canvasEl: HTMLCanvasElement | undefined;
	let scanStream: MediaStream | undefined;
	let scanTimer: ReturnType<typeof setInterval> | undefined;
	let lastDetectedRaw: string | undefined;
	let fullscreenChangeCleanup: (() => void) | undefined;
	let scanMode: 'camera' | 'import' = $state('camera');
	let importBusy = $state(false);
	let importImgW = 1;
	let importImgH = 1;
	let importFileEl: HTMLInputElement | undefined;

	let configs = $state({
		ref: undefined as HTMLDivElement | undefined,
		get style() {
			const defaultStyles: (string | undefined)[] = ['barcode-scanner-root'];
			return styleSynced({ defaultStyles, propStyles: props.class }, props.overwriteDefaultStyles);
		}
	});

	// --- Fullscreen helpers ---
	async function enterOverlayFullscreen() {
		if (!overlayEl || document.fullscreenElement) return;
		try {
			await overlayEl.requestFullscreen();
		} catch {
			// fallback: browser chặn -> overlay fixed vẫn dùng được
		}
	}

	function exitOverlayFullscreen() {
		if (document.fullscreenElement) {
			void document.exitFullscreen().catch(() => {});
		}
	}

	function handleFullscreenChange() {
		// User Esc khỏi fullscreen -> sync state, overlay vẫn mở (fallback inline)
	}

	// --- Detect loop ---
	function stopDetectLoop() {
		if (scanTimer) {
			clearInterval(scanTimer);
			scanTimer = undefined;
		}
	}

	function startDetectLoop() {
		stopDetectLoop();
		scanTimer = setInterval(() => void detectFrame(), 300);
	}

	async function detectFrame() {
		if (!videoEl || videoEl.readyState < 2 || scanFrozen || scanPaused) return;
		const detector = await ensureBarcodeDetector();
		if (!detector) {
			scanError = 'BarcodeDetector không khả dụng';
			stopDetectLoop();
			return;
		}
		let results: BarcodeDetectorResult[];
		try {
			results = (await detector.detect(videoEl)) as BarcodeDetectorResult[];
		} catch {
			return;
		}
		if (scanFrozen || scanPaused) return;
		const valid = formats?.length ? results.filter((r) => formats!.includes(r.format)) : results;
		if (valid.length === 0) return;

		if (valid.length === 1) {
			const raw = valid[0].rawValue;
			if (raw === lastDetectedRaw) return;
			lastDetectedRaw = raw;
			const success = await addBarcode(raw);
			if (success) {
				playBeep('single');
				vibratePattern('single');
				closeScan();
			} else {
				lastDetectedRaw = undefined;
			}
		} else {
			scanFrozen = true;
			stopDetectLoop();
			playBeep('multiple');
			vibratePattern('multiple');
			captureFreezeFrame();
			scanResults = valid;
		}
	}

	function captureFreezeFrame() {
		if (!videoEl || !canvasEl) return;
		const vw = videoEl.videoWidth;
		const vh = videoEl.videoHeight;
		if (!vw || !vh) return;
		canvasEl.width = vw;
		canvasEl.height = vh;
		const ctx = canvasEl.getContext('2d');
		if (!ctx) return;
		try {
			ctx.drawImage(videoEl, 0, 0);
		} catch {
			// canvas trống -> vẫn hiện regions
		}
	}

	async function addBarcode(raw: string): Promise<boolean> {
		if (onDetect) {
			try {
				await onDetect(raw);
				return true;
			} catch {
				return false;
			}
		}
		return false;
	}

	function pickScanResult(r: BarcodeDetectorResult) {
		void (async () => {
			if (!(await addBarcode(r.rawValue))) {
				lastDetectedRaw = undefined;
				return;
			}
			playBeep('single');
			vibratePattern('single');
			closeScan();
		})();
	}

	function boxStyle(r: BarcodeDetectorResult) {
		const box = r.boundingBox;
		if (!box) return undefined;
		const vw = scanMode === 'import' ? importImgW : videoEl?.videoWidth || 1;
		const vh = scanMode === 'import' ? importImgH : videoEl?.videoHeight || 1;
		const ow = overlayEl?.clientWidth || 1;
		const oh = overlayEl?.clientHeight || 1;
		const scale = Math.max(ow / vw, oh / vh);
		const dispW = vw * scale;
		const dispH = vh * scale;
		const offX = (ow - dispW) / 2;
		const offY = (oh - dispH) / 2;
		const left = ((box.x * scale + offX) / ow) * 100;
		const top = ((box.y * scale + offY) / oh) * 100;
		const width = (box.width * scale / ow) * 100;
		const height = (box.height * scale / oh) * 100;
		return `left:${left}%;top:${top}%;width:${width}%;height:${height}%`;
	}

	// --- Camera scan ---
	async function openScan() {
		if (disabled) return;
		scanError = '';
		scanFrozen = false;
		scanPaused = false;
		scanResults = [];
		lastDetectedRaw = undefined;
		scanMode = 'camera';
		primeAudio();
		scanOpen = true;
		if (typeof window === 'undefined') return;
		requestAnimationFrame(() => void enterOverlayFullscreen());
		if (!navigator.mediaDevices?.getUserMedia) {
			scanError = 'Camera không khả dụng trên trình duyệt này';
			return;
		}
		try {
			scanStream = await navigator.mediaDevices.getUserMedia({
				video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
				audio: false
			});
			const [cameraTrack] = scanStream.getVideoTracks();
			torchAvailable = !!(
				cameraTrack
				&& 'getCapabilities' in cameraTrack
				&& (cameraTrack.getCapabilities() as MediaTrackCapabilities & { torch?: boolean }).torch
			);
			requestAnimationFrame(() => {
				if (!videoEl) return;
				videoEl.srcObject = scanStream ?? null;
				void videoEl.play();
			});
			startDetectLoop();
		} catch (e) {
			scanError =
				e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError')
					? 'Quyền camera bị từ chối — cho phép truy cập camera để quét'
					: e instanceof DOMException && e.name === 'NotFoundError'
					? 'Không tìm thấy camera trên thiết bị này'
					: 'Không mở được camera — thử lại';
		}
	}

	function closeScan() {
		stopDetectLoop();
		exitOverlayFullscreen();
		if (scanStream) {
			for (const track of scanStream.getTracks()) track.stop();
			scanStream = undefined;
		}
		if (videoEl) videoEl.srcObject = null;
		torchAvailable = false;
		scanOpen = false;
		scanFrozen = false;
		scanPaused = false;
		scanResults = [];
		scanError = '';
		scanMode = 'camera';
		importBusy = false;
	}

	// Mode modal: AlertDialog tự đóng (Escape/nút hệ thống) chỉ đổi bind:open
	// -> scanOpen=false mà KHÔNG qua closeScan. Effect này dọn stream/timer
	// để không rò camera. closeScan idempotent nên gọi lần 2 vô hại.
	$effect(() => {
		if (!scanOpen && (scanStream || scanTimer)) closeScan();
	});

	function toggleScanPause() {
		if (!scanOpen || scanFrozen) return;
		scanPaused = !scanPaused;
		if (scanPaused) {
			stopDetectLoop();
		} else {
			lastDetectedRaw = undefined;
			startDetectLoop();
		}
	}

	// --- Import image ---
	function openImportPicker() {
		if (disabled) return;
		primeAudio();
		importFileEl?.click();
	}

	async function handleImportSelect(e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		if (disabled) return;
		if (!file.type.startsWith('image/')) {
			toast.warning('Tệp không phải ảnh — chọn ảnh chứa mã vạch/QR');
			return;
		}
		const detector = await ensureBarcodeDetector();
		if (!detector) {
			toast.warning('BarcodeDetector không khả dụng');
			return;
		}
		const url = URL.createObjectURL(file);
		try {
			const img = new Image();
			img.src = url;
			await img.decode();
			let results: BarcodeDetectorResult[];
			try {
				results = (await detector.detect(img)) as BarcodeDetectorResult[];
			} catch {
				results = [];
			}
			const valid = formats?.length ? results.filter((r) => formats!.includes(r.format)) : results;
			if (valid.length === 1) {
				if (await addBarcode(valid[0].rawValue)) {
					playBeep('single');
					vibratePattern('single');
				}
			} else if (valid.length > 1) {
				importImgW = img.naturalWidth || 1;
				importImgH = img.naturalHeight || 1;
				scanError = '';
				scanFrozen = false;
				scanPaused = false;
				scanMode = 'import';
				scanOpen = true;
				importBusy = true;
				requestAnimationFrame(() => {
					if (canvasEl) {
						canvasEl.width = importImgW;
						canvasEl.height = importImgH;
						canvasEl.getContext('2d')?.drawImage(img, 0, 0);
					}
					scanFrozen = true;
					importBusy = false;
					scanResults = valid;
				});
				playBeep('multiple');
				vibratePattern('multiple');
			} else {
				toast.warning('Không tìm thấy mã vạch/QR trong ảnh');
			}
		} finally {
			URL.revokeObjectURL(url);
		}
	}

	// --- Lifecycle ---
	onMount(() => {
		if (mode === 'fullscreen' && configs.ref) {
			const onChange = () => handleFullscreenChange();
			document.addEventListener('fullscreenchange', onChange);
			fullscreenChangeCleanup = () => document.removeEventListener('fullscreenchange', onChange);
		}
	});

	onDestroy(() => {
		closeScan();
		fullscreenChangeCleanup?.();
		fullscreenChangeCleanup = undefined;
	});

	// --- Derived ---
	const browser = typeof window !== 'undefined';
	const beepOnDerived = browser && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
	// Nút 🔦: đo từ capabilities của track THẬT sau khi camera mở (check cũ
	// 'torch' in getUserMedia({...}) luôn false vì getUserMedia trả Promise).
	let torchAvailable = $state(false);

	// --- Toggle torch ---
	async function toggleTorch() {
		if (!videoEl?.srcObject) return;
		const track = (videoEl.srcObject as MediaStream).getVideoTracks()[0];
		if (!track || !('getCapabilities' in track)) return;
		const caps = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
		if (!caps.torch) return;
		const settings = track.getSettings() as MediaTrackSettings & { torch?: boolean };
		try {
			const constraint: MediaTrackConstraintSet & { torch?: boolean } = { torch: !settings.torch };
			await track.applyConstraints({ advanced: [constraint] });
		} catch {
			// torch not available
		}
	}
</script>

<svelte:element
	this={props.as ?? 'div'}
	bind:this={configs.ref}
	class={configs.style}
>
	{#if mode === 'modal'}
		<Button
			variant={props.variant ?? 'outline'}
			size={props.size ?? 'md'}
			color={props.color ?? 'primary'}
			disabled={disabled}
			onclick={() => { /* modal handled by parent */ }}
		>
			{props.children ?? 'Quét mã vạch / QR'}
		</Button>
	{:else}
		{#if scanOpen}
			<Button
				variant={props.variant ?? 'outline'}
				size={props.size ?? 'md'}
				color={props.color ?? 'primary'}
				disabled={disabled}
				onclick={openScan}
			>
				{props.children ?? 'Quét mã vạch / QR'}
			</Button>
		{/if}
	{/if}
</svelte:element>

{#if scanOpen}
	<div
		class="barcode-scanner-overlay"
		bind:this={overlayEl}
		// 10490: phủ modal/alert-dialog; dưới keyboard 10500 (không đồng thời)
		// và toast 10501 — "phủ hết trừ toast".
		style:z-index="10490"
		role="dialog"
		aria-modal="true"
		aria-label="Quét mã vạch / QR"
	>
		<button type="button" class="scanner-close" aria-label="Đóng máy quét" onclick={closeScan}>✕</button>
		{#if scanError}
			<div class="scanner-error" role="alert">{scanError}</div>
		{/if}

		{#if importBusy}
			<div class="scanner-importing" role="status">Đang xử lý ảnh...</div>
		{/if}

		<video
			bind:this={videoEl}
			class="scanner-video"
			playsinline
			style:display={scanMode === 'camera' && !scanFrozen ? 'block' : 'none'}
			aria-hidden="true"
		/>

		<canvas
			bind:this={canvasEl}
			class="scanner-canvas"
			style:display={(scanFrozen || scanMode === 'import') ? 'block' : 'none'}
			aria-hidden="true"
		/>

		{#if scanFrozen && scanResults.length > 0}
			{#each scanResults as result (result.rawValue)}
				<div
					class="scanner-region"
					style={boxStyle(result)}
					onclick={() => pickScanResult(result)}
					role="button"
					tabindex="0"
					onkeydown={(e) => e.key === 'Enter' && pickScanResult(result)}
					aria-label={`Mã: ${result.rawValue}, định dạng: ${result.format}`}
				>
					<span class="scanner-region-label">{result.rawValue}</span>
				</div>
			{/each}
		{/if}

		<div class="scanner-controls">
			{#if mode === 'fullscreen' && !scanFrozen}
				<Button variant="ghost" size="sm" onclick={toggleScanPause}>
					{scanPaused ? 'Tiếp tục' : 'Tạm dừng'}
				</Button>
				{#if torchAvailable}
					<Button variant="ghost" size="sm" onclick={toggleTorch} aria-label="Bật/tắt đèn flash">
						🔦
					</Button>
				{/if}
			{/if}
			<Button variant="outline" size="sm" onclick={openImportPicker} disabled={scanFrozen}>
				Chọn ảnh
			</Button>
			<Button variant="outline" size="sm" color="error" onclick={closeScan}>
				Đóng
			</Button>
		</div>

		<input
			bind:this={importFileEl}
			type="file"
			accept="image/*"
			capture="environment"
			style="display:none"
			onchange={handleImportSelect}
			aria-hidden="true"
		/>
	</div>
{/if}

{#if mode === 'modal' && scanOpen}
	<AlertDialog bind:open={scanOpen}>
		<AlertDialog.Header>
			<AlertDialog.Title>Quét mã vạch / QR</AlertDialog.Title>
			<AlertDialog.Description>Đặt mã vào khung camera hoặc chọn ảnh từ thư viện</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Content class="modal-scanner-content">
			{#if scanError}
				<div class="scanner-error" role="alert">{scanError}</div>
			{/if}
			{#if importBusy}
				<div class="scanner-importing" role="status">Đang xử lý ảnh...</div>
			{/if}
			<video
				bind:this={videoEl}
				class="scanner-video"
				playsinline
				style:display={scanMode === 'camera' && !scanFrozen ? 'block' : 'none'}
				aria-hidden="true"
			/>
			<canvas
				bind:this={canvasEl}
				class="scanner-canvas"
				style:display={(scanFrozen || scanMode === 'import') ? 'block' : 'none'}
				aria-hidden="true"
			/>
			{#if scanFrozen && scanResults.length > 0}
				{#each scanResults as result (result.rawValue)}
					<div
						class="scanner-region"
						style={boxStyle(result)}
						onclick={() => pickScanResult(result)}
						role="button"
						tabindex="0"
						onkeydown={(e) => e.key === 'Enter' && pickScanResult(result)}
						aria-label={`Mã: ${result.rawValue}, định dạng: ${result.format}`}
					>
						<span class="scanner-region-label">{result.rawValue}</span>
					</div>
				{/each}
			{/if}
			<div class="scanner-controls">
				<Button variant="outline" size="sm" onclick={openImportPicker} disabled={scanFrozen}>
					Chọn ảnh
				</Button>
			</div>
			<input
				bind:this={importFileEl}
				type="file"
				accept="image/*"
				capture="environment"
				style="display:none"
				onchange={handleImportSelect}
				aria-hidden="true"
			/>
		</AlertDialog.Content>
	</AlertDialog>
{/if}

<style lang="scss">
	.barcode-scanner-root {
		display: inline-flex;
	}

	.barcode-scanner-overlay {
		position: fixed;
		inset: 0;
		background: #000;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		--safe-bottom: env(safe-area-inset-bottom, 0px);
		padding-bottom: max(16px, var(--safe-bottom));

		&.fullscreen {
			position: fixed;
			inset: 0;
			z-index: 10490;
		}
	}

	/* Nút ✕ đóng góc trên phải — luôn nổi trên video/canvas/regions;
	   nền đen mờ + viền trắng cho dễ thấy trên camera; hover đổi đỏ (chuẩn error). */
	.scanner-close {
		position: absolute;
		top: max(1rem, env(safe-area-inset-top, 1rem));
		right: 1rem;
		z-index: 11;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2.25rem;
		height: 2.25rem;
		padding: 0;
		border: 1px solid rgba(255, 255, 255, 0.35);
		border-radius: 9999px;
		background: rgba(0, 0, 0, 0.55);
		color: #fff;
		font-size: 1rem;
		line-height: 1;
		cursor: pointer;

		&:hover {
			background: color-mix(in srgb, var(--danger, #ef4444) 75%, transparent);
			border-color: var(--danger, #ef4444);
		}
	}

	@media (pointer: coarse) {
		.scanner-close::after {
			content: '';
			position: absolute;
			inset: -0.5rem;
		}
	}

	.scanner-error {
		position: absolute;
		top: 1rem;
		left: 1rem;
		right: 1rem;
		background: var(--danger, #ef4444);
		color: var(--danger-foreground, #fff);
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
		font-size: 0.875rem;
		z-index: 10;
		text-align: center;
	}

	.scanner-importing {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		background: rgba(0, 0, 0, 0.7);
		color: #fff;
		padding: 1rem 2rem;
		border-radius: 0.75rem;
		font-size: 1rem;
		z-index: 5;
	}

	.scanner-video,
	.scanner-canvas {
		width: 100%;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
		object-fit: cover;
		position: absolute;
		inset: 0;
		z-index: 1;
	}

	.scanner-canvas {
		z-index: 2;
	}

	.scanner-region {
		position: absolute;
		border: 3px solid var(--primary, #3b82f6);
		border-radius: 4px;
		background: rgba(59, 130, 246, 0.15);
		box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.3);
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		z-index: 3;
		transition: transform 0.1s ease;
		&:hover,
		&:focus {
			transform: scale(1.05);
			outline: none;
			box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.5);
		}
		&:active {
			transform: scale(0.98);
		}
	}

	.scanner-region-label {
		position: absolute;
		bottom: 100%;
		left: 50%;
		transform: translateX(-50%);
		background: var(--primary, #3b82f6);
		color: var(--primary-foreground, #fff);
		padding: 0.25rem 0.5rem;
		border-radius: 0.25rem;
		font-size: 0.75rem;
		white-space: nowrap;
		margin-bottom: 0.25rem;
	}

	.scanner-controls {
		position: absolute;
		bottom: max(1rem, env(safe-area-inset-bottom, 1rem));
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		gap: 0.75rem;
		z-index: 10;
		padding: 0 1rem;
		flex-wrap: wrap;
		justify-content: center;
	}

	.modal-scanner-content {
		min-width: 320px;
		max-width: 90vw;
		max-height: 80vh;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
		padding: 1rem;

		.scanner-video,
		.scanner-canvas {
			width: 100%;
			aspect-ratio: 16/9;
			max-height: 50vh;
			border-radius: 0.5rem;
		}

		.scanner-region {
			border-width: 2px;
		}
	}
</style>