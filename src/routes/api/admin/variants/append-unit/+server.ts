import type { RequestHandler } from './$types';
import { json } from '@sveltejs/kit';
import {
	readAdminRequest,
	respondEncrypted,
	getActorContext,
	statusForServiceFailure
} from '$lib/server/admin/api';
import { broadcastDbChange } from '$lib/server/db-broadcast';
import { ProductAdminService } from '$lib/server/db/products';

export const POST: RequestHandler = async (event) => {
	const { locals } = event;
	let respond: ((payload: Parameters<typeof respondEncrypted>[1], status?: number) => Promise<Response>) | undefined;

	try {
		const read = await readAdminRequest<{
			documentKey: string;
			unit: {
				unitId?: string | null;
				name: string;
				factor: number;
				price: number | null;
				barcodes: string[];
			};
		}>(event);
		if (!read.ok) return read.response;
		const { lang, publicKeyB64 } = read;

		respond = (payload: Parameters<typeof respondEncrypted>[1], status = 200) =>
			respondEncrypted(publicKeyB64, payload, lang, status);

		const actor = await getActorContext(locals);
		if (!actor) {
			return respond(
				{ ok: false, message: { vi: 'Phiên đăng nhập đã hết hạn', en: 'Session expired' } },
				401
			);
		}

		const { documentKey, unit } = read.data;

		const result = await ProductAdminService.appendVariantUnit(actor, documentKey, unit);

		if (!result.success) {
			return respond({ ok: false, message: result.messages }, statusForServiceFailure(result.messages));
		}

		void broadcastDbChange({ collection: 'variants', action: 'update', by: actor?.userId });

		return respond({ ok: true, message: result.messages, data: { unit: result.unit, variant: result.variant } });
	} catch (e) {
		console.error('[POST /api/admin/variants/append-unit]', e);
		if (respond) {
			return respond(
				{ ok: false, message: { vi: 'Lỗi máy chủ', en: 'Server error' } },
				500
			);
		}
		return json({ ok: false, message: 'Server error' }, { status: 500 });
	}
};