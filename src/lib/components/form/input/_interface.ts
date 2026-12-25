//$components/form/input/_interface.ts
import type { BasicConfigs, BasicProps, EventListener, Color, Size } from '$components/interface';
import type { TranslateContent } from '$interfaces/basic';
import type { Snippet, SvelteComponent } from 'svelte';
import type { FullAutoFill } from 'svelte/elements';

type InputTypes = 'text' | 'password' | 'number' | 'currency' | 'phone' | 'email' | 'file' | 'barcode';
type InputVariants = 'primary' | 'secondary';
export type ValidationCompact = (output?: string | boolean | string[] | File[]) => boolean | Promise<boolean>;
export type ValidationFull = {
	id?: string | number;
	isValid: (output?: string | boolean | string[] | File[]) => boolean | Promise<boolean>;
	message?: {
		valid?: TranslateContent;
		invalid?: TranslateContent;
	};
};
export type NumberKeyAllowed =
	| '0'
	| '1'
	| '2'
	| '3'
	| '4'
	| '5'
	| '6'
	| '7'
	| '8'
	| '9'
	| 'ac'
	| 'del'
	| '('
	| ')'
	| '.'
	| '+'
	| '-'
	| 'x'
	| ':'
	| '%'
	| '=';
export interface NumberInputTarget {
	value: string | undefined;
	ref?: HTMLInputElement;
	maxLength?: number;
	/** Fix #2: keyboard host tự ẩn (click background keyboard) → Input cần
	 * dọn visualNumberKbCleaner/focus — callback do Input đăng ký khi show. */
	onHide?: () => void;
}

