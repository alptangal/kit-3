<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { SelectOption } from '$components/form/select/_interface';
	import type {
		VariantFormData,
		VariantSubmitResult,
		VariantUnitOption,
		VariantValidationIssue
	} from './variant-form';

	export interface BarcodeConflict {
		code: string;
		unitKey?: string;
		message: string;
		owner?: { kind: 'variant' | 'unit' | 'product'; id: string; label?: string };
	}

	export interface VariantDetailPanelProps {
		value: VariantFormData;
		errors: Record<string, string>;
		isMobile: boolean;
		lang: 'vi' | 'en';
		productOptions: SelectOption[];
		productKeyword: string;
		profitPercent: number | null;
		latestPriceHint?: { label: string; title?: string; visible: boolean };
		onApplyLatestPrice?: () => void;
		statusOptions: SelectOption[];
		unitOptions?: VariantUnitOption[];
		productCrumbs?: Array<{ label: string; kind: 'crumb' | 'current' }>;
		onProductCrumbTap?: (index: number) => void;
		loadProductOptions: (query?: string) => Promise<SelectOption[]>;
		onProductCreate: (value: string) => void;
		onProductDetail: () => void;
		validateBarcodes?: (result: VariantSubmitResult) => Promise<BarcodeConflict[] | void> | BarcodeConflict[] | void;
		/** Khoá toàn bộ input khi page đang submit (đồng bộ chuẩn ProductDetailPanel). */
		disabled?: boolean;
		image?: Snippet;
		/** Callback persist đơn vị mới khi allowCreate — server tạo unit, trả về option thật (value = _id). */
		onUnitCreate?: (name: string) => Promise<{ value: string; unitId?: string; name: string } | null>;
	}
</script>

