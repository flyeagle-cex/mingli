/**
 * cleanup-8e-test.mjs(Stage 8-E)—— 清理 8c/8d/8e 测试残留(含 8-E 新表:manual_reviews/audit/recovery_attempts)。
 * 顺序:先删引用行,再删订单/账本;最后恢复 ledger 不可变触发器。
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const pg = require('pg');
const c = new pg.Client({ host: '127.0.0.1', port: 5432, user: 'fate', password: 'fate', database: 'postgres' });
await c.connect();
await c.query('DROP TRIGGER IF EXISTS trg_ledger_immutable ON credit_ledger');
const uids = "(SELECT id FROM users WHERE email LIKE '8d-%' OR email LIKE '8c-%' OR email LIKE '8e-%')";
const orderIds = "(SELECT id FROM payment_orders WHERE user_id IN " + uids + ")";
await c.query("DELETE FROM manual_reviews WHERE order_id IN " + orderIds + " OR order_id IN (SELECT order_id FROM refunds WHERE user_id IN " + uids + ")");
await c.query("DELETE FROM payment_recovery_attempts WHERE order_id IN " + orderIds);
await c.query("DELETE FROM payment_operation_audit WHERE target_id IN " + orderIds + " OR target_id IN (SELECT id FROM refunds WHERE user_id IN " + uids + ") OR target_id IN (SELECT id FROM memberships WHERE user_id IN " + uids + ")");
await c.query("DELETE FROM refunds WHERE order_id IN " + orderIds);
await c.query("DELETE FROM memberships WHERE user_id IN " + uids);
await c.query("DELETE FROM payment_events WHERE order_id IN " + orderIds);
await c.query("DELETE FROM payment_orders WHERE user_id IN " + uids);
await c.query("DELETE FROM usage_records WHERE user_id IN " + uids);
await c.query("DELETE FROM credit_ledger WHERE user_id IN " + uids);
await c.query("DELETE FROM credit_accounts WHERE user_id IN " + uids);
await c.query("DELETE FROM user_plans WHERE user_id IN " + uids);
await c.query("DELETE FROM users WHERE email LIKE '8d-%' OR email LIKE '8c-%' OR email LIKE '8e-%'");
await c.query('CREATE TRIGGER trg_ledger_immutable BEFORE UPDATE OR DELETE ON credit_ledger FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation()');
console.log('8c/8d/8e test residue cleaned; trigger restored');
await c.end();
