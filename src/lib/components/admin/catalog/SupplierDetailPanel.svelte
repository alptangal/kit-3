<script lang="ts">
	import { flushSync } from 'svelte';
	import { Badge } from '$components/element';
	import { Icon } from '$components/element/icon';
	import { iconify } from '$assets/icons/iconify';
	import { AddressInput, Description, EmailInput, ImageUpload, Input, Label, PhoneInput, Switch, Textarea, TextField } from '$components/form';
	import type { SupplierDetailPanelProps, SupplierSocialField } from './supplier-detail-panel';
	import { countSupplierDuplicates, EMAIL_PATTERN, PHONE_PATTERN, supplierAddressActionable, supplierAddressInvalid, supplierAddressMapsUrl, supplierEmailValid, supplierPhoneValid, supplierSocialEntryInvalid, supplierSocialTagHref } from './supplier-detail-panel';

	let {
		value = $bindable(),
		addressBreakdowns = $bindable(),
		newAddressBreakdowns = $bindable(),
		labels,
		lang = 'vi',
		mode = 'full',
		disabled = false,
		submitAttempted = false,
		nameValidation,
		editMode = false,
		passive = null,
		imageUpload = $bindable(),
		onNameBlur,
		onImagesReady,
		onBreadcrumbHomeTap,
		onBreadcrumbNameTap,
		formatPassiveDate = (date: string) => date
	}: SupplierDetailPanelProps = $props();

	const SOCIAL_FIELDS: SupplierSocialField[] = ['zalo', 'telegram', 'discord', 'facebook', 'instagram', 'website'];

	let root = $state<HTMLDivElement>();
	let fieldUnlocked = $state<Record<string, boolean>>({});
	let socialDraftInputs = $state<Record<SupplierSocialField, string>>({ zalo: '', telegram: '', discord: '', facebook: '', instagram: '', website: '' });
	let socialTagErrors = $state<Record<SupplierSocialField, 'socialDuplicate' | 'socialInvalidTag' | null>>({ zalo: null, telegram: null, discord: null, facebook: null, instagram: null, website: null });
	let editingSocial = $state<{ field: SupplierSocialField; index: number; value: string } | null>(null);
	const tapTimers = new Map<string, ReturnType<typeof setTimeout>>();
	const str = (input: unknown) => (input == null ? '' : String(input));
	const phoneDupCounts = $derived(countSupplierDuplicates(value.phones));
	const emailDupCounts = $derived(countSupplierDuplicates(value.emails));
	const addressDupCounts = $derived(countSupplierDuplicates(value.addresses.map((item) => item.address ?? '')));

	const phoneValid = (index: number) => supplierPhoneValid(value, index);
	const emailValid = (index: number) => supplierEmailValid(value, index);
	const addressInvalid = (index: number) => supplierAddressInvalid(value, addressBreakdowns, newAddressBreakdowns, index);
	const addressActionable = (index: number) => supplierAddressActionable(value, addressBreakdowns, newAddressBreakdowns, index);
	const addressMapsUrl = (index: number) => supplierAddressMapsUrl(value, addressBreakdowns, newAddressBreakdowns, index);
	function openDeepAction(kind: 'phone' | 'email' | 'address', index: number) {
		root?.querySelector<HTMLAnchorElement>(`[data-action-anchor="${kind}-${index}"]`)?.click();
	}
	function handlePassiveTap(event: MouseEvent, kind: 'phone' | 'email' | 'address', index: number) {
		if (disabled) return;
		const key = `${kind}-${index}`;
		const pending = tapTimers.get(key);
		if (pending) {
			clearTimeout(pending);
			tapTimers.delete(key);
			fieldUnlocked[key] = true;
			const wrap = (event.currentTarget as HTMLElement | null)?.closest('.field-icon-wrap, .address-passive-wrap');
			setTimeout(() => (wrap?.querySelector('input, textarea') as HTMLElement | null)?.focus(), 0);
			return;
		}
		tapTimers.set(key, setTimeout(() => {
			tapTimers.delete(key);
			openDeepAction(kind, index);
		}, 300));
	}
	function focusLastFieldRow(selector: string, rowClass?: string) {
		const scope = root?.querySelector<HTMLElement>(selector);
		if (!scope) return;
		const rows = scope.querySelectorAll<HTMLElement>(rowClass ? `.${rowClass}` : '.field-row');
		rows[rows.length - 1]?.querySelector<HTMLInputElement>('input')?.focus();
	}
	function removeAddress(index: number) {
		value.addresses = value.addresses.filter((_, i) => i !== index);
		addressBreakdowns = addressBreakdowns.filter((_, i) => i !== index);
		newAddressBreakdowns = newAddressBreakdowns.filter((_, i) => i !== index);
	}
	function addSocialTag(field: SupplierSocialField) {
		const tag = socialDraftInputs[field].trim();
		if (!tag) return;
		if (supplierSocialEntryInvalid(field, tag)) { socialTagErrors[field] = 'socialInvalidTag'; return; }
		if (value[field].some((item) => item.trim().toLowerCase() === tag.toLowerCase())) { socialTagErrors[field] = 'socialDuplicate'; return; }
		socialTagErrors[field] = null;
		value[field] = [...value[field], tag];
		socialDraftInputs[field] = '';
	}
	function removeSocialTag(field: SupplierSocialField, index: number) {
		value[field] = value[field].filter((_, i) => i !== index);
		if (editingSocial?.field === field && editingSocial.index === index) editingSocial = null;
	}
	function startSocialEdit(field: SupplierSocialField, index: number) {
		editingSocial = { field, index, value: value[field][index] };
	}
	function commitSocialEdit() {
		const edit = editingSocial;
		if (!edit) return;
		editingSocial = null;
		const tag = edit.value.trim();
		const others = value[edit.field].filter((_, i) => i !== edit.index);
		if (!tag) { removeSocialTag(edit.field, edit.index); return; }
		if (supplierSocialEntryInvalid(edit.field, tag) || others.some((item) => item.trim().toLowerCase() === tag.toLowerCase())) return;
		const next = [...value[edit.field]];
		next[edit.index] = tag;
		value[edit.field] = next;
	}
	$effect(() => {
		if (imageUpload) onImagesReady?.(imageUpload);
	});