<script lang="ts">
	import { Badge, Button, Icon } from '$components/element';
	import { Checkbox, Label } from '$components/form';
	import Textarea from '$components/form/textarea/Main.svelte';
	import Input from '$components/form/input/Main.svelte';
	import Select from '$components/form/select/Main.svelte';
	import TextField from '$components/form/textField/Main.svelte';
	import {
		createVariantUnit,
		getVariantUnitOptions,
		unitMatchesOption,
		validateAndBuildVariantSubmit
	} from './variant-form';

	let {
		value = $bindable(),
		errors = $bindable({}),
		isMobile,
		lang,
		productOptions,
		productKeyword = $bindable(''),
		profitPercent,
		latestPriceHint,
		onApplyLatestPrice,
		statusOptions,
		unitOptions = [],
		productCrumbs = [],
		onProductCrumbTap,
		loadProductOptions,
		onProductCreate,
		onProductDetail,
		validateBarcodes,
		disabled = false,
		image
	}: VariantDetailPanelProps = $props();

	let validationIssues = $state<VariantValidationIssue[]>([]);
	let barcodeConflicts = $state<BarcodeConflict[]>([]);

	const text = $derived(
		lang === 'vi'
			? {
					product: 'Sản phẩm', productPlaceholder: 'Tất cả sản phẩm', createProduct: 'Tạo mới',
					sku: 'Mã SKU', skuPlaceholder: 'Nhập SKU', barcode: 'Mã vạch / QR', barcodePlaceholder: 'Nhập mã rồi Enter',
					displayName: 'Tên hiển thị', displayNamePlaceholder: 'Nhập tên hiển thị', notes: 'Ghi chú', notesPlaceholder: 'Ghi chú nội bộ về biến thể (tùy chọn)', price: 'Giá bán', costPrice: 'Giá vốn',
					createUnit: 'Tạo đơn vị mới',
					weight: 'Trọng lượng (g)', attributes: 'Thuộc tính', addAttribute: 'Thêm thuộc tính', attributeName: 'Tên thuộc tính (vd: Size)',
					attributeValue: 'Giá trị (vd: M)', inventory: 'Nâng cao', trackLot: 'Theo dõi lô', trackExpiry: 'Theo dõi hạn dùng',
					trackSerial: 'Theo dõi serial/IMEI', lowStock: 'Ngưỡng tồn kho thấp', status: 'Trạng thái', units: 'Đơn vị quy đổi',
					unitsDescription: 'Dòng đầu là đơn vị gốc (hệ số 1, khoá cố định). Hệ số = số đơn vị gốc trong 1 đơn vị này (vd: Lốc = 6).',
					baseUnitLabel: 'Đơn vị gốc',
					addUnit: 'Thêm đơn vị', unitName: 'Tên đơn vị (vd: Lốc)', factor: 'Hệ số', unitPrice: 'Giá bán', unitBarcodes: 'Mã vạch / QR của đơn vị',
					unitNameRequired: 'Chọn hoặc nhập đơn vị tính', baseFactorMustBeOne: 'Đơn vị gốc phải có hệ số 1',
					unitFactorMustBeGreaterThanOne: 'Hệ số phải là số nguyên lớn hơn 1', unitDuplicate: 'Đơn vị này đã được chọn ở dòng khác',
					baseUnitDuplicate: 'Không được trùng đơn vị gốc', barcodeDuplicateBase: 'Mã đã thuộc biến thể cơ sở', barcodeDuplicateUnit: 'Mã đã thuộc đơn vị khác',
					removeAttribute: 'Xoá thuộc tính', removeUnit: 'Xoá đơn vị', profit: 'Lợi nhuận'
				}
			: {
					product: 'Product', productPlaceholder: 'All Products', createProduct: 'Create new',
					sku: 'SKU', skuPlaceholder: 'Enter SKU', barcode: 'Barcode / QR', barcodePlaceholder: 'Enter a code and press Enter',
					displayName: 'Display Name', displayNamePlaceholder: 'Enter display name', notes: 'Notes', notesPlaceholder: 'Internal notes about this variant (optional)', price: 'Price', costPrice: 'Cost Price',
					createUnit: 'Create new unit',
					weight: 'Weight (g)', attributes: 'Attributes', addAttribute: 'Add Attribute', attributeName: 'Attribute (e.g., Size)',
					attributeValue: 'Value (e.g., M)', inventory: 'Advanced', trackLot: 'Track Lots', trackExpiry: 'Track Expiry',
					trackSerial: 'Track Serial/IMEI', lowStock: 'Low Stock Threshold', status: 'Status', units: 'Unit conversions',
					unitsDescription: 'First row is the base unit (factor 1, locked). Factor = base units per this unit (e.g. Pack = 6).',
					baseUnitLabel: 'Base unit',
					addUnit: 'Add unit', unitName: 'Unit name (e.g. Pack)', factor: 'Factor', unitPrice: 'Price', unitBarcodes: 'Unit barcodes / QR',
					unitNameRequired: 'Select or enter a unit', baseFactorMustBeOne: 'The base unit must have factor 1',
					unitFactorMustBeGreaterThanOne: 'Factor must be an integer greater than 1', unitDuplicate: 'This unit is already selected in another row',
					baseUnitDuplicate: 'This cannot duplicate the base unit', barcodeDuplicateBase: 'This code belongs to the base variant', barcodeDuplicateUnit: 'This code belongs to another unit',
					removeAttribute: 'Remove attribute', removeUnit: 'Remove unit', profit: 'Profit'
				}
	);

	const createdUnitOptions = $state<VariantUnitOption[]>([]);

	// Callback persist unit mới (được truyền từ page variants/suppliers)
	let onUnitCreate: ((name: string) => Promise<{ value: string; unitId?: string; name: string } | null>) | undefined;

	const allUnitOptions = $derived.by(() => {
		const options = [...unitOptions, ...createdUnitOptions];
		for (const unit of value.units) {
			if (!unit.name.trim()) continue;
			const matchingOption = options.find((option) => unitMatchesOption(unit, option));
			if (matchingOption) continue;
			options.push({ value: unit.selection || `legacy:${unit.name}`, label: unit.name, unitId: unit.unitId || undefined, name: unit.name });
		}
		return options;
	});

	async function createUnitOption(unitKey: string, name: string) {
		const trimmed = name.trim();
		if (!trimmed) return;
		// Tạo option tạm trước khi server trả về
		const tempValue = `new:${trimmed}`;
		const tempOption: VariantUnitOption = { value: tempValue, label: trimmed, name: trimmed };
		createdUnitOptions.push(tempOption);
		// Gán ngay cho row đang thao tác (bind:value của Select sẽ là tempValue)
		const unit = value.units.find((u) => u.key === unitKey);
		if (unit) {
			unit.selection = tempValue;
			unit.unitId = '';
			unit.name = trimmed;
			clearUnitIssue(unitKey);
		}
		// Persist lên server nếu có callback
		if (onUnitCreate) {
			const result = await onUnitCreate(trimmed);
			if (result) {
				// Thay option tạm bằng option thật từ server (value = unit._id)
				const idx = createdUnitOptions.findIndex((o) => o.value === tempValue);
				if (idx >= 0) {
					createdUnitOptions[idx] = { value: result.value, label: result.name, name: result.name, unitId: result.unitId };
				}
				// Cập nhật unit selection sang giá trị thật
				if (unit) {
					unit.selection = result.value;
					unit.unitId = result.unitId ?? '';
					unit.name = result.name;
					clearUnitIssue(unitKey);
				}
			}
			// Nếu persist thất bại (result = null), giữ option tạm — user có thể thử lại
		}
	}

	function issueText(issue: VariantValidationIssue | BarcodeConflict) {
		if (issue.message in text) return text[issue.message as keyof typeof text] as string;
		return issue.message;
	}

	function unitErrors(key: string) {
		return [...validationIssues.filter((issue) => issue.unitKey === key), ...barcodeConflicts.filter((issue) => issue.unitKey === key)];
	}

	function clearUnitIssue(key: string) {
		validationIssues = validationIssues.filter((issue) => issue.unitKey !== key);
		barcodeConflicts = barcodeConflicts.filter((issue) => issue.unitKey !== key);
	}

	async function barcodeExists(code: string, unitKey?: string, previousCode?: string) {
		if (code === previousCode) return true;
		const current = validateAndBuildVariantSubmit(value);
		const duplicate = current.issues.find((issue) => issue.barcode === code);
		barcodeConflicts = barcodeConflicts.filter((issue) => issue.code !== code);
		if (duplicate) return lang === 'vi' ? 'Mã này đã được dùng trong form' : 'This code is already used in this form';
		if (!validateBarcodes) return true;
		const unit = unitKey ? value.units.find((item) => item.key === unitKey) : undefined;
		const probe = { ...current, data: { ...current.data, barcodes: unitKey ? [] : [code], units: unit ? current.data.units.filter((candidate) => (candidate.unitId || candidate.name) === (unit.unitId || unit.name)) : [] } };
		const conflicts = await validateBarcodes(probe);
		if (conflicts?.length) { barcodeConflicts = [...barcodeConflicts.filter((issue) => issue.code !== code), ...conflicts]; return conflicts[0].message; }
		return true;
	}

	function chooseUnit(key: string, selected: string | string[]) {
		if (Array.isArray(selected)) return;
		const unit = value.units.find((item) => item.key === key);
		const option = allUnitOptions.find((item) => item.value === selected);
		if (!unit || !option) return;
		unit.selection = option.value;
		unit.unitId = option.unitId ?? '';
		unit.name = option.name ?? option.label;
		clearUnitIssue(key);
	}

	function addUnit() {
		value.units = [...value.units, createVariantUnit()];
	}

	// Extended units (bỏ base index 0) phải hợp lệ trước khi cho thêm unit mới:
	// có tên/unitId, factor nguyên ≥ 2.
	const extendedInvalid = $derived(
		value.units.slice(1).some((u) => (!u.name?.trim() && !u.unitId) || !Number.isInteger(Number(u.factor)) || Number(u.factor) < 2)
	);

	function removeUnit(key: string) {
		value.units = value.units.filter((unit) => unit.key !== key);
		clearUnitIssue(key);
	}

	function addAttribute() {
		// Key mới = max số thứ tự hiện có + 1 (không dùng length+1) để không ghi đè
		// key cũ khi user xoá attr giữa danh sách rồi thêm lại.
		const nextIndex =
			Object.keys(value.attributes).reduce((max, key) => {
				const match = /^attr(\d+)$/.exec(key);
				return match ? Math.max(max, Number(match[1])) : max;
			}, 0) + 1;
		value.attributes = { ...value.attributes, [`attr${nextIndex}`]: '' };
	}

	export async function validate(): Promise<VariantSubmitResult> {
		const result = validateAndBuildVariantSubmit(value);
		validationIssues = result.issues;
		barcodeConflicts = [];
		if (result.ok && validateBarcodes) {
			const conflicts = await validateBarcodes(result);
			if (conflicts?.length) {
				barcodeConflicts = conflicts;
				result.ok = false;
				result.issues = [
					...result.issues,
					...conflicts.map((conflict) => ({
						unitKey: conflict.unitKey,
						barcode: conflict.code,
						message: conflict.message
					}))
				];
			}
		}
		return result;
	}
