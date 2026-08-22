/**
 * 产品目录(§16-§19)—— 服务端定价;客户端只提交 SKU。
 */
import { getSqlDriver } from '../db/sql-driver.js';

export interface CatalogProduct {
  sku: string;
  productType: 'CREDIT_PACK' | 'MEMBERSHIP_FIXED_TERM';
  version: number;
  displayName: string;
  description: string;
  amountMinor: number;
  currency: string;
  credits: number;
  membershipDays: number;
  membershipPlanId: string | null;
}

export async function getProduct(sku: string): Promise<CatalogProduct | null> {
  const rows = await getSqlDriver().query('SELECT * FROM purchasable_products WHERE id = $1 AND active ORDER BY version DESC LIMIT 1', [sku]);
  if (rows.length === 0) return null;
  return rowToProduct(rows[0] as Record<string, unknown>);
}

export async function listProducts(): Promise<CatalogProduct[]> {
  const rows = await getSqlDriver().query('SELECT * FROM purchasable_products WHERE active ORDER BY id');
  return rows.map((r) => rowToProduct(r as Record<string, unknown>));
}

function rowToProduct(r: Record<string, unknown>): CatalogProduct {
  return {
    sku: String(r.id), productType: r.product_type as CatalogProduct['productType'], version: Number(r.version),
    displayName: String(r.display_name), description: String(r.description), amountMinor: Number(r.amount_minor),
    currency: String(r.currency), credits: Number(r.credits), membershipDays: Number(r.membership_days),
    membershipPlanId: r.membership_plan_id === null ? null : String(r.membership_plan_id),
  };
}
