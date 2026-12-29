// $lib/server/db/stock-alerts.ts
// Cảnh báo tồn kho thấp tự động — B78.
//
// checkLowStockAfterDecrease() được gọi SAU MỖI lần tồn kho GIẢM thành công
// (adjustStock, CheckoutService.deductStock, TransferService.deductStock,
// createPurchaseReturn). Best-effort: KHÔNG BAO GIỜ throw — lỗi cảnh báo
// không được phá nghiệp vụ trừ kho.
//
// Ngưỡng hiệu lực: variant.lowStockThreshold > 0 ? variant : default từ
// SystemSettingsService.getLowStockDefault() (mặc định 10).
//
// Anti-spam: với mỗi (user, link) chỉ có MỘT notification type='stock' chưa
// đọc tồn tại — còn chưa đọc thì SKIP. Đọc xong mà giảm xuyên ngưỡng tiếp
// → nhắc lại.
//
// KHÔNG import inventory/users (tránh circular import) — tự khai cbData +
// keyspace; lấy userIds quyền kho trực tiếp qua N1QL với cache 60s.

import { cb_bucketName, cb_scopeName } from '$env/static/private';
import { cbData } from '$modules/couchbase/clients';
import { SystemSettingsService } from './system-settings';

const cbStock = cbData('inventory_stock');
const cbVariants = cbData('product_variants');
const cbProducts = cbData('products');
const cbBranches = cbData('branches');
const cbNotifications = cbData('notifications');

const stockKeyspace = `\`${cb_bucketName}\`.\`${cb_scopeName}\`.\`inventory_stock\``;
const variantsKeyspace = `\`${cb_bucketName}\`.\`${cb_scopeName}\`.\`product_variants\``;
const productsKeyspace = `\`${cb_bucketName}\`.\`${cb_scopeName}\`.\`products\``;
const branchesKeyspace = `\`${cb_bucketName}\`.\`${cb_scopeName}\`.\`branches\``;
const notificationsKeyspace = `\`${cb_bucketName}\`.\`${cb_scopeName}\`.\`notifications\``;

/** Cache userIds có quyền kho (inventory:read / inventory:adjust) — TTL 60s. */
let stockPermissionUserIdsCache: {
  userIds: string[];
  fetchedAt: number;
} | null = null;

const STOCK_PERMISSION_CACHE_TTL_MS = 60_000;

