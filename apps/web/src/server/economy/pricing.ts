/**
 * 定价(§28/§29):用户价 = 产品定价,版本化;与模型成本(内部核算)分离。
 */
import { getSqlDriver } from '../db/sql-driver.js';
import type { UsageProduct } from './types.js';

export interface PricingLine {
  version: number;
  product: UsageProduct;
  credits: number;
}

export async function getPricing(product: UsageProduct): Promise<PricingLine> {
  const rows = await getSqlDriver().query(
    'SELECT version, product, credits FROM pricing_versions WHERE product = $1 ORDER BY version DESC LIMIT 1',
    [product],
  );
  if (rows.length === 0) throw new Error('pricing 未配置: ' + product);
  const r = rows[0] as { version: number; product: UsageProduct; credits: number };
  return { version: Number(r.version), product: r.product, credits: Number(r.credits) };
}
