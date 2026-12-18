import { describe, expect, it } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import SupplierDetailPanel from './SupplierDetailPanel.svelte';
import type { SupplierDetailLabels } from './supplier-detail-panel';

const text = { vi: 'Test', en: 'Test' };
const socialFields = { zalo: text, telegram: text, discord: text, facebook: text, instagram: text, website: text };
const labels: SupplierDetailLabels = {
	name: text, contact: text, images: text, phones: text, emails: text, addresses: text, social: text, note: text,
	status: text, statusActive: text, statusInactive: text, nameTaken: text, nameRequired: text, nameChecking: text,
	nameAvailable: text, phonePlaceholder: text, emailPlaceholder: text, addressLabelPlaceholder: text, addressPlaceholder: text,
	callAction: text, emailAction: text, mapAction: text, passiveHint: text, removePhone: text, removeEmail: text, removeAddress: text,
	dupPhone: text, dupEmail: text, addPhone: text, addEmail: text, addAddress: text, socialOpen: text, socialEdit: text,
	socialRemove: text, socialDuplicate: text, socialInvalidTag: text, invalidPhone: text, invalidEmail: text, invalidAddress: text,
	notePlaceholder: text, passiveCreatedAt: text, passiveUpdatedAt: text, breadcrumbHome: 'Home', breadcrumbName: null,
	socialFields, socialPlaceholders: socialFields
};

describe('SupplierDetailPanel browser', () => {
	it('mounts and unmounts compact fields', async () => {
		const target = document.createElement('div');
		document.body.appendChild(target);
		const app = mount(SupplierDetailPanel, {
			target,
			props: {
				value: { name: '', contactPerson: '', address: '', phones: [''], emails: [''], addresses: [], zalo: [], telegram: [], discord: [], facebook: [], instagram: [], website: [], images: [], imageFulls: [], avatarUrl: '', note: '', status: 'active' },
				addressBreakdowns: [], newAddressBreakdowns: [], labels, mode: 'compact'
			}
		});
		flushSync();
		expect(target.querySelector('[data-test="quick-create-name"]')).toBeTruthy();
		await unmount(app);
		target.remove();
	});
});
