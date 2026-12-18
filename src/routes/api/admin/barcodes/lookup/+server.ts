import type { RequestHandler } from './$types';
import { json } from '@sveltejs/kit';
import { readAdminRequest, respondEncrypted, getActorContext } from '$lib/server/admin/api';
import { CatalogAdminService } from '$lib/server/catalog-units';

export const POST: RequestHandler = async (event) => {
	try {
		const read = await readAdminRequest<{ code?: string; barcode?: string }>(event);
		if (!read.ok) return read.response;
		const { lang, publicKeyB64 } = read;
		const respond = (payload: Parameters<typeof respondEncrypted>[1], status = 200) => respondEncrypted(publicKeyB64, payload, lang, status);
		const actor = await getActorContext(event.locals);
		if (!actor) return respond({ ok: false, message: { vi: 'Phiên đăng nhập đã hết hạn', en: 'Session expired' } }, 401);
		const result = await CatalogAdminService.lookupBarcode(actor, read.data.code ?? read.data.barcode);
		if (!result.success) {
			const notFound = result.owners?.length === 0;
			return respond({ ok: !notFound, message: result.messages, data: { owners: result.owners } }, 200);
		}
		return respond({ ok: true, message: result.messages, data: { owner: result.owner, owners: result.owners ?? (result.owner ? [result.owner] : []) } });
	} catch (e) {
		console.error('[POST /api/admin/barcodes/lookup]', e);
		return json({ ok: false, message: e instanceof Error ? e.message : String(e) }, { status: 500 });
	}
};
