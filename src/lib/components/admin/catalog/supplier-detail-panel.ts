import type { TranslateContent } from '$interfaces/basic';

export type SupplierSocialField = 'zalo' | 'telegram' | 'discord' | 'facebook' | 'instagram' | 'website';

export interface SupplierAddressValue {
	label?: string;
	address: string;
	ward?: string;
	province?: string;
	district?: string;
	country?: string;
	newProvince?: string;
	newWard?: string;
}

export interface SupplierAddressBreakdown {
	province: string;
	district: string;
	ward?: string;
}

export interface SupplierNewAddressBreakdown {
	province: string;
	ward: string;
}

export interface SupplierDetailValue {
	name: string;
	contactPerson: string;
	address: string;
	phones: string[];
	emails: string[];
	addresses: SupplierAddressValue[];
	zalo: string[];
	telegram: string[];
	discord: string[];
	facebook: string[];
	instagram: string[];
	website: string[];
	images: string[];
	imageFulls: string[];
	avatarUrl: string;
	note: string;
	status: string;
}

export interface SupplierImageController {
	uploadPending: () => Promise<string[] | string | undefined>;
	seedFromImages: (urls: string[]) => void;
	seedFromImagePairs: (pairs: { thumb: string; original?: string }[]) => void;
	syncFulls: (fulls: string[]) => void;
	getUploadPairs: () => { thumb: string; original?: string }[];
	hasDeferPending: boolean;
	hasDeferWantAvatar: boolean;
}

export interface SupplierNameValidation {
	taken: boolean;
	checking: boolean;
	checked: boolean;
	touched: boolean;
	originalName: string;
}

export interface SupplierPassiveMetadata {
	createdBy?: string;
	createdAt?: string;
	updatedBy?: string;
	updatedAt?: string;
}

export interface SupplierDetailLabels {
	name: TranslateContent;
	contact: TranslateContent;
	images: TranslateContent;
	phones: TranslateContent;
	emails: TranslateContent;
	addresses: TranslateContent;
	social: TranslateContent;
	note: TranslateContent;
	status: TranslateContent;
	statusActive: TranslateContent;
	statusInactive: TranslateContent;
	nameTaken: TranslateContent;
	nameRequired: TranslateContent;
	nameChecking: TranslateContent;
	nameAvailable: TranslateContent;
	phonePlaceholder: TranslateContent;
	emailPlaceholder: TranslateContent;
	addressLabelPlaceholder: TranslateContent;
	addressPlaceholder: TranslateContent;
	callAction: TranslateContent;
	emailAction: TranslateContent;
	mapAction: TranslateContent;
	passiveHint: TranslateContent;
	removePhone: TranslateContent;
	removeEmail: TranslateContent;
	removeAddress: TranslateContent;
	dupPhone: TranslateContent;
	dupEmail: TranslateContent;
	addPhone: TranslateContent;
	addEmail: TranslateContent;
	addAddress: TranslateContent;
	socialOpen: TranslateContent;
	socialEdit: TranslateContent;
	socialRemove: TranslateContent;
	socialDuplicate: TranslateContent;
	socialInvalidTag: TranslateContent;
	invalidPhone: TranslateContent;
	invalidEmail: TranslateContent;
	invalidAddress: TranslateContent;
	notePlaceholder: TranslateContent;
	passiveCreatedAt: TranslateContent;
	passiveUpdatedAt: TranslateContent;
	breadcrumbHome: string;
	breadcrumbName: string | null;
	socialFields: Record<SupplierSocialField, TranslateContent>;
	socialPlaceholders: Record<SupplierSocialField, TranslateContent>;
}

export const PHONE_PATTERN = /^(\+?84|0)(\d{8,10})$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const SOCIAL_PATTERNS: Record<SupplierSocialField, RegExp> = {
	zalo: /^(\+?84|0)\d{8,10}$|^https?:\/\/(zalo\.me\/\S+)$/i,
	telegram: /^@[A-Za-z0-9_]{4,32}$|^https?:\/\/(t\.me\/\S+)$/i,
	discord: /^[A-Za-z0-9._]{2,32}$/,
	facebook: /^https?:\/\/(www\.)?(facebook\.com|fb\.com)\/\S+$/i,
	instagram: /^@[A-Za-z0-9._]{1,30}$|^https?:\/\/(www\.)?instagram\.com\/\S+$/i,
	website: /^https?:\/\/\S+\.\S+$/i
};

export function countSupplierDuplicates(items: string[]): Map<string, number> {
	const counts = new Map<string, number>();
	for (const item of items) {
		const key = (item ?? '').trim().toLowerCase();
		if (!key) continue;
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}
	return counts;
}

