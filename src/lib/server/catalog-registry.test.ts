import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ documents: new Map<string, any>(), holds: [] as Array<() => void> }));
vi.mock('$modules/couchbase/clients', () => ({
	cbData: vi.fn(() => ({ document: {
		get: vi.fn(async ({ documentKey }: { documentKey: string }) => state.documents.has(documentKey)
			? { ok: true, status: 200, data: state.documents.get(documentKey) } : { ok: false, status: 404 }),
		create: vi.fn(async ({ documentKey, content }: { documentKey: string; content: unknown }) => {
			if (state.holds.length) await new Promise<void>((resolve) => state.holds.push(resolve));
			if (state.documents.has(documentKey)) return { ok: false, status: 409 };
			state.documents.set(documentKey, content);
			return { ok: true, status: 201 };
		}),
		delete: vi.fn(async ({ documentKey }: { documentKey: string }) => { state.documents.delete(documentKey); return { ok: true, status: 200 }; })
	} }))
}));
import { claimBarcodeOwners, collectBarcodeOwners, releaseBarcodeOwners } from './catalog-barcodes';

describe('barcode registry boundary', () => {
	beforeEach(() => { state.documents.clear(); state.holds.length = 0; });
	it('conflict rollback phần đã claim và giữ nguyên owner cũ', async () => {
		const owner = { variantId: 'v1', unitId: null, unitName: 'Chai', ownerType: 'base' as const };
		expect((await claimBarcodeOwners(new Map([['A', owner]]))).ok).toBe(true);
		const second = await claimBarcodeOwners(new Map([['C', { ...owner, variantId: 'v2' }], ['A', { ...owner, variantId: 'v2' }]]));
		expect(second.ok).toBe(false);
		expect([...state.documents.values()].map((doc) => doc.code)).toEqual(['A']);
		expect([...state.documents.values()][0].owner.variantId).toBe('v1');
	});
	it('exact owner idempotent; release không xoá owner khác', async () => {
		const owner = { variantId: 'v1', unitId: 'box', unitName: 'Thùng', ownerType: 'extended' as const };
		await claimBarcodeOwners(new Map([['A', owner]]));
		expect((await claimBarcodeOwners(new Map([['A', owner]]))).ok).toBe(true);
		await releaseBarcodeOwners(['A'], 'v2');
		expect(state.documents.size).toBe(1);
		await releaseBarcodeOwners(['A'], 'v1');
		expect(state.documents.size).toBe(0);
	});
	it('cùng variant khác unit vẫn conflict', async () => {
		const base = { variantId: 'v1', unitId: null, unitName: 'Chai', ownerType: 'base' as const };
		await claimBarcodeOwners(new Map([['A', base]]));
		expect((await claimBarcodeOwners(new Map([['A', { ...base, unitId: 'box', ownerType: 'extended' }]]))).ok).toBe(false);
	});
	it('hai request race cùng key chỉ một request claim được', async () => {
		const a = { variantId: 'v1', unitId: null, unitName: 'Chai', ownerType: 'base' as const };
		const b = { ...a, variantId: 'v2' };
		const first = claimBarcodeOwners(new Map([['A', a]]));
		state.holds.length = 0;
		const second = claimBarcodeOwners(new Map([['A', b]]));
		expect([(await first).ok, (await second).ok].sort()).toEqual([false, true]);
	});
	it('release không xóa registry sau khi mã được chuyển sang unit khác', async () => {
		const base = { variantId: 'v1', unitId: null, unitName: 'Chai', ownerType: 'base' as const };
		const extended = { variantId: 'v1', unitId: 'box', unitName: 'Thùng', ownerType: 'extended' as const };
		await claimBarcodeOwners(new Map([['A', extended]]));
		await releaseBarcodeOwners(['A'], 'v1');
		expect(state.documents.size).toBe(0);
	});
	it('owner map gộp mã trùng nội bộ', () => {
		expect(collectBarcodeOwners('v1', { barcode: ' a ', barcodes: ['A'], units: [] }).size).toBe(1);
	});
});
