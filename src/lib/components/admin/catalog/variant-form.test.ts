import { describe, expect, it } from 'vitest';
import {
	createVariantUnit,
	getVariantUnitOptions,
	normalizeVariantFormData,
	readVariantBarcodes,
	validateAndBuildVariantSubmit
} from './variant-form';

function formWithUnits() {
	return normalizeVariantFormData({
		productId: 'product-1',
		sku: 'SKU-1',
		displayName: 'Variant 1',
		status: 'active',
		barcodes: ['BASE-1'],
		units: [
			createVariantUnit({ unitId: 'unit-piece', name: 'Piece', factor: '1', barcodes: ['BASE-UNIT'] }),
			createVariantUnit({ unitId: 'unit-box', name: 'Box', factor: '24', barcodes: ['BOX-24'] }),
			createVariantUnit({ unitId: 'unit-pack', name: 'Pack', factor: '6', price: '120000', barcodes: ['PACK-6'] })
		]
	});
}

describe('variant-form dual read', () => {
	it('merges legacy barcode with barcodes and trims/deduplicates', () => {
		expect(readVariantBarcodes({ barcode: ' LEGACY ', barcodes: ['NEW', 'LEGACY', '', ' NEW '] })).toEqual(['NEW', 'LEGACY']);
	});

	it('normalizes legacy name-only rows and keeps the base factor at one', () => {
		const form = normalizeVariantFormData({
			barcode: 'BASE',
			units: [
				createVariantUnit({ name: 'Piece', factor: '7' }),
				createVariantUnit({ name: 'Pack', factor: '6', barcodes: ['PACK'] })
			]
		});
		expect(form.barcodes).toEqual(['BASE']);
		expect(form.units.map((unit) => unit.factor)).toEqual(['1', '6']);
		expect(form.units[1].barcodes).toEqual(['PACK']);
		expect(form.units[0].key).not.toBe(form.units[1].key);
	});
});

describe('variant-form submit', () => {
	it('separates the base row from extended units and sorts ascending', () => {
		const form = formWithUnits();
		const packKey = form.units[2].key;
		const result = validateAndBuildVariantSubmit(form);
		expect(result.ok).toBe(true);
		expect(result.data.unitId).toBe('unit-piece');
		expect(result.data.unitName).toBe('Piece');
		expect(result.data.units.map((unit) => unit.factor)).toEqual([6, 24]);
		expect(result.data.units[0]).toEqual({ unitId: 'unit-pack', name: 'Pack', factor: 6, price: 120000, barcodes: ['PACK-6'] });
		expect(form.units.find((unit) => unit.key === packKey)?.name).toBe('Pack');
		expect(result.data.units[0]).not.toHaveProperty('key');
	});

	it.each([1, 1.5, 0, -2])('rejects extended factor %s', (factor) => {
		const form = formWithUnits();
		form.units[2].factor = String(factor);
		const result = validateAndBuildVariantSubmit(form);
		expect(result.ok).toBe(false);
		expect(result.issues).toContainEqual(expect.objectContaining({ unitKey: form.units[2].key, message: 'unitFactorMustBeGreaterThanOne' }));
	});

	it('rejects duplicate base/unit barcodes', () => {
		const form = formWithUnits();
		form.units[1].barcodes = ['BASE-1', 'PACK-6'];
		const result = validateAndBuildVariantSubmit(form);
		expect(result.issues.map((issue) => issue.message)).toEqual(expect.arrayContaining(['barcodeDuplicateBase', 'barcodeDuplicateUnit']));
	});
});

describe('variant unit options', () => {
	it('disables another row and base while leaving the current selection usable', () => {
		const form = formWithUnits();
		const options = getVariantUnitOptions(form.units[2], form.units, [
			{ value: 'unit-piece', unitId: 'unit-piece', label: 'Piece' },
			{ value: 'unit-box', unitId: 'unit-box', label: 'Box' },
			{ value: 'unit-pack', unitId: 'unit-pack', label: 'Pack' }
		]);
		expect(options.map((option) => option.disabled)).toEqual([true, true, false]);
	});

	it('disables the same catalog unit when another row only has its legacy name', () => {
		const form = formWithUnits();
		form.units[1] = createVariantUnit({ name: 'Box', factor: '12' });
		const options = getVariantUnitOptions(form.units[2], form.units, [
			{ value: 'unit-box', unitId: 'unit-box', label: 'Box' },
			{ value: 'unit-pack', unitId: 'unit-pack', label: 'Pack' }
		]);
		expect(options.map((option) => option.disabled)).toEqual([true, false]);
	});
});
