import { describe, expect, it } from 'vitest';
import { normalizeBarcodes, normalizeVariantUnits, parseBarcodeInput, readVariantBarcodes } from './catalog-validation';
import { collectBarcodeOwners, legacyBarcodeCandidates } from './catalog-barcodes';
import type { ProductVariant } from '$modules/schema';

describe('catalog validation', () => {
	it('chuẩn hoá barcode và giữ legacy barcode là alias mã đầu tiên', () => {
		expect(normalizeBarcodes([' ab-1 ', 'AB-1', 'cd-2'])).toEqual(['AB-1', 'CD-2']);
		expect(readVariantBarcodes({ barcode: ' ab-1 ', barcodes: ['CD-2'] })).toEqual(['CD-2', 'AB-1']);
		expect(parseBarcodeInput(['ok', 1])).toBeNull();
	});

	it('sắp xếp extended unit, giữ unitId/barcodes và reject factor <= 1', () => {
		const result = normalizeVariantUnits([
			{ name: 'Thùng', unitId: 'box', factor: 24, barcodes: [' box-1 '] },
			{ name: 'Lốc', factor: 6, barcodes: [] }
		]);
		expect(result.ok && result.units.map((unit) => unit.factor)).toEqual([6, 24]);
		expect(normalizeVariantUnits([{ name: 'Chai', factor: 1, barcodes: [] }])).toEqual({ ok: false, reason: 'invalid' });
		expect(normalizeVariantUnits([{ name: 'Thùng', factor: 6, barcodes: ['X'] }, { name: 'Lốc', factor: 12, barcodes: [' x '] }])).toEqual({ ok: false, reason: 'invalid' });
		expect(normalizeVariantUnits([{ name: 'Thùng', factor: 6, barcodes: [] }, { name: ' thùng ', factor: 12, barcodes: [] }])).toEqual({ ok: false, reason: 'duplicate', name: 'thùng' });
	});

	it('phân biệt owner base/extended và không chọn mù khi legacy có nhiều ứng viên', () => {
		const variant = {
			sku: 'SKU1', displayName: 'Sản phẩm 1', barcode: 'BASE', barcodes: ['BASE'], unitId: null, unitName: 'Chai',
			units: [{ name: 'Thùng', unitId: 'box', factor: 24, barcodes: ['BOX'] }]
		} as ProductVariant;
		expect(collectBarcodeOwners('v1', variant).get('BOX')).toMatchObject({ variantId: 'v1', unitId: 'box', ownerType: 'extended', factor: 24 });
		expect(legacyBarcodeCandidates([{ ...variant, _id: 'v1' }, { ...variant, _id: 'v2' }], 'BOX')).toHaveLength(2);
	});
});
