//$modules/schema.ts

const collectionsName = [
	'users',
	'webauthn_challenges',
	'name_roles',
	'permissions',
	'detail_roles',
	'user_status',
	'products',
	'product_variants',
	'product_variant_attributes',
	'inventory_stock',
	'inventory_lots',
	'stock_movements',
	'orders',
	'suppliers',
	// Lịch sử thay đổi supplier (timeline kiểu git: diff từng trường + restore theo thời điểm)
	'supplier_histories',
	'purchase_orders',
	'stock_transfers',
	'stock_takes',
	'brands',
	'categories',
	'branches',
	'payments',
	'order_returns',
	'pos_sessions',
	'promotions',
	'loyalty_transactions',
	'audit_logs',
	'notifications',
	'notification_templates',
	'conversations',
	'messages',
	'system',
	// Email log — log gửi email (queue/sent/failed) + retry
	'email_logs',
	'refresh_tokens',
	'token_rotation_logs',
	'system_secrets', // <-- dùng cho cbVault, xem clients.ts
	'user_preferences', // <-- MỚI: per-user preferences (theme/language/datatable), documentKey = userId
	'webauthn_credentials', // <-- MỚI: passkey/biometric credentials (WebAuthn), credentialId searchable unique
	// Phase 5 — Omnichannel E-commerce
	'carts',
	'checkouts',
	'shipments',
	'partykit_sync_state',
	// Phase 6 — Content / Blog
	'posts',
	'post_categories',
	// Phase 6 — Marketing
	'campaigns',
	// Phase 6 — Social media manager
	'social_accounts',
	'social_posts',
	// Chi phí vận hành (operating expenses)
	'operating_expenses',
	// Camera giám sát MVP
	'cameras',
	// Analytics — lịch sử biến động giá (giá nhập/giá bán)
	'price_history',
	// Quản lí công nợ 2 chiều (AR phải thu khách hàng / AP phải trả nhà cung cấp)
	'debts',
	// Lịch sử lần trả/thanh toán từng khoản nợ
	'debt_payments',
	// Phase 7 — Omnichannel sales sync (bán hàng đa kênh: Shopee/TikTok/Lazada/...)
	'channel_accounts',
	'channel_orders',
	// Unit catalog — danh mục đơn vị tính dùng chung giữa các variant (system-wide)
	'units',
	// Serial/IMEI tracking — hàng có mã định danh từng chiếc (SIM nhiều serial, điện thoại nhiều IMEI)
	'serial_numbers',
	// Lịch sử truy cập user (page/router analytics)
	'access_logs',
	// Secret Key API — key Bearer sk-... để gọi /api/agent/* từ ngoài (raw key hiển thị 1 lần, DB chỉ hash)
	'api_keys',
	// Trả hàng nhà cung cấp — trừ tồn + giảm công nợ phải trả
	'purchase_returns'
] as const;
const fieldTypes = [
	'string',
	'object',
	'array',
	'date',
	'null',
	'undefined',
	'number',
	'boolean'
] as const;
type FieldTypeMap = {
	string: string;
	object: Record<string, unknown>;
	array: unknown[];
	date: string;
	null: null;
	undefined: undefined;
	number: number;
	boolean: boolean;
};
export type CollectionName = (typeof collectionsName)[number];
type FieldTypes = (typeof fieldTypes)[number];
export const collectionSchemas = {
	users: {
		fields: {
			firstname: { type: 'string', searchable: true, sortable: true, selectable: true },
			midname: { type: 'string', searchable: true, sortable: true, selectable: true },
			lastname: { type: 'string', searchable: true, sortable: true, selectable: true },
			description: { type: 'string', searchable: true, sortable: false, selectable: true },

			// Batch 11 (profile yêu cầu 5): hồ sơ bổ sung — plain (không mật như
			// email/phone, không cần vault; profileEncrypted giữ nguyên không đổi).
			dob: { type: 'string', searchable: false, sortable: false, selectable: true },
			gender: { type: 'string', searchable: false, sortable: false, selectable: true },
			social: { type: 'string', searchable: false, sortable: false, selectable: true },

			// Batch 11 (profile yêu cầu 6): 2FA TOTP. Secret mã hoá bằng indexKey
			// (server-side — cần đọc lúc đăng nhập, không có mật khẩu user).
			totpSecretEncrypted: { type: 'string', searchable: false, sortable: false, selectable: false },
			totpEnabled: { type: 'boolean', searchable: false, sortable: false, selectable: false },
			totpCreatedAt: { type: 'string', searchable: false, sortable: false, selectable: false },

			// Tham chiếu tới name_roles theo DOCUMENT KEY (vd 'role-owner'), KHÔNG PHẢI field `name`
			// ('owner'). Chỗ nào cần lấy roleName dạng chuỗi ('owner'/'manager'/...) để đưa vào
			// ActorContext.roleName / PermissionChecker phải fetch name_roles.get({documentKey: roleId})
			// rồi đọc field `name`, chứ không dùng roleId trực tiếp làm roleName.
			roleId: {
				type: 'string',
				searchable: true,
				sortable: true,
				selectable: true,
				required: true
			},

			// Tham chiếu tới user_status.name — thay vì hardcode 'active' như trước,
			// giờ trỏ về catalog quản lý được (admin có thể thêm status mới qua UI)
			statusId: {
				type: 'string',
				searchable: true,
				sortable: true,
				selectable: true,
				required: true
			},

			emailBlindIndex: {
				type: 'string',
				searchable: true,
				sortable: false,
				selectable: false,
				required: true
			},
			phoneBlindIndex: {
				type: 'string',
				searchable: true,
				sortable: false,
				selectable: false,
				required: true
			},
			usernameBlindIndex: {
				type: 'string',
				searchable: true,
				sortable: false,
				selectable: false,
				required: true
			},

			emailEncrypted: {
				type: 'string',
				searchable: false,
				sortable: false,
				selectable: true,
				required: true
			},
			phoneEncrypted: {
				type: 'string',
				searchable: false,
				sortable: false,
				selectable: true,
				required: true
			},
			profileEncrypted: {
				type: 'string',
				searchable: false,
				sortable: false,
				selectable: true,
				required: true
			},

			vaultSaltB64: {
				type: 'string',
				searchable: false,
				sortable: false,
				selectable: true,
				required: true
			},
			vaultDekIvB64: {
				type: 'string',
				searchable: false,
				sortable: false,
				selectable: true,
				required: true
			},
			vaultWrappedDekB64: {
				type: 'string',
				searchable: false,
				sortable: false,
				selectable: true,
				required: true
			},

			authMethod: {
				type: 'string',
				searchable: true,
				sortable: false,
				selectable: true,
				required: true
			},
			webauthnCredentials: {
				type: 'array',
				searchable: false,
				sortable: false,
				selectable: false,
				required: true
			},
			webauthnUserHandle: {
				type: 'string',
				searchable: true,
				sortable: false,
				selectable: true,
				required: true
			},

			mfaEnabled: {
				type: 'boolean',
				searchable: true,
				sortable: false,
				selectable: true,
				required: true
			},
			lastLoginAt: {
				type: 'string',
				searchable: false,
				sortable: true,
				selectable: true
			},
			lastLoginIp: {
				type: 'string',
				searchable: false,
				sortable: false,
				selectable: false
			},
			// Avatar self-service — URL ảnh public (HF Space host), user tự đổi qua /profile
			avatarUrl: {
				type: 'string',
				searchable: false,
				sortable: false,
				selectable: true
			},
			remember: {
				type: 'boolean',
				searchable: false,
				sortable: false,
				selectable: false,
				required: true
			},

			// === Password reset flow (Task 1) — optional, hashed token tìm qua search API ===
			passwordResetTokenHash: { type: 'string', searchable: true, sortable: false, selectable: false },
			passwordResetTokenExpiresAt: { type: 'string', searchable: false, sortable: false, selectable: false },

			// === Email verification flow (Task 2) — optional ===
			emailVerificationTokenHash: { type: 'string', searchable: true, sortable: false, selectable: false },
			emailVerifiedAt: { type: 'string', searchable: false, sortable: false, selectable: true },

			// Chỉ áp dụng cho role 'customer' — nhân viên/quản lý không cần các field này
			customerTierEncrypted: {
				type: 'string',
				searchable: false,
				sortable: false,
				selectable: true
			},
			loyaltyPoints: { type: 'number', searchable: true, sortable: true, selectable: true },

			// Chỉ áp dụng cho role 'staff'/'manager' — gắn nhân viên với chi nhánh/kho cụ thể
			branchId: {
				type: 'string',
				searchable: true,
				sortable: false,
				selectable: true
			},

			createdAt: {
				type: 'date',
				searchable: true,
				sortable: true,
				selectable: true
			},
			updatedAt: {
				type: 'date',
				searchable: false,
				sortable: true,
				selectable: true
			},
			deletedAt: {
				type: 'date',
				searchable: true,
				sortable: false,
				selectable: false
			}
		}
	},

	webauthn_challenges: {
		fields: {
			challenge: { type: 'string', searchable: false, sortable: false, selectable: true },
			emailBlindIndex: { type: 'string', searchable: false, sortable: false, selectable: true },
			normalizedEmail: { type: 'string', searchable: false, sortable: false, selectable: true },
			passwordEncryptedTemp: {
				type: 'object',
				searchable: false,
				sortable: false,
				selectable: true
			},
			nameTemp: { type: 'string', searchable: false, sortable: false, selectable: true },
			roleTemp: { type: 'string', searchable: false, sortable: false, selectable: true },
			userHandle: { type: 'string', searchable: false, sortable: false, selectable: true },
			createdAt: { type: 'date', searchable: false, sortable: false, selectable: true }
		}
	},

	webauthn_credentials: {
		fields: {
			credentialId: { type: 'string', searchable: true, sortable: false, selectable: true },
			userId: { type: 'string', searchable: true, sortable: false, selectable: true },
			publicKey: { type: 'string', searchable: false, sortable: false, selectable: true },
			counter: { type: 'number', searchable: false, sortable: false, selectable: true },
			transports: { type: 'array', searchable: false, sortable: false, selectable: true },
			deviceType: { type: 'string', searchable: false, sortable: false, selectable: true },
			backedUp: { type: 'boolean', searchable: false, sortable: false, selectable: true },
			name: { type: 'string', searchable: true, sortable: false, selectable: true },
			createdAt: { type: 'date', searchable: false, sortable: false, selectable: true },
			lastUsedAt: { type: 'date', searchable: false, sortable: false, selectable: true }
		}
	},

	// ===== Danh mục vai trò — cố định 4 role, nhưng để dạng collection thay vì
	// enum cứng để sau này mở rộng (ví dụ thêm 'accountant', 'warehouse_staff')
	// mà không cần sửa code/migration schema =====
	name_roles: {
		fields: {
			name: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'owner' | 'manager' | 'staff' | 'customer'
			displayName: { type: 'string', searchable: true, sortable: false, selectable: true }, // tên hiển thị UI, đa ngôn ngữ nếu cần
			description: { type: 'string', searchable: true, sortable: false, selectable: true },

			// Cấp bậc phân quyền — dùng để so sánh nhanh "role A có cao hơn role B không"
			// mà không cần join permissions mỗi lần (owner=100, manager=50, staff=10, customer=0)
			level: { type: 'number', searchable: true, sortable: true, selectable: true },

			// Chặn xoá/sửa các role hệ thống (owner/manager/staff/customer) qua UI quản trị,
			// chỉ cho phép thêm role TUỲ CHỈNH mới (isSystem: false)
			isSystem: { type: 'boolean', searchable: true, sortable: false, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Danh mục hành động có thể phân quyền — dạng "resource:action" =====
	permissions: {
		fields: {
			key: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'products:create', 'orders:refund', 'users:manage'
			resource: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'products' | 'orders' | 'users' | 'inventory' | 'reports'
			action: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'create' | 'read' | 'update' | 'delete' | 'refund' | 'manage'
			description: { type: 'string', searchable: true, sortable: false, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Bảng nối role <-> permission (many-to-many) — đây là trái tim của RBAC =====
	detail_roles: {
		fields: {
			roleName: { type: 'string', searchable: true, sortable: true, selectable: true }, // tham chiếu name_roles.name
			permissionKey: { type: 'string', searchable: true, sortable: true, selectable: true }, // tham chiếu permissions.key
			// Cho phép override phạm vi (ví dụ 'staff' chỉ được sửa sản phẩm của branch mình, không phải toàn hệ thống)
			scope: { type: 'string', searchable: true, sortable: false, selectable: true }, // 'all' | 'own_branch' | 'own_records'
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Danh mục trạng thái tài khoản user =====
	user_status: {
		fields: {
			name: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'active' | 'suspended' | 'banned' | 'pending_verification'
			description: { type: 'string', searchable: true, sortable: true, selectable: true },
			// User ở status này có được phép login không (dùng check nhanh ở route login)
			canLogin: { type: 'boolean', searchable: true, sortable: false, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	products: {
		fields: {
			name: { type: 'string', searchable: true, sortable: true, selectable: true },
			description: { type: 'string', searchable: true, sortable: false, selectable: true },
			categoryId: { type: 'string', searchable: true, sortable: true, selectable: true },
			brandId: { type: 'string', searchable: true, sortable: false, selectable: true },

			// Sản phẩm có biến thể hay không — nếu false, tạo đúng 1 variant "mặc định"
			// khi tạo product, để mọi logic phía sau (inventory, orders) đều thống nhất
			// luôn thao tác qua variantId, không phải rẽ nhánh "có/không biến thể"
			hasVariants: { type: 'boolean', searchable: true, sortable: false, selectable: true },

			// Danh sách CÁC LOẠI thuộc tính biến thể mà sản phẩm này dùng
			// vd: [{ name: "size", options: ["S","M","L"] }, { name: "color", options: ["đỏ","xanh"] }]
			variantAttributes: { type: 'array', searchable: false, sortable: false, selectable: true },

			imageUrl: { type: 'string', searchable: false, sortable: false, selectable: true },
			status: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'active' | 'discontinued' | 'draft'

			createdBy: { type: 'string', searchable: true, sortable: false, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			deletedAt: { type: 'date', searchable: false, sortable: false, selectable: false }
		}
	},

	// ===== Biến thể — đơn vị bán hàng THỰC SỰ, mỗi variant = 1 SKU riêng =====
	product_variants: {
		fields: {
			productId: { type: 'string', searchable: true, sortable: false, selectable: true },
			sku: { type: 'string', searchable: true, sortable: false, selectable: true }, // duy nhất, vd "AT-S-DO"
			barcode: { type: 'string', searchable: true, sortable: false, selectable: true }, // legacy: mã đầu tiên của barcodes
			barcodes: { type: 'array', searchable: false, sortable: false, selectable: true },
			unitId: { type: 'string', searchable: true, sortable: false, selectable: true },
			unitName: { type: 'string', searchable: true, sortable: false, selectable: true },

			// Cặp thuộc tính xác định biến thể này — vd { size: "S", color: "đỏ" }
			// Lưu dạng object phẳng thay vì array để query trực tiếp WHERE attributes.size = "S"
			attributes: { type: 'object', searchable: false, sortable: false, selectable: true },

			// Tên hiển thị đầy đủ, tự sinh lúc tạo — vd "Áo thun - S - Đỏ", tránh phải join products + format lại mỗi lần hiển thị
			displayName: { type: 'string', searchable: true, sortable: false, selectable: true },

			// Ghi chú nội bộ về biến thể (tuỳ chọn)
			notes: { type: 'string', searchable: false, sortable: false, selectable: true },

			price: { type: 'number', searchable: true, sortable: true, selectable: true },
			costPrice: { type: 'number', searchable: false, sortable: true, selectable: true },
			weight: { type: 'number', searchable: false, sortable: false, selectable: true }, // phục vụ tính phí ship nếu cần

			trackLot: { type: 'boolean', searchable: true, sortable: false, selectable: true },
			trackExpiry: { type: 'boolean', searchable: true, sortable: false, selectable: true },
			// Serial/IMEI tracking: variant có mã định danh từng chiếc → POS bắt buộc chọn serial cụ thể
			trackSerial: { type: 'boolean', searchable: true, sortable: false, selectable: true },
			// Đơn vị quy đổi (P2): đơn vị nhỏ nhất là base — [{ name, factor, price? }]
			// vd chai factor 1, lốc factor 6, thùng factor 24; price = giá bán theo đơn vị đó (tuỳ chọn)
			units: { type: 'array', searchable: false, sortable: false, selectable: true },
			lowStockThreshold: { type: 'number', searchable: false, sortable: false, selectable: true },

			imageUrl: { type: 'string', searchable: false, sortable: false, selectable: true }, // ảnh riêng cho biến thể (vd ảnh theo màu)
			status: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'active' | 'discontinued'

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			deletedAt: { type: 'date', searchable: false, sortable: false, selectable: false }
		}
	},
	product_variant_attributes: {
		fields: {
			variantId: { type: 'string', searchable: true, sortable: false, selectable: true },
			attributeTypeName: { type: 'string', searchable: true, sortable: false, selectable: true }, // "size"
			value: { type: 'string', searchable: true, sortable: false, selectable: true }, // "S"
			createdAt: { type: 'date', searchable: false, sortable: false, selectable: true }
		}
	},

	// Danh mục Unit dùng chung; Variant giữ factor/barcode theo từng VariantUnit.
	units: {
		fields: {
			name: { type: 'string', searchable: true, sortable: true, selectable: true },
			status: { type: 'string', searchable: true, sortable: true, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			deletedAt: { type: 'date', searchable: false, sortable: false, selectable: false }
		}
	},

	// ===== Tồn kho — giờ gắn với variantId, KHÔNG còn productId =====
	inventory_stock: {
		fields: {
			variantId: { type: 'string', searchable: true, sortable: false, selectable: true },
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true },
			quantityOnHand: { type: 'number', searchable: true, sortable: true, selectable: true },
			quantityReserved: { type: 'number', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: false, sortable: true, selectable: true }
		}
	},

	inventory_lots: {
		fields: {
			variantId: { type: 'string', searchable: true, sortable: false, selectable: true },
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true },
			lotNumber: { type: 'string', searchable: true, sortable: false, selectable: true },
			quantityOnHand: { type: 'number', searchable: true, sortable: true, selectable: true },
			manufacturedAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			expiresAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			receivedAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			supplierId: { type: 'string', searchable: true, sortable: false, selectable: true },
			status: { type: 'string', searchable: true, sortable: true, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	stock_movements: {
		fields: {
			variantId: { type: 'string', searchable: true, sortable: false, selectable: true },
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true },
			lotId: { type: 'string', searchable: true, sortable: false, selectable: true },

			type: { type: 'string', searchable: true, sortable: true, selectable: true },
			quantity: { type: 'number', searchable: false, sortable: false, selectable: true },
			quantityBefore: { type: 'number', searchable: false, sortable: false, selectable: true },
			quantityAfter: { type: 'number', searchable: false, sortable: false, selectable: true },

			referenceType: { type: 'string', searchable: true, sortable: false, selectable: true },
			referenceId: { type: 'string', searchable: true, sortable: false, selectable: true },

			performedBy: { type: 'string', searchable: true, sortable: false, selectable: true },
			note: { type: 'string', searchable: false, sortable: false, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// orders.items giờ chứa variantId thay vì productId — xem phần "items" bên dưới (không cần đổi schema, chỉ đổi shape của array item)
	orders: {
		fields: {
			orderCode: { type: 'string', searchable: true, sortable: false, selectable: true },
			customerId: { type: 'string', searchable: true, sortable: false, selectable: true },
			staffId: { type: 'string', searchable: true, sortable: false, selectable: true },
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true },
			status: { type: 'string', searchable: true, sortable: true, selectable: true },
			items: { type: 'array', searchable: false, sortable: false, selectable: true }, // [{ variantId, lotId?, quantity, price }]
			totalAmount: { type: 'number', searchable: true, sortable: true, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},
	// ===== Nhà cung cấp =====
	suppliers: {
		fields: {
			name: { type: 'string', searchable: true, sortable: true, selectable: true },
			contactPerson: { type: 'string', searchable: true, sortable: false, selectable: true },
			phoneEncrypted: { type: 'string', searchable: false, sortable: false, selectable: true }, // thông tin liên hệ NCC, mã hoá vì có thể nhạy cảm tuỳ chính sách
			phoneBlindIndex: { type: 'string', searchable: true, sortable: false, selectable: false },
			address: { type: 'string', searchable: false, sortable: false, selectable: true },
			status: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'active' | 'inactive'
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Lịch sử thay đổi supplier (timeline diff + restore) =====
	// 1 doc / 1 lần thay đổi: {supplierId, at, actorId, actorName, type: 'update'|'restore',
	// changes: [{field, before, after}]} — before/after serialize JSON string để so sánh được cả mảng/object.
	supplier_histories: {
		fields: {
			supplierId: { type: 'string', searchable: true, sortable: false, selectable: true },
			type: { type: 'string', searchable: true, sortable: false, selectable: true },
			actorId: { type: 'string', searchable: true, sortable: false, selectable: true },
			actorName: { type: 'string', searchable: false, sortable: false, selectable: true },
			changes: { type: 'array', searchable: false, sortable: false, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Phiếu nhập hàng (Purchase Order) =====
	purchase_orders: {
		fields: {
			poCode: { type: 'string', searchable: true, sortable: false, selectable: true },
			supplierId: { type: 'string', searchable: true, sortable: false, selectable: true },
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true },
			status: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'draft' | 'ordered' | 'partially_received' | 'received' | 'cancelled'
			items: { type: 'array', searchable: false, sortable: false, selectable: true }, // [{ variantId, quantity, unitCost, lotNumber?, expiresAt?, voucher? {type 'money'|'gift', value?/giftVariantId?+giftQuantity?, unitCostEffective? } }]
			totalCost: { type: 'number', searchable: true, sortable: true, selectable: true },
			// Voucher nhập hàng cấp phiếu (khuyến mãi TỪ NCC khi nhập — không phải promotions bán hàng):
			// [{ type: 'money', value, note? }] — giảm tiền trên tổng đơn nhập. Optional (backward compatible).
			vouchers: { type: 'array', searchable: false, sortable: false, selectable: true },
			source: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'quick' | 'order'
			receiptImages: { type: 'array', searchable: false, sortable: false, selectable: false }, // base64 data URLs — chỉ trả qua get endpoint
			createdBy: { type: 'string', searchable: true, sortable: false, selectable: true },
			approvedBy: { type: 'string', searchable: false, sortable: false, selectable: true }, // owner/manager duyệt — audit trail
			expectedAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			receivedAt: { type: 'date', searchable: false, sortable: true, selectable: true },
			// Ghi chú phiếu nhập — service đã dùng từ trước (createQuickPurchase), schema khai báo trước đó thiếu
			note: { type: 'string', searchable: false, sortable: false, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Chuyển kho giữa các chi nhánh =====
	stock_transfers: {
		fields: {
			transferCode: { type: 'string', searchable: true, sortable: false, selectable: true },
			fromBranchId: { type: 'string', searchable: true, sortable: false, selectable: true },
			toBranchId: { type: 'string', searchable: true, sortable: false, selectable: true },
			status: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'pending' | 'in_transit' | 'completed' | 'cancelled'
			// [{ productId, quantity, lotId? }] — service dùng variantId (schema cũ ghi productId, giữ tên field products/productId cho tương thích)
			items: { type: 'array', searchable: false, sortable: false, selectable: true },
			requestedBy: { type: 'string', searchable: true, sortable: false, selectable: true },
			approvedBy: { type: 'string', searchable: false, sortable: false, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			completedAt: { type: 'date', searchable: false, sortable: true, selectable: true }
		}
	},

	// ===== Kiểm kê kho (Stock Take / Audit) — đối soát tồn thực tế vs tồn hệ thống =====
	stock_takes: {
		fields: {
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true },
			status: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'in_progress' | 'completed' | 'cancelled'
			items: { type: 'array', searchable: false, sortable: false, selectable: true }, // [{ productId, lotId?, systemQuantity, countedQuantity, variance }]
			performedBy: { type: 'string', searchable: true, sortable: false, selectable: true },
			startedAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			completedAt: { type: 'date', searchable: false, sortable: true, selectable: true }
		}
	},
	// ===== Serial/IMEI — mã định danh từng chiếc hàng (SIM nhiều serial, điện thoại nhiều IMEI) =====
	serial_numbers: {
		fields: {
			variantId: { type: 'string', searchable: true, sortable: false, selectable: true, required: true },
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true, required: true },
			// Serial/IMEI — duy nhất trong phạm vi 1 variant
			serial: { type: 'string', searchable: true, sortable: false, selectable: true, required: true },

			// 'in_stock' | 'sold' | 'returned' | 'defective'
			status: { type: 'string', searchable: true, sortable: true, selectable: true, required: true },

			lotId: { type: 'string', searchable: true, sortable: false, selectable: true },
			orderId: { type: 'string', searchable: true, sortable: false, selectable: true },

			receivedAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			soldAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			notes: { type: 'string', searchable: false, sortable: false, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	brands: {
		fields: {
			name: { type: 'string', searchable: true, sortable: true, selectable: true },
			slug: { type: 'string', searchable: true, sortable: false, selectable: true }, // "nike" — dùng cho URL, đảm bảo duy nhất
			logoUrl: { type: 'string', searchable: false, sortable: false, selectable: true },
			description: { type: 'string', searchable: false, sortable: false, selectable: true },
			status: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'active' | 'inactive'
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},
	categories: {
		fields: {
			name: { type: 'string', searchable: true, sortable: true, selectable: true },
			slug: { type: 'string', searchable: true, sortable: false, selectable: true },
			parentId: { type: 'string', searchable: true, sortable: false, selectable: true }, // hỗ trợ category lồng nhau (vd "Thời trang > Nam > Áo")
			status: { type: 'string', searchable: true, sortable: true, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},
	branches: {
		fields: {
			name: { type: 'string', searchable: true, sortable: true, selectable: true },
			address: { type: 'string', searchable: false, sortable: false, selectable: true },
			managerId: { type: 'string', searchable: true, sortable: false, selectable: true },
			isWarehouse: { type: 'boolean', searchable: true, sortable: false, selectable: true }, // true = kho tổng, false = cửa hàng bán lẻ
			status: { type: 'string', searchable: true, sortable: true, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},
	payments: {
		fields: {
			orderId: { type: 'string', searchable: true, sortable: false, selectable: true },
			paymentCode: { type: 'string', searchable: true, sortable: false, selectable: true },

			// 'cash' | 'credit_card' | 'bank_transfer' | 'e_wallet' | 'loyalty_points'
			method: { type: 'string', searchable: true, sortable: false, selectable: true },
			amount: { type: 'number', searchable: true, sortable: true, selectable: true },

			// 'pending' | 'completed' | 'failed' | 'refunded'
			status: { type: 'string', searchable: true, sortable: true, selectable: true },

			transactionReference: { type: 'string', searchable: true, sortable: false, selectable: true }, // Mã giao dịch Bank/VNPAY/Momo/Stripe
			notes: { type: 'string', searchable: false, sortable: false, selectable: true },

			processedBy: { type: 'string', searchable: true, sortable: false, selectable: true }, // staffId
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Đổi / Trả hàng =====
	order_returns: {
		fields: {
			returnCode: { type: 'string', searchable: true, sortable: false, selectable: true },
			orderId: { type: 'string', searchable: true, sortable: false, selectable: true },
			// originBranchId — chi nhánh bán gốc (nơi đơn hàng được tạo); returnBranchId — chi nhánh xử lý đổi trả (nơi hoàn tồn khi completed).
			// Tách riêng để hỗ trợ đổi trả KHÁC chi nhánh: khách mua ở A nhưng trả ở B.
			originBranchId: { type: 'string', searchable: true, sortable: false, selectable: true }, // chi nhánh bán gốc
			returnBranchId: { type: 'string', searchable: true, sortable: false, selectable: true }, // chi nhánh xử lý đổi trả
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true }, // DEPRECATED — giữ tương thích dữ liệu cũ, = returnBranchId
			customerId: { type: 'string', searchable: true, sortable: false, selectable: true },

			// [{ variantId, lotId?, quantity, refundUnitPrice, reason }]
			items: { type: 'array', searchable: false, sortable: false, selectable: true },

			totalRefundAmount: { type: 'number', searchable: true, sortable: true, selectable: true },
			// 'requested' | 'approved' | 'completed' | 'rejected'
			status: { type: 'string', searchable: true, sortable: true, selectable: true },

			handledBy: { type: 'string', searchable: true, sortable: false, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: false, sortable: true, selectable: true }
		}
	},
	// ===== Phiên làm việc / Ca thu ngân =====
	pos_sessions: {
		fields: {
			sessionCode: { type: 'string', searchable: true, sortable: false, selectable: true },
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true },
			staffId: { type: 'string', searchable: true, sortable: false, selectable: true },

			openingBalance: { type: 'number', searchable: false, sortable: false, selectable: true }, // Tiền đầu ca trong két
			closingBalance: { type: 'number', searchable: false, sortable: false, selectable: true }, // Tiền thực tế lúc kiểm két cuối ca
			expectedBalance: { type: 'number', searchable: false, sortable: false, selectable: true }, // Tiền lý thuyết = đầu ca + doanh thu tiền mặt
			cashDifference: { type: 'number', searchable: true, sortable: true, selectable: true }, // Chênh lệch (thừa/thiếu)

			// 'open' | 'closed'
			status: { type: 'string', searchable: true, sortable: true, selectable: true },

			openedAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			closedAt: { type: 'date', searchable: false, sortable: true, selectable: true },
			notes: { type: 'string', searchable: false, sortable: false, selectable: true }
		}
	},
	// ===== Chương trình khuyến mãi & Mã giảm giá =====
	promotions: {
		fields: {
			code: { type: 'string', searchable: true, sortable: true, selectable: true }, // ví dụ: "SUMMER2026"
			name: { type: 'string', searchable: true, sortable: false, selectable: true },

			// 'percentage' | 'fixed_amount' | 'buy_x_get_y'
			type: { type: 'string', searchable: true, sortable: false, selectable: true },
			value: { type: 'number', searchable: false, sortable: false, selectable: true }, // % giảm hoặc số tiền giảm

			minOrderValue: { type: 'number', searchable: false, sortable: false, selectable: true },
			maxDiscountAmount: { type: 'number', searchable: false, sortable: false, selectable: true },

			usageLimit: { type: 'number', searchable: false, sortable: false, selectable: true },
			usageCount: { type: 'number', searchable: true, sortable: true, selectable: true },

			status: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'active' | 'expired' | 'disabled'
			startAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			endAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Lịch sử biến động điểm thưởng khách hàng =====
	loyalty_transactions: {
		fields: {
			customerId: { type: 'string', searchable: true, sortable: false, selectable: true },
			orderId: { type: 'string', searchable: true, sortable: false, selectable: true },

			// 'earn' | 'redeem' | 'expire' | 'adjustment'
			type: { type: 'string', searchable: true, sortable: false, selectable: true },
			points: { type: 'number', searchable: true, sortable: true, selectable: true }, // số dương nếu cộng, âm nếu trừ
			balanceAfter: { type: 'number', searchable: false, sortable: false, selectable: true },

			description: { type: 'string', searchable: false, sortable: false, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	}, // ===== Nhật ký thao tác quản trị & an ninh =====
	audit_logs: {
		fields: {
			userId: { type: 'string', searchable: true, sortable: false, selectable: true },
			userRole: { type: 'string', searchable: true, sortable: false, selectable: true },

			action: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'CREATE', 'UPDATE', 'DELETE', 'EXPORT', 'LOGIN_FAILED'
			collectionName: { type: 'string', searchable: true, sortable: true, selectable: true },
			documentId: { type: 'string', searchable: true, sortable: false, selectable: true },

			ipAddress: { type: 'string', searchable: true, sortable: false, selectable: true },
			userAgent: { type: 'string', searchable: false, sortable: false, selectable: true },

			// Chi tiết thay đổi { before: {...}, after: {...} }
			changes: { type: 'object', searchable: false, sortable: false, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},
	// ===== Thông báo gửi tới người dùng =====
	// Định nghĩa lại theo NotificationService (admin notifications page):
	// type: 'info' | 'success' | 'warning' | 'error' | 'order' | 'stock' | 'system';
	// userId null (MISSING) = broadcast cho mọi user.
	notifications: {
		fields: {
			notificationId: { type: 'string', searchable: true, sortable: false, selectable: true },
			userId: { type: 'string', searchable: true, sortable: false, selectable: true }, // null = broadcast

			// 'info' | 'success' | 'warning' | 'error' | 'order' | 'stock' | 'system'
			type: { type: 'string', searchable: true, sortable: false, selectable: true },

			title: { type: 'string', searchable: true, sortable: false, selectable: true },
			body: { type: 'string', searchable: false, sortable: false, selectable: true },

			// Link điều hướng khi bấm thông báo (tuỳ chọn)
			link: { type: 'string', searchable: false, sortable: false, selectable: true },

			// true = broadcast không gắn userId
			broadcast: { type: 'boolean', searchable: true, sortable: false, selectable: true },

			isRead: { type: 'boolean', searchable: true, sortable: true, selectable: true },
			readAt: { type: 'date', searchable: false, sortable: true, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Mẫu thông báo (Template hỗ trợ biến động & đa ngôn ngữ) =====
	notification_templates: {
		fields: {
			code: { type: 'string', searchable: true, sortable: true, selectable: true }, // ví dụ: "ORDER_CREATED_CUSTOMER"
			titleTemplate: { type: 'string', searchable: false, sortable: false, selectable: true }, // "Đơn hàng {{orderCode}} đã tạo thành công"
			bodyTemplate: { type: 'string', searchable: false, sortable: false, selectable: true },

			// 'email' | 'sms' | 'in_app' | 'push'
			channel: { type: 'string', searchable: true, sortable: false, selectable: true },

			status: { type: 'string', searchable: true, sortable: true, selectable: true }, // 'active' | 'inactive'
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	}, // ===== Hộp thoại / Phòng chat =====
	conversations: {
		fields: {
			// 'internal_staff' (Chat nội bộ) | 'customer_support' (CSKH) | 'group'
			type: { type: 'string', searchable: true, sortable: false, selectable: true },

			title: { type: 'string', searchable: true, sortable: false, selectable: true }, // Tên nhóm chat (nếu có)

			// Danh sách userId tham gia chat
			participantIds: { type: 'array', searchable: false, sortable: false, selectable: true },

			// Nếu là chat CSKH -> gắn trực tiếp với khách hàng và chi nhánh phụ trách
			customerId: { type: 'string', searchable: true, sortable: false, selectable: true },
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true },

			// Trích dẫn tin nhắn mới nhất để hiển thị nhanh trên UI danh sách hội thoại
			lastMessageText: { type: 'string', searchable: false, sortable: false, selectable: true },
			lastMessageAt: { type: 'date', searchable: true, sortable: true, selectable: true },

			// 'open' | 'resolved' | 'archived'
			status: { type: 'string', searchable: true, sortable: true, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: false, sortable: true, selectable: true }
		}
	},

	// ===== Chi tiết Tin nhắn =====
	// Định nghĩa lại theo MessageService (admin messages page — thread-based, không E2EE;
	// chat E2EE cũ chưa build nên fields contentType/contentEncrypted/mediaUrl bỏ đi).
	messages: {
		fields: {
			messageId: { type: 'string', searchable: true, sortable: false, selectable: true },
			threadId: { type: 'string', searchable: true, sortable: false, selectable: true },
			senderId: { type: 'string', searchable: true, sortable: false, selectable: true },
			senderName: { type: 'string', searchable: false, sortable: false, selectable: true },

			// Danh sách userId nhận tin
			recipientIds: { type: 'array', searchable: false, sortable: false, selectable: true },

			subject: { type: 'string', searchable: true, sortable: false, selectable: true },
			body: { type: 'string', searchable: false, sortable: false, selectable: true },

			// Đính kèm: [{ name, url, size }]
			attachments: { type: 'array', searchable: false, sortable: false, selectable: true },

			// Mảng các userId đã đọc tin nhắn này
			isReadBy: { type: 'array', searchable: false, sortable: false, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},
	system: {
		fields: {
			initApp: { type: 'object', searchable: true, sortable: false, selectable: true }
		}
	},
	// ===== Log gửi email (queue/sent/failed) — EmailLogService =====
	email_logs: {
		fields: {
			emailId: { type: 'string', searchable: true, sortable: false, selectable: true },
			to: { type: 'string', searchable: false, sortable: false, selectable: true },
			subject: { type: 'string', searchable: true, sortable: false, selectable: true },

			// Tên template email (vd 'verify-email', 'reset-password')
			template: { type: 'string', searchable: true, sortable: true, selectable: true },

			// 'queued' | 'sent' | 'failed'
			status: { type: 'string', searchable: true, sortable: true, selectable: true },
			error: { type: 'string', searchable: false, sortable: false, selectable: true },
			sentAt: { type: 'date', searchable: false, sortable: true, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			relatedType: { type: 'string', searchable: true, sortable: false, selectable: true },
			relatedId: { type: 'string', searchable: true, sortable: false, selectable: true }
		}
	},
	refresh_tokens: {
		fields: {
			// ===== Khóa chính & Tham chiếu =====
			userId: { type: 'string', searchable: true, sortable: false, selectable: true },

			// Hash của refresh token (KHÔNG lưu token thô vì security)
			// Token được hash trước khi lưu — so sánh hash khi verify
			tokenHash: { type: 'string', searchable: true, sortable: false, selectable: false },

			// ===== Metadata Token =====
			// Family ID để detect token reuse attack (rotation chain)
			// Nếu user submit token cũ → invalidate toàn bộ family
			familyId: { type: 'string', searchable: true, sortable: false, selectable: true },

			// Thế hệ token trong family này (theo dõi rotation)
			generation: { type: 'number', searchable: false, sortable: false, selectable: true },

			expiresAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			isRevoked: { type: 'boolean', searchable: true, sortable: false, selectable: true },
			revokedAt: { type: 'date', searchable: false, sortable: true, selectable: true },
			revokedReason: { type: 'string', searchable: true, sortable: false, selectable: true },
			// 'logout' | 'password_changed' | 'suspicious_activity' | 'manual' | 'device_logout'

			// ===== Device & Security Tracking =====
			// Để detect unauthorized access từ device/IP khác
			deviceId: { type: 'string', searchable: true, sortable: false, selectable: true },
			deviceNameEncrypted: { type: 'string', searchable: false, sortable: false, selectable: true },
			deviceTypeEncrypted: { type: 'string', searchable: false, sortable: false, selectable: true },
			// 'web' | 'mobile_ios' | 'mobile_android' | 'desktop'

			ipAddress: { type: 'string', searchable: true, sortable: false, selectable: false }, // audit
			userAgent: { type: 'string', searchable: false, sortable: false, selectable: false }, // audit

			// ===== Sử dụng & Audit =====
			lastUsedAt: { type: 'date', searchable: false, sortable: true, selectable: true },
			usageCount: { type: 'number', searchable: false, sortable: false, selectable: true },

			// Ghi lại mỗi lần refresh -> audit trail
			refreshHistory: { type: 'array', searchable: false, sortable: false, selectable: true },
			// [{ refreshedAt, ipAddress, newTokenHash, generation }]

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Optional: Token Rotation Audit (chi tiết hơn) =====
	token_rotation_logs: {
		fields: {
			userId: { type: 'string', searchable: true, sortable: false, selectable: true },
			oldTokenHash: { type: 'string', searchable: false, sortable: false, selectable: false },
			newTokenHash: { type: 'string', searchable: false, sortable: false, selectable: false },

			action: { type: 'string', searchable: true, sortable: true, selectable: true },
			// 'rotated' | 'revoked' | 'reuse_detected' | 'expired'

			familyId: { type: 'string', searchable: true, sortable: false, selectable: true },
			generation: { type: 'number', searchable: false, sortable: false, selectable: true },

			ipAddress: { type: 'string', searchable: true, sortable: false, selectable: false },
			reason: { type: 'string', searchable: false, sortable: false, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},
	system_secrets: {
		fields: {
			type: { type: 'string', searchable: false, sortable: false, selectable: true },
			publicKeyB64: { type: 'string', searchable: false, sortable: false, selectable: true },
			privateKeyEncrypted: { type: 'object', searchable: false, sortable: false, selectable: true },
			saltB64: { type: 'string', searchable: false, sortable: false, selectable: true },
			dekIvB64: { type: 'string', searchable: false, sortable: false, selectable: true },
			wrappedDekB64: { type: 'string', searchable: false, sortable: false, selectable: true },
			version: { type: 'number', searchable: false, sortable: false, selectable: true },
			createdAt: { type: 'date', searchable: false, sortable: false, selectable: true },
			rotatedAt: { type: 'date', searchable: false, sortable: false, selectable: true }
		}
	},

	// ===== Per-user preferences (theme/language/datatable) =====
	// documentKey = userId (không có field ID riêng) — 1 user 1 document.
	// Mọi field đều optional + không index: đọc theo key, không list/query theo field.
	user_preferences: {
		fields: {
			// 'light' | 'dark' | 'system' — undefined = user chưa chọn (fallback hệ thống)
			theme: { type: 'string', searchable: false, sortable: false, selectable: true },

			// 'vi' | 'en' — undefined = chưa chọn (fallback system defaultLang)
			language: { type: 'string', searchable: false, sortable: false, selectable: true },

			// Record<routePath, { columnWidths, stickyColumns, aggregations, pageSize }>
			datatable: { type: 'object', searchable: false, sortable: false, selectable: true },

			updatedAt: { type: 'date', searchable: false, sortable: false, selectable: true }
		}
	},

	// ===== Phase 5: Omnichannel E-commerce =====
	// Giỏ hàng khách hàng (session-based, possibly cart_id = userId)
	carts: {
		fields: {
			userId: { type: 'string', searchable: true, sortable: false, selectable: true },
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true }, // Branch mà khách chọn pickup/order từ

			items: { type: 'array', searchable: false, sortable: false, selectable: true },
			// [{ variantId, quantity, price, promotionApplied? }]

			subtotal: { type: 'number', searchable: false, sortable: true, selectable: true },
			discountAmount: { type: 'number', searchable: false, sortable: false, selectable: true },
			appliedPromotionCode: { type: 'string', searchable: true, sortable: false, selectable: true },
			total: { type: 'number', searchable: false, sortable: true, selectable: true },

			expiresAt: { type: 'date', searchable: true, sortable: true, selectable: true }, // Giỏ hàng expires sau 30 ngày inactive
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// Thông tin checkout (shipping, billing address, payment method)
	checkouts: {
		fields: {
			userId: { type: 'string', searchable: true, sortable: false, selectable: true },
			orderId: { type: 'string', searchable: true, sortable: false, selectable: true }, // Khi checkout → create order
			cartId: { type: 'string', searchable: true, sortable: false, selectable: true },

			// Địa chỉ giao hàng
			shippingAddress: { type: 'object', searchable: false, sortable: false, selectable: true },
			// { street, ward, district, province, postalCode, phoneNumber, recipientName }

			// Địa chỉ hóa đơn (nếu khác shipping)
			billingAddress: { type: 'object', searchable: false, sortable: false, selectable: true },

			// Thông tin giao hàng
			shippingMethod: { type: 'string', searchable: true, sortable: false, selectable: true },
			// 'pickup' (click-and-collect) | 'ghn' | 'ghtk' | 'ahamove'
			shippingCost: { type: 'number', searchable: false, sortable: false, selectable: true },

			// Thanh toán
			paymentMethod: { type: 'string', searchable: true, sortable: false, selectable: true },
			// 'cash' | 'bank_pos' | 'momo' | 'zalopay' | 'bank_transfer' | 'cod' | 'loyalty_points'
			paymentStatus: { type: 'string', searchable: true, sortable: true, selectable: true },
			// 'pending' | 'processing' | 'completed' | 'failed'

			notes: { type: 'string', searchable: false, sortable: false, selectable: true },

			status: { type: 'string', searchable: true, sortable: true, selectable: true },
			// 'started' | 'completed' | 'abandoned' | 'converted_to_order'

			expiresAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			completedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// Thông tin giao hàng (tích hợp GHN/GHTK/Ahamove)
	shipments: {
		fields: {
			orderId: { type: 'string', searchable: true, sortable: false, selectable: true },
			provider: { type: 'string', searchable: true, sortable: false, selectable: true },
			// 'ghn' | 'ghtk' | 'ahamove' | 'internal' (pickup)

			trackingNumber: { type: 'string', searchable: true, sortable: false, selectable: true },

			shippingAddress: { type: 'object', searchable: false, sortable: false, selectable: true },
			recipientName: { type: 'string', searchable: true, sortable: false, selectable: true },
			recipientPhone: { type: 'string', searchable: true, sortable: false, selectable: true },

			weight: { type: 'number', searchable: false, sortable: false, selectable: true }, // kg
			dimensions: { type: 'object', searchable: false, sortable: false, selectable: true },
			// { length, width, height }

			cost: { type: 'number', searchable: false, sortable: true, selectable: true },
			estimatedDeliveryDate: { type: 'date', searchable: true, sortable: true, selectable: true },

			status: { type: 'string', searchable: true, sortable: true, selectable: true },
			// 'pending' | 'in_transit' | 'out_for_delivery' | 'delivered' | 'failed' | 'cancelled'

			statusHistory: { type: 'array', searchable: false, sortable: false, selectable: true },
			// [{ status, timestamp, notes }]

			externalData: { type: 'object', searchable: false, sortable: false, selectable: true },
			// Store provider-specific response (vd GHN order_code, webhook signature)

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// PartyKit realtime sync state (track room subscriptions, unack messages, etc)
	partykit_sync_state: {
		fields: {
			userId: { type: 'string', searchable: true, sortable: false, selectable: true },
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true },

			subscribedRooms: { type: 'array', searchable: false, sortable: false, selectable: true },
			// ['branch:branch-1', 'role:owner', ...]

			lastSyncAt: { type: 'date', searchable: false, sortable: true, selectable: true },
			lastMessageId: { type: 'string', searchable: false, sortable: false, selectable: true },

			unackMessageCount: { type: 'number', searchable: false, sortable: false, selectable: true },

			status: { type: 'string', searchable: true, sortable: true, selectable: true },
			// 'connected' | 'disconnected' | 'reconnecting'

			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Blog / Tin tức =====
	posts: {
		fields: {
			postId: { type: 'string', searchable: true, sortable: false, selectable: true },

			// unique theo (slug, language)
			slug: { type: 'string', searchable: true, sortable: false, selectable: true },

			title: { type: 'string', searchable: true, sortable: true, selectable: true },
			excerpt: { type: 'string', searchable: false, sortable: false, selectable: true },
			// rich text — lưu HTML/markdown string
			content: { type: 'string', searchable: false, sortable: false, selectable: true },

			coverImageUrl: { type: 'string', searchable: false, sortable: false, selectable: true },

			authorId: { type: 'string', searchable: true, sortable: false, selectable: true },
			authorName: { type: 'string', searchable: true, sortable: false, selectable: true },

			categoryId: { type: 'string', searchable: true, sortable: false, selectable: true },

			tags: { type: 'array', searchable: false, sortable: false, selectable: true }, // string[]

			// 'draft' | 'published' | 'archived'
			status: { type: 'string', searchable: true, sortable: true, selectable: true },

			publishedAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			viewCount: { type: 'number', searchable: true, sortable: true, selectable: true },

			seoTitle: { type: 'string', searchable: false, sortable: false, selectable: true },
			seoDescription: { type: 'string', searchable: false, sortable: false, selectable: true },

			// 'vi' | 'en'
			language: { type: 'string', searchable: true, sortable: false, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Danh mục bài viết =====
	post_categories: {
		fields: {
			categoryId: { type: 'string', searchable: true, sortable: false, selectable: true },
			name: { type: 'string', searchable: true, sortable: true, selectable: true },
			slug: { type: 'string', searchable: true, sortable: false, selectable: true },
			description: { type: 'string', searchable: false, sortable: false, selectable: true },
			sortOrder: { type: 'number', searchable: false, sortable: true, selectable: true },

			// 'active' | 'inactive'
			status: { type: 'string', searchable: true, sortable: true, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Chiến dịch marketing =====
	campaigns: {
		fields: {
			campaignId: { type: 'string', searchable: true, sortable: false, selectable: true },
			name: { type: 'string', searchable: true, sortable: true, selectable: true },
			description: { type: 'string', searchable: false, sortable: false, selectable: true },

			// 'promotion' | 'email' | 'push' | 'social' | 'discount_code'
			type: { type: 'string', searchable: true, sortable: true, selectable: true },

			// 'draft' | 'active' | 'paused' | 'completed' | 'cancelled'
			status: { type: 'string', searchable: true, sortable: true, selectable: true },

			budget: { type: 'number', searchable: false, sortable: true, selectable: true },
			spent: { type: 'number', searchable: false, sortable: true, selectable: true },

			// liên kết tới collection promotions (mảng promotionId)
			promotionIds: { type: 'array', searchable: false, sortable: false, selectable: true },

			// [{ field, operator, value }] — vd: totalSpent > 1000000, lastOrderAt < date
			segmentRules: { type: 'array', searchable: false, sortable: false, selectable: true },

			targetCount: { type: 'number', searchable: false, sortable: true, selectable: true },
			reachedCount: { type: 'number', searchable: false, sortable: true, selectable: true },

			startAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			endAt: { type: 'date', searchable: true, sortable: true, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Tài khoản mạng xã hội =====
	social_accounts: {
		fields: {
			accountId: { type: 'string', searchable: true, sortable: false, selectable: true },

			// 'facebook' | 'instagram' | 'zalo' | 'tiktok' | 'youtube' | 'twitter_x' | 'linkedin'
			platform: { type: 'string', searchable: true, sortable: true, selectable: true },

			accountName: { type: 'string', searchable: true, sortable: true, selectable: true },
			handle: { type: 'string', searchable: false, sortable: false, selectable: true },

			// accessToken lưu encrypted: { ivB64, ciphertextB64 } — KHÔNG trả về client
			accessTokenEncrypted: { type: 'object', searchable: false, sortable: false, selectable: false },

			pageId: { type: 'string', searchable: false, sortable: false, selectable: true },
			followersCount: { type: 'number', searchable: false, sortable: true, selectable: true },

			// 'connected' | 'disconnected' | 'error'
			status: { type: 'string', searchable: true, sortable: true, selectable: true },

			lastSyncAt: { type: 'date', searchable: false, sortable: true, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Bài đăng mạng xã hội =====
	social_posts: {
		fields: {
			socialPostId: { type: 'string', searchable: true, sortable: false, selectable: true },
			campaignId: { type: 'string', searchable: true, sortable: false, selectable: true },

			platform: { type: 'string', searchable: true, sortable: true, selectable: true },
			content: { type: 'string', searchable: false, sortable: false, selectable: true },

			mediaUrls: { type: 'array', searchable: false, sortable: false, selectable: true },
			scheduledAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			publishedAt: { type: 'date', searchable: true, sortable: true, selectable: true },

			// 'draft' | 'scheduled' | 'publishing' | 'published' | 'failed' | 'cancelled'
			status: { type: 'string', searchable: true, sortable: true, selectable: true },

			error: { type: 'string', searchable: false, sortable: false, selectable: true },
			externalPostId: { type: 'string', searchable: false, sortable: false, selectable: true },
			permalink: { type: 'string', searchable: false, sortable: false, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Chi phí vận hành (operating expenses) =====
	operating_expenses: {
		fields: {
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true },

			// 'rent' | 'salary' | 'utility' | 'marketing' | 'logistics' | 'other'
			category: { type: 'string', searchable: true, sortable: true, selectable: true },

			amount: { type: 'number', searchable: true, sortable: true, selectable: true },
			spentAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			description: { type: 'string', searchable: true, sortable: true, selectable: true },

			// Ảnh hóa đơn base64 (max 3, client nén ≤300KB) — không query trực tiếp
			receiptImages: { type: 'array', searchable: false, sortable: false, selectable: false },

			createdBy: { type: 'string', searchable: true, sortable: false, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Camera giám sát MVP =====
	cameras: {
		fields: {
			name: { type: 'string', searchable: true, sortable: true, selectable: true },
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true },

			// 'ezviz' | 'hikvision' | 'dahua' | 'other'
			brand: { type: 'string', searchable: true, sortable: true, selectable: true },

			model: { type: 'string', searchable: true, sortable: false, selectable: true },
			host: { type: 'string', searchable: true, sortable: false, selectable: true },
			port: { type: 'number', searchable: false, sortable: false, selectable: true },
			channel: { type: 'number', searchable: false, sortable: false, selectable: true },
			username: { type: 'string', searchable: false, sortable: false, selectable: true },

			// Mật khẩu camera lưu encrypted: { ivB64, ciphertextB64 } — KHÔNG trả về client
			passwordEncrypted: { type: 'object', searchable: false, sortable: false, selectable: false },

			// 'online' | 'offline' | 'unknown'
			status: { type: 'string', searchable: true, sortable: true, selectable: true },

			lastTestedAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			lastTestMessage: { type: 'string', searchable: false, sortable: false, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Analytics — lịch sử biến động giá =====
	price_history: {
		fields: {
			// 'variant_cost' | 'variant_price'
			entity: { type: 'string', searchable: true, sortable: true, selectable: true },

			variantId: { type: 'string', searchable: true, sortable: false, selectable: true },
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true },

			oldPrice: { type: 'number', searchable: true, sortable: true, selectable: true },
			newPrice: { type: 'number', searchable: true, sortable: true, selectable: true },

			// 'purchase_order' | 'manual' | 'quick_purchase'
			source: { type: 'string', searchable: true, sortable: true, selectable: true },
			referenceId: { type: 'string', searchable: true, sortable: false, selectable: true },

			changedBy: { type: 'string', searchable: true, sortable: false, selectable: true },
			changedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	// ===== Quản lí công nợ 2 chiều (AR/AP) =====
	debts: {
		fields: {
			// 'receivable' (phải thu khách hàng) | 'payable' (phải trả nhà cung cấp)
			type: { type: 'string', searchable: true, sortable: true, selectable: true, required: true },

			// 'customer' | 'supplier'
			partyType: { type: 'string', searchable: true, sortable: true, selectable: true, required: true },
			partyId: { type: 'string', searchable: true, sortable: false, selectable: true, required: true },
			// Denormalize tên khách/nhà cung cấp để list không cần join
			partyName: { type: 'string', searchable: true, sortable: true, selectable: true, required: true },

			// Nguồn phát sinh: 'order' | 'purchase_order' | 'manual'
			referenceType: { type: 'string', searchable: true, sortable: true, selectable: true },
			referenceId: { type: 'string', searchable: true, sortable: false, selectable: true },
			referenceCode: { type: 'string', searchable: true, sortable: true, selectable: true },

			// Tổng nợ
			amount: { type: 'number', searchable: true, sortable: true, selectable: true, required: true },
			paidAmount: { type: 'number', searchable: true, sortable: true, selectable: true },
			remainingAmount: { type: 'number', searchable: true, sortable: true, selectable: true },

			dueDate: { type: 'date', searchable: true, sortable: true, selectable: true },

			// 'open' | 'partial' | 'settled' | 'overdue'
			status: { type: 'string', searchable: true, sortable: true, selectable: true, required: true },

			branchId: { type: 'string', searchable: true, sortable: false, selectable: true, required: true },
			notes: { type: 'string', searchable: false, sortable: false, selectable: true },

			createdBy: { type: 'string', searchable: true, sortable: false, selectable: true },
			settledAt: { type: 'date', searchable: true, sortable: true, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	debt_payments: {
		fields: {
			debtId: { type: 'string', searchable: true, sortable: false, selectable: true, required: true },
			// Mã khoản nợ denormalize để hiển thị nhanh trong list payments
			debtCode: { type: 'string', searchable: true, sortable: true, selectable: true },

			amount: { type: 'number', searchable: true, sortable: true, selectable: true, required: true },

			// 'cash' | 'bank_transfer' | 'card' | 'other'
			method: { type: 'string', searchable: true, sortable: true, selectable: true, required: true },

			paidAt: { type: 'date', searchable: true, sortable: true, selectable: true, required: true },

			// staffId người ghi nhận (AR: người thu; AP: người trả)
			receivedBy: { type: 'string', searchable: true, sortable: false, selectable: true },

			notes: { type: 'string', searchable: false, sortable: false, selectable: true },
			branchId: { type: 'string', searchable: true, sortable: false, selectable: true, required: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	channel_accounts: {
		fields: {
			// 'shopee' | 'tiktok_shop' | 'facebook' | 'google' | 'lazada' | 'threads'
			// | 'instagram' | 'telegram' | 'discord'
			channel: { type: 'string', searchable: true, sortable: false, selectable: true, required: true },
			// Tên hiển thị người dùng tự đặt (VD: "Shopee Shop Chính")
			name: { type: 'string', searchable: true, sortable: true, selectable: true, required: true },

			// 'connected' | 'disconnected' | 'error' | 'pending'
			status: { type: 'string', searchable: true, sortable: true, selectable: true },

			// API credentials mã hoá AES-GCM — KHÔNG bao giờ trả về API
			credentialsEncrypted: { type: 'object', searchable: false, sortable: false, selectable: false },

			// ID gian hàng trên nền tảng (Shopee shopId, TikTok shop_id...)
			shopId: { type: 'string', searchable: true, sortable: false, selectable: true },

			lastSyncAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			// Cursor phân trang tăng dần theo thời gian (kiểu string — mỗi nền tảng format riêng)
			syncCursor: { type: 'string', searchable: false, sortable: false, selectable: true },

			// Config kênh-specific (warehouseId, autoConfirm, feeRate...)
			config: { type: 'object', searchable: false, sortable: false, selectable: true },

			// Lỗi gần nhất khi sync/test connection (để UI hiển thị)
			lastError: { type: 'string', searchable: false, sortable: false, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	channel_orders: {
		fields: {
			channel: { type: 'string', searchable: true, sortable: false, selectable: true, required: true },
			// Mã đơn trên nền tảng (Shopee order_sn, TikTok order_id...)
			channelOrderId: { type: 'string', searchable: true, sortable: true, selectable: true, required: true },
			// documentKey của channel_accounts
			channelAccountId: { type: 'string', searchable: true, sortable: false, selectable: true, required: true },

			// Link sang orders thật khi import xong
			orderId: { type: 'string', searchable: true, sortable: true, selectable: true },

			// 'pending_import' | 'imported' | 'failed' | 'cancelled'
			status: { type: 'string', searchable: true, sortable: true, selectable: true, required: true },

			customerName: { type: 'string', searchable: true, sortable: true, selectable: true },
			phone: { type: 'string', searchable: true, sortable: false, selectable: true },
			address: { type: 'string', searchable: false, sortable: false, selectable: true },

			// [{ variantId?, channelSku, name, quantity, unitPrice }]
			items: { type: 'array', searchable: false, sortable: false, selectable: true },

			totalAmount: { type: 'number', searchable: true, sortable: true, selectable: true },
			// 'VND' | 'USD' | ... — mặc định VND
			currency: { type: 'string', searchable: false, sortable: false, selectable: true },
			shippingFee: { type: 'number', searchable: true, sortable: true, selectable: true },

			// JSON payload gốc từ nền tảng — để debug/replay
			rawPayload: { type: 'object', searchable: false, sortable: false, selectable: true },

			// Lỗi khi import gần nhất
			importError: { type: 'string', searchable: false, sortable: false, selectable: true },

			receivedAt: { type: 'date', searchable: true, sortable: true, selectable: true },
			importedAt: { type: 'date', searchable: true, sortable: true, selectable: true },

			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	},

	access_logs: {
		fields: {
			// 'anonymous' khi request chưa đăng nhập
			userId: { type: 'string', searchable: true, sortable: true, selectable: true, required: true },
			path: { type: 'string', searchable: true, sortable: false, selectable: true, required: true },
			method: { type: 'string', searchable: true, sortable: false, selectable: true, required: true },
			status: { type: 'number', searchable: true, sortable: true, selectable: true, required: true },
			durationMs: { type: 'number', searchable: true, sortable: true, selectable: true, required: true },
			at: { type: 'date', searchable: true, sortable: true, selectable: true, required: true },
			userAgent: { type: 'string', searchable: false, sortable: false, selectable: true },
			ip: { type: 'string', searchable: false, sortable: false, selectable: true }
		}
	},
	api_keys: {
		fields: {
			// owner của key — documentKey users
			userId: { type: 'string', searchable: true, sortable: false, selectable: true, required: true },
			// tên do user tự đặt (vd 'CI bot')
			name: { type: 'string', searchable: true, sortable: true, selectable: true, required: true },
			// prefix raw key để nhận diện (vd 'sk-a1b2') — an toàn vì không đủ để suy ra key
			prefix: { type: 'string', searchable: false, sortable: false, selectable: true, required: true },
			// SHA-256 hex của raw key — raw key KHÔNG bao giờ lưu DB
			keyHash: { type: 'string', searchable: false, sortable: false, selectable: true, required: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true, required: true },
			lastUsedAt: { type: 'date', searchable: false, sortable: false, selectable: true },
			revokedAt: { type: 'date', searchable: false, sortable: false, selectable: true }
		}
	},

	// Trả hàng nhà cung cấp — trừ tồn + giảm công nợ phải trả
	purchase_returns: {
		fields: {
			// PR-YYYYMMDD-XXXX
			returnCode: { type: 'string', searchable: true, sortable: true, selectable: true, required: true },
			supplierId: { type: 'string', searchable: true, sortable: true, selectable: true, required: true },
			supplierName: { type: 'string', searchable: true, sortable: true, selectable: true },
			branchId: { type: 'string', searchable: true, sortable: true, selectable: true, required: true },
			// [{ variantId, quantity, unitCost, lotId, serials[] }]
			items: { type: 'array', searchable: false, sortable: false, selectable: true },
			reason: { type: 'string', searchable: false, sortable: false, selectable: true },
			status: { type: 'string', searchable: true, sortable: true, selectable: true, required: true },
			createdBy: { type: 'string', searchable: true, sortable: false, selectable: true },
			createdAt: { type: 'date', searchable: true, sortable: true, selectable: true, required: true },
			updatedAt: { type: 'date', searchable: true, sortable: true, selectable: true }
		}
	}
} as const satisfies Record<
	CollectionName,
	{
		fields: Record<
			string,
			{
				type: FieldTypes;
				searchable: boolean;
				sortable: boolean;
				selectable: boolean;
				required?: boolean;
			}
		>;
	}
>;

type FieldsOf<CN extends CollectionName> = (typeof collectionSchemas)[CN]['fields'];

// Lấy type thật từ 1 field definition
type InferFieldType<F> = F extends { type: infer T extends FieldTypes } ? FieldTypeMap[T] : never;

// Tách key nào required=true / required=false
type RequiredKeys<F> = {
	[K in keyof F]: F[K] extends { required: true } ? K : never;
}[keyof F];

type OptionalKeys<F> = Exclude<keyof F, RequiredKeys<F>>;

// Ghép lại thành 1 interface: required là bắt buộc, còn lại là optional (?)
export type InferCollection<CN extends CollectionName> = {
	[K in RequiredKeys<FieldsOf<CN>>]: InferFieldType<FieldsOf<CN>[K]>;
} & { [K in OptionalKeys<FieldsOf<CN>>]?: InferFieldType<FieldsOf<CN>[K]> | null };
export type User = InferCollection<'users'>;
export type Product = InferCollection<'products'>;
export type ProductVariant = InferCollection<'product_variants'>;
export type Unit = InferCollection<'units'>;
export type Category = InferCollection<'categories'>;
export type Brand = InferCollection<'brands'>;
export type InventoryStock = InferCollection<'inventory_stock'>;
export type InventoryLot = InferCollection<'inventory_lots'>;
export type StockMovement = InferCollection<'stock_movements'>;
export type SerialNumber = InferCollection<'serial_numbers'>;
export type Branch = InferCollection<'branches'>;
export type OperatingExpense = InferCollection<'operating_expenses'>;
export type Camera = InferCollection<'cameras'>;
export type PriceHistory = InferCollection<'price_history'>;
export type Debt = InferCollection<'debts'>;
export type DebtPayment = InferCollection<'debt_payments'>;
export type ChannelAccount = InferCollection<'channel_accounts'>;
export type ChannelOrder = InferCollection<'channel_orders'>;
export type AccessLog = InferCollection<'access_logs'>;
export type ApiKey = InferCollection<'api_keys'>;

/**
 * Đơn vị quy đổi của variant (P2): đơn vị nhỏ nhất là BASE (factor = 1).
 * vd: chai {name:'Chai', factor:1, price:20000}, lốc {name:'Lốc', factor:6, price:114000},
 * thùng {name:'Thùng', factor:24, price:432000}.
 * - factor: 1 đơn vị này = bao nhiêu đơn vị base (bán 1 thùng → trừ tồn base 24).
 * - price: giá bán theo đơn vị đó (tuỳ chọn — thiếu thì UI tính từ price base × factor).
 */
export interface VariantUnit {
	/** Tham chiếu Unit catalog; vắng mặt = Unit local của dữ liệu cũ. */
	unitId?: string | null;
	name: string;
	factor: number;
	price?: number | null;
	barcodes: string[];
}

// const collectionSchemasVault = {
// 	system_secrets: {
// 		fields: {
// 			// Discriminator — phân biệt document này thuộc loại nào
// 			type: { type: 'string', searchable: false, sortable: false, selectable: true },

// 			// ===== Chỉ có ở document type: 'rsa_keypair' =====
// 			publicKeyB64: { type: 'string', searchable: false, sortable: false, selectable: true },
// 			privateKeyEncrypted: { type: 'object', searchable: false, sortable: false, selectable: true }, // {ivB64, ciphertextB64}

// 			// ===== Vault protection record — CHUNG cho mọi loại secret =====
// 			// Đây chính là storageRecord trả về từ setupVault(vault_password)
// 			saltB64: { type: 'string', searchable: false, sortable: false, selectable: true },
// 			dekIvB64: { type: 'string', searchable: false, sortable: false, selectable: true },
// 			wrappedDekB64: { type: 'string', searchable: false, sortable: false, selectable: true },

// 			version: { type: 'number', searchable: false, sortable: false, selectable: true },
// 			createdAt: { type: 'date', searchable: false, sortable: false, selectable: true },
// 			rotatedAt: { type: 'date', searchable: false, sortable: false, selectable: true }
// 		}
// 	}
// } as const;
export type CollectionSchemas = typeof collectionSchemas;

export type FieldOf<C extends CollectionName> = keyof CollectionSchemas[C]['fields'];

export type SearchableFieldOf<C extends CollectionName> = {
	[K in FieldOf<C>]: CollectionSchemas[C]['fields'][K] extends { searchable: true } ? K : never;
}[FieldOf<C>];

export type SortableFieldOf<C extends CollectionName> = {
	[K in FieldOf<C>]: CollectionSchemas[C]['fields'][K] extends { sortable: true } ? K : never;
}[FieldOf<C>];

export type SelectableFieldOf<C extends CollectionName> = {
	[K in FieldOf<C>]: CollectionSchemas[C]['fields'][K] extends { selectable: true } ? K : never;
}[FieldOf<C>];

type FieldTypeName = 'string' | 'number' | 'boolean' | 'date' | 'array' | 'object';

export type Operator = 'EQUALS' | 'CONTAINS' | 'GT' | 'LT' | 'GTE' | 'LTE';

const operatorsByType: Record<FieldTypeName, Operator[]> = {
	string: ['EQUALS', 'CONTAINS'],
	number: ['EQUALS', 'GT', 'LT', 'GTE', 'LTE'],
	date: ['EQUALS', 'GT', 'LT', 'GTE', 'LTE'],
	boolean: ['EQUALS'],
	array: [],
	object: []
};

const n1qlOperatorMap: Record<Operator, string> = {
	EQUALS: '=',
	GT: '>',
	LT: '<',
	GTE: '>=',
	LTE: '<=',
	CONTAINS: 'LIKE' // xử lý riêng, không dùng trực tiếp
};

export const getSchema = <C extends CollectionName>(collectionName: C) => {
	const schema = collectionSchemas[collectionName];
	if (!schema) throw new Error(`No schema defined for collection: ${collectionName}`);
	return schema;
};

type FieldDef = {
	type: FieldTypeName;
	searchable: boolean;
	sortable: boolean;
	selectable: boolean;
};

const getFieldDef = <C extends CollectionName>(collectionName: C, fieldName: string): FieldDef => {
	const schema = getSchema(collectionName);
	const field = (schema.fields as Record<string, FieldDef>)[fieldName];
	if (!field) {
		throw new Error(`Field "${fieldName}" is not defined in schema for "${collectionName}"`);
	}
	return field;
};

export const assertSearchableField = <C extends CollectionName>(
	collectionName: C,
	fieldName: SearchableFieldOf<C>
): FieldDef => {
	const field = getFieldDef(collectionName, String(fieldName));
	if (!field.searchable) {
		throw new Error(`Field "${String(fieldName)}" is not searchable in "${collectionName}"`);
	}
	return field;
};

export const assertSortableField = <C extends CollectionName>(
	collectionName: C,
	fieldName: SortableFieldOf<C>
): FieldDef => {
	const field = getFieldDef(collectionName, String(fieldName));
	if (!field.sortable) {
		throw new Error(`Field "${String(fieldName)}" is not sortable in "${collectionName}"`);
	}
	return field;
};

export const assertSelectableFields = <C extends CollectionName>(
	collectionName: C,
	fields: SelectableFieldOf<C>[]
): SelectableFieldOf<C>[] => {
	for (const f of fields) {
		const field = getFieldDef(collectionName, String(f));
		if (!field.selectable) {
			throw new Error(`Field "${String(f)}" is not selectable in "${collectionName}"`);
		}
	}
	return fields;
};

export const assertOperatorAllowed = (
	fieldType: FieldTypeName,
	operator: Operator,
	fieldName: string
) => {
	const allowed = operatorsByType[fieldType];
	if (!allowed.includes(operator)) {
		throw new Error(
			`Operator "${operator}" is not allowed for field "${fieldName}" of type "${fieldType}". Allowed: ${allowed.join(', ')}`
		);
	}
};

export const assertValueMatchesType = (
	fieldType: FieldTypeName,
	value: unknown,
	fieldName: string
) => {
	switch (fieldType) {
		case 'string':
			if (typeof value !== 'string') throw new Error(`Field "${fieldName}" expects a string value`);
			break;
		case 'number':
			if (typeof value !== 'number' || Number.isNaN(value))
				throw new Error(`Field "${fieldName}" expects a number value`);
			break;
		case 'boolean':
			if (typeof value !== 'boolean')
				throw new Error(`Field "${fieldName}" expects a boolean value`);
			break;
		case 'date':
			if (typeof value !== 'string' || Number.isNaN(Date.parse(value)))
				throw new Error(`Field "${fieldName}" expects an ISO date string`);
			break;
		case 'array':
		case 'object':
			throw new Error(`Field "${fieldName}" of type ${fieldType} is not queryable via search`);
	}
};

export const toN1qlOperator = (operator: Operator) => n1qlOperatorMap[operator];
