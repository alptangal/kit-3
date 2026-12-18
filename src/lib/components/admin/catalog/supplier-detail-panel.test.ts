import { describe, expect, it } from 'vitest';
import {
	countSupplierDuplicates,
	supplierAddressActionable,
	supplierAddressInvalid,
	supplierAddressMapsUrl,
	supplierEmailValid,
	supplierPhoneValid,
	supplierSocialEntryInvalid,
	supplierSocialTagHref,
	type SupplierAddressBreakdown,
	type SupplierDetailValue,
	type SupplierNewAddressBreakdown
} from './supplier-detail-panel';

function createSupplier(): SupplierDetailValue {
	return {
		name: 'Supplier', contactPerson: '', address: '',
		phones: ['0901234567'], emails: ['sales@example.com'],
		addresses: [{ label: 'Head office', address: '12 Main street' }],
		zalo: [], telegram: [], discord: [], facebook: [], instagram: [], website: [],
		images: [], imageFulls: [], avatarUrl: '', note: '', status: 'active'
	};
}

describe('SupplierDetailPanel validation helpers', () => {
	it('keeps phone, email and case-insensitive duplicate rules', () => {
		const value = createSupplier();
		expect(supplierPhoneValid(value, 0)).toBe(true);
		expect(supplierEmailValid(value, 0)).toBe(true);
		value.phones.push('+84901234567');
		expect(supplierPhoneValid(value, 1)).toBe(true);
		value.phones.push('0901234567');
		expect(supplierPhoneValid(value, 0)).toBe(false);
		expect(countSupplierDuplicates(['Sales@Example.com', 'sales@example.com']).get('sales@example.com')).toBe(2);
		value.emails.push('invalid');
		expect(supplierEmailValid(value, 1)).toBe(false);
	});

	it('builds Maps deep links only for complete addresses and preserves invalid-address semantics', () => {
		const value = createSupplier();
		const breakdowns: SupplierAddressBreakdown[] = [{ province: 'Hanoi', district: 'Ba Dinh', ward: 'Dien Bien' }];
		const newBreakdowns: SupplierNewAddressBreakdown[] = [{ province: '', ward: '' }];
		expect(supplierAddressInvalid(value, breakdowns, newBreakdowns, 0)).toBe(false);
		expect(supplierAddressActionable(value, breakdowns, newBreakdowns, 0)).toBe(true);
		expect(supplierAddressMapsUrl(value, breakdowns, newBreakdowns, 0)).toContain('Head%20office%2C%2012%20Main%20street%2C%20Dien%20Bien%2C%20Ba%20Dinh%2C%20Hanoi');
		breakdowns[0].province = '';
		expect(supplierAddressInvalid(value, breakdowns, newBreakdowns, 0)).toBe(true);
		expect(supplierAddressActionable(value, breakdowns, newBreakdowns, 0)).toBe(false);
	});

	it('retains social validation and URL conversion without mutating values', () => {
		expect(supplierSocialEntryInvalid('telegram', '@valid_name')).toBe(false);
		expect(supplierSocialEntryInvalid('website', 'example.com')).toBe(true);
		expect(supplierSocialTagHref('telegram', '@valid_name')).toBe('https://t.me/valid_name');
		expect(supplierSocialTagHref('zalo', '0901234567')).toBe('https://zalo.me/0901234567');
		expect(supplierSocialTagHref('website', 'example.com')).toBe('https://example.com');
	});
});
