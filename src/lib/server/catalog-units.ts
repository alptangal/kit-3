import { createHash } from 'node:crypto';
import { cb_bucketName, cb_scopeName } from '$env/static/private';
import { cbData } from '$modules/couchbase/clients';
import type { ProductVariant, Unit } from '$modules/schema';
import type { ActorContext } from '$lib/server/db/users';
import type { TranslateContent } from '$interfaces/basic';
import { PermissionChecker } from '$modules/rbac/permission-checker';
import { adminMessages } from '$lib/server/db/products';
import { normalizeBarcode } from '$lib/server/catalog-validation';

const cbUnits = cbData('units');
const unitsKeyspace = `\`${cb_bucketName}\`.\`${cb_scopeName}\`.\`units\``;
const variantsKeyspace = `\`${cb_bucketName}\`.\`${cb_scopeName}\`.\`product_variants\``;

export type CatalogUnitDocument = Unit & { _id: string; nameKey?: string; type?: 'catalog_unit' };
export type BarcodeOwner = {
	variantId: string;
	unitId: string | null;
	unitName: string;
	ownerType: 'base' | 'extended';
	sku?: string;
	displayName?: string;
	factor?: number;
};
type RegistryDocument = {
	type: 'barcode_registry';
	code: string;
	owner: BarcodeOwner;
	createdAt: string;
	updatedAt: string;
};
export type RegistryResult =
	| { ok: true; claimed: string[]; conflict?: BarcodeOwner }
	| { ok: false; messages: TranslateContent; conflict?: BarcodeOwner };

export function barcodeDocumentKey(code: string): string {
	return `barcode::${createHash('sha256').update(normalizeBarcode(code), 'utf8').digest('hex')}`;
}

function unitMessages(key: 'invalid' | 'duplicate' | 'create' | 'query' | 'permission'): TranslateContent {
	if (key === 'invalid') return adminMessages.unitInvalid;
	if (key === 'duplicate') return adminMessages.unitDuplicate;
	if (key === 'create') return adminMessages.unitCreateFailed;
	if (key === 'permission') return adminMessages.permissionDenied;
	return { vi: 'Lấy danh sách đơn vị tính thất bại', en: 'Failed to fetch unit list' };
}

async function allowed(actor: ActorContext, permission: string): Promise<boolean> {
	return PermissionChecker.can(actor.roleName, permission, {
		branchId: actor.branchId,
		actorUserId: actor.userId
	});
}

function sameOwner(a: BarcodeOwner, b: BarcodeOwner): boolean {
	return a.variantId === b.variantId && a.unitId === b.unitId && a.ownerType === b.ownerType;
}

export function collectBarcodeOwners(documentKey: string, data: Partial<ProductVariant>): Map<string, BarcodeOwner> {
	const result = new Map<string, BarcodeOwner>();
	const add = (code: unknown, owner: Omit<BarcodeOwner, 'variantId' | 'sku' | 'displayName'>) => {
		const normalized = normalizeBarcode(code);
		if (!normalized || result.has(normalized)) return;
		result.set(normalized, {
			sku: data.sku ?? undefined,
			displayName: data.displayName ?? undefined,
			...owner,
			variantId: documentKey
		});
	};
	const base = Array.isArray(data.barcodes) ? data.barcodes : [];
	for (const code of [...base, data.barcode]) {
		add(code, { unitId: data.unitId ?? null, unitName: data.unitName ?? 'Base', ownerType: 'base', factor: 1 });
	}
	if (Array.isArray(data.units)) {
		for (const unit of data.units) {
			if (!unit || typeof unit !== 'object') continue;
			const raw = unit as { unitId?: unknown; name?: unknown; factor?: unknown; barcodes?: unknown };
			for (const code of Array.isArray(raw.barcodes) ? raw.barcodes : []) {
				add(code, {
					unitId: typeof raw.unitId === 'string' ? raw.unitId : null,
					unitName: typeof raw.name === 'string' ? raw.name : '',
					ownerType: 'extended',
					factor: typeof raw.factor === 'number' ? raw.factor : undefined
				});
			}
		}
	}
	return result;
}

