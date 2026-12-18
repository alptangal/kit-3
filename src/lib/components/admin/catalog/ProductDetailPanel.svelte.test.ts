import { describe, expect, it } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import ProductDetailPanel from './ProductDetailPanel.svelte';

const text = { vi: 'Test', en: 'Test' };
const labels = {
	name: text, description: text, category: text, brand: text, image: text, status: text,
	hasVariants: text, attributeName: text, attributeValues: text, addAttribute: text,
	createOption: text, fullscreenCrumbs: []
};

describe('ProductDetailPanel browser', () => {
	it('mounts and unmounts', async () => {
		const target = document.createElement('div');
		document.body.appendChild(target);
		const app = mount(ProductDetailPanel, {
			target,
			props: {
				value: { name: '', description: '', categoryId: '', brandId: '', hasVariants: false, variantAttributes: {}, imageUrl: '', status: 'active' },
				labels, lang: 'vi'
			}
		});
		flushSync();
		expect(target.querySelector('input')).toBeTruthy();
		await unmount(app);
		target.remove();
	});
});
