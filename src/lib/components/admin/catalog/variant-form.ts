export interface VariantUnitForm {
	/** Stable UI identity; never used as a payload index. */
	key: string;
	unitId: string;
	/** Select value, also used by legacy name-only rows. */
	selection: string;
	name: string;
	factor: string;
	price: string;
	barcodes: string[];
}

export interface VariantFormData {
	productId: string;
	sku: string;
	barcodes: string[];
	attributes: Record<string, string>;
	displayName: string;
	notes: string;
	price: string;
	costPrice: string;
	weight: string;
	trackLot: boolean;
	trackExpiry: boolean;
	trackSerial: boolean;
	/** Index 0 is the legacy-compatible base unit; the rest are extended units. */
	units: VariantUnitForm[];
	lowStockThreshold: string;
	imageUrl: string;
	status: string;
}

export interface VariantUnitOption {
	value: string;
	label: string;
	unitId?: string;
	name?: string;
	disabled?: boolean;
}

export interface VariantUnitPayload {
	unitId?: string;
	name: string;
	factor: number;
	price: number | null;
	barcodes: string[];
}

export interface VariantValidationIssue {
	unitKey?: string;
	barcode?: string;
	message: string;
}

export interface VariantSubmitData {
	barcodes: string[];
	unitId?: string;
	unitName: string;
	notes?: string;
	units: VariantUnitPayload[];
}

export interface VariantSubmitResult {
	ok: boolean;
	data: VariantSubmitData;
	issues: VariantValidationIssue[];
}

let unitSequence = 0;

export function createVariantUnitKey() {
	unitSequence += 1;
	return `variant-unit-${Date.now().toString(36)}-${unitSequence.toString(36)}`;
}

export function createVariantUnit(value: Partial<Omit<VariantUnitForm, 'key'>> = {}): VariantUnitForm {
	const unitId = value.unitId ?? '';
	const name = value.name ?? '';
	return {
		key: createVariantUnitKey(),
		unitId,
		selection: value.selection ?? (unitId || (name ? `legacy:${name}` : '')),
		name,
		factor: value.factor ?? '2',
		price: value.price ?? '',
		barcodes: normalizeBarcodes(value.barcodes ?? [])
	};
}

export function readVariantBarcodes(source: unknown): string[] {
	if (!source || typeof source !== 'object') return [];
	const value = source as { barcodes?: unknown; barcode?: unknown };
	return normalizeBarcodes([
		...(Array.isArray(value.barcodes) ? value.barcodes : []),
		...(typeof value.barcode === 'string' ? [value.barcode] : [])
	]);
}

export function normalizeBarcodes(values: unknown[]): string[] {
	return [
		...new Set(
			values
				.filter((value): value is string => typeof value === 'string')
				.map((value) => value.trim().toUpperCase())
				.filter(Boolean)
		)
	];
}

export function getUnitIdentity(unit: Pick<VariantUnitForm, 'unitId' | 'name'>) {
	return unit.unitId.trim() ? `id:${unit.unitId.trim()}` : `name:${normalizeUnitName(unit.name)}`;
}

export function normalizeUnitName(value: string) {
	return value.trim().toLocaleLowerCase();
}

export function unitMatchesOption(
	unit: Pick<VariantUnitForm, 'unitId' | 'selection' | 'name'>,
	option: Pick<VariantUnitOption, 'value' | 'unitId' | 'name' | 'label'>
) {
	if (unit.selection && unit.selection === option.value) return true;
	if (unit.unitId.trim() && (option.unitId?.trim() || option.value)) {
		return unit.unitId.trim() === (option.unitId?.trim() || option.value);
	}
	return normalizeUnitName(unit.name) === normalizeUnitName(option.name ?? option.label);
}

export function getVariantUnitOptions(
	row: VariantUnitForm,
	rows: VariantUnitForm[],
	catalog: VariantUnitOption[]
): VariantUnitOption[] {
	const base = rows[0];
	const others = rows.filter((item) => item.key !== row.key && item.name.trim());
	return catalog.map((option) => {
		const optionName = normalizeUnitName(option.name ?? option.label);
		const optionId = option.unitId?.trim() || '';
		const usedByOther = others.some((unit) => {
			const unitId = unit.unitId.trim();
			return optionId && unitId
				? optionId === unitId || normalizeUnitName(unit.name) === optionName
				: normalizeUnitName(unit.name) === optionName;
		});
		const isBase =
			!!base?.name.trim() &&
			row.key !== base.key &&
			(optionId && base.unitId.trim()
				? optionId === base.unitId.trim() || normalizeUnitName(base.name) === optionName
				: normalizeUnitName(base.name) === optionName);
		return { ...option, disabled: usedByOther || isBase };
	});
}