</script>

<div class="supplier-detail-panel form-grid" bind:this={root}>
	{#if mode === 'compact'}
		<div class="form-field" data-test="quick-create-name">
			<span class="form-label">{labels.name[lang]} *</span>
			<Input bind:value={value.name} {disabled} />
		</div>
		<div class="form-field">
			<span class="form-label">{labels.phones[lang]}</span>
			<PhoneInput bind:value={value.phones[0]} {disabled} />
		</div>
		<div class="form-field">
			<span class="form-label">{labels.emails[lang]}</span>
			<EmailInput bind:value={value.emails[0]} {disabled} />
		</div>
	{:else}
		<div class="form-grid-2">
			<div data-field="supplier-name">
				<TextField name="supplier-name" required>
					<Label>
						{labels.name[lang]}
						{#if nameValidation?.taken}<span class="supplier-name-check supplier-name-check--taken">{labels.nameTaken[lang]}</span>{/if}
					</Label>
					<div class="field-icon-wrap">
						<Input
							type="text"
							bind:value={value.name}
							{disabled}
							loading={nameValidation?.checking}
							color={submitAttempted && !str(value.name).trim() ? 'error' : ((nameValidation?.touched && nameValidation.checked) ? (nameValidation.taken ? 'error' : 'success') : undefined)}
							class={nameValidation?.taken ? 'supplier-name-taken' : ((nameValidation?.touched && nameValidation.checked) && !nameValidation.checking ? 'supplier-name-available' : undefined)}
							data-test="supplier-form-name"
							events={[{ events: { blur: { handler() { onNameBlur?.(); } } } }]}
						/>
						<Icon class="field-icon" icon={iconify['storefront-outline-rounded']} />
					</div>
					{#if submitAttempted && !str(value.name).trim()}
						<Description persistent color="error" class="form-hint error-hint">{labels.nameRequired[lang]}</Description>
					{:else if str(value.name).trim()}
						{#if nameValidation?.touched && nameValidation.checking}
							<Description persistent class="form-hint">{labels.nameChecking[lang]}</Description>
						{:else if nameValidation?.taken}
							<Description persistent color="error" class="form-hint error-hint">{labels.nameTaken[lang]}</Description>
						{:else if nameValidation?.touched && nameValidation.checked && str(value.name).trim() !== nameValidation.originalName.trim()}
							<Description persistent color="success" class="form-hint success-hint">{labels.nameAvailable[lang]}</Description>
						{/if}
					{/if}
				</TextField>
			</div>
			<TextField name="supplier-contact">
				<Label>{labels.contact[lang]}</Label>
				<div class="field-icon-wrap">
					<Input type="text" bind:value={value.contactPerson} {disabled} />
					<Icon class="field-icon" icon={iconify['person-outline-rounded']} />
				</div>
			</TextField>
		</div>
		<div class="items-block social-group">
			<span class="items-block__label">{labels.images[lang]}</span>
			<ImageUpload bind:this={imageUpload} images={value.images} bind:avatarUrl={value.avatarUrl} {disabled} defer />
		</div>
		<div class="items-block form-items-block" data-field="supplier-phones">
			<span class="items-block__label">{labels.phones[lang]}</span>
			{#each value.phones as phone, phoneIndex (phoneIndex)}
				<div class="field-row" class:field-row--dup={(phoneDupCounts.get(str(phone).trim().toLowerCase()) ?? 0) >= 2}>
					<Badge class="field-row-stt" label={String(phoneIndex + 1)} size="xs" variant="solid" color={(phoneDupCounts.get(str(phone).trim().toLowerCase()) ?? 0) >= 2 ? 'error' : 'primary'} data-test={`supplier-phone-stt-${phoneIndex}`} />
					<div class="field-icon-wrap">
						<PhoneInput bind:value={value.phones[phoneIndex]} placeholder={labels.phonePlaceholder[lang]} disabled={disabled || (phoneValid(phoneIndex) && !fieldUnlocked[`phone-${phoneIndex}`])} color={str(phone).trim() && !PHONE_PATTERN.test(str(phone).trim()) ? 'error' : undefined} />
						{#if str(phone).trim() && PHONE_PATTERN.test(str(phone).trim()) && (phoneDupCounts.get(str(phone).trim().toLowerCase()) ?? 0) < 2}
							<a class="field-icon field-icon--action" href={`tel:${str(phone).replace(/[^\d+]/g, '')}`} aria-label={`${labels.callAction[lang]} ${str(phone).trim()}`} tabindex={-1} data-action-anchor={`phone-${phoneIndex}`}><Icon icon={iconify['call-outline-rounded']} /></a>
						{:else}<Icon class="field-icon" icon={iconify['call-outline-rounded']} />{/if}
						{#if phoneValid(phoneIndex) && !fieldUnlocked[`phone-${phoneIndex}`]}
							<button type="button" class="field-passive-hit" title={labels.passiveHint[lang]} aria-label={labels.passiveHint[lang]} onclick={(event) => handlePassiveTap(event, 'phone', phoneIndex)}></button>
						{/if}
					</div>
					<button type="button" class="field-row-remove" aria-label={labels.removePhone[lang]} {disabled} onclick={() => { value.phones = value.phones.filter((_, i) => i !== phoneIndex); }}>✕</button>
					{#if (phoneDupCounts.get(str(phone).trim().toLowerCase()) ?? 0) >= 2}<span class="field-row-dup-msg">{labels.dupPhone[lang]}</span>
					{:else if str(phone).trim() && !PHONE_PATTERN.test(str(phone).trim())}<span class="field-row-dup-msg">{labels.invalidPhone[lang]}</span>{/if}
				</div>
			{/each}
			<button type="button" class="field-add" disabled={disabled || value.phones.some((phone) => { const item = (phone ?? '').trim(); return !item || !PHONE_PATTERN.test(item) || (phoneDupCounts.get(item.toLowerCase()) ?? 0) >= 2; })} onclick={() => { flushSync(() => { value.phones = [...value.phones, '']; }); focusLastFieldRow('[data-field="supplier-phones"]'); }}>+ {labels.addPhone[lang]}</button>
		</div>
		<div class="items-block form-items-block" data-field="supplier-emails">
			<span class="items-block__label">{labels.emails[lang]}</span>
			{#each value.emails as email, emailIndex (emailIndex)}
				<div class="field-row" class:field-row--dup={(emailDupCounts.get(str(email).trim().toLowerCase()) ?? 0) >= 2}>
					<Badge class="field-row-stt" label={String(emailIndex + 1)} size="xs" variant="solid" color={(emailDupCounts.get(str(email).trim().toLowerCase()) ?? 0) >= 2 ? 'error' : 'primary'} data-test={`supplier-email-stt-${emailIndex}`} />
					<div class="field-icon-wrap">
						<EmailInput bind:value={value.emails[emailIndex]} placeholder={labels.emailPlaceholder[lang]} disabled={disabled || (emailValid(emailIndex) && !fieldUnlocked[`email-${emailIndex}`])} color={str(email).trim() && !EMAIL_PATTERN.test(str(email).trim()) ? 'error' : undefined} />
						{#if str(email).trim() && EMAIL_PATTERN.test(str(email).trim()) && (emailDupCounts.get(str(email).trim().toLowerCase()) ?? 0) < 2}
							<a class="field-icon field-icon--action" href={`mailto:${str(email).trim()}`} aria-label={`${labels.emailAction[lang]} ${str(email).trim()}`} tabindex={-1} data-action-anchor={`email-${emailIndex}`}><Icon icon={iconify['mail-outline-rounded']} /></a>
						{:else}<Icon class="field-icon" icon={iconify['mail-outline-rounded']} />{/if}
						{#if emailValid(emailIndex) && !fieldUnlocked[`email-${emailIndex}`]}
							<button type="button" class="field-passive-hit" title={labels.passiveHint[lang]} aria-label={labels.passiveHint[lang]} onclick={(event) => handlePassiveTap(event, 'email', emailIndex)}></button>
						{/if}
					</div>
					<button type="button" class="field-row-remove" aria-label={labels.removeEmail[lang]} {disabled} onclick={() => { value.emails = value.emails.filter((_, i) => i !== emailIndex); }}>✕</button>
					{#if (emailDupCounts.get(str(email).trim().toLowerCase()) ?? 0) >= 2}<span class="field-row-dup-msg">{labels.dupEmail[lang]}</span>
					{:else if str(email).trim() && !EMAIL_PATTERN.test(str(email).trim())}<span class="field-row-dup-msg">{labels.invalidEmail[lang]}</span>{/if}
				</div>
			{/each}
			<button type="button" class="field-add" disabled={disabled || value.emails.some((email) => { const item = (email ?? '').trim(); return !item || !EMAIL_PATTERN.test(item) || (emailDupCounts.get(item.toLowerCase()) ?? 0) >= 2; })} onclick={() => { flushSync(() => { value.emails = [...value.emails, '']; }); focusLastFieldRow('[data-field="supplier-emails"]'); }}>+ {labels.addEmail[lang]}</button>
		</div>
		<div class="items-block social-group" data-field="supplier-addresses">
			<span class="items-block__label">{labels.addresses[lang]}</span>
			{#each value.addresses as entry, addressIndex (addressIndex)}
				<div class="address-entry" class:field-row--dup={(addressDupCounts.get(str(entry.address).trim().toLowerCase()) ?? 0) >= 2}>
					<div class="address-entry__head">
						<Badge class="field-row-stt" label={String(addressIndex + 1)} size="xs" variant="solid" color={(addressDupCounts.get(str(entry.address).trim().toLowerCase()) ?? 0) >= 2 ? 'error' : 'primary'} data-test={`supplier-address-stt-${addressIndex}`} />
						<div class="field-icon-wrap address-label-wrap">
							<Input type="text" bind:value={entry.label} placeholder={labels.addressLabelPlaceholder[lang]} {disabled} size="sm" />
							{#if addressActionable(addressIndex)}
								<a class="field-icon field-icon--action" href={addressMapsUrl(addressIndex)} target="_blank" rel="noopener noreferrer" aria-label={labels.mapAction[lang]} tabindex={-1} data-action-anchor={`address-${addressIndex}`}><Icon icon={iconify['map-pin-outline-rounded']} /></a>
							{:else}<Icon class="field-icon" icon={iconify['map-pin-outline-rounded']} />{/if}
						</div>
						<button type="button" class="field-row-remove" aria-label={labels.removeAddress[lang]} {disabled} onclick={() => removeAddress(addressIndex)}>✕</button>
					</div>
					<div class="address-passive-wrap">
						<AddressInput bind:value={entry.address} bind:breakdown={addressBreakdowns[addressIndex]} bind:newBreakdown={newAddressBreakdowns[addressIndex]} placeholder={labels.addressPlaceholder[lang]} disabled={disabled || (addressActionable(addressIndex) && !fieldUnlocked[`address-${addressIndex}`])} breadcrumbHome={labels.breadcrumbHome} breadcrumbName={labels.breadcrumbName} onBreadcrumbHomeTap={onBreadcrumbHomeTap} onBreadcrumbNameTap={onBreadcrumbNameTap} />
						{#if addressActionable(addressIndex) && !fieldUnlocked[`address-${addressIndex}`]}
							<button type="button" class="field-passive-hit" title={labels.passiveHint[lang]} aria-label={labels.passiveHint[lang]} onclick={(event) => handlePassiveTap(event, 'address', addressIndex)}></button>
						{/if}
					</div>
					{#if submitAttempted && addressInvalid(addressIndex)}<span class="field-row-dup-msg">{labels.invalidAddress[lang]}</span>{/if}
				</div>
			{/each}
			<button type="button" class="field-add" disabled={disabled || (value.addresses.length > 0 && value.addresses.some((_item, index) => addressInvalid(index) || !str(value.addresses[index].address).trim()))} onclick={() => { flushSync(() => { value.addresses = [...value.addresses, { label: '', address: '', province: '', district: '' }]; addressBreakdowns = [...addressBreakdowns, { province: '', district: '', ward: '' }]; newAddressBreakdowns = [...newAddressBreakdowns, { province: '', ward: '' }]; }); focusLastFieldRow('[data-field="supplier-addresses"]', 'address-entry'); }}>+ {labels.addAddress[lang]}</button>
		</div>
		<div class="items-block social-group">
			<span class="items-block__label">{labels.social[lang]}</span>
			<div class="form-grid-2">
				{#each SOCIAL_FIELDS as field (field)}
					<div class="social-tag-block" data-field={`social-${field}`}>
						<span class="social-tag-block__label">{labels.socialFields[field][lang]}</span>
						<div class="social-tags">
							{#each value[field] as tag, tagIndex (tagIndex)}
								{@const tagInvalid = supplierSocialEntryInvalid(field, tag)}
								{@const isLink = !!supplierSocialTagHref(field, tag)}
								<span class="social-tag" class:social-tag--invalid={tagInvalid} class:social-tag--link={isLink}>
									{#if isLink}<a class="social-tag__open" href={supplierSocialTagHref(field, tag)} target="_blank" rel="noopener noreferrer" title={labels.socialOpen[lang]} aria-label={labels.socialOpen[lang]}><Icon icon={iconify['open-in-new-rounded']} size="sm" /></a>{/if}
									{#if editingSocial?.field === field && editingSocial.index === tagIndex}
										<input class="social-tag__edit" type="text" bind:value={editingSocial.value} onkeydown={(event) => { if (event.key === 'Enter') commitSocialEdit(); else if (event.key === 'Escape') editingSocial = null; }} onblur={commitSocialEdit} />
									{:else}<button type="button" class="social-tag__text" title={labels.socialEdit[lang]} onclick={() => startSocialEdit(field, tagIndex)}>{tag}</button>{/if}
									<button type="button" class="social-tag__remove" title={labels.socialRemove[lang]} aria-label={labels.socialRemove[lang]} onclick={() => removeSocialTag(field, tagIndex)}><Icon icon={iconify['close-rounded']} size="sm" /></button>
								</span>
							{/each}
							<input class="social-tags__input" type="text" placeholder={labels.socialPlaceholders[field][lang]} bind:value={socialDraftInputs[field]} onkeydown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addSocialTag(field); } }} {disabled} />
						</div>
						{#if socialTagErrors[field]}<span class="social-tag-error">{labels[socialTagErrors[field]!][lang]}</span>{/if}
					</div>
				{/each}
			</div>
		</div>
		<TextField name="supplier-note">
			<Label>{labels.note[lang]}</Label>
			<Textarea bind:value={value.note} placeholder={labels.notePlaceholder[lang]} rows={3} autoResize maxLength={2000} {disabled} data-test="supplier-form-note" />
		</TextField>
		<div class="form-field">
			<span class="form-label">{labels.status[lang]}</span>
			<Switch checked={value.status === 'active'} label={value.status === 'active' ? labels.statusActive[lang] : labels.statusInactive[lang]} {disabled} color="success" onchange={(checked) => (value.status = checked ? 'active' : 'inactive')} data-test="supplier-form-status" />
		</div>
		{#if editMode && passive}
			<dl class="supplier-passive" data-test="supplier-passive">
				{#if passive.createdAt}<div class="supplier-passive__row"><dt>{labels.passiveCreatedAt[lang]}</dt><dd>{formatPassiveDate(passive.createdAt)}{#if passive.createdBy}<span class="supplier-passive__sep">·</span>{passive.createdBy}{/if}</dd></div>{/if}
				{#if passive.updatedAt}<div class="supplier-passive__row"><dt>{labels.passiveUpdatedAt[lang]}</dt><dd>{formatPassiveDate(passive.updatedAt)}{#if passive.updatedBy}<span class="supplier-passive__sep">·</span>{passive.updatedBy}{/if}</dd></div>{/if}
			</dl>
		{/if}
	{/if}
</div>

<style lang="scss">
.supplier-detail-panel {
	display: grid;
	gap: 0.75rem;

	/* hàng phone/email + nút xoá.
	   Batch 3: Badge STT (trái) + remove (phải) ĐÈ LÊN VIỀN TRÊN của field
	   (absolute, translateY(-50%)) → không tốn chiều cao hàng; kích thước nhỏ
	   (1.15rem) tiết kiệm không gian. Z-index trên viền input; field-row cần
	   margin-top để badge không bị cắt bởi field phía trên (modal-body có
	   overflow-y auto → không clip nếu đủ khoảng cách gap 0.5rem + 0.6rem). */
	.field-row {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.55rem;

		& > :global(.input-root),
		& > .field-icon-wrap {
			flex: 1;
			min-width: 0;
		}
	}

	/* ── Batch 16: icon trong input (pattern .auth-input-wrapper login —
	   icon absolute trái, input padding-left đền. Icon ĐỨNG SAU Input trong
	   DOM → sibling `~` sync màu khi .input-root.color-error (không :has(),
	   Safari 15 target). ── */
	.field-icon-wrap {
		position: relative;
		display: flex;
		align-items: center;
		min-width: 0;
		flex: 1;

		:global(.input-root) {
			flex: 1;
			min-width: 0;
		}

		:global(.field-icon) {
			position: absolute;
			left: 0.875rem;
			top: 50%;
			transform: translateY(-50%);
			font-size: 1.125rem;
			color: var(--foreground-400);
			pointer-events: none;
			z-index: 2;
			transition: color 0.2s;
		}

		:global(.input-root.color-error) ~ :global(.field-icon) {
			color: var(--error) !important;
		}

		:global(.input-root.color-success) ~ :global(.field-icon) {
			color: var(--success) !important;
		}

		:global(.input-root) :global(.input-highlight-wrapper) {
			padding-left: 2.5rem !important;
		}

		/* ── Batch 22 (m00193-2): passive field deep-action — icon bọc <a>
		   class .field-icon--action: item hợp lệ → màu primary + cursor pointer
		   + hit-area đủ touch 2.25rem; giữ absolute trái đúng chỗ icon tĩnh. ── */
		:global(a.field-icon--action) {
			position: absolute;
			left: 0.875rem;
			top: 50%;
			transform: translateY(-50%);
			display: inline-flex;
			align-items: center;
			justify-content: center;
			font-size: 1.125rem;
			color: var(--primary);
			cursor: pointer;
			z-index: 3;
			transition: color 0.2s;
			/* BẮT BUỘC: .field-icon (icon tĩnh) có pointer-events:none — anchor
			   mang CẢ 2 class nên thừa hưởng, click xuyên qua dù z-index 3.
			   Không reset → Playwright click TimeoutError, hit test rơi vào
			   .input-highlight-wrapper. */
			pointer-events: auto;

			/* Hit-area cảm ứng: icon chỉ 16px (Audit m00440 chuẩn 44px).
			   inset -0.75rem → vùng bấm ~40px, dừng trước text input
			   (wrapper padding-left 2.5rem = 40px) để không cướp focus. */
			&::after {
				content: '';
				position: absolute;
				inset: -0.75rem;
				border-radius: 9999px;
			}

			@media (hover: hover) and (pointer: fine) {
				&:hover {
					color: var(--primary-600, var(--primary));
				}
			}
		}
	}

	/* Batch 24 mục 1: passive-hit overlay đè lên field bị khoá (input disabled không phát click) */
	.field-passive-hit { position: absolute; inset: 0; z-index: 4; background: transparent; border: 0; padding: 0; touch-action: manipulation; cursor: pointer; }
	.address-passive-wrap { position: relative; }

	/* Line vertical trục x giữa (batch6): cột dọc nối các item qua tâm,
	   đặt ::before bên trái mỗi row trừ row đầu — nằm giữa gap 2 item. */
	.form-items-block > .field-row + .field-row::before {
		content: '';
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		top: calc(-0.55rem - 1px);
		height: calc(0.55rem + 2px);
		width: 1px;
		background: var(--default-300);
	}

	/* Badge STT đè viền trên góc trái — variant=solid nền ĐỤC (batch6: hết
	   "khuyết bg trái" do badge soft bán trong suốt lộ viền input xuyên qua). */
	.field-row > :global(.field-row-stt) {
		position: absolute;
		top: 0;
		left: 0.6rem;
		transform: translate(-50%, -50%);
		z-index: 2;
		min-height: 1.15rem;
		padding-inline: 0.35rem;
		font-size: 0.65rem;
		line-height: 1;
		border-radius: 9999px;
		box-shadow: 0 0 0 2px var(--background, #fff);
	}

	.field-row-remove {
		position: absolute;
		top: 0;
		right: 0.6rem;
		transform: translate(50%, -50%);
		z-index: 2;
		flex: none;
		width: 1.15rem;
		height: 1.15rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0;
		border: 1px solid var(--border, #e5e7eb);
		border-radius: 9999px;
		background: var(--background, #fff);
		color: var(--foreground-500, inherit);
		cursor: pointer;
		font-size: 0.625rem;
		line-height: 1;
		transition: background 0.15s ease, color 0.15s ease;

		&:hover:not(:disabled) {
			background: color-mix(in oklab, var(--error) 10%, transparent);
			color: var(--error);
			border-color: var(--error);
		}

		&:disabled {
			opacity: 0.5;
			cursor: not-allowed;
		}

		/* Audit m00440: touch 18px quá nhỏ trên cảm ứng (chuẩn 44px). Desktop
		   pointer fine giữ 18px (mật độ form); coarse pointer mở hit-area.
		   width/height đủ 28px nhìn thấy + pseudo ::after phủ 44px quanh tâm —
		   không phá layout absolute giữa field-row (transform giữ nguyên). */
		@media (pointer: coarse) {
			width: 1.75rem;
			height: 1.75rem;
			font-size: 0.75rem;

			&::after {
				content: '';
				position: absolute;
				inset: -0.5rem;
			}
		}
	}

	.field-add {
		align-self: flex-start;
		padding: 0.25rem 0.5rem;
		border: 1px dashed var(--border, #d1d5db);
		border-radius: 0.375rem;
		background: transparent;
		color: var(--primary-600, var(--primary));
		font-size: 0.8125rem;
		cursor: pointer;
		transition: background 0.15s ease;

		&:hover:not(:disabled) {
			background: color-mix(in oklab, var(--primary) 8%, transparent);
		}

		&:disabled {
			opacity: 0.5;
			cursor: not-allowed;
		}
	}

	.form-grid-2 {
		display: grid;
		gap: 0.75rem;
		grid-template-columns: 1fr 1fr;
		// Cột phải (phones/emails multiple) tự dồn lên đầu — không stretch
		// theo cột trái (avatar cao) → hết khoảng trống dọc bất đối xứng.
		align-items: start;

		@media (max-width: 680px) {
			grid-template-columns: 1fr;
		}
	}

	.form-field {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}

	.form-label {
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--foreground);
	}

	.items-block {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		/* min-width:0 — grid item mặc định min-width:auto: tên file ImageUpload dài
		   đẩy min-content cột grid phình, ellipsis trong component không bao giờ
		   kích hoạt (batch 16 fix ellipsis tên file). */
		min-width: 0;
		padding: 0.75rem;
		border: 1px dashed var(--default-300);
		border-radius: 0.75rem;
		/* position:relative đặt TRỰC TIẾP (không qua :has() — Safari ≤15.3 bỏ
		   rule có :has() → label mất điểm neo absolute, trôi khỏi viền). */
		position: relative;
	}

	/* Label block NGỰA TRÊN BORDER LINE (batch6): label absolute dịch -50% lên
	   giữa viền, nền background che đoạn border phía sau. */
	.form-items-block,
	.social-group {
		position: relative;
	}

	.items-block__label {
		position: absolute;
		top: 0;
		left: 0.75rem;
		transform: translateY(-50%);
		padding-inline: 0.375rem;
		background: var(--background, #fff);
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--foreground);
		white-space: nowrap;
	}


	.field-row--dup {
		& > :global(.input-root),
		& > :global(.address-input) {
			border-color: var(--error);
		}
	}

	/* Batch10 (m06635-6c): text cảnh báo trùng dưới field-row */
	.field-row-dup-msg {
		position: absolute;
		top: 100%;
		left: 2.75rem;
		font-size: 0.72rem;
		color: var(--error);
		pointer-events: none;
	}

	/* Batch 21: message invalid trong .address-entry — absolute top:100% đè entry
	   kế tiếp (margin-top chỉ 0.55rem) → chuyển static, chảy trong entry. */
	.address-entry .field-row-dup-msg {
		position: static;
		margin-top: -0.15rem;
		padding-left: 0.3rem;
	}

	.address-entry {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		margin-top: 0.55rem;
		padding: 0.6rem;
		border: 1px solid var(--default-300);
		border-radius: 0.6rem;

		&.field-row--dup {
			border-color: var(--error);
		}
	}

	.social-group > .address-entry + .address-entry::before {
		content: '';
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		top: calc(-0.55rem - 1px);
		height: calc(0.55rem + 2px);
		width: 1px;
		background: var(--default-300);
	}

	/* Batch14 (m11713-3): badge/remove nằm trong .address-entry__head (flex row
	   cùng Input label) — KHÔNG phải con trực tiếp → selector phải ĐI QUA head,
	   không dùng `>` trực tiếp (trước đây `.address-entry > .field-row-stt`
	   không khớp → badge hiển thị flex thường, KHÁC phone/email). */
	.address-entry__head > :global(.field-row-stt) {
		position: absolute;
		top: 0;
		left: 0.6rem;
		transform: translate(-50%, -50%);
		z-index: 2;
		min-height: 1.15rem;
		padding-inline: 0.35rem;
		font-size: 0.65rem;
		line-height: 1;
		border-radius: 9999px;
		box-shadow: 0 0 0 2px var(--background, #fff);
	}

	.address-entry .address-entry__head > .field-row-remove {
		top: 0;
		right: 0.6rem;
		transform: translate(50%, -50%);
	}

	.address-entry__head {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.social-group {
		border-style: solid;
	}

	/* ── Social tags (batch7): chips multi-value — enter tạo, click text edit
	   inline, icon open-tab link, remove; input "Thêm giá trị…" inline cuối ── */
	.social-tag-block {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	.social-tag-block__label {
		font-size: 0.8rem;
		font-weight: 500;
		color: var(--foreground-600, var(--foreground));
	}
	.social-tags {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.375rem;
		padding: 0.375rem 0.5rem;
		min-height: 2.5rem;
		border: 1px solid var(--default-200);
		border-radius: 0.5rem;
		background: var(--background);
	}
	.social-tag {
		display: inline-flex;
		align-items: center;
		gap: 0.125rem;
		padding-inline: 0.375rem 0.25rem;
		padding-block: 0.125rem;
		border-radius: 0.375rem;
		background: var(--primary-50, var(--default-100));
		color: var(--primary-700, var(--foreground));
		font-size: 0.8rem;
		line-height: 1.2;
		max-width: 100%;
	}
	.social-tag--invalid {
		background: var(--error-50, var(--default-100));
		color: var(--error-600, var(--error));
		text-decoration: line-through;
	}
	.social-tag--invalid .social-tag__text {
		color: inherit;
	}
	.social-tag__text {
		border: none;
		background: transparent;
		padding: 0.125rem 0.25rem;
		font: inherit;
		color: inherit;
		cursor: text;
		overflow-wrap: anywhere;
		text-align: left;
	}
	.social-tag__open,
	.social-tag__remove {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.25rem;
		height: 1.25rem;
		border: none;
		border-radius: 0.25rem;
		background: transparent;
		color: inherit;
		cursor: pointer;
		padding: 0;
		flex: none;
		text-decoration: none; /* Batch 15: __open giờ là <a> — bỏ underline */

		/* Audit m00440: 20px khó bấm trên cảm ứng — hit-area 44px qua pseudo
		   (không đổi size hiển thị, chip vẫn gọn). Chỉ coarse pointer. */
		@media (pointer: coarse) {
			position: relative;

			&::after {
				content: '';
				position: absolute;
				inset: -0.625rem;
			}
		}
	}
	/* Batch 11 (5d): remove button theo quy tắc thiết kế chung — màu error.
	   Open-tab giữ màu chip (primary); hover tách riêng 2 nút. */
	.social-tag__open:hover {
		background: rgb(0 0 0 / 0.08);
	}
	.social-tag__remove {
		color: var(--error, #dc2626);
	}
	.social-tag--invalid .social-tag__remove {
		color: inherit;
	}
	.social-tag__remove:hover {
		background: var(--error-50, rgb(0 0 0 / 0.08));
		color: var(--error-600, var(--error, #dc2626));
	}
	.social-tag__edit {
		font: inherit;
		color: inherit;
		background: var(--background);
		border: 1px solid var(--primary);
		border-radius: 0.25rem;
		padding: 0.0625rem 0.25rem;
		min-width: 4rem;
		outline: none;
	}
	.social-tags__input {
		flex: 1;
		min-width: 6rem;
		border: none;
		background: transparent;
		font: inherit;
		font-size: 0.8rem;
		outline: none;
		padding: 0.125rem;
		color: var(--foreground);
		/* Audit m00440: input thô — placeholder dài ("Zalo number or zalo.me/... link")
		   KHÔNG tự ellipsis ở mọi browser → cắt cụt giữa từ trên mobile.
		   overflow-hidden + ellipsis cho cả value lẫn placeholder. */
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.social-tag-error {
		font-size: 0.75rem;
		color: var(--error);
	}

	.supplier-passive {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		margin: 0;
		padding: 0.75rem 0.875rem;
		border: 1px dashed var(--default-300, hsl(0 0% 88%));
		border-radius: 0.625rem;
		background: var(--default-50, hsl(0 0% 98%));
		font-size: 0.8125rem;

		dt {
			color: var(--foreground-500);
			font-weight: 500;
		}

		dd {
			display: flex;
			align-items: center;
			gap: 0.375rem;
			margin: 0;
			color: var(--foreground);
		}
	}

	.supplier-passive__row {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
	}

	.supplier-passive__sep {
		color: var(--foreground-300);
	}

}
</style>
