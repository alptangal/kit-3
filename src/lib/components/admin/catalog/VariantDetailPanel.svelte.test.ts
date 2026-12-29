// @vitest-environment browser
import { expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import VariantDetailPanel from './VariantDetailPanel.svelte';

function fixture(validateBarcodes?: () => Promise<Array<{ code: string; message: string }>>) {
	const value = $state({
		productId: 'p1', sku: 'SKU1', barcodes: [], attributes: {}, displayName: 'Variant 1', notes: '',
		price: '', costPrice: '', weight: '', trackLot: false, trackExpiry: false, trackSerial: false,
		units: [
			{ key: 'base', unitId: 'unit-piece', selection: 'unit-piece', name: 'Piece', factor: '1', price: '', barcodes: [] },
			{ key: 'extended', unitId: 'unit-box', selection: 'unit-box', name: 'Box', factor: '6', price: '', barcodes: ['EXT001'] }
		],
		lowStockThreshold: '', imageUrl: '', status: 'active'
	});
	const screen = render(VariantDetailPanel, {
		value, productKeyword: '', lang: 'vi', isMobile: false, errors: {}, productOptions: [], profitPercent: null,
		statusOptions: [], unitOptions: [{ value: 'unit-piece', label: 'Piece', unitId: 'unit-piece' }, { value: 'unit-box', label: 'Box', unitId: 'unit-box' }],
		loadProductOptions: async () => [], onProductCreate: vi.fn(), onProductDetail: vi.fn(), validateBarcodes
	});
	return { ...screen, value };
}

test('keeps base unit identity when validating an extended barcode', async () => {
	const validate = vi.fn(async () => []);
	const { value } = fixture(validate);
	const input = document.querySelector<HTMLInputElement>('[data-unit-key="extended"] [data-test="input-barcode-input"]')!;
	input.value = 'EXT002';
	input.dispatchEvent(new Event('input', { bubbles: true }));
	await new Promise((resolve) => setTimeout(resolve, 0));
	input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
	await vi.waitFor(() => expect(validate).toHaveBeenCalled(), { timeout: 2000 });
	expect(value.units[0].name).toBe('Piece');
});

test('keeps foreign barcode text and reports its owner instead of adding it', async () => {
	const validate = vi.fn(async () => [{ code: 'FOREIGN001', message: 'Đã gắn với Product / Variant' }]);
	const { value } = fixture(validate);
	const input = document.querySelector<HTMLInputElement>('[data-test="input-barcode-input"]')!;
	input.value = 'FOREIGN001';
	input.dispatchEvent(new Event('input', { bubbles: true }));
	await new Promise((resolve) => setTimeout(resolve, 0));
	input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
	await vi.waitFor(() => expect(document.body.textContent).toContain('Đã gắn với Product / Variant'), { timeout: 2000 });
	expect(input.value).toBe('FOREIGN001');
	expect(value.barcodes).toEqual([]);
});

test('marks the base unit disabled for a newly added extended row', async () => {
	const { container, value } = fixture();
	container.querySelector<HTMLButtonElement>('[data-test="variant-add-unit"]')!.click();
	await vi.waitFor(() => expect(container.querySelectorAll('.unit-card')).toHaveLength(3));
	const row = container.querySelector(`[data-unit-key="${value.units[2].key}"]`)!;
	const trigger = row.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')!;
	expect(trigger).toBeTruthy();
	trigger.click();
	await vi.waitFor(() => {
		const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((item) => item.textContent?.trim() === 'Piece');
		expect(option?.getAttribute('aria-disabled')).toBe('true');
	});
});
