import type { SelectOption } from '$components/form/select/_interface';
import type { SelectProps } from '$components/form/select/_interface';

export type DetailLanguage = 'vi' | 'en';
export type LocalizedText = Record<DetailLanguage, string>;

export interface ProductDetailValue {
	name: string;
	description: string;
	categoryId: string;
	brandId: string;
	hasVariants: boolean;
	variantAttributes: Record<string, string[]>;
	imageUrl: string;
	status: string;
}

export interface ProductDetailErrors {
	name?: string;
	variantAttributes?: string;
}

export interface ProductDetailLabels {
	name: LocalizedText;
	description: LocalizedText;
	category: LocalizedText;
	brand: LocalizedText;
	image: LocalizedText;
	status: LocalizedText;
	hasVariants: LocalizedText;
	attributeName: LocalizedText;
	attributeValues: LocalizedText;
	addAttribute: LocalizedText;
	createOption: LocalizedText;
	fullscreenCrumbs: NonNullable<SelectProps['fullscreenCrumbs']>;
}

export function renameProductAttribute(attributes: Record<string, string[]>, oldName: string, values: string[], newName: string) {
	if (newName === oldName) return attributes;
	const next = { ...attributes };
	delete next[oldName];
	if (newName) next[newName] = values;
	return next;
}

export function setProductAttributeValues(attributes: Record<string, string[]>, name: string, raw: string) {
	return { ...attributes, [name]: raw.split(',').map((item) => item.trim()).filter(Boolean) };
}

export function removeProductAttribute(attributes: Record<string, string[]>, name: string) {
	const next = { ...attributes };
	delete next[name];
	return next;
}

export function addProductAttribute(attributes: Record<string, string[]>) {
	return { ...attributes, [`attribute${Object.keys(attributes).length + 1}`]: [] };
}

export interface ProductDetailPanelProps {
	value: ProductDetailValue;
	labels: ProductDetailLabels;
	lang: DetailLanguage;
	categoryOptions?: SelectOption[];
	brandOptions?: SelectOption[];
	statusOptions?: SelectOption[];
	errors?: ProductDetailErrors;
	disabled?: boolean;
	fullscreen?: boolean;
	onCategoryLoad?: (query?: string) => Promise<SelectOption[]>;
	onBrandLoad?: (query?: string) => Promise<SelectOption[]>;
	onCategoryCreate?: (value: string) => void;
	onBrandCreate?: (value: string) => void;
	onCategoryDetail?: () => void;
	onBrandDetail?: () => void;
	onFullscreenCrumbTap?: (index: number) => void;
}