async function fetchStockPermissionUserIds(): Promise<string[]> {
  // detail_roles: grant (roleName, permissionKey) — unwrap row.detail_roles
  // (Couchbase bọc kết quả theo collection). 'scope' là reserved word → không SELECT.
  const grantsRes = await cbData('detail_roles').document.query({
    statement: `SELECT RAW d FROM ${`\`${cb_bucketName}\`.\`${cb_scopeName}\`.\`detail_roles\``} AS d
      WHERE d.permissionKey IN ['inventory:read', 'inventory:adjust']`,
    args: [],
    readonly: true
  });
  if (!grantsRes.ok || !Array.isArray(grantsRes.data?.results)) return [];
  const roleNames = new Set<string>();
  for (const row of grantsRes.data.results) {
    const grant = row?.d ?? row;
    if (grant?.roleName) roleNames.add(String(grant.roleName));
  }
  if (roleNames.size === 0) return [];

  // name_roles: roleName (field name) → documentKey chính là roleId trong users.
  const roleNameList = [...roleNames];
  const rolesRes = await cbData('name_roles').document.query({
    statement: `SELECT META().id AS roleId FROM ${`\`${cb_bucketName}\`.\`${cb_scopeName}\`.\`name_roles\``}
      WHERE name IN $1`,
    args: [roleNameList],
    readonly: true
  });
  if (!rolesRes.ok || !Array.isArray(rolesRes.data?.results)) return [];
  const roleIds = rolesRes.data.results.map((r: { roleId?: string }) => r?.roleId).filter(Boolean);
  if (roleIds.length === 0) return [];

  const usersRes = await cbData('users').document.query({
    statement: `SELECT RAW META().id FROM ${`\`${cb_bucketName}\`.\`${cb_scopeName}\`.\`users\``}
      WHERE roleId IN $1 AND deletedAt IS MISSING`,
    args: [roleIds],
    readonly: true
  });
  if (!usersRes.ok || !Array.isArray(usersRes.data?.results)) return [];
  return usersRes.data.results.filter((id: unknown): id is string => typeof id === 'string');
}

async function getStockPermissionUserIds(): Promise<string[]> {
  const now = Date.now();
  if (stockPermissionUserIdsCache && now - stockPermissionUserIdsCache.fetchedAt < STOCK_PERMISSION_CACHE_TTL_MS) {
    return stockPermissionUserIdsCache.userIds;
  }
  const userIds = await fetchStockPermissionUserIds();
  stockPermissionUserIdsCache = { userIds, fetchedAt: now };
  return userIds;
}

export async function checkLowStockAfterDecrease(input: {
  variantId: string;
  branchId: string;
  /** Số lượng còn lại sau giảm — truyền để bỏ 1 query đọc stock. */
  quantityAfter?: number;
}): Promise<void> {
  try {
    const variantId = String(input.variantId || '');
    const branchId = String(input.branchId || '');
    if (!variantId || !branchId) return;

    // 1) Số lượng còn lại
    let quantity: number | null = null;
    if (typeof input.quantityAfter === 'number' && Number.isFinite(input.quantityAfter)) {
      quantity = input.quantityAfter;
    } else {
      const stockRes = await cbStock.document.query({
        statement: `SELECT RAW quantityOnHand FROM ${stockKeyspace}
          WHERE variantId = $1 AND branchId = $2 LIMIT 1`,
        args: [variantId, branchId],
        readonly: true
      });
      if (stockRes.ok && Array.isArray(stockRes.data?.results) && stockRes.data.results.length > 0) {
        const raw = stockRes.data.results[0];
        quantity = typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
      }
    }
    if (quantity === null) return;

    // 2) Variant — ngưỡng > 0 ? variant : default
    const variantRes = await cbVariants.document.get({ documentKey: variantId });
    if (!variantRes.ok || !variantRes.data) return;
    const variant = variantRes.data as {
      lowStockThreshold?: number;
      sku?: string;
      displayName?: string;
      productId?: string;
      deletedAt?: string;
    };
    if (variant.deletedAt) return;

    let threshold = 0;
    if (typeof variant.lowStockThreshold === 'number' && Number.isFinite(variant.lowStockThreshold)) {
      threshold = variant.lowStockThreshold;
    }
    if (threshold <= 0) {
      threshold = await SystemSettingsService.getLowStockDefault();
    }
    if (quantity > threshold) return; // còn trên ngưỡng — không cảnh báo

    // 3) Tên hiển thị
    const sku = String(variant.sku ?? '');
    const displayName = String(variant.displayName ?? sku ?? '');
    let branchName = '';
    let productInfo = '';
    if (branchId) {
      const branchRes = await cbBranches.document.get({ documentKey: branchId });
      if (branchRes.ok && branchRes.data) branchName = String((branchRes.data as { name?: string }).name ?? '');
    }
    if (variant.productId) {
      const productRes = await cbProducts.document.get({ documentKey: variant.productId });
      if (productRes.ok && productRes.data) productInfo = String((productRes.data as { name?: string }).name ?? '');
    }

    // 4) User nhận cảnh báo — chỉ user có quyền kho
    const userIds = await getStockPermissionUserIds();
    if (userIds.length === 0) return;

    const link = `/admin/inventory?variant=${encodeURIComponent(variantId)}&branch=${encodeURIComponent(branchId)}`;
    const bodyText = `${sku || displayName} tại ${branchName || branchId} còn ${quantity} (ngưỡng ${threshold})`;

    for (const userId of userIds) {
      // Anti-spam: còn notification 'stock' CHƯA ĐỌC cho cùng link → SKIP
      const dupRes = await cbNotifications.document.query({
        statement: `SELECT RAW META().id FROM ${notificationsKeyspace}
          WHERE type = 'stock' AND userId = $1 AND link = $2 AND isRead = false
          LIMIT 1`,
        args: [userId, link],
        readonly: true
      });
      if (dupRes.ok && Array.isArray(dupRes.data?.results) && dupRes.data.results.length > 0) continue;

      await cbNotifications.document.create({
        documentKey: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        content: {
          notificationId: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
          userId,
          broadcast: false,
          title: `Tồn kho thấp: ${displayName}`,
          body: bodyText,
          type: 'stock',
          link,
          isRead: false,
          createdAt: new Date().toISOString()
        }
      }); // eslint-disable-line
    }
  } catch {
    // Best-effort — cảnh báo không được phá nghiệp vụ trừ kho
  }
}