/** create-only theo document key là ranh giới atomic của Couchbase Data API. */
export async function claimBarcodeOwners(owners: Map<string, BarcodeOwner>): Promise<RegistryResult> {
	const claimed: string[] = [];
	try {
		for (const [code, owner] of owners) {
			const now = new Date().toISOString();
			const res = await cbUnits.document.create({
				documentKey: barcodeDocumentKey(code),
				content: { type: 'barcode_registry', code, owner, createdAt: now, updatedAt: now } as Unit
			});
			if (res.ok) {
				claimed.push(code);
				continue;
			}
			if (res.status !== 409) return { ok: false, messages: adminMessages.variantUpdateFailed };
			const current = await cbUnits.document.get({ documentKey: barcodeDocumentKey(code) });
			const existing = current.data as RegistryDocument | undefined;
			if (current.ok && existing?.owner && sameOwner(existing.owner, owner)) continue;
			await releaseBarcodeOwners(claimed, owner.variantId);
			return { ok: false, messages: adminMessages.barcodeConflict, conflict: existing?.owner };
		}
		return { ok: true, claimed };
	} catch {
		await releaseBarcodeOwners(claimed, [...owners.values()][0]?.variantId ?? '');
		return { ok: false, messages: adminMessages.variantUpdateFailed };
	}
}

/** Chỉ xoá registry thuộc chính variant đang mutation; không đụng owner khác. */
export async function releaseBarcodeOwners(codes: Iterable<string>, variantId: string): Promise<string[]> {
	const failed: string[] = [];
	for (const code of new Set(codes)) {
		try {
			const key = barcodeDocumentKey(code);
			const current = await cbUnits.document.get({ documentKey: key });
			if (current.status === 404) continue;
			const registry = current.data as RegistryDocument | undefined;
			if (!current.ok || registry?.owner?.variantId !== variantId) continue;
			const res = await cbUnits.document.delete({ documentKey: key });
			if (!res.ok && res.status !== 404) failed.push(code);
		} catch {
			failed.push(code);
		}
	}
	return failed;
}

export function legacyBarcodeCandidates(rows: Array<ProductVariant & { _id?: string }>, code: string): BarcodeOwner[] {
	const normalized = normalizeBarcode(code);
	const owners: BarcodeOwner[] = [];
	for (const row of rows) {
		if (!row._id || row.deletedAt) continue;
		for (const [candidate, owner] of collectBarcodeOwners(row._id, row)) {
			if (candidate === normalized) owners.push(owner);
		}
	}
	return owners;
}

export class CatalogAdminService {
	static async listUnits(actor: ActorContext, search = ''): Promise<{ success: boolean; messages: TranslateContent; units?: CatalogUnitDocument[] }> {
		if (!(await allowed(actor, 'products:read'))) return { success: false, messages: unitMessages('permission') };
		const trimmed = search.trim();
		const res = await cbUnits.document.query({
			statement: `SELECT META().id AS _id, name, status, createdAt, updatedAt, deletedAt FROM ${unitsKeyspace}
				WHERE (type IS MISSING OR type = 'catalog_unit') AND (deletedAt IS NULL OR deletedAt IS MISSING)
					${trimmed ? 'AND LOWER(name) LIKE $1' : ''} ORDER BY LOWER(name) LIMIT 500`,
			args: trimmed ? [`%${trimmed.toLocaleLowerCase()}%`] : [],
			readonly: true
		});
		if (!res.ok) return { success: false, messages: unitMessages('query') };
		return { success: true, messages: { vi: 'Lấy danh sách đơn vị tính thành công', en: 'Unit list fetched successfully' }, units: res.data?.results ?? [] };
	}

