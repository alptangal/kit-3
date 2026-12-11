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
		return null;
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

		// Luôn tính từ padding nền, không cộng dồn phần bù của lần sync trước.
		const keyboardHeight = configs.ref.offsetHeight;
		const roomPadding = Math.max(basePaddingBottom, keyboardHeight + OFFSET);
		activeScroller.style.paddingBottom = `${roomPadding}px`;
		const keyboardTop = configs.ref.getBoundingClientRect().top;
		const targetBottom = target.getBoundingClientRect().bottom;
		const needed = targetBottom - (keyboardTop - BOTTOM_TARGET_OFFSET);
		// Chỉ cuộn input bị che lên; không kéo input đang nhìn thấy xuống.
		if (needed > 1) {
			activeScroller.scrollTop += needed;
			const remaining = target.getBoundingClientRect().bottom - (keyboardTop - BOTTOM_TARGET_OFFSET);
			if (remaining > 1) {
				activeScroller.style.paddingBottom = `${roomPadding + remaining + OFFSET}px`;
				activeScroller.scrollTop += remaining;
			}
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
						window.visualViewport?.addEventListener('scroll', scheduleSync);
						window.addEventListener('resize', scheduleSync);
						window.addEventListener('orientationchange', scheduleSync);
						window.addEventListener('scroll', scheduleSync, true);
						return () => {
							positionActive = false;
							if (syncRaf) cancelAnimationFrame(syncRaf);
							syncRaf = 0;
							window.visualViewport?.removeEventListener('resize', scheduleSync);
							window.visualViewport?.removeEventListener('scroll', scheduleSync);
							window.removeEventListener('resize', scheduleSync);
							window.removeEventListener('orientationchange', scheduleSync);
							window.removeEventListener('scroll', scheduleSync, true);
							restoreScrollRoom();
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
					mousedown: {
						handler(e) {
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

<svelte:element
	this={props.as ?? 'div'}
	bind:this={configs.ref}
	class={configs.style}
	style:width={configs.width ? `${configs.width}px` : undefined}
	style:height={configs.height ? `${configs.height}px` : undefined}
	{@attach handleEvents(configs.event)}
>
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

<style lang="scss">
	.keyboard-number-root {
		@apply grid grid-cols-4;
		grid-template-rows: repeat(5, minmax(0, 1fr));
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
		}
		:global(.grid-cols-2) {
			height: 100%;
		}
		:global(.grid-cols-2 > .button-root) {
			height: 100%;
			min-height: 0;
		}
	}
</style>
