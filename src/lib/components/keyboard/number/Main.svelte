<script lang="ts">
	import { Button } from '$components/element';
	import { styleSynced } from '$modules';
	import { handleEvents } from '$modules/_attachments';
	import type { KeyboardNumberConfigs, KeyboardNumberProps } from './_interface';
	import { numberKeyboardState } from '$modules/numberKeyboardState.svelte';
	import type { BasicProps } from '$components/interface';
	import type { NumberKeyAllowed } from '$components/form/input/_interface';
	import { client } from '$store/basic.svelte';
	import { onMount, tick } from 'svelte';

	const OFFSET = 5;
	const BOTTOM_TARGET_OFFSET = 16;

	function findScrollContainer(el: HTMLElement): HTMLElement | null {
		const modal = el.closest<HTMLElement>('.modal-body-root');
		if (modal) return modal;
		let node: HTMLElement | null = el.parentElement;
		while (node && node !== document.body) {
			const oy = getComputedStyle(node).overflowY;
			if (oy === 'auto' || oy === 'scroll') return node;
			node = node.parentElement;
		}
		return document.scrollingElement as HTMLElement | null;
	}

	let activeScroller: HTMLElement | null = null;
	let originalPaddingBottom = '';
	let basePaddingBottom = 0;
	let syncRaf = 0;
	let positionActive = false;

	function restoreScrollRoom() {
		if (activeScroller) activeScroller.style.paddingBottom = originalPaddingBottom;
		activeScroller = null;
		originalPaddingBottom = '';
		basePaddingBottom = 0;
	}

	function syncPosition() {
		syncRaf = 0;
		if (!positionActive || !configs.ref) return;
		const target = numberKeyboardState.target?.ref;
		if (!target?.isConnected) return;
		const scroller = findScrollContainer(target);
		if (activeScroller && activeScroller !== scroller) restoreScrollRoom();
		if (scroller && activeScroller !== scroller) {
			activeScroller = scroller;
			originalPaddingBottom = scroller.style.paddingBottom;
			basePaddingBottom = Number.parseFloat(getComputedStyle(scroller).paddingBottom) || 0;
		}
		if (!activeScroller) return;

		// Room tuyệt đối theo padding nền: đủ để input cuối cùng vượt qua bàn phím
		// và giữ khoảng cách mục tiêu, không reset rồi cộng dồn bù giữa các lần sync.
		const roomPadding = Math.max(
			basePaddingBottom,
			configs.ref.offsetHeight + BOTTOM_TARGET_OFFSET + OFFSET
		);
		activeScroller.style.paddingBottom = `${roomPadding}px`;

		// Điều chỉnh theo sai số thực sau mỗi bước; hỗ trợ cả input quá thấp và quá cao.
		// Giới hạn vòng lặp đề phòng layout phụ thuộc scroll hoặc scroller đã chạm biên.
		for (let attempt = 0; attempt < 4; attempt++) {
			const desiredTop = configs.ref.getBoundingClientRect().top - BOTTOM_TARGET_OFFSET;
			const remaining = target.getBoundingClientRect().bottom - desiredTop;
			if (Math.abs(remaining) <= 1) break;
			const before = activeScroller.scrollTop;
			activeScroller.scrollTop += remaining;
			if (Math.abs(activeScroller.scrollTop - before) < 0.5) break;
		}
	}

	function scheduleSync() {
		if (!positionActive) return;
		if (syncRaf) cancelAnimationFrame(syncRaf);
		syncRaf = requestAnimationFrame(syncPosition);
	}

	$effect(() => {
		const syncVersion = numberKeyboardState.syncVersion;
		if (syncVersion > 0) scheduleSync();
	});

	// Hide keyboard when clicking on keyboard background (not on buttons)
	function handleKeyboardBackgroundClick(e: MouseEvent | PointerEvent | TouchEvent) {
		const target = e.target as HTMLElement;
		// Only hide if clicking directly on the keyboard root (background), not on buttons
		if (target === configs.ref) {
			// Fix #2: báo về Input TRƯỚC khi xả target — Input dọn
			// visualNumberKbCleaner (refCount host) + cursor + focus.
			numberKeyboardState.target?.onHide?.();
			numberKeyboardState.target = null;
			numberKeyboardState.syncVersion++;
		}
	}

	// B79 (yêu cầu 4): nút DONE trên accessory bar — ẨN keyboard thủ công.
	// Luồng ẩn giống bấm nền: onHide báo Input dọn cleaner/refCount/cursor/focus
	// TRƯỚC, rồi mới xả target để host unmount.
	function handleDone() {
		numberKeyboardState.target?.onHide?.();
		numberKeyboardState.target = null;
		numberKeyboardState.syncVersion++;
	}

	let { ...props }: KeyboardNumberProps = $props();
	let configs: KeyboardNumberConfigs = $state({
		timeId: new Map(),
		get style() {
			const defaultStyles: (string | undefined)[] = ['keyboard-number-root'];
			return styleSynced({ defaultStyles, propStyles: props.class }, props.overwriteDefaultStyles);
		},
		event: [
			{
				events: {
					load() {
						if (client.browser?.visualKeyboard) client.browser.visualKeyboard.ref = configs.ref;
						positionActive = true;
						void tick().then(scheduleSync);
						window.visualViewport?.addEventListener('resize', scheduleSync);
						window.addEventListener('resize', scheduleSync);
						window.addEventListener('orientationchange', scheduleSync);
						// Chỉ đồng bộ khi target/layout thay đổi, không kéo ngược thao tác cuộn thủ công.
						return () => {
							positionActive = false;
							if (syncRaf) cancelAnimationFrame(syncRaf);
							syncRaf = 0;
							window.visualViewport?.removeEventListener('resize', scheduleSync);
							window.removeEventListener('resize', scheduleSync);
							window.removeEventListener('orientationchange', scheduleSync);
							restoreScrollRoom();
							// Fix #2b: xóa ref khi keyboard unmount — trước đây node chết
							// nằm lại trong visualKeyboard.ref; lần show sau nếu load event
							// chưa kịp gán lại (rAF race), mọi handler hide so contains()
							// với node chết → tap phím bị coi là bấm ngoài → kb ẩn ngay
							// / không nhận phím ("treo" sau vài lần focus-blur).
							if (client.browser?.visualKeyboard?.ref === configs.ref)
								client.browser.visualKeyboard.ref = undefined;
						};
					},
					mousedown(e) {
						(e as MouseEvent).preventDefault();
					}
				}
			}
		]
	});

	type NumberKeyConfig = { label: string; detail: NumberKeyAllowed };
	const NUMBER_KEYS: NumberKeyConfig[] = [
		{ label: '7', detail: '7' },
		{ label: '8', detail: '8' },
		{ label: '9', detail: '9' },
		{ label: 'x', detail: 'x' },
		{ label: '4', detail: '4' },
		{ label: '5', detail: '5' },
		{ label: '6', detail: '6' },
		{ label: '-', detail: '-' },
		{ label: '1', detail: '1' },
		{ label: '2', detail: '2' },
		{ label: '3', detail: '3' },
		{ label: '+', detail: '+' },
		{ label: '0', detail: '0' },
		{ label: '.', detail: '.' },
		{ label: '%', detail: '%' },
		{ label: '=', detail: '=' }
	];
	const KEY_PROPS = { rounded: 'none', delay: '0ms' } as const;

	function keyEvents(detail: NumberKeyAllowed): BasicProps['events'] {
		return [
			{
				events: {
					// pointerdown: unified pointer event for mouse/touch/pen — responds immediately without 300ms click delay
					pointerdown: {
						handler(e) {
							(e as PointerEvent).preventDefault();
							numberKeyboardState.target?.ref?.dispatchEvent(
								new CustomEvent<string>('keydown', { detail })
							);
						},
						options: { passive: false }
					},
					// touchstart fallback for older iOS Safari that doesn't fire pointerdown reliably
					touchstart: {
						handler(e) {
							// Fix #3: browser có PointerEvent → pointerdown đã xử lý;
							// không guard thì touchstart + mousedown bắn NỮA sau pointerdown
							// → 1 lần tap tính 2-3 ký tự (double tap).
							if (window.PointerEvent) return;
							(e as TouchEvent).preventDefault();
							numberKeyboardState.target?.ref?.dispatchEvent(
								new CustomEvent<string>('keydown', { detail })
							);
						},
						options: { passive: false }
					},
					// mousedown kept for desktop compatibility (non-pointer devices)
					mousedown: {
						handler(e) {
							// Fix #3: cùng lý do touchstart — pointerdown lo mọi pointer
							// (chuột/touch/pen); mousedown chỉ còn vai trò khi browser
							// KHÔNG hỗ trợ PointerEvent.
							if (window.PointerEvent) return;
							(e as MouseEvent).preventDefault();
							numberKeyboardState.target?.ref?.dispatchEvent(
								new CustomEvent<string>('keydown', { detail })
							);
						}
					}
				}
			}
		];
	}

	onMount(() => {
		if (client.browser?.visualKeyboard) {
			configs.width = client.browser.visualKeyboard.width;
			configs.height = client.browser.visualKeyboard.height;
		}
	});