/** Read both legacy name-only rows and the new unitId/barcodes shape. */
export function normalizeVariantFormData(source: Partial<VariantFormData> & { barcode?: string; unitId?: string; unitName?: string }): VariantFormData {
	const rawUnits = Array.isArray(source.units) ? [...source.units] : [];
	if (source.unitName && !rawUnits.some((unit) => unit.unitId === source.unitId || unit.name === source.unitName)) {
		rawUnits.unshift({ key: '', unitId: source.unitId ?? '', selection: source.unitId ?? `legacy:${source.unitName}`, name: source.unitName, factor: '1', price: '', barcodes: [] });
	}
	// Base unit luôn tồn tại: form mới/draft hỏng không có units → seed 1 dòng gốc
	// (factor 1) để khối Đơn vị quy đổi hiển thị và submit không bị server chối unitInvalid.
	if (rawUnits.length === 0) rawUnits.push({ key: '', unitId: '', selection: '', name: '', factor: '1', price: '', barcodes: [] });
	return {
		productId: typeof source.productId === 'string' ? source.productId : '',
		sku: typeof source.sku === 'string' ? source.sku : '',
		barcodes: readVariantBarcodes(source),
		attributes: source.attributes && typeof source.attributes === 'object' ? { ...source.attributes } : {},
		displayName: typeof source.displayName === 'string' ? source.displayName : '',
		notes: typeof source.notes === 'string' ? source.notes : '',
		price: typeof source.price === 'string' ? source.price : '',
		costPrice: typeof source.costPrice === 'string' ? source.costPrice : '',
		weight: typeof source.weight === 'string' ? source.weight : '',
		trackLot: source.trackLot === true,
		trackExpiry: source.trackExpiry === true,
		trackSerial: source.trackSerial === true,
		units: rawUnits.map((unit, index) =>
			createVariantUnit({
				unitId: typeof unit?.unitId === 'string' ? unit.unitId : '',
				selection: typeof unit?.selection === 'string' ? unit.selection : undefined,
				name: typeof unit?.name === 'string' ? unit.name : '',
				factor: index === 0 ? '1' : String(unit?.factor ?? '2'),
				price: typeof unit?.price === 'string' ? unit.price : unit?.price == null ? '' : String(unit.price),
				barcodes: readVariantBarcodes(unit)
			})
		),
		lowStockThreshold: typeof source.lowStockThreshold === 'string' ? source.lowStockThreshold : '',
		imageUrl: typeof source.imageUrl === 'string' ? source.imageUrl : '',
		status: typeof source.status === 'string' ? source.status : 'active'
	};
}

export function validateAndBuildVariantSubmit(form: VariantFormData): VariantSubmitResult {
	const issues: VariantValidationIssue[] = [];
	const barcodes = normalizeBarcodes(form.barcodes);
	const units = form.units.map((unit) => ({
		...unit,
		name: unit.name.trim(),
		unitId: unit.unitId.trim(),
		barcodes: normalizeBarcodes(unit.barcodes)
	}));
	const identities = new Set<string>();
	const unitNames = new Set<string>();
	const barcodeOwners = new Map<string, string>();

	for (const barcode of barcodes) barcodeOwners.set(barcode, 'base');

	units.forEach((unit, index) => {
		if (!unit.name) {
			issues.push({ unitKey: unit.key, message: 'unitNameRequired' });
			return;
		}
		const factor = Number(unit.factor);
		if (index === 0 ? factor !== 1 : !Number.isInteger(factor) || factor <= 1) {
			issues.push({ unitKey: unit.key, message: index === 0 ? 'baseFactorMustBeOne' : 'unitFactorMustBeGreaterThanOne' });
		}
		const identity = getUnitIdentity(unit);
		const normalizedName = normalizeUnitName(unit.name);
		if (identities.has(identity) || unitNames.has(normalizedName)) {
			issues.push({ unitKey: unit.key, message: index === 0 ? 'baseUnitDuplicate' : 'unitDuplicate' });
		}
		identities.add(identity);
		unitNames.add(normalizedName);
		for (const barcode of unit.barcodes) {
			const owner = barcodeOwners.get(barcode);
			if (owner) {
				issues.push({ unitKey: unit.key, barcode, message: owner === 'base' ? 'barcodeDuplicateBase' : 'barcodeDuplicateUnit' });
			} else {
				barcodeOwners.set(barcode, unit.key);
			}
		}
	});

	const sortedUnits = units.slice(1).sort((a, b) => {
		const factorDelta = Number(a.factor) - Number(b.factor);
		return factorDelta || a.key.localeCompare(b.key);
	});
	return {
		ok: issues.length === 0,
		issues,
		data: {
			barcodes,
			...(units[0]?.unitId ? { unitId: units[0].unitId } : {}),
			unitName: units[0]?.name ?? '',
			notes: form.notes.trim(),
			units: sortedUnits.map((unit) => ({
				...(unit.unitId ? { unitId: unit.unitId } : {}),
				name: unit.name,
				factor: Number(unit.factor),
				price: unit.price.trim() ? Number(unit.price) : null,
				barcodes: unit.barcodes
			}))
		}
	};
}
