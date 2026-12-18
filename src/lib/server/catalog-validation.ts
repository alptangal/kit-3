import type { VariantUnit } from '$modules/schema';

export function normalizeBarcode(value: unknown): string {
	return typeof value === 'string' ? value.trim().toUpperCase() : '';
}

/** Trim, chuẩn hoá chữ hoa, bỏ mã rỗng và gộp mã trùng trong cùng một item. */
export function normalizeBarcodes(...values: unknown[]): string[] {
	const seen = new Set<string>();
	const result: string[] = [];
	for (const value of values) {
		for (const entry of Array.isArray(value) ? value : [value]) {
			if (typeof entry !== 'string') continue;
			const barcode = normalizeBarcode(entry);
			if (!barcode || seen.has(barcode)) continue;
			seen.add(barcode);
			result.push(barcode);
		}
	}
	return result;
}

export function readVariantBarcodes(document: { barcode?: unknown; barcodes?: unknown }): string[] {
	return normalizeBarcodes(document.barcodes, document.barcode);
}

/** Input API: null/undefined = không có mã; phần tử không phải string bị từ chối. */
export function parseBarcodeInput(value: unknown): string[] | null {
	if (value == null) return [];
	if (typeof value !== 'string' && !Array.isArray(value)) return null;
	const entries = Array.isArray(value) ? value : [value];
	if (entries.some((entry) => typeof entry !== 'string')) return null;
	return normalizeBarcodes(entries);
}

export type VariantUnitsValidation =
	| { ok: true; units: VariantUnit[] }
	| { ok: false; reason: 'invalid' | 'duplicate'; name?: string };

/** Chỉ extended units nằm trong mảng; base unit/barcodes nằm trên Variant. */
export function normalizeVariantUnits(value: unknown): VariantUnitsValidation {
	if (!Array.isArray(value)) return { ok: false, reason: 'invalid' };
	const ids = new Set<string>();
	const names = new Set<string>();
	const codes = new Set<string>();
	const units: VariantUnit[] = [];

	for (const entry of value) {
		if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
			return { ok: false, reason: 'invalid' };
		}
		const raw = entry as Record<string, unknown>;
		const name = typeof raw.name === 'string' ? raw.name.trim() : '';
		const unitId = raw.unitId == null ? null : typeof raw.unitId === 'string' ? raw.unitId.trim() : '';
		const factor = typeof raw.factor === 'number' ? raw.factor : Number.NaN;
		const price = raw.price;
		const barcodes = parseBarcodeInput(raw.barcodes);
		if (
			!name ||
			unitId === '' ||
			!Number.isInteger(factor) ||
			factor <= 1 ||
			(price != null && (typeof price !== 'number' || !Number.isFinite(price) || price < 0)) ||
			barcodes === null
		) {
			return { ok: false, reason: 'invalid' };
		}
		if (barcodes.some((barcode) => codes.has(barcode))) return { ok: false, reason: 'invalid' };
		for (const barcode of barcodes) codes.add(barcode);

		const normalizedName = normalizeBarcode(name);
		if ((unitId && ids.has(unitId)) || names.has(normalizedName)) {
			return { ok: false, reason: 'duplicate', name };
		}
		if (unitId) ids.add(unitId);
		names.add(normalizedName);
		units.push({ unitId, name, factor, price: price ?? null, barcodes });
	}

	units.sort((a, b) => a.factor - b.factor || a.name.localeCompare(b.name, 'vi'));
	return { ok: true, units };
}