</script>

{#if numberKeyboardState.target}
	<svelte:element
		this={props.as ?? 'div'}
		bind:this={configs.ref}
		class={configs.style}
		style:width={configs.width ? `${configs.width}px` : undefined}
		style:height={configs.height ? `${configs.height}px` : undefined}
		{@attach handleEvents(configs.event)}
		onclick={handleKeyboardBackgroundClick}
		onpointerdown={handleKeyboardBackgroundClick}
		ontouchstart={handleKeyboardBackgroundClick}
	>
	<div class="kb-done-bar">
		<Button variant="primary" size="sm" onclick={handleDone} aria-label={client.browser?.language === 'vi' ? 'Ẩn bàn phím' : 'Hide keyboard'}>
			{client.browser?.language === 'vi' ? 'Xong' : 'Done'}
		</Button>
	</div>
	<Button {...KEY_PROPS} events={keyEvents('ac')}>AC</Button>
	<div class="grid grid-cols-2">
		<Button {...KEY_PROPS} events={keyEvents('(')}>(</Button>
		<Button {...KEY_PROPS} events={keyEvents(')')}>)</Button>
	</div>
	<Button {...KEY_PROPS} events={keyEvents('del')}>Del</Button>
	<Button {...KEY_PROPS} events={keyEvents(':')}>:</Button>
	{#each NUMBER_KEYS as key (key.detail)}
		<Button {...KEY_PROPS} events={keyEvents(key.detail)}>{key.label}</Button>
	{/each}
	</svelte:element>
{/if}

<style lang="scss">
	.keyboard-number-root {
		@apply grid grid-cols-4;
		/* B79: hàng đầu = done-bar (auto), 5 hàng phím còn lại co giãn */
		grid-template-rows: auto repeat(5, minmax(0, 1fr));
		--safe-bottom: env(safe-area-inset-bottom, 0px);
		--safe-top: env(safe-area-inset-top, 0px);
		padding-bottom: max(16px, env(safe-area-inset-bottom));
		background: var(--background, #fff);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
		border-top: var(--border-width, 1px) solid var(--border, hsl(0 0% 88%));
		box-shadow: 0 -8px 24px -12px rgb(0 0 0 / 0.18);
		position: fixed;
		bottom: 0px;
		z-index: 10500;
		left: 50%;
		transform: translateX(-50%);
		width: 100%;

		@media (prefers-color-scheme: dark) {
			background: var(--background, hsl(240 5.9% 10%));
			border-top-color: var(--border, hsl(0 0% 24%));
		}

		:global(.button-root) {
			height: 100%;
			min-height: 0;
			/* Native iOS tap feel: immediate visual feedback on press */
			transition: transform 0.05s ease-out, background-color 0.05s ease-out;
			&:active {
				transform: scale(0.96);
				background-color: var(--muted, #f1f5f9);
			}
			@media (prefers-color-scheme: dark) {
				&:active {
					background-color: var(--muted, hsl(240 5.9% 18%));
				}
			}
			/* Reduce motion accessibility */
			@media (prefers-reduced-motion: reduce) {
				transition: none;
				&:active { transform: none; }
			}
		}
		:global(.grid-cols-2) {
			height: 100%;
		}
		:global(.grid-cols-2 > .button-root) {
			height: 100%;
			min-height: 0;
			transition: transform 0.05s ease-out, background-color 0.05s ease-out;
			&:active {
				transform: scale(0.96);
				background-color: var(--muted, #f1f5f9);
			}
			@media (prefers-color-scheme: dark) {
				&:active {
					background-color: var(--muted, hsl(240 5.9% 18%));
				}
			}
			@media (prefers-reduced-motion: reduce) {
				transition: none;
				&:active { transform: none; }
			}
		}
		/* B79: accessory bar DONE — nút riêng, không cao full row như phím số */
		.kb-done-bar {
			grid-column: 1 / -1;
			display: flex;
			justify-content: flex-end;
			align-items: center;
			padding: 0.25rem 0.5rem;
			/* Đặt SAU khối generic để thắng specificity khi override height */
			:global(.button-root) {
				height: auto;
				min-height: 1.9rem;
				font-weight: 600;
			}
		}
	}
</style>