</script>

<TextField name="variant-product" required>
	<Label>{text.product}</Label>
	<Select
		class="modal-select" bind:value={value.productId} options={productOptions} remoteSearch loadOptions={loadProductOptions}
		searchable clearable placeholder={text.productPlaceholder} fullscreen={isMobile} fullscreenCrumbs={productCrumbs}
		fullscreenCrumbTap={onProductCrumbTap} allowCreate createOptionLabel={text.createProduct}
		onSearch={(query) => (productKeyword = query)} onOptionCreate={onProductCreate} onTriggerDetail={onProductDetail}
		{disabled}
	/>
	{#if errors.productId}<span class="field-error" role="alert">{errors.productId}</span>{/if}
</TextField>

<div class="grid-2">
	<TextField name="variant-sku" required>
		<Label>{text.sku}</Label>
		<Input bind:value={value.sku} placeholder={text.skuPlaceholder} {disabled} />
		{#if errors.sku}<span class="field-error" role="alert">{errors.sku}</span>{/if}
	</TextField>
	<TextField name="variant-barcode">
		<Label>{text.barcode}</Label>
		<Input type="barcode" bind:codes={value.barcodes} validateCode={(code, previous) => barcodeExists(code, undefined, previous)} placeholder={text.barcodePlaceholder} cameraOn importOn updateOn deleteOn selectDeleteOn selectAllOn selectAllButtonOn {disabled} />
		{#each barcodeConflicts.filter((issue) => !issue.unitKey) as issue (issue.code)}<span class="field-error" role="alert">{issue.code}: {issueText(issue)}</span>{/each}
	</TextField>
</div>
<TextField name="variant-display-name" required>
	<Label>{text.displayName}</Label>
	<Input bind:value={value.displayName} placeholder={text.displayNamePlaceholder} {disabled} />
	{#if errors.displayName}<span class="field-error" role="alert">{errors.displayName}</span>{/if}
</TextField>

<div class="units-block">
	<div class="units-head"><span class="modal-field-label">{text.units}</span></div>
	{#if value.units.length > 0}
		<div class="units-rows">
			<!-- Base unit (index 0): single Select row — factor cố định 1, giá bán là field riêng của form -->
			<div class="unit-card base-unit-card" data-test="variant-unit-0" data-unit-key={value.units[0]?.key}>
				<div class="units-row base-unit-row">
					<Select
						class="unit-select" bind:value={value.units[0].selection} options={getVariantUnitOptions(value.units[0], value.units, allUnitOptions)}
						placeholder={text.unitName} searchable clearable={false} allowCreate createOptionLabel={text.createUnit} onOptionCreate={(val, label) => createUnitOption(value.units[0].key, label)} {disabled} onValueChange={(selected) => chooseUnit(value.units[0].key, selected)}
					/>
				</div>
				{#each unitErrors(value.units[0].key) as issue, issueIndex (`${issue.message}-${'barcode' in issue ? issue.barcode : 'code' in issue ? issue.code : ''}-${issueIndex}`)}<span class="field-error" role="alert">{'barcode' in issue && issue.barcode ? `${issue.barcode}: ` : 'code' in issue && issue.code ? `${issue.code}: ` : ''}{issueText(issue)}</span>{/each}
			</div>

			<!-- Extended units group: field-row pattern — Badge STT (bắt đầu từ 1), nút xoá, equation 2 nửa cân bằng + barcode -->
			{#if value.units.length > 1}
				<div class="units-extended-group">
					{#each value.units.slice(1) as unit, idx (unit.key)}
						<div class="unit-card unit-field-row" data-unit-key={unit.key}>
							<Badge class="field-row-stt" label={String(idx + 1)} size="xs" variant="solid" color="primary" data-test={`variant-unit-stt-${idx + 1}`} />
							<div class="unit-equation">
								<div class="unit-eq-side unit-eq-left">
									<span class="unit-leading-one">1</span>
									<Select
										class="unit-select" bind:value={unit.selection} options={getVariantUnitOptions(unit, value.units, allUnitOptions)}
										placeholder={text.unitName} searchable clearable={false} allowCreate createOptionLabel={text.createUnit} onOptionCreate={(val, label) => createUnitOption(unit.key, label)} {disabled} onValueChange={(selected) => chooseUnit(unit.key, selected)}
									/>
								</div>
								<span class="unit-equals">=</span>
								<div class="unit-eq-side unit-eq-right">
									<Input class="unit-factor-input" type="number" bind:value={unit.factor} minNumber={2} placeholder={text.factor} {disabled} />
									<span class="unit-base-name">{value.units[0]?.name || ''}</span>
								</div>
							</div>
							<Button variant="ghost" size="sm" color="error" class="field-row-remove" aria-label={text.removeUnit} onclick={() => removeUnit(unit.key)} disabled={disabled}><Icon icon="lucide:x" /></Button>
							<div class="unit-barcode-row">
								<Label class="unit-barcode-label">{text.unitBarcodes}</Label>
								<Input
									type="barcode"
									bind:codes={unit.barcodes}
									validateCode={(code, previous) => barcodeExists(code, unit.key, previous)}
									placeholder={text.barcodePlaceholder}
									cameraOn
									importOn
									updateOn
									deleteOn
									selectDeleteOn
									selectAllOn
									selectAllButtonOn
									{disabled}
								/>
							</div>
						</div>
						{#each unitErrors(unit.key) as issue, issueIndex (`${issue.message}-${'barcode' in issue ? issue.barcode : 'code' in issue ? issue.code : ''}-${issueIndex}`)}<span class="field-error" role="alert">{'barcode' in issue && issue.barcode ? `${issue.barcode}: ` : 'code' in issue && issue.code ? `${issue.code}: ` : ''}{issueText(issue)}</span>{/each}
					{/each}
					<!-- Add-unit: full-width, nằm TRONG group extended -->
					<Button class="unit-add-button" variant="outline" size="sm" onClick={addUnit} disabled={extendedInvalid || disabled} data-test="variant-add-unit">{text.addUnit}</Button>
				</div>
			{/if}
		</div>
	{/if}
	<p class="units-note">{text.unitsDescription}</p>
</div>

<div class="grid-2">
	<TextField name="variant-price" required>
		<Label>{text.price}</Label>
		<Input type="number" bind:value={value.price} {disabled} />
		{#if errors.price}<span class="field-error" role="alert">{errors.price}</span>{/if}
		{#if latestPriceHint?.visible}
			<button type="button" class="price-hint" data-test="variant-price-hint" title={latestPriceHint.title} onclick={onApplyLatestPrice}>{latestPriceHint.label}</button>
		{/if}
	</TextField>
	<TextField name="variant-cost">
		<Label>{text.costPrice}</Label>
		<Input type="number" bind:value={value.costPrice} {disabled} />
		{#if profitPercent !== null}<span class="profit-badge" class:profit-badge--neg={profitPercent < 0} data-test="variant-profit-percent">{text.profit}: {profitPercent > 0 ? '+' : ''}{profitPercent}%</span>{/if}
	</TextField>
</div>

<div class="grid-2">
	<TextField name="variant-weight"><Label>{text.weight}</Label><Input type="number" bind:value={value.weight} {disabled} /></TextField>
	<div>{@render image?.()}</div>
</div>

<fieldset class="attr-fieldset">
	<legend class="modal-field-label">{text.attributes}</legend>
	<div class="attr-rows">
		{#each Object.entries(value.attributes) as [attrName, attrValue] (attrName)}
			<div class="variant-row">
				<Input class="attr-input" placeholder={text.attributeName} value={attrName} {disabled} events={[{ events: { input(event) {
					const newName = ((event as Event | undefined)?.target as HTMLInputElement | null)?.value ?? '';
					if (newName !== attrName) {
						const next = { ...value.attributes };
						delete next[attrName];
						if (newName) next[newName] = attrValue;
						value.attributes = next;
					}
				} } }]} />
				<Input class="attr-input" placeholder={text.attributeValue} value={attrValue} {disabled} events={[{ events: { input(event) {
					value.attributes = { ...value.attributes, [attrName]: ((event as Event | undefined)?.target as HTMLInputElement | null)?.value ?? '' };
				} } }]} />
				<Button variant="ghost" size="sm" color="error" onClick={() => { const next = { ...value.attributes }; delete next[attrName]; value.attributes = next; }} aria-label={text.removeAttribute}><Icon icon="lucide:x" /></Button>
			</div>
		{/each}
		<Button variant="outline" size="sm" onClick={addAttribute} disabled={disabled}>{text.addAttribute}</Button>
	</div>
</fieldset>

<fieldset class="attr-fieldset">
	<legend class="modal-field-label">{text.inventory}</legend>
	<div class="grid-2">
		<div class="advanced-check"><Checkbox bind:checked={value.trackLot} {disabled}>{text.trackLot}</Checkbox></div>
		<div class="advanced-check"><Checkbox bind:checked={value.trackExpiry} {disabled}>{text.trackExpiry}</Checkbox></div>
		<div class="advanced-check"><Checkbox bind:checked={value.trackSerial} {disabled}>{text.trackSerial}</Checkbox></div>
		<TextField name="variant-low-stock"><Label>{text.lowStock}</Label><Input type="number" bind:value={value.lowStockThreshold} {disabled} /></TextField>
		<TextField name="variant-status"><Label>{text.status}</Label><Select bind:value={value.status} options={statusOptions} clearable={false} name="variant-status" {disabled} /></TextField>
	</div>
</fieldset>

<TextField name="variant-notes">
	<Label>{text.notes}</Label>
	<Textarea bind:value={value.notes} placeholder={text.notesPlaceholder} rows={2} {disabled} />
</TextField>

<style lang="scss">
	.grid-2 { display: grid; gap: 1rem; grid-template-columns: repeat(2, minmax(0, 1fr)); @media (max-width: 640px) { grid-template-columns: 1fr; } }
	.modal-field-label { display: block; font-size: 0.875rem; font-weight: 500; color: var(--foreground); margin-bottom: 0.5rem; }
	.field-error { display: block; font-size: 0.75rem; color: var(--danger, #ef4444); margin-top: 0.25rem; }
	.profit-badge { display: inline-block; font-size: 0.75rem; font-weight: 600; color: var(--success, #16a34a); margin-top: 0.25rem; &--neg { color: var(--danger, #ef4444); } }
	.price-hint { display: inline-block; font-size: 0.75rem; color: var(--primary); background: none; border: none; padding: 0; margin-top: 0.25rem; cursor: pointer; text-decoration: underline; text-decoration-style: dotted; &:hover { text-decoration-style: solid; } }
	.units-block { display: flex; flex-direction: column; gap: 0.5rem; margin-top: 0.5rem; }
	.units-head { display: flex; justify-content: space-between; align-items: center; }
	.units-rows { display: flex; flex-direction: column; gap: 0.4rem; }
	.unit-card { display: flex; flex-direction: column; gap: 0.4rem; }
	.units-row { display: flex; align-items: center; gap: 0.4rem; }
	.units-row :global(.select-root), .units-row :global(.input-root) { flex: 1; min-width: 0; }
	.units-note { font-size: 0.72rem; color: var(--muted-foreground, #6b7280); margin: 0; }
	.variant-row :global(.input-root) { flex: 1; min-width: 0; }
	.attr-fieldset { border: 1px solid var(--default-300); border-radius: 0.75rem; padding: 0.75rem; display: flex; flex-direction: column; gap: 0.5rem; }
	.attr-rows { display: flex; flex-direction: column; gap: 0.5rem; align-items: flex-start; }
	.variant-row { display: flex; gap: 0.5rem; width: 100%; align-items: center; }
	.advanced-check { display: flex; align-items: center; padding-top: 1.75rem; }
	@media (max-width: 640px) {
		.units-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; }
		.units-row :global(.select-root.unit-select) { grid-column: 1 / -1; width: 100%; }
	}

	/* New unit row styles for extended units */
	.base-unit-row {
		gap: 0.5rem;
	}

	/* Extended units group: viền dashed bao quanh, nút add-unit full-width bên trong */
	.units-extended-group {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		border: 1px dashed var(--default-300);
		border-radius: 0.75rem;
		padding: 0.6rem;
		background: var(--surface-1, transparent);
	}

	/* Extended unit = field-row (pattern SupplierDetailPanel): Badge STT + nút xoá nổi trên viền */
	.unit-field-row {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		border: 1px solid var(--default-300);
		border-radius: 0.75rem;
		padding: 1rem 0.75rem 0.625rem;
		background: var(--surface-2, transparent);
	}

	.unit-field-row :global(.field-row-stt) {
		position: absolute;
		top: 0;
		left: 0.6rem;
		transform: translate(-50%, -50%);
		min-height: 1.15rem;
		padding-inline: 0.35rem;
		font-size: 0.65rem;
		border-radius: 9999px;
		box-shadow: 0 0 0 2px var(--background);
	}

	:global(.unit-add-button.button-root) {
		width: 100%;
	}

	/* Equation: chia 2 nửa cân bằng quanh dấu "=" */
	.unit-eq-side {
		flex: 1 1 0;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}

	.unit-eq-side :global(.select-root),
	.unit-eq-side :global(.input-root) {
		flex: 1;
		min-width: 0;
	}

	/* field-row-remove = Button ghost error (icon X do) - chi ep geometry hinh tron nho + nen dac mask vien card */
	:global(.field-row-remove.button-root) {
		position: absolute !important;
		top: 0 !important;
		right: 0.6rem !important;
		transform: translate(50%, -50%) !important;
		width: 1.15rem !important;
		height: 1.15rem !important;
		min-height: 1.15rem !important;
		max-height: 1.15rem !important;
		min-width: 1.15rem !important;
		padding: 0 !important;
		border-radius: 9999px !important;
		background: var(--background) !important;
		font-size: 0.7rem !important;
		line-height: 1 !important;
		overflow: visible !important;
		box-shadow: 0 0 0 2px var(--background);
	}

	:global(.field-row-remove.button-root):hover {
		background: color-mix(in srgb, var(--error, #ef4444) 10%, transparent) !important;
	}

	@media (pointer: coarse) {
		:global(.field-row-remove.button-root) {
			width: 1.75rem !important;
			height: 1.75rem !important;
			min-height: 1.75rem !important;
			max-height: 1.75rem !important;
			min-width: 1.75rem !important;
			font-size: 0.8rem !important;
		}

		:global(.field-row-remove.button-root)::after {
			content: '';
			position: absolute;
			inset: -0.5rem;
		}
	}

	.unit-equation {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		flex: 1;
		min-width: 0;
		flex-wrap: nowrap; /* ép 1 hàng, không xuống dòng */
	}

	.unit-leading-one,
	.unit-equals {
		color: var(--foreground);
		font-size: 0.875rem;
		font-weight: 700;
		flex-shrink: 0; /* không co text "1" và "=" */
	}

	.unit-base-name {
		color: var(--foreground);
		font-size: 0.8125rem;
		font-weight: 600;
		background: var(--surface-2);
		border-radius: 0.375rem;
		padding: 0.125rem 0.5rem;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		min-width: 0; /* cho phép co lại khi khít chỗ */
		flex-shrink: 1;
	}

	:global(.unit-factor-input.input-root) {
		flex: 0 0 5rem !important;
		min-width: 0;
	}

	.unit-barcode-row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.25rem; /* nén khoảng cách dưới equation */
	}

	.unit-barcode-label {
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--muted-foreground, #6b7280);
		white-space: nowrap;
		flex-shrink: 0;
	}

	.unit-barcode-row :global(.input-root) {
		flex: 1;
		min-width: 0;
	}

	@media (max-width: 640px) {
		.unit-equation {
			flex-wrap: nowrap; /* vẫn ép 1 hàng mobile */
			justify-content: start;
		}

		:global(.unit-factor-input.input-root) {
			flex: 0 0 4rem !important;
			min-width: 0;
		}

		.unit-base-name {
			font-size: 0.75rem;
		}

		.unit-eq-side {
			gap: 0.25rem;
		}

		.unit-barcode-row {
			flex-direction: column;
			align-items: stretch;
			gap: 0.25rem;
			margin-top: 0.125rem;
		}

		.unit-barcode-label {
			text-align: left;
		}

		.unit-barcode-row :global(.input-root) {
			width: 100%;
		}
	}
</style>
