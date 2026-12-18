import { describe, expect, it } from 'vitest';
import { addProductAttribute, removeProductAttribute, renameProductAttribute, setProductAttributeValues } from './product-detail-panel';

describe('ProductDetailPanel attribute helpers', () => {
	it('adds, renames and removes attributes without mutating the previous object', () => {
		const original = { color: ['red'] };
		const added = addProductAttribute(original);
		expect(added).toEqual({ color: ['red'], attribute2: [] });
		expect(original).toEqual({ color: ['red'] });
		expect(renameProductAttribute(added, 'attribute2', [], 'size')).toEqual({ color: ['red'], size: [] });
		expect(renameProductAttribute(added, 'attribute2', [], 'attribute2')).toBe(added);
		expect(removeProductAttribute(added, 'attribute2')).toEqual(original);
	});

	it('normalizes comma-separated values exactly like the canonical form', () => {
		expect(setProductAttributeValues({ color: [] }, 'color', ' red, blue ,, green ')).toEqual({ color: ['red', 'blue', 'green'] });
	});
});
