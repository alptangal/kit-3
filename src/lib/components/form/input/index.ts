//$lib/components/form/input/index.ts
import type { InputConfigs, InputProps, ValidationCompact, ValidationFull } from './_interface';
import type { TextFieldContext } from '../textField/_interface';
import type { FormConfigs } from '../form/_interface';
import Input from './Main.svelte';

export { default as Input } from './Main.svelte';
export type { InputProps, InputConfigs } from './_interface';


export const text_keys_allowed = [
	'arrowleft',
	'arrowright',
	'arrowup',
	'arrowdown',
	'backspace',
	'delete',
	'home'
];
export const number_keys_allowed = [
	'0',
	'1',
	'2',
	'3',
	'4',
	'5',
	'6',
	'7',
	'8',
	'9',
	'.',
	'+',
	'-',
	':',
	'/',
	'*',
	'(',
	')',
	'%',
	...text_keys_allowed
];
// Email chỉ gồm chữ thường/số + dấu @ . _ + - (KHÔNG space).
// Phím điều hướng/copy-paste (arrow, enter, tab, escape…) luôn cho phép.
export const email_keys_allowed = [
	'a',
	'b',
	'c',
	'd',
	'e',
	'f',
	'g',
	'h',
	'i',
	'j',
	'k',
	'l',
	'm',
	'n',
	'o',
	'p',
	'q',
	'r',
	's',
	't',
	'u',
	'v',
	'w',
	'x',
	'y',
	'z',
	'0',
	'1',
	'2',
	'3',
	'4',
	'5',
	'6',
	'7',
	'8',
	'9',
	'@',
	'.',
	'_',
	'+',
	'-',
	'enter',
	'tab',
	'escape',
	...text_keys_allowed
];
// Phone gồm số + dấu + - ( ) # * và space (format "090 123 4567").
export const phone_keys_allowed = [
	'0',
	'1',
	'2',
	'3',
	'4',
	'5',
	'6',
	'7',
	'8',
	'9',
	'+',
	'-',
	'(',
	')',
	'#',
	'*',
	' ',
	'enter',
	'tab',
	'escape',
	...text_keys_allowed
];
// Currency gồm số + toán tử biểu thức + - x / * ( ) % . (mirror keyboard số:
// 'x'→'*', ':'→'/') — KHÔNG space/chữ cái. Phím điều hướng luôn cho phép.
export const currency_keys_allowed = [
	'0',
	'1',
	'2',
	'3',
	'4',
	'5',
	'6',
	'7',
	'8',
	'9',
	'.',
	'+',
	'-',
	':',
	'/',
	'*',
	'x',
	'(',
	')',
	'%',
	'=',
	'enter',
	'tab',
	'escape',
	...text_keys_allowed
];
export const defaultValidation: {
	required: (fieldName?: string) => ValidationCompact | ValidationFull;
	minNumber?: (minValue: number, fieldName?: string) => ValidationCompact | ValidationFull;
	maxNumber?: (maxValue: number, fieldName?: string) => ValidationCompact | ValidationFull;
	isEmail?: (fieldName?: string) => ValidationCompact | ValidationFull;
	isPhone?: (fieldName?: string) => ValidationCompact | ValidationFull;
	// type='file' — validators nhận File[] (passed qua untrack(() => files))
	hasFile?: (fieldName?: string) => ValidationCompact | ValidationFull;
	maxFileSize?: (maxBytes: number, fieldName?: string) => ValidationCompact | ValidationFull;
	maxFiles?: (maxCount: number, fieldName?: string) => ValidationCompact | ValidationFull;
	isCurrency?: (fieldName?: string) => ValidationCompact | ValidationFull;
	// type='barcode' — validators nhận string[] (passed qua untrack(() => codes))
	hasBarcode?: (fieldName?: string) => ValidationCompact | ValidationFull;
} = {
	required: (fieldName) => {
		return {
			isValid(input) {
				if (typeof input === 'string' && input.length) return true;
				if (Array.isArray(input) && input.length) return true;
				return false;
			},
			message: {
				invalid: {
					en: `${fieldName ?? 'this field'} is required`,
					vi: `${fieldName ?? 'Trường này'} là bắt buộc`
				},
				valid: {
					en: `${fieldName ?? 'this field'} is valid`,
					vi: `${fieldName ?? 'Trường này'} hợp lệ`
				}
			}
		};
	},
	minNumber(minValue, fieldName) {
		return {
			isValid(input) {
				if (input && typeof input === 'string' && parseFloat(input) >= minValue) return true;
				return false;
			},
			message: {
				invalid: {
					en: `${fieldName ?? 'this field'} is required min number=${minValue}`
				},
				valid: {
					en: `${fieldName ?? 'this field'} is valid min number=${minValue}`
				}
			}
		};
	},
	maxNumber(maxValue, fieldName) {
		return {
			isValid(input) {
				if (input && typeof input === 'string' && parseFloat(input) <= maxValue) return true;
				return false;
			},
			message: {
				invalid: {
					en: `${fieldName ?? 'this field'} is required max number=${maxValue}`
				},
				valid: {
					en: `${fieldName ?? 'this field'} is valid max number=${maxValue}`
				}
			}
		};
	},
	isEmail(fieldName) {
		return {
			isValid(input) {
				const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
				if (input && typeof input === 'string' && emailRegex.test(input)) return true;
				return false;
			},
			message: {
				invalid: {
					en: `${fieldName ?? 'this field'} must be an email`
				},
				valid: {
					en: `${fieldName ?? 'this field'} is valid email`
				}
			}
		};
	},
	// Loose phone regex: cho phép số, +, space, dấu ( ) - # * ; độ dài 7–15 ký tự
	// (kiểm tra số quốc tế chỉ cần 10–15 chữ số, nhưng giữ loose để không chặn
	// số nội địa có dấu phân cách). Tuỳ chọn — dùng khi cần validate phone.
	isPhone(fieldName) {
		return {
			isValid(input) {
				const phoneRegex = /^\+?[0-9\s().\-#*]{7,15}$/;
				if (input && typeof input === 'string' && phoneRegex.test(input.trim())) return true;
				return false;
			},
			message: {
				invalid: {
					en: `${fieldName ?? 'this field'} must be a valid phone number`
				},
				valid: {
					en: `${fieldName ?? 'this field'} is a valid phone number`
				}
			}
		};
	},
	// type='file' — input là File[] (từ untrack(() => files))
	hasFile(fieldName) {
		return {
			isValid(files) {
				const list = files as File[] | undefined;
				if (list?.length) return true;
				return false;
			},
			message: {
				invalid: {
					en: `${fieldName ?? 'this field'} requires at least one file`,
					vi: `${fieldName ?? 'Trường này'} yêu cầu ít nhất một tệp`
				},
				valid: {
					en: `${fieldName ?? 'this field'} is valid`,
					vi: `${fieldName ?? 'Trường này'} hợp lệ`
				}
			}
		};
	},
	maxFileSize(maxBytes, fieldName) {
		const mb = (maxBytes / (1024 * 1024)).toFixed(maxBytes % (1024 * 1024) === 0 ? 0 : 1);
		return {
			isValid(files) {
				const list = files as File[] | undefined;
				if (!list?.length) return false;
				return list.every((f) => f.size <= maxBytes);
			},
			message: {
				invalid: {
					en: `${fieldName ?? 'this field'}: each file must be at most ${mb}MB`,
					vi: `${fieldName ?? 'Trường này'}: mỗi tệp tối đa ${mb}MB`
				},
				valid: {
					en: `${fieldName ?? 'this field'}: file size is valid`,
					vi: `${fieldName ?? 'Trường này'}: kích thước tệp hợp lệ`
				}
			}
		};
	},
	maxFiles(maxCount, fieldName) {
		return {
			isValid(files) {
				const list = files as File[] | undefined;
				if (!list?.length) return false;
				return list.length <= maxCount;
			},
			message: {
				invalid: {
					en: `${fieldName ?? 'this field'}: maximum ${maxCount} files`,
					vi: `${fieldName ?? 'Trường này'}: tối đa ${maxCount} tệp`
				},
				valid: {
					en: `${fieldName ?? 'this field'}: file count is valid`,
					vi: `${fieldName ?? 'Trường này'}: số lượng tệp hợp lệ`
				}
			}
		};
	},
	// type='currency' — input là chuỗi raw (số "1234" hoặc biểu thức "1234+5").
	// Chỉ chặn khi có nội dung nhưng KHÔNG parse được thành số (chữ cái lạ,
	// biểu thức gãy). minNumber/maxNumber dùng chung validators number (parseFloat).
	isCurrency(fieldName) {
		return {
			isValid(input) {
				const raw = input as string | undefined;
				if (!raw?.length) return true;
				const cleaned = raw.replaceAll('x', '*').replaceAll(':', '/').replace(/[+\-*/%()]/g, '');
				// Chỉ gồm digits + 1 dấu chấm → hợp lệ; khác → không parse
				return /^[0-9]*\.?[0-9]+$/.test(raw.replaceAll(/[^0-9.]/g, '')) || /^\d+$/.test(cleaned);
			},
			message: {
				invalid: {
					en: `${fieldName ?? 'this field'} must be a valid amount`,
					vi: `${fieldName ?? 'Trường này'} phải là số tiền hợp lệ`
				},
				valid: {
					en: `${fieldName ?? 'this field'} is a valid amount`,
					vi: `${fieldName ?? 'Trường này'} là số tiền hợp lệ`
				}
			}
		};
	},
	// type='barcode' — input là string[] (từ untrack(() => codes)). required →
	// ≥1 mã trong danh sách đã quét/nhập (mirror hasFile).
	hasBarcode(fieldName) {
		return {
			isValid(codes) {
				const list = codes as string[] | undefined;
				if (list?.length) return true;
				return false;
			},
			message: {
				invalid: {
					en: `${fieldName ?? 'this field'} requires at least one code`,
					vi: `${fieldName ?? 'Trường này'} yêu cầu ít nhất một mã`
				},
				valid: {
					en: `${fieldName ?? 'this field'} is valid`,
					vi: `${fieldName ?? 'Trường này'} hợp lệ`
				}
			}
		};
	}
};
export function createDefaultInputEvents(
	value: string | undefined,
	configs: InputConfigs,
	textFieldContext?: TextFieldContext,
	formContext?: FormConfigs
): InputProps['events'] {
	return [
		{
			events: {
				mousedown(e, data) {
					const event = e as MouseEvent;
					const target = data?.node;
					// if (configs.status.focus) event.preventDefault();
					if (event.detail == 2 && value?.length) {
						configs.status.selectAll = true;
						if (target instanceof HTMLInputElement && value?.length) {
							try {
								if (['text', 'search', 'url', 'tel', 'email', 'password'].includes(target.type)) {
									target.setSelectionRange(0, value.length);
								} else {
									target.select();
								}
							} catch (e) {
								// Ignore for unsupported types
							}
						}
					}
				},
				focus(e) {
					configs.input.status.focus = true;
					configs.status.focus = true;
					requestAnimationFrame(() => {
						configs.ref?.classList.add('animation-bounce');
						setTimeout(() => {
							configs.ref?.classList.remove('animation-bounce');
						}, configs.duration ?? 300);
					});
				},
				blur() {
					// Blur có thể được dispatch đồng bộ từ focus-sync effect. Ghi proxy
					// trong lúc effect tracking sẽ gây state_unsafe_mutation; chuyển sang
					// microtask để cập nhật cả Input và TextField sau effect hiện tại.
					queueMicrotask(() => {
						configs.input.status.focus = false;
						configs.status.focus = false;
						if (textFieldContext) textFieldContext.status.selectAll = false;
					});
				},
				keydown(e) {
					const event = e as KeyboardEvent;
					// Filter theo data type: email/phone chỉ nhận ký tự đúng.
					// Chỉ chặn ký tự in được (key.length === 1) — phím điều hướng/chức năng
					// (arrow, shift, enter, tab, escape, IME 'Process'…) luôn cho qua.
					// Skip khi đang giữ ctrl/meta/alt để cho phép copy-paste/select-all.
					// key ?? '' — CustomEvent từ visual keyboard chỉ có detail (không .key)
					// → rỗng, không chặn (trước đây toLowerCase() throw PAGEERROR).
					const k = (event.key ?? '').toLowerCase();
					if (k.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
						if (configs.type === 'email' && !email_keys_allowed.includes(k)) {
							event.preventDefault();
							return;
						}
						if (configs.type === 'phone' && !phone_keys_allowed.includes(k)) {
							event.preventDefault();
							return;
						}
						if (configs.type === 'currency' && !currency_keys_allowed.includes(k)) {
							event.preventDefault();
							return;
						}
					}
					if (k == 'enter' && textFieldContext?.onEnter) {
						textFieldContext.onEnter();
						if (!formContext?.validation.isValid) {
							event.preventDefault();
						}
					} else if (event.key == 'a' && event.ctrlKey) {
						configs.status.selectAll = true;
					} else if (k == 'tab' && textFieldContext?.onTab) {
						textFieldContext.onTab();
					}
				}
			}
		}
	];
}