export interface InputProps extends BasicProps {
	type?: InputTypes;
	rounded?: Size | 'full' | 'none';
	size?: Size;
	value?: string;
	placeholder?: TranslateContent | string;
	variant?: InputVariants;
	maxLength?: number | string;
	maxNumber?: number | string;
	minNumber?: number | string;
	required?: boolean;
	showPassword?: boolean;
	/** HTML autocomplete attribute — bỏ qua nếu không cần */
	autocomplete?: FullAutoFill | null | undefined;
	/** HTML inputmode attribute — hiển thị đúng keyboard trên mobile */
	inputmode?: 'none' | 'text' | 'decimal' | 'numeric' | 'tel' | 'search' | 'email' | 'url';
	/** HTML id attribute — dùng cho label association */
	id?: string;
	actionButtons?: {
		clear?: {
			display?: boolean;
		};
		copy?: {
			display?: boolean;
		};
		paste?: {
			display?: boolean;
		};
		showPassword?: {
			display?: boolean;
		};
	};
	leading?: Snippet<[{ defaultStyles?: (string | undefined)[]; size?: Size; color?: Color }?]>;
	trailing?: Snippet<[{ defaultStyles?: (string | undefined)[]; size?: Size; color?: Color }?]>;
	validation?: {
		[k in keyof EventListener]:
			| (ValidationCompact | ValidationFull)[]
			| {
					operator?: 'and' | 'or';
					handles: (ValidationCompact | ValidationFull)[];
			  };
	} & { operator?: 'and' | 'or' };
	loading?: boolean;
	color?: Color;
	name?: string;
	highlight?: string;
	caseSensitive?: boolean;
	/** Danh sách email domains gợi ý khi gõ @ (mặc định các domain phổ biến: gmail, outlook, icloud, atomicmail, proton, yahoo, hotmail) */
	emailDomains?: string[];
	/** Bật/tắt gợi ý email auto-complete (mặc định bật khi type='email') */
	emailSuggest?: boolean;
	/** Danh sách mã quốc gia cho phone auto-complete */
	phoneCountryCodes?: Array<{
		code: string;
		name: string;
		format: string;
		mask: string;
		example: string;
	}>;
	/** Bật/tắt gợi ý phone auto-complete (mặc định bật khi type='phone') */
	phoneSuggest?: boolean;
	// ── type='file' ──
	/**
	 * Danh sách tệp đã chọn (type='file' only). Bindable — DUY NHẤT source-of-truth
	 * cho file input; `value` (string) không dùng cho file. Form KHÔNG serialize
	 * file (configs không có key `value`) — page upload qua FormData + bind:files.
	 */
	files?: File[];
	/** HTML accept attribute (mime/extensions, vd "image/*,.csv,.json") */
	accept?: string;
	/** Cho phép chọn nhiều tệp (mặc định false = single-select, chọn mới thay thế) */
	multiple?: boolean;
	/** Giới hạn số tệp (multiple) — vượt quá sẽ bị cắt khi chọn */
	maxFiles?: number;
	/** Giới hạn kích thước mỗi tệp (bytes) — tệp vượt quá bị loại khi chọn */
	maxSize?: number;
	/**
	 * Bật xem chi tiết tệp (type='file' only, mặc định `false`): click 1 card
	 * preview → mở Modal chi tiết (ảnh size gốc + size/mime/lastModified/path).
	 */
	fileDetails?: boolean;
	/**
	 * Bật chọn nhanh để xóa (type='file' only, mặc định `false`): mỗi card có
	 * ô tick góc trái trên → tick ≥1 tệp → hiện thanh hành động "Xóa N tệp".
	 */
	quickDelete?: boolean;
	/**
	 * Bật nút "Xóa tất cả" (type='file' only, mặc định `false`): hiện khi
	 * ≥1 tệp, nằm ở header row của previews list. Click → files = [].
	 */
	clearable?: boolean;
	// ── type='currency' ──
	/**
	 * Mã tiền tệ ISO 4217 (type='currency', mặc định 'VND'). Quyết định locale
	 * + symbol + decimals mặc định qua Intl.NumberFormat: VND → vi-VN
	 * ("1.234 ₫", suffix, 0 số thập phân), USD/EUR/GBP/JPY → en-US
	 * ("$1,234.00", prefix, 2 số thập phân).
	 */
	currency?: string;
	/** Ghi đè symbol lấy từ currency (vd "$" → "US$"). */
	symbol?: string;
	/** Vị trí symbol (mặc định theo thói quen locale: VND suffix, USD prefix). */
	symbolPosition?: 'prefix' | 'suffix';
	/**
	 * Số chữ số thập phân ép khi hiển thị (mặc định theo currency: VND 0,
	 * USD 2). Khi đang nhập giữ nguyên phần thập phân người dùng gõ.
	 */
	decimals?: number;
	// ── type='barcode' ──
	/**
	 * Một mã đã quét/nhập (type='barcode', KHÔNG dùng value string). Bindable —
	 * source-of-truth giống pattern files; value (string) không dùng. Form KHÔNG
	 * serialize (configs không có key `value`) — page đọc qua bind:codes.
	 */
	codes?: string[];
	/**
	 * Kiểm tra mã ngoài component trước khi thêm/sửa. Trả true: thêm mã; false:
	 * giữ nguyên danh sách; string: từ chối và hiển thị thông báo lỗi cụ thể.
	 * Mã đã có trong chính danh sách được xử lý idempotent trước callback.
	 */
	validateCode?: (code: string, previousCode?: string) => boolean | string | Promise<boolean | string>;
	/**
	 * Mở camera scan (type='barcode', mặc định false): hiện nút scanner bên phải
	 * input → click mở overlay camera (video + khung scan + detect loop).
	 */
	cameraOn?: boolean;
	/**
	 * Nút nhập ảnh từ thư viện (type='barcode', mặc định false): chọn 1 ảnh
	 * (accept image/*) → detect barcode/QR trên ảnh tĩnh — 1 mã thêm thẳng,
	 * nhiều mã mở overlay chọn vùng như scan camera.
	 */
	importOn?: boolean;
	/**
	 * Âm thanh khi detect thành công (type='barcode', mặc định false):
	 * WebAudio oscillator — single 1 nốt 880Hz, multiple 2 nốt 880→1320Hz.
	 */
	beepOn?: boolean;
	/**
	 * Bật sửa từng item trong danh sách detected (type='barcode', mặc định
	 * `false`): mỗi card có nút edit → input inline cập nhật rawValue.
	 */
	updateOn?: boolean;
	/**
	 * Bật nút xóa từng item (type='barcode', mặc định `false`): mỗi card có
	 * nút × góc phải trên → xóa khỏi danh sách.
	 */
	deleteOn?: boolean;
	/**
	 * Bật chọn nhanh để xóa (type='barcode', mặc định `false`): mỗi card có ô
	 * tick góc trái trên → tick ≥1 mã → hiện thanh hành động "Xóa N mã".
	 */
	selectDeleteOn?: boolean;
	/**
	 * Bật nút "Xóa tất cả" (type='barcode', mặc định `false`): hiện khi ≥1 mã
	 * (không tick card) hoặc "Xóa N mã đã chọn" khi có selection ≥2, nằm ở
	 * header row của danh sách.
	 */
	selectAllOn?: boolean;
	/**
	 * Nút "Chọn tất cả" (type='barcode', mặc định `false`): chỉ trong chế độ
	 * selection (cần `selectDeleteOn` — không tick card thì không có gì để
	 * "chọn tất cả"). Hiện khi ≥2 mã ở header list, cạnh nút clear-all. Click
	 * chọn tất cả mã; khi đã chọn hết → đổi thành "Bỏ chọn tất cả".
	 */
	selectAllButtonOn?: boolean;
	/**
	 * Định dạng barcode/QR chấp nhận (type='barcode', mảng BarcodeDetector
	 * format — vd ['qr_code', 'ean_13']). Rỗng → tất cả format được hỗ trợ.
	 */
	formats?: string[];
}
export interface InputConfigs extends BasicConfigs {
	previousValue?: string;
	type: InputTypes;
	size: Size;
	rounded: Size | 'full' | 'none';
	duration: number;
	variant: InputVariants;
	disabled?: boolean;
	delay: number;
	color: Color;
	maxLength?: number;
	maxNumber?: number;
	minNumber?: number;
	required?: boolean;
	placeholder: Omit<BasicConfigs, 'value'> & {
		value: TranslateContent;
	};
	status: {
		focus?: boolean;
		selectAll?: boolean;
		currentCursor?: number;
		hover?: boolean;
		mousePos?: {
			clientX: number;
			clientY: number;
		};
		/** dirty so với mốc ban đầu — Button/Form submit disabled-logic đọc qua formContext.childrens */
		changed?: boolean;
		reseting?: boolean;
	};
	input: { [k in Exclude<InputTypes, 'password' | 'number'>]: BasicConfigs } & {
		password: BasicConfigs & {
			value?: string;
			showPassword?: boolean;
		};
		number: BasicConfigs & {
			resolveCalculator?: (value: string) => void;
		};
		status: {
			focus?: boolean;
		};
	};
	maskValue: BasicConfigs & {
		width?: number;
		height?: number;
		positionCharacters?: Map<string, number>;
	};
	actionButtons: {
		clear: BasicConfigs & {
			display?: boolean;
			component?: SvelteComponent;
		};
		copy: BasicConfigs & {
			display?: boolean;
			status: {
				copied?: boolean;
			};
		};
		paste: BasicConfigs & {
			display?: boolean;
			status: {
				pasted?: boolean;
			};
		};
		showPassword: BasicConfigs & {
			display?: boolean;
			status: {
				showing?: boolean;
			};
		};
	};
	leading: BasicConfigs;
	trailing: BasicConfigs;
	lastValue?: string;
	validation: {
		/** Cache giá trị isValid set từ ngoài (setter) — getter ưu tiên trả cache này. */
		_cachedIsValid?: boolean | 'pending';
		process?: Map<keyof EventListener | 'required', boolean | 'pending'>;
		isValid?: boolean | 'pending';
		messages?: Map<
			string | ((output?: string | boolean | string[] | File[]) => boolean | Promise<boolean>),
			{ content?: TranslateContent; kind: 'valid' | 'invalid' }
		>;
	};
	name?: string;
	highlight?: string;
	caseSensitive?: boolean;
	// ── type='file' (configs KHÔNG có key `value` → Form serialize bỏ qua field) ──
	/**
	 * Danh sách tệp (type='file'). Bind qua props.files —
	 * LUÔN gán array MỚI khi đổi (kỷ luật $bindable, không mutation tại chỗ).
	 */
	files?: File[];
	accept?: string;
	multiple?: boolean;
	maxFiles?: number;
	maxSize?: number;
	/** Xem chi tiết tệp khi click card (type='file') — mặc định false */
	fileDetails?: boolean;
	/** Ô tick chọn nhanh để xóa hàng loạt (type='file') — mặc định false */
	quickDelete?: boolean;
	/** Nút "Xóa tất cả" ở header previews (type='file') — mặc định false */
	clearable?: boolean;
	// ── type='currency' ──
	/** Mã tiền tệ ISO 4217 (mặc định 'VND') — quyết định locale/symbol/decimals. */
	currency?: string;
	/** Ghi đè symbol lấy từ currency. */
	symbol?: string;
	/** Vị trí symbol (mặc định theo thói quen locale: VND suffix, USD prefix). */
	symbolPosition?: 'prefix' | 'suffix';
	/** Số chữ số thập phân ép khi hiển thị (mặc định theo currency). */
	decimals?: number;
	// ── type='barcode' (configs KHÔNG có key `value` → Form serialize bỏ qua field) ──
	/** Danh sách mã đã quét (type='barcode'). Bind qua props.codes — LUÔN gán
	 *  array MỚI khi đổi (kỷ luật $bindable, không mutation tại chỗ). */
	codes?: string[];
	/** Nút scanner + overlay camera (mặc định false). */
	cameraOn?: boolean;
	/** Âm thanh detect (WebAudio oscillator — mặc định false). */
	beepOn?: boolean;
	/** Sửa từng item (mặc định false). */
	updateOn?: boolean;
	/** Xóa từng item (mặc định false). */
	deleteOn?: boolean;
	/** Ô tick chọn nhanh để xóa hàng loạt (mặc định false). */
	selectDeleteOn?: boolean;
	/** Nút "Xóa tất cả" ở header list (mặc định false). */
	selectAllOn?: boolean;
	/** Nút "Chọn tất cả" ở header list (cần selectDeleteOn; mặc định false). */
	selectAllButtonOn?: boolean;
	/** Định dạng barcode/QR chấp nhận (BarcodeDetector format). */
	formats?: string[];
	focus: () => void;
	loading?: boolean;
	reset: () => void;
}
