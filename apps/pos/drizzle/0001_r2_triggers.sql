-- 0001_r2_triggers - the rules that CHECK constraints cannot express (architecture 6.4),
-- and the fourteen `visitor_counters` rows with their caps (architecture 10.3).
--
-- Hand-written. drizzle-kit does not read triggers, so it will never regenerate this file;
-- it will also silently lose these triggers if a later migration rebuilds one of the tables
-- below (dropping a table drops its triggers). See apps/pos/docs/database.md, "Lifecycle".
--
-- Four groups:
--   1. Immutability: a completed sale, an append-only row, a branch assignment, a protected
--      seed row and `products.track_stock` may not be changed.
--   2. No delete: the resettable tables accept a delete only while the reset holds
--      `demo_state.reset_in_progress = 1`. `branches`, `categories`, `promo_branches`,
--      `recipe_components`, the three balance tables and `reset_runs` are deliberately
--      absent: each has a legitimate delete outside the reset (see database.md).
--   3. Permanent rows: `visitor_counters` and `demo_state` may not be deleted at all, not
--      even by the reset. The reset sets `used_count` back to 0 with an UPDATE.
--   4. The cap rows themselves, so a cap cannot be missing or wrong at runtime.
--
-- This comment is part of the first statement on purpose: the migrator prepares each
-- statement between two breakpoint markers on its own and refuses a comment-only block.
CREATE TRIGGER `products_track_stock_immutable`
BEFORE UPDATE OF `track_stock` ON `products`
FOR EACH ROW WHEN NEW.`track_stock` <> OLD.`track_stock`
BEGIN
	SELECT RAISE(ABORT, 'products.track_stock is immutable');
END;
--> statement-breakpoint
CREATE TRIGGER `sales_only_void_transition`
BEFORE UPDATE ON `sales`
FOR EACH ROW WHEN NOT (
	OLD.`status` = 'completed'
	AND NEW.`status` = 'void'
	AND NEW.`id` = OLD.`id`
	AND NEW.`sale_number` = OLD.`sale_number`
	AND NEW.`branch_id` = OLD.`branch_id`
	AND NEW.`business_date` = OLD.`business_date`
	AND NEW.`completed_at` = OLD.`completed_at`
	AND NEW.`completed_by_id` = OLD.`completed_by_id`
	AND NEW.`subtotal_amount` = OLD.`subtotal_amount`
	AND NEW.`discount_type` IS OLD.`discount_type`
	AND NEW.`discount_value` IS OLD.`discount_value`
	AND NEW.`discount_amount` = OLD.`discount_amount`
	AND NEW.`promo_id` IS OLD.`promo_id`
	AND NEW.`promo_discount_amount` = OLD.`promo_discount_amount`
	AND NEW.`tax_rate_percent` IS OLD.`tax_rate_percent`
	AND NEW.`tax_amount` = OLD.`tax_amount`
	AND NEW.`total_amount` = OLD.`total_amount`
	AND NEW.`currency` = OLD.`currency`
	AND NEW.`payment_method` = OLD.`payment_method`
	AND NEW.`amount_received` = OLD.`amount_received`
	AND NEW.`change_amount` = OLD.`change_amount`
	AND NEW.`created_at` = OLD.`created_at`
)
BEGIN
	SELECT RAISE(ABORT, 'sales rows only change from completed to void');
