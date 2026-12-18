import type { RequestHandler } from './$types';
import { json } from '@sveltejs/kit';
import { readAdminRequest, respondEncrypted, getActorContext, statusForServiceFailure } from '$lib/server/admin/api';
import { CatalogAdminService } from '$lib/server/catalog-units';

export const POST: RequestHandler = async (event) => {
	try {
		const read = await readAdminRequest<{ search?: string }>(event);
		if (!read.ok) return read.response;
		const { lang, publicKeyB64 } = read;
		const respond = (payload: Parameters<typeof respondEncrypted>[1], status = 200) => respondEncrypted(publicKeyB64, payload, lang, status);
		const actor = await getActorContext(event.locals);
		if (!actor) return respond({ ok: false, message: { vi: 'Phiên đăng nhập đã hết hạn', en: 'Session expired' } }, 401);
		const result = await CatalogAdminService.listUnits(actor, read.data.search ?? '');
		if (!result.success) return respond({ ok: false, message: result.messages }, statusForServiceFailure(result.messages));
		return respond({ ok: true, message: result.messages, data: { units: result.units } });
	} catch (e) {
		console.error('[POST /api/admin/units/list]', e);
		return json({ ok: false, message: e instanceof Error ? e.message : String(e) }, { status: 500 });
	}
};