	static async createUnit(actor: ActorContext, input: { name?: unknown; status?: unknown }): Promise<{ success: boolean; messages: TranslateContent; unit?: CatalogUnitDocument; existing?: boolean }> {
		if (!(await allowed(actor, 'products:create'))) return { success: false, messages: unitMessages('permission') };
		const name = typeof input.name === 'string' ? input.name.trim() : '';
		if (!name) return { success: false, messages: unitMessages('invalid') };
		const nameKey = normalizeBarcode(name);
		const documentKey = `unit::${createHash('sha256').update(nameKey).digest('hex')}`;
		const current = await cbUnits.document.get({ documentKey });
		const existing = current.data as CatalogUnitDocument | undefined;
		if (current.ok && existing && !existing.deletedAt) {
			if (existing.type && existing.type !== 'catalog_unit') return { success: false, messages: unitMessages('duplicate') };
			return { success: true, messages: adminMessages.unitDuplicate, unit: existing, existing: true };
		}
		const now = new Date().toISOString();
		const content: CatalogUnitDocument = {
			_id: documentKey, type: 'catalog_unit', name, nameKey,
			status: input.status === 'inactive' ? 'inactive' : 'active', createdAt: now, updatedAt: now, deletedAt: null
		};
		const res = await cbUnits.document.create({ documentKey, content });
		if (res.ok) return { success: true, messages: { vi: 'Tạo đơn vị tính thành công', en: 'Unit created successfully' }, unit: content };
		if (res.status === 409) {
			const raced = await cbUnits.document.get({ documentKey });
			if (raced.ok && raced.data && !raced.data.deletedAt) {
				return { success: true, messages: adminMessages.unitDuplicate, unit: { ...raced.data, _id: documentKey } as CatalogUnitDocument, existing: true };
			}
			return { success: false, messages: unitMessages('duplicate') };
		}
		return { success: false, messages: unitMessages('create') };
	}

	static async lookupBarcode(actor: ActorContext, input: unknown): Promise<{ success: boolean; messages: TranslateContent; owner?: BarcodeOwner; owners?: BarcodeOwner[] }> {
		if (!(await allowed(actor, 'products:read'))) return { success: false, messages: unitMessages('permission') };
		const code = normalizeBarcode(input);
		if (!code) return { success: false, messages: { vi: 'Mã vạch không hợp lệ', en: 'Invalid barcode' } };
		const registry = await cbUnits.document.get({ documentKey: barcodeDocumentKey(code) });
		if (registry.ok && registry.data?.type === 'barcode_registry') {
			const variant = await cbData('product_variants').document.get({ documentKey: registry.data.owner.variantId });
			if (variant.ok && variant.data && !variant.data.deletedAt) {
				return { success: true, messages: { vi: 'Đã tìm thấy mã vạch', en: 'Barcode found' }, owner: { ...registry.data.owner, sku: variant.data.sku, displayName: variant.data.displayName }, owners: [{ ...registry.data.owner, sku: variant.data.sku, displayName: variant.data.displayName }] };
			}
		}
		const variants = await cbData('product_variants').document.query({
			statement: `SELECT META().id AS _id, productId, sku, barcode, barcodes, unitId, unitName, displayName, units, deletedAt FROM ${variantsKeyspace}
				WHERE (deletedAt IS NULL OR deletedAt IS MISSING) AND (
					ANY code IN ARRAY_CONCAT(IFMISSINGORNULL(barcodes, []), IFMISSINGORNULL([barcode], [])) SATISFIES UPPER(TRIM(code)) = $1 END
					OR ANY unit IN IFMISSINGORNULL(units, []) SATISFIES ANY code IN IFMISSINGORNULL(unit.barcodes, []) SATISFIES UPPER(TRIM(code)) = $1 END END
				) LIMIT 100`,
			args: [code], readonly: true
		});
		if (!variants.ok) return { success: false, messages: unitMessages('query') };
		const owners = legacyBarcodeCandidates(variants.data?.results ?? [], code);
		if (owners.length === 1) return { success: true, messages: { vi: 'Đã tìm thấy mã vạch', en: 'Barcode found' }, owner: owners[0], owners };
		if (owners.length > 1) return { success: false, messages: adminMessages.barcodeConflict, owners };
		return { success: false, messages: { vi: 'Không tìm thấy mã vạch', en: 'Barcode not found' }, owners: [] };
	}
}