END;
--> statement-breakpoint
CREATE TRIGGER `sale_items_no_update`
BEFORE UPDATE ON `sale_items`
BEGIN
	SELECT RAISE(ABORT, 'sale_items is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `product_stock_movements_no_update`
BEFORE UPDATE ON `product_stock_movements`
BEGIN
	SELECT RAISE(ABORT, 'product_stock_movements is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `supply_stock_movements_no_update`
BEFORE UPDATE ON `supply_stock_movements`
BEGIN
	SELECT RAISE(ABORT, 'supply_stock_movements is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `distributions_no_update`
BEFORE UPDATE ON `distributions`
BEGIN
	SELECT RAISE(ABORT, 'distributions is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `distribution_lines_no_update`
BEFORE UPDATE ON `distribution_lines`
BEGIN
	SELECT RAISE(ABORT, 'distribution_lines is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `promo_claims_no_update`
BEFORE UPDATE ON `promo_claims`
BEGIN
	SELECT RAISE(ABORT, 'promo_claims is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `petty_cash_entries_no_update`
BEFORE UPDATE ON `petty_cash_entries`
BEGIN
	SELECT RAISE(ABORT, 'petty_cash_entries is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `activity_log_no_update`
BEFORE UPDATE ON `activity_log`
BEGIN
	SELECT RAISE(ABORT, 'activity_log is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `message_outbox_no_update`
BEFORE UPDATE ON `message_outbox`
BEGIN
	SELECT RAISE(ABORT, 'message_outbox is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `attendance_records_no_update`
BEFORE UPDATE ON `attendance_records`
BEGIN
	SELECT RAISE(ABORT, 'attendance_records is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `sales_branch_immutable`
BEFORE UPDATE OF `branch_id` ON `sales`
FOR EACH ROW WHEN NEW.`branch_id` <> OLD.`branch_id`
BEGIN
	SELECT RAISE(ABORT, 'sales.branch_id is immutable');
END;
--> statement-breakpoint
CREATE TRIGGER `expenses_branch_immutable`
BEFORE UPDATE OF `branch_id` ON `expenses`
FOR EACH ROW WHEN NEW.`branch_id` <> OLD.`branch_id`
BEGIN
	SELECT RAISE(ABORT, 'expenses.branch_id is immutable');
END;
--> statement-breakpoint
CREATE TRIGGER `deposits_branch_immutable`
BEFORE UPDATE OF `branch_id` ON `deposits`
FOR EACH ROW WHEN NEW.`branch_id` <> OLD.`branch_id`
BEGIN
	SELECT RAISE(ABORT, 'deposits.branch_id is immutable');
END;
--> statement-breakpoint
CREATE TRIGGER `stock_counts_branch_immutable`
BEFORE UPDATE OF `branch_id` ON `stock_counts`
FOR EACH ROW WHEN NEW.`branch_id` <> OLD.`branch_id`
BEGIN
	SELECT RAISE(ABORT, 'stock_counts.branch_id is immutable');
END;
--> statement-breakpoint
CREATE TRIGGER `staff_notes_branch_immutable`
BEFORE UPDATE OF `branch_id` ON `staff_notes`
FOR EACH ROW WHEN NEW.`branch_id` <> OLD.`branch_id`
BEGIN
	SELECT RAISE(ABORT, 'staff_notes.branch_id is immutable');
END;
--> statement-breakpoint
CREATE TRIGGER `branches_protected_flag_immutable`
BEFORE UPDATE OF `is_protected` ON `branches`
FOR EACH ROW WHEN NEW.`is_protected` <> OLD.`is_protected`
BEGIN
	SELECT RAISE(ABORT, 'branches.is_protected is immutable');
END;
--> statement-breakpoint
CREATE TRIGGER `branches_protected_row`
BEFORE UPDATE OF `is_active` ON `branches`
FOR EACH ROW WHEN OLD.`is_protected` = 1 AND NEW.`is_active` <> OLD.`is_active`
BEGIN
	SELECT RAISE(ABORT, 'a protected branches row cannot be activated or deactivated');
END;
--> statement-breakpoint
CREATE TRIGGER `users_protected_flag_immutable`
BEFORE UPDATE OF `is_protected` ON `users`
FOR EACH ROW WHEN NEW.`is_protected` <> OLD.`is_protected`
BEGIN
	SELECT RAISE(ABORT, 'users.is_protected is immutable');
END;
--> statement-breakpoint
CREATE TRIGGER `users_protected_row`
BEFORE UPDATE OF `is_active` ON `users`
FOR EACH ROW WHEN OLD.`is_protected` = 1 AND NEW.`is_active` <> OLD.`is_active`
BEGIN
	SELECT RAISE(ABORT, 'a protected users row cannot be activated or deactivated');
END;
--> statement-breakpoint
CREATE TRIGGER `branches_protected_no_delete`
BEFORE DELETE ON `branches`
FOR EACH ROW WHEN OLD.`is_protected` = 1
	AND COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'a protected branch cannot be deleted');
END;
--> statement-breakpoint
CREATE TRIGGER `shop_settings_no_delete`
BEFORE DELETE ON `shop_settings`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'shop_settings rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `users_no_delete`
BEFORE DELETE ON `users`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'users rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `products_no_delete`
BEFORE DELETE ON `products`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'products rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `supply_items_no_delete`
BEFORE DELETE ON `supply_items`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'supply_items rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `product_stock_movements_no_delete`
BEFORE DELETE ON `product_stock_movements`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'product_stock_movements rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `supply_stock_movements_no_delete`
BEFORE DELETE ON `supply_stock_movements`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'supply_stock_movements rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `distributions_no_delete`
BEFORE DELETE ON `distributions`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'distributions rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `distribution_lines_no_delete`
BEFORE DELETE ON `distribution_lines`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'distribution_lines rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `stock_counts_no_delete`
BEFORE DELETE ON `stock_counts`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'stock_counts rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `stock_count_lines_no_delete`
BEFORE DELETE ON `stock_count_lines`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'stock_count_lines rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `sales_no_delete`
BEFORE DELETE ON `sales`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'sales rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `sale_items_no_delete`
BEFORE DELETE ON `sale_items`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'sale_items rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `sale_sequences_no_delete`
BEFORE DELETE ON `sale_sequences`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'sale_sequences rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `expenses_no_delete`
BEFORE DELETE ON `expenses`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'expenses rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `petty_cash_entries_no_delete`
BEFORE DELETE ON `petty_cash_entries`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'petty_cash_entries rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `deposits_no_delete`
BEFORE DELETE ON `deposits`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'deposits rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `attendance_records_no_delete`
BEFORE DELETE ON `attendance_records`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'attendance_records rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `staff_notes_no_delete`
BEFORE DELETE ON `staff_notes`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'staff_notes rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `promos_no_delete`
BEFORE DELETE ON `promos`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'promos rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `promo_claims_no_delete`
BEFORE DELETE ON `promo_claims`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'promo_claims rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `activity_log_no_delete`
BEFORE DELETE ON `activity_log`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'activity_log rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `message_outbox_no_delete`
BEFORE DELETE ON `message_outbox`
FOR EACH ROW WHEN COALESCE((SELECT `reset_in_progress` FROM `demo_state` WHERE `id` = 1), 0) <> 1
BEGIN
	SELECT RAISE(ABORT, 'message_outbox rows are deleted only by the hourly reset');
END;
--> statement-breakpoint
CREATE TRIGGER `visitor_counters_no_delete`
BEFORE DELETE ON `visitor_counters`
BEGIN
	SELECT RAISE(ABORT, 'visitor_counters rows are permanent: the reset sets used_count = 0');
END;
--> statement-breakpoint
CREATE TRIGGER `visitor_counters_cap_immutable`
BEFORE UPDATE OF `area`, `cap_count` ON `visitor_counters`
FOR EACH ROW WHEN NEW.`area` <> OLD.`area` OR NEW.`cap_count` <> OLD.`cap_count`
BEGIN
	SELECT RAISE(ABORT, 'a visitor_counters area and its cap are fixed by the migration');
END;
--> statement-breakpoint
CREATE TRIGGER `demo_state_no_delete`
BEFORE DELETE ON `demo_state`
BEGIN
	SELECT RAISE(ABORT, 'demo_state is one permanent row: it carries the reset flag');
END;
--> statement-breakpoint
INSERT INTO `visitor_counters` (`area`, `used_count`, `cap_count`, `updated_at`) VALUES
	('sales', 0, 2000, 0),
	('stock_entries', 0, 2000, 0),
	('products', 0, 200, 0),
	('categories', 0, 30, 0),
	('branches', 0, 8, 0),
	('staff_accounts', 0, 24, 0),
	('expenses', 0, 500, 0),
	('deposits', 0, 200, 0),
	('attendance', 0, 500, 0),
	('notes', 0, 200, 0),
	('promos', 0, 50, 0),
	('promo_claims', 0, 2000, 0),
	('supply_items', 0, 100, 0),
	('stock_counts', 0, 200, 0);
