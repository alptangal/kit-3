<script lang="ts">
	import { Button } from '$components/element';
	import { ImageUpload, Input, Label, Select, Textarea, TextField } from '$components/form';
	import { Checkbox } from '$components/form/checkbox';
	import type { ProductDetailPanelProps } from './product-detail-panel';
	import { addProductAttribute, removeProductAttribute, renameProductAttribute, setProductAttributeValues } from './product-detail-panel';

	let {
		value = $bindable(),
		labels,
		lang,
		categoryOptions = [],
		brandOptions = [],
		statusOptions = [],
		errors = {},
		disabled = false,
		fullscreen = false,
		onCategoryLoad,
		onBrandLoad,
		onCategoryCreate,
		onBrandCreate,
		onCategoryDetail,
		onBrandDetail,
		onFullscreenCrumbTap
	}: ProductDetailPanelProps = $props();

	function renameAttribute(oldName: string, values: string[], newName: string) {
		value.variantAttributes = renameProductAttribute(value.variantAttributes, oldName, values, newName);
	}

	function setAttributeValues(name: string, raw: string) {
		value.variantAttributes = setProductAttributeValues(value.variantAttributes, name, raw);
	}

	function removeAttribute(name: string) {
		value.variantAttributes = removeProductAttribute(value.variantAttributes, name);
	}

	function addAttribute() {
		value.variantAttributes = addProductAttribute(value.variantAttributes);
	}
</script>

<TextField name="product-name" required>
	<Label>{labels.name[lang]}</Label>
	<Input
		bind:value={value.name}
		{disabled}
		placeholder={lang === 'vi' ? 'Nhập tên sản phẩm' : 'Enter product name'}
	/>
	{#if errors.name}<span class="field-error" role="alert">{errors.name}</span>{/if}
</TextField>

<TextField name="product-description">
	<Label>{labels.description[lang]}</Label>
	<Textarea
		bind:value={value.description}
		{disabled}
		rows={3}
		placeholder={{ vi: 'Nhập mô tả sản phẩm…', en: 'Enter product description…' }}
	/>
</TextField>

<div class="grid-2">
	<TextField name="product-category">
		<Label>{labels.category[lang]}</Label>
		<Select
			class="modal-filter-select"
			{disabled}
			bind:value={value.categoryId}
			options={categoryOptions}
			searchable clearable placeholder="—" name="product-category"
			{fullscreen}
			fullscreenCrumbs={labels.fullscreenCrumbs}
			fullscreenCrumbTap={onFullscreenCrumbTap}
			remoteSearch loadOptions={onCategoryLoad}
			allowCreate createOptionLabel={labels.createOption[lang]}
			onOptionCreate={onCategoryCreate}
			onTriggerDetail={onCategoryDetail}
			data-test="products-modal-category"
		/>
	</TextField>
	<TextField name="product-brand">
		<Label>{labels.brand[lang]}</Label>
		<Select
			class="modal-filter-select"
			{disabled}
			bind:value={value.brandId}
			options={brandOptions}
			searchable clearable placeholder="—" name="product-brand"
			{fullscreen}
			fullscreenCrumbs={labels.fullscreenCrumbs}
			fullscreenCrumbTap={onFullscreenCrumbTap}
			remoteSearch loadOptions={onBrandLoad}
			allowCreate createOptionLabel={labels.createOption[lang]}
			onOptionCreate={onBrandCreate}
			onTriggerDetail={onBrandDetail}
			data-test="products-modal-brand"
		/>
	</TextField>
</div>

<div class="grid-2">
	<TextField name="product-image" class="product-image-field">
		<ImageUpload bind:value={value.imageUrl} label={labels.image[lang]} {disabled} />
	</TextField>
	<TextField name="product-status">
		<Label>{labels.status[lang]}</Label>
		<Select bind:value={value.status} options={statusOptions} clearable={false} name="product-status" {disabled} />
	</TextField>
</div>

<div class="variant-block">
	<div class="variant-toggle">
		<Checkbox bind:checked={value.hasVariants} {disabled}>{labels.hasVariants[lang]}</Checkbox>
	</div>
	{#if value.hasVariants}
		<div class="variant-rows">
			{#each Object.entries(value.variantAttributes) as [attrName, values] (attrName)}
				<div class="variant-row">
					<Input
						{disabled}
						class="attr-input" placeholder={labels.attributeName[lang]} value={attrName}
						events={[{ events: { input(event) {
							const newName = ((event as Event | undefined)?.target as HTMLInputElement | null)?.value ?? '';
							renameAttribute(attrName, values, newName);
						} } }]}
					/>
					<Input
						{disabled}
						class="attr-input" placeholder={labels.attributeValues[lang]} value={values.join(', ')}
						events={[{ events: { input(event) {
							const raw = ((event as Event | undefined)?.target as HTMLInputElement | null)?.value ?? '';
							setAttributeValues(attrName, raw);
						} } }]}
					/>
					<Button variant="ghost" size="sm" color="error" onClick={() => removeAttribute(attrName)} {disabled} aria-label="Remove attribute">✕</Button>
				</div>
			{/each}
			<Button variant="outline" size="sm" onClick={addAttribute} {disabled}>{labels.addAttribute[lang]}</Button>
			{#if errors.variantAttributes}<span class="field-error" role="alert">{errors.variantAttributes}</span>{/if}
		</div>
	{/if}
</div>

<style lang="scss">
	.grid-2 {
		display: grid;
		gap: 1rem;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		@media (max-width: 640px) { grid-template-columns: 1fr; }
	}
	.field-error { display: block; font-size: 0.75rem; color: var(--danger, #ef4444); margin-top: 0.25rem; }
	:global(.modal-filter-select) { width: 100%; }
	:global(.modal-filter-select .select-trigger) {
		width: 100%; border-radius: 0.5rem; border: 1px solid var(--default-300);
		background: var(--background); font: inherit;
	}
	.variant-row :global(.input-root) { flex: 1; min-width: 0; }
	.variant-block {
		border: 1px solid var(--default-300); border-radius: 0.75rem; padding: 0.875rem;
		display: flex; flex-direction: column; gap: 0.75rem;
	}
	.variant-rows { display: flex; flex-direction: column; gap: 0.5rem; align-items: flex-start; }
	.variant-row { display: flex; gap: 0.5rem; align-items: center; width: 100%; }
</style>
