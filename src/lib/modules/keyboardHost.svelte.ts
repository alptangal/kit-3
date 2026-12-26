import { mount, unmount, type MountOptions } from 'svelte';
import KeyboardHost from '$components/keyboard/number/Main.svelte';
import type { NumberInputTarget } from '$components/form/input/_interface';
import { numberKeyboardState } from './numberKeyboardState.svelte';

let hostComponent: Record<string, MountOptions> | null = null;
let hostContainer: HTMLElement | null = null;
let refCount = 0;
let timeId: number;
export function ensureKeyboardHost(
	target: NumberInputTarget,
	currentIndexCursor?: number
): (() => void) | undefined {
	if (typeof document === 'undefined') return () => {};

	// Fix #2d: rAF id phải per-call — trước đây timeId module-scope: gọi
	// ensureKeyboardHost 2 lần liên tiếp (blur input A → focus input B cùng
	// tick) → rAF thứ 2 cancelAnimationFrame(timeId) HỦY rAF của target A;
	// cleaner A sau đó set target=null cho đúng target A nhưng rAF mount đã
	// chết → host lệch trạng thái (kb hiện không target / target không kb).
	if (timeId) cancelAnimationFrame(timeId);

	let released = false;
	refCount++;
	numberKeyboardState.target = target;
	numberKeyboardState.syncVersion++;

	timeId = requestAnimationFrame(() => {
		timeId = 0;
		if (released) return; // cleanup đã chạy trước khi rAF kịp fire → không mount nữa
		if (!hostComponent) {
			hostContainer = document.createElement('div');
			hostContainer.setAttribute('data-keyboard-host', '');
			document.body.appendChild(hostContainer);
			hostComponent = mount(KeyboardHost, { target: hostContainer });
		}
		// Host có thể đã mount từ input trước: vẫn phải căn lại cho target mới.
		numberKeyboardState.syncVersion++;
	});

	return () => {
		if (released) return;
		released = true;
		refCount--;
		if (refCount <= 0) {
			// Fix #2b: xả target NGAY cả khi host chưa mount — trước đây target
			// chết (input đã hide) kẹt trong numberKeyboardState; keyboard mount
			// sau (lần show kế) đọc target chết → phím dispatch vào ref chết
			// → "treo" không nhận phím sau vài lần focus-blur.
			if (numberKeyboardState.target === target) numberKeyboardState.target = null;
			numberKeyboardState.syncVersion++;
			if (hostComponent) {
				unmount(hostComponent);
				hostContainer?.remove();
				hostComponent = null;
				hostContainer = null;
				refCount = 0;
			}
		}
	};
}
