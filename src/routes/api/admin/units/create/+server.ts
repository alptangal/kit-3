import type { RequestHandler } from './$types';
import { json } from '@sveltejs/kit';
import { readAdminRequest, respondEncrypted, getActorContext, statusForServiceFailure } from '$lib/server/admin/api';
import { CatalogAdminService } from '$lib/server/catalog-units';

export const POST: RequestHandler = async (event) => {
	try {
		const read = await readAdminRequest<{ name: string; status?: string }>(event);
		if (!read.ok) return read.response;
		const { lang, publicKeyB64 } = read;
		const respond = (payload: Parameters<typeof respondEncrypted>[1], status = 200) => respondEncrypted(publicKeyB64, payload, lang, status);
		const actor = await getActorContext(event.locals);
		if (!actor) return respond({ ok: false, message: { vi: 'Phiên đăng nhập đã hết hạn', en: 'Session expired' } }, 401);
		const result = await CatalogAdminService.createUnit(actor, read.data);
		if (!result.success) return respond({ ok: false, message: result.messages }, statusForServiceFailure(result.messages));
		return respond({ ok: true, message: result.messages, data: { unit: result.unit, existing: result.existing ?? false } });
	} catch (e) {
		console.error('[POST /api/admin/units/create]', e);
		return json({ ok: false, message: e instanceof Error ? e.message : String(e) }, { status: 500 });
	}
};