export function supplierAddressHasContent(value: SupplierDetailValue, addressBreakdowns: SupplierAddressBreakdown[], newAddressBreakdowns: SupplierNewAddressBreakdown[], index: number) {
	const item = value.addresses[index];
	const breakdown = addressBreakdowns[index];
	const newBreakdown = newAddressBreakdowns[index];
	return (item?.address ?? '').trim() !== '' || (breakdown?.province ?? '').trim() !== '' || (breakdown?.district ?? '').trim() !== '' || (breakdown?.ward ?? '').trim() !== '' || (newBreakdown?.province ?? '').trim() !== '' || (newBreakdown?.ward ?? '').trim() !== '';
}

export function supplierAddressInvalid(value: SupplierDetailValue, addressBreakdowns: SupplierAddressBreakdown[], newAddressBreakdowns: SupplierNewAddressBreakdown[], index: number) {
	return supplierAddressHasContent(value, addressBreakdowns, newAddressBreakdowns, index) && !(addressBreakdowns[index]?.province ?? '').trim() && !(newAddressBreakdowns[index]?.province ?? '').trim();
}

export function supplierAddressActionable(value: SupplierDetailValue, addressBreakdowns: SupplierAddressBreakdown[], newAddressBreakdowns: SupplierNewAddressBreakdown[], index: number) {
	const item = value.addresses[index];
	return !!item?.address.trim() && (!!(addressBreakdowns[index]?.province ?? '').trim() || !!(newAddressBreakdowns[index]?.province ?? '').trim());
}

export function supplierAddressMapsUrl(value: SupplierDetailValue, addressBreakdowns: SupplierAddressBreakdown[], newAddressBreakdowns: SupplierNewAddressBreakdown[], index: number) {
	const item = value.addresses[index];
	const breakdown = addressBreakdowns[index];
	const newBreakdown = newAddressBreakdowns[index];
	const parts = [(item?.label ?? '').trim(), (item?.address ?? '').trim(), (breakdown?.ward ?? '').trim(), (breakdown?.district ?? '').trim(), (breakdown?.province ?? '').trim() || (newBreakdown?.province ?? '').trim()].filter(Boolean);
	return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts.join(', '))}`;
}

export function supplierPhoneValid(value: SupplierDetailValue, index: number) {
	const phone = (value.phones[index] ?? '').trim();
	return !!phone && PHONE_PATTERN.test(phone) && (countSupplierDuplicates(value.phones).get(phone.toLowerCase()) ?? 0) < 2;
}

export function supplierEmailValid(value: SupplierDetailValue, index: number) {
	const email = (value.emails[index] ?? '').trim();
	return !!email && EMAIL_PATTERN.test(email) && (countSupplierDuplicates(value.emails).get(email.toLowerCase()) ?? 0) < 2;
}

export function supplierSocialEntryInvalid(field: SupplierSocialField, tag: string) {
	const item = tag.trim();
	return !item || !SOCIAL_PATTERNS[field].test(item);
}

export function supplierSocialTagHref(field: SupplierSocialField, tag: string) {
	const item = tag.trim();
	if (/^https?:\/\//i.test(item)) return item;
	if (field === 'telegram' && item.startsWith('@')) return `https://t.me/${item.slice(1)}`;
	if (field === 'instagram' && item.startsWith('@')) return `https://instagram.com/${item.slice(1)}`;
	if (field === 'zalo' && /^(\+?84|0)\d{8,10}$/.test(item)) return `https://zalo.me/${item.replace(/^\+?84/, '0')}`;
	if (field === 'facebook') return `https://facebook.com/${item.replace(/^@/, '')}`;
	if (field === 'website') return /^https?:/i.test(item) ? item : `https://${item}`;
	return '';
}

export interface SupplierDetailPanelProps {
	value: SupplierDetailValue;
	addressBreakdowns: SupplierAddressBreakdown[];
	newAddressBreakdowns: SupplierNewAddressBreakdown[];
	labels: SupplierDetailLabels;
	lang?: 'vi' | 'en';
	mode?: 'full' | 'compact';
	disabled?: boolean;
	submitAttempted?: boolean;
	nameValidation?: SupplierNameValidation;
	editMode?: boolean;
	passive?: SupplierPassiveMetadata | null;
	imageUpload?: SupplierImageController;
	onNameBlur?: () => void;
	onImagesReady?: (controller: SupplierImageController) => void;
	onBreadcrumbHomeTap?: () => void;
	onBreadcrumbNameTap?: () => void;
	formatPassiveDate?: (value: string) => string;
}
