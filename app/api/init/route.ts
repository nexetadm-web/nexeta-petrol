import { NextResponse } from "next/server";
import { tursoClient } from "@/lib/turso";
import { seedDatabase } from "@/lib/seed";
import { db } from "@/lib/db";
import { dipCharts, tankKhata, employees, employeeDuty, tanks } from "@/lib/schema";
import { getTodayDateString, getTodayDatePK } from "@/lib/formatters";
import { hashPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // 1. Ensure all core tables exist in Turso LibSQL
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS tanks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        fuel_type TEXT NOT NULL,
        capacity REAL NOT NULL DEFAULT 25000,
        current_stock REAL NOT NULL DEFAULT 0
      );
    `);

    // Ensure custom dip chart and tank columns exist
    try { await tursoClient.execute("ALTER TABLE tanks ADD COLUMN tank_no INTEGER DEFAULT 1;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE tanks ADD COLUMN tank_name TEXT;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE tanks ADD COLUMN product TEXT;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE tanks ADD COLUMN capacity_liters REAL;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE tanks ADD COLUMN height_mm INTEGER DEFAULT 2500;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE tanks ADD COLUMN tank_height_mm REAL DEFAULT 2500;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE tanks ADD COLUMN current_dip_mm REAL DEFAULT 0;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE tanks ADD COLUMN current_stock_liters REAL DEFAULT 0;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE tanks ADD COLUMN dip_chart_image_url TEXT;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE tanks ADD COLUMN has_dip_chart INTEGER DEFAULT 0;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE tanks ADD COLUMN created_at TEXT;"); } catch (e) {}
    try { await tursoClient.execute("UPDATE tanks SET tank_name = name WHERE tank_name IS NULL;"); } catch (e) {}
    try { await tursoClient.execute("UPDATE tanks SET product = fuel_type WHERE product IS NULL;"); } catch (e) {}
    try { await tursoClient.execute("UPDATE tanks SET capacity_liters = capacity WHERE capacity_liters IS NULL;"); } catch (e) {}
    try { await tursoClient.execute("UPDATE tanks SET current_stock_liters = current_stock WHERE current_stock_liters IS NULL;"); } catch (e) {}
    try { await tursoClient.execute("UPDATE tanks SET height_mm = 2500 WHERE height_mm IS NULL;"); } catch (e) {}
    try { await tursoClient.execute("UPDATE tanks SET tank_no = id WHERE tank_no IS NULL OR tank_no = 0;"); } catch (e) {}

    // Check which tanks have dip charts and mark has_dip_chart = 1
    try {
      await tursoClient.execute(`
        UPDATE tanks 
        SET has_dip_chart = 1 
        WHERE id IN (SELECT DISTINCT tank_id FROM dip_charts WHERE tank_id IS NOT NULL);
      `);
    } catch (e) {}

    // Ensure dip_charts has dip_mm and volume_liters
    try { await tursoClient.execute("ALTER TABLE dip_charts ADD COLUMN dip_mm REAL;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE dip_charts ADD COLUMN volume_liters REAL;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE dip_charts ADD COLUMN chart_data TEXT;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE dip_charts ADD COLUMN source_type TEXT DEFAULT 'image_ocr';"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE dip_charts ADD COLUMN original_image_url TEXT;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE dip_charts ADD COLUMN is_verified INTEGER DEFAULT 1;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE dip_charts ADD COLUMN created_at TEXT;"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_dip_charts_pump_tank ON dip_charts(pump_id, tank_id);"); } catch (e) {}
    try { await tursoClient.execute("UPDATE dip_charts SET dip_mm = dip_value WHERE dip_mm IS NULL;"); } catch (e) {}
    try { await tursoClient.execute("UPDATE dip_charts SET volume_liters = litres WHERE volume_liters IS NULL;"); } catch (e) {}

    // Ensure stock_logs table exists
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS stock_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tank_id INTEGER NOT NULL REFERENCES tanks(id) ON DELETE CASCADE,
        pump_id INTEGER NOT NULL DEFAULT 1,
        date TEXT NOT NULL,
        dip_mm REAL NOT NULL,
        calculated_stock_liters REAL NOT NULL,
        received_liters REAL NOT NULL DEFAULT 0,
        sale_liters REAL NOT NULL DEFAULT 0,
        difference_liters REAL NOT NULL DEFAULT 0,
        created_by TEXT,
        created_at TEXT
      );
    `);

    // Ensure dip_variations table exists
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS dip_variations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tank_id INTEGER NOT NULL REFERENCES tanks(id) ON DELETE CASCADE,
        pump_id INTEGER NOT NULL DEFAULT 1,
        previous_dip_mm REAL NOT NULL DEFAULT 0,
        current_dip_mm REAL NOT NULL,
        difference_liters REAL NOT NULL,
        variation_type TEXT NOT NULL,
        reason_type TEXT NOT NULL,
        reason_note TEXT,
        date TEXT NOT NULL,
        created_by TEXT,
        created_at TEXT
      );
    `);

    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS nozzles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        tank_id INTEGER NOT NULL REFERENCES tanks(id) ON DELETE CASCADE
      );
    `);

    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS daily_rates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL UNIQUE,
        petrol_rate REAL NOT NULL,
        diesel_rate REAL NOT NULL,
        hioctane_rate REAL NOT NULL
      );
    `);

    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS daily_readings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        nozzle_id INTEGER NOT NULL REFERENCES nozzles(id) ON DELETE CASCADE,
        morning_reading REAL NOT NULL DEFAULT 0,
        evening_reading REAL NOT NULL DEFAULT 0,
        litres_sold REAL NOT NULL DEFAULT 0,
        rate REAL NOT NULL DEFAULT 0,
        amount REAL NOT NULL DEFAULT 0,
        start_time TEXT,
        end_time TEXT,
        start_reading REAL DEFAULT 0,
        end_reading REAL DEFAULT 0
      );
    `);

    // Ensure 24-hour time-based columns exist on existing table
    try { await tursoClient.execute("ALTER TABLE daily_readings ADD COLUMN start_time TEXT DEFAULT '08:00 AM';"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE daily_readings ADD COLUMN end_time TEXT DEFAULT '08:00 PM';"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE daily_readings ADD COLUMN start_reading REAL DEFAULT 0;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE daily_readings ADD COLUMN end_reading REAL DEFAULT 0;"); } catch (e) {}
    try {
      await tursoClient.execute(`
        UPDATE daily_readings 
        SET start_reading = morning_reading, end_reading = evening_reading 
        WHERE (start_reading IS NULL OR start_reading = 0) AND morning_reading > 0;
      `);
    } catch (e) {}

    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS fuel_purchases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        fuel_type TEXT NOT NULL,
        qty REAL NOT NULL,
        rate REAL NOT NULL,
        total_cost REAL NOT NULL,
        supplier TEXT NOT NULL
      );
    `);

    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        purchase_price REAL NOT NULL,
        sale_price REAL NOT NULL,
        stock_qty REAL NOT NULL DEFAULT 0
      );
    `);

    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS product_sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        qty REAL NOT NULL,
        total REAL NOT NULL,
        profit REAL NOT NULL
      );
    `);

    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS credit_customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        company TEXT,
        vehicle_no TEXT,
        phone TEXT NOT NULL
      );
    `);

    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS credit_sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER NOT NULL REFERENCES credit_customers(id) ON DELETE CASCADE,
        date TEXT NOT NULL,
        type TEXT NOT NULL,
        details TEXT,
        qty REAL NOT NULL DEFAULT 0,
        total REAL NOT NULL,
        is_payment INTEGER NOT NULL DEFAULT 0
      );
    `);

    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS expenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        type TEXT NOT NULL,
        amount REAL NOT NULL,
        note TEXT
      );
    `);

    // 2. NEW TABLES FOR TANK KHATA & EMPLOYEES
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS dip_charts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tank_id INTEGER REFERENCES tanks(id) ON DELETE CASCADE,
        fuel_type TEXT NOT NULL,
        dip_value REAL NOT NULL,
        unit TEXT NOT NULL DEFAULT 'inch',
        litres REAL NOT NULL
      );
    `);

    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS tank_khata (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        tank_id INTEGER NOT NULL REFERENCES tanks(id) ON DELETE CASCADE,
        fuel_type TEXT NOT NULL,
        dip_value REAL NOT NULL,
        dip_unit TEXT NOT NULL DEFAULT 'inch',
        dip_litres REAL NOT NULL,
        tank_stock REAL NOT NULL,
        register_stock REAL NOT NULL,
        gain_loss REAL NOT NULL,
        remarks TEXT
      );
    `);

    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        duty_type TEXT NOT NULL,
        salary REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'Active'
      );
    `);

    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS employee_duty (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
        shift TEXT NOT NULL,
        nozzle_assigned TEXT,
        present INTEGER NOT NULL DEFAULT 1,
        notes TEXT
      );
    `);

    // 3. CASH CLOSINGS & PUMP SETTINGS
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS cash_closings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        shift TEXT NOT NULL,
        total_nozzle_sale_rs REAL NOT NULL DEFAULT 0,
        total_oil_products_sale_rs REAL NOT NULL DEFAULT 0,
        total_sale_rs REAL NOT NULL DEFAULT 0,
        total_udhar_rs REAL NOT NULL DEFAULT 0,
        total_kharcha_rs REAL NOT NULL DEFAULT 0,
        expected_cash_in_hand REAL NOT NULL DEFAULT 0,
        actual_cash_submitted_rs REAL NOT NULL DEFAULT 0,
        difference_rs REAL NOT NULL DEFAULT 0,
        submitted_by TEXT,
        receiver_name TEXT,
        notes TEXT,
        created_at TEXT
      );
    `);

    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS pump_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);

    // 4. MULTI-TENANT SAAS CORE TABLES
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS pumps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pump_name TEXT NOT NULL,
        owner_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        city TEXT NOT NULL,
        cnic TEXT,
        password_hash TEXT NOT NULL,
        subscription_status TEXT NOT NULL DEFAULT 'trial',
        trial_ends_at TEXT NOT NULL,
        monthly_price INTEGER DEFAULT 3000,
        created_at TEXT NOT NULL
      );
    `);

    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pump_id INTEGER NOT NULL REFERENCES pumps(id) ON DELETE CASCADE,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'owner',
        name TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);

    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS super_admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL DEFAULT 'Super Admin',
        created_at TEXT NOT NULL
      );
    `);

    // 4b. AI Alerts Table
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS ai_alerts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pump_id INTEGER NOT NULL REFERENCES pumps(id) ON DELETE CASCADE DEFAULT 1,
        tank_id INTEGER NOT NULL REFERENCES tanks(id) ON DELETE CASCADE,
        alert_type TEXT NOT NULL,
        avg_loss REAL NOT NULL,
        days INTEGER NOT NULL DEFAULT 7,
        severity TEXT NOT NULL DEFAULT 'high',
        message TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        date TEXT NOT NULL,
        created_at TEXT
      );
    `);

    // 4c. Nozzle Sales Table
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS nozzle_sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pump_id INTEGER NOT NULL REFERENCES pumps(id) ON DELETE CASCADE DEFAULT 1,
        tank_id INTEGER NOT NULL REFERENCES tanks(id) ON DELETE CASCADE,
        nozzle_no TEXT NOT NULL,
        date TEXT NOT NULL,
        opening_reading REAL NOT NULL,
        closing_reading REAL NOT NULL,
        sale_liters REAL NOT NULL,
        entered_by TEXT,
        created_at TEXT
      );
    `);

    // 4d. Daily Reconciliation Table
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS daily_reconciliation (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pump_id INTEGER NOT NULL REFERENCES pumps(id) ON DELETE CASCADE DEFAULT 1,
        tank_id INTEGER NOT NULL REFERENCES tanks(id) ON DELETE CASCADE,
        date TEXT NOT NULL,
        dip_loss_liters REAL NOT NULL,
        nozzle_sale_liters REAL NOT NULL,
        difference REAL NOT NULL,
        status TEXT NOT NULL DEFAULT 'matched',
        notes TEXT,
        created_at TEXT
      );
    `);

    // 4e. Parties Table
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS parties (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pump_id INTEGER NOT NULL REFERENCES pumps(id) ON DELETE CASCADE DEFAULT 1,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        vehicle_no TEXT,
        balance REAL NOT NULL DEFAULT 0,
        credit_limit REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'active',
        created_at TEXT
      );
    `);

    // 4f. Party Transactions Table
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS party_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pump_id INTEGER NOT NULL REFERENCES pumps(id) ON DELETE CASCADE DEFAULT 1,
        party_id INTEGER NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        liters REAL NOT NULL DEFAULT 0,
        rate REAL NOT NULL DEFAULT 0,
        amount REAL NOT NULL,
        date TEXT NOT NULL,
        description TEXT,
        created_at TEXT
      );
    `);

    // 4g. Fuel Current Rates Table
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS fuel_rates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pump_id INTEGER NOT NULL REFERENCES pumps(id) ON DELETE CASCADE DEFAULT 1,
        product TEXT NOT NULL,
        current_rate REAL NOT NULL,
        last_effective_from TEXT NOT NULL,
        updated_at TEXT
      );
    `);

    // 4h. Fuel Rates History Table
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS fuel_rates_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pump_id INTEGER NOT NULL REFERENCES pumps(id) ON DELETE CASCADE DEFAULT 1,
        product TEXT NOT NULL,
        old_rate REAL DEFAULT 0,
        new_rate REAL NOT NULL,
        effective_from TEXT NOT NULL,
        effective_to TEXT,
        reason TEXT,
        changed_by TEXT,
        created_at TEXT
      );
    `);

    // 4i. Cash Loans Table (Udhar Lena Dena)
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS cash_loans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pump_id INTEGER NOT NULL REFERENCES pumps(id) ON DELETE CASCADE DEFAULT 1,
        person_type TEXT NOT NULL DEFAULT 'person',
        person_name TEXT NOT NULL,
        phone TEXT,
        loan_type TEXT NOT NULL,
        amount REAL NOT NULL,
        remaining_amount REAL NOT NULL,
        reason TEXT,
        loan_date TEXT NOT NULL,
        due_date TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        created_by TEXT,
        created_at TEXT
      );
    `);

    // 4j. Cash Loan Transactions Table
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS cash_loan_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        loan_id INTEGER NOT NULL REFERENCES cash_loans(id) ON DELETE CASCADE,
        pump_id INTEGER NOT NULL REFERENCES pumps(id) ON DELETE CASCADE DEFAULT 1,
        type TEXT NOT NULL,
        amount REAL NOT NULL,
        date TEXT NOT NULL,
        note TEXT,
        proof_image_url TEXT,
        created_at TEXT
      );
    `);

    // 4k. Shifts Table (Morning/Evening/Night Shift Handover & Sales)
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS shifts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pump_id INTEGER NOT NULL REFERENCES pumps(id) ON DELETE CASCADE DEFAULT 1,
        shift_name TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT,
        staff_id INTEGER,
        staff_name TEXT,
        date TEXT NOT NULL,
        opening_cash REAL NOT NULL DEFAULT 0,
        closing_cash REAL NOT NULL DEFAULT 0,
        total_sale_liters REAL NOT NULL DEFAULT 0,
        total_income REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'active',
        created_at TEXT
      );
    `);

    // 4l. Shift Nozzle Readings Table
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS shift_nozzle_readings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        shift_id INTEGER NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
        nozzle_id INTEGER NOT NULL REFERENCES nozzles(id) ON DELETE CASCADE,
        opening REAL NOT NULL DEFAULT 0,
        closing REAL NOT NULL DEFAULT 0,
        sale_liters REAL NOT NULL DEFAULT 0,
        rate REAL NOT NULL DEFAULT 0,
        amount REAL NOT NULL DEFAULT 0
      );
    `);

    // 4m. Alert Settings Table (WhatsApp Auto Alerts)
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS alert_settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pump_id INTEGER NOT NULL UNIQUE REFERENCES pumps(id) ON DELETE CASCADE DEFAULT 1,
        low_stock_alert INTEGER NOT NULL DEFAULT 1,
        low_stock_percent INTEGER NOT NULL DEFAULT 20,
        daily_report_alert INTEGER NOT NULL DEFAULT 1,
        owner_phone TEXT DEFAULT '923001234567',
        updated_at TEXT
      );
    `);

    // Ensure expenses table has all V2 columns
    try { await tursoClient.execute("ALTER TABLE expenses ADD COLUMN category TEXT DEFAULT 'other';"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE expenses ADD COLUMN description TEXT;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE expenses ADD COLUMN bill_image_url TEXT;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE expenses ADD COLUMN created_by TEXT;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE expenses ADD COLUMN created_at TEXT;"); } catch (e) {}
    try { await tursoClient.execute("UPDATE expenses SET category = 'other' WHERE category IS NULL;"); } catch (e) {}
    try { await tursoClient.execute("UPDATE expenses SET description = note WHERE description IS NULL;"); } catch (e) {}

    // 4n. Pump Expenses Table (Advanced Category-Wise Real-Time Analytics & Tracking)
    await tursoClient.execute(`
      CREATE TABLE IF NOT EXISTS pump_expenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pump_id INTEGER NOT NULL REFERENCES pumps(id) ON DELETE CASCADE DEFAULT 1,
        category TEXT NOT NULL DEFAULT 'office_misc',
        amount REAL NOT NULL,
        description TEXT,
        expense_date TEXT NOT NULL,
        supplier_name TEXT,
        bill_no TEXT,
        payment_method TEXT NOT NULL DEFAULT 'cash',
        bill_image_url TEXT,
        created_at TEXT
      );
    `);

    // Ensure pumps table has address, logo_url, and monthly_price
    try { await tursoClient.execute("ALTER TABLE pumps ADD COLUMN address TEXT;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE pumps ADD COLUMN logo_url TEXT;"); } catch (e) {}
    try { await tursoClient.execute("ALTER TABLE pumps ADD COLUMN monthly_price INTEGER DEFAULT 3000;"); } catch (e) {}

    // Performance Indexes for Sub-Millisecond Queries
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_pump_exp_pump_date ON pump_expenses(pump_id, expense_date);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_pump_exp_pump_cat ON pump_expenses(pump_id, category);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_dip_var_tank_date ON dip_variations(tank_id, pump_id, date);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_stock_logs_tank_date ON stock_logs(tank_id, pump_id, date);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_dip_charts_tank ON dip_charts(tank_id, dip_mm);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_nozzle_sales_tank_date ON nozzle_sales(tank_id, pump_id, date);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_daily_recon_tank_date ON daily_reconciliation(tank_id, pump_id, date);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_party_tx_party_date ON party_transactions(party_id, pump_id, date);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_parties_pump ON parties(pump_id);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_ai_alerts_pump ON ai_alerts(pump_id, tank_id);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_fuel_rates_hist_lookup ON fuel_rates_history(pump_id, product, effective_from);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_cash_loans_pump ON cash_loans(pump_id, loan_type, status);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_cash_loan_tx ON cash_loan_transactions(loan_id, pump_id);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_expenses_pump_date ON expenses(pump_id, date);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_shifts_pump_date ON shifts(pump_id, date);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_shift_nozzle_shift ON shift_nozzle_readings(shift_id);"); } catch (e) {}
    try { await tursoClient.execute("CREATE INDEX IF NOT EXISTS idx_alert_settings_pump ON alert_settings(pump_id);"); } catch (e) {}

    // 5. MIGRATION: ADD pump_id TO ALL OPERATIONAL TABLES (DEFAULT 1)
    const tablesToAlter = [
      "tanks", "nozzles", "daily_rates", "daily_readings", "fuel_purchases",
      "products", "product_sales", "credit_customers", "credit_sales",
      "expenses", "dip_charts", "tank_khata", "employees", "employee_duty", "cash_closings"
    ];

    for (const tbl of tablesToAlter) {
      try {
        await tursoClient.execute(`ALTER TABLE ${tbl} ADD COLUMN pump_id INTEGER DEFAULT 1;`);
      } catch (e) {
        // column already exists
      }
      try {
        await tursoClient.execute(`UPDATE ${tbl} SET pump_id = 1 WHERE pump_id IS NULL;`);
      } catch (e) {}
    }

    // 6. DEFAULT PUMP 1 & SEED USERS
    try {
      const defaultPumpCountRes = await tursoClient.execute("SELECT count(*) as count FROM pumps WHERE id = 1");
      const defaultPumpCount = (defaultPumpCountRes.rows[0]?.count as number) || 0;
      if (defaultPumpCount === 0) {
        const defaultPasswordHash = await hashPassword("demo123456");
        const trialEnds = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
        await tursoClient.execute({
          sql: `INSERT OR IGNORE INTO pumps (id, pump_name, owner_name, phone, email, city, cnic, password_hash, subscription_status, trial_ends_at, created_at)
                VALUES (1, 'Nexeta Petrol', 'Muhammad Naveed', '03400072030', 'demo@nexetapetrol.com', 'Lahore', '35201-1234567-1', ?, 'active', ?, datetime('now'));`,
          args: [defaultPasswordHash, trialEnds]
        });

        await tursoClient.execute({
          sql: `INSERT OR IGNORE INTO users (id, pump_id, email, password_hash, role, name, created_at)
                VALUES (1, 1, 'demo@nexetapetrol.com', ?, 'owner', 'Muhammad Naveed', datetime('now'));`,
          args: [defaultPasswordHash]
        });
      }

      // Super Admin Seed (only if SUPER_ADMIN_MASTER_PASSWORD is configured in environment)
      const envAdminPass = process.env.SUPER_ADMIN_MASTER_PASSWORD;
      if (envAdminPass && envAdminPass.length >= 12) {
        const superAdminCountRes = await tursoClient.execute("SELECT count(*) as count FROM super_admins WHERE email = 'admin@nexetapetrol.com'");
        const superAdminCount = (superAdminCountRes.rows[0]?.count as number) || 0;
        if (superAdminCount === 0) {
          const adminPassHash = await hashPassword(envAdminPass);
          await tursoClient.execute({
            sql: `INSERT OR IGNORE INTO super_admins (id, email, password_hash, name, created_at)
                  VALUES (1, 'admin@nexetapetrol.com', ?, 'Naveed Bhatti (Super Admin)', datetime('now'));`,
            args: [adminPassHash]
          });
        }
      }
    } catch (e) {
      console.error("Auth seeding error:", e);
    }

    // Default pump settings if not exist
    try {
      await tursoClient.execute(`
        INSERT OR IGNORE INTO pump_settings (key, value) VALUES ('low_stock_threshold', '20');
      `);
      await tursoClient.execute(`
        INSERT OR IGNORE INTO pump_settings (key, value) VALUES ('pump_name', 'Nexeta Petrol');
      `);
    } catch (e) {}

    // Check if tanks table has data
    const tanksResult = await tursoClient.execute("SELECT count(*) as count FROM tanks");
    const count = (tanksResult.rows[0]?.count as number) || 0;

    if (count === 0) {
      await seedDatabase();
    }

    // Check if dip_charts table has data
    const dipCountRes = await tursoClient.execute("SELECT count(*) as count FROM dip_charts");
    const dipCount = (dipCountRes.rows[0]?.count as number) || 0;

    const allTanks = await db.select().from(tanks);
    const petrolTank = allTanks.find((t) => t.fuel_type === "Petrol") || allTanks[0];
    const dieselTank = allTanks.find((t) => t.fuel_type === "Diesel") || allTanks[1];

    if (dipCount === 0 && petrolTank && dieselTank) {
      // Seed realistic Pakistani Dip Chart calibration data
      // For Petrol Tank (30,000 L, ~96 inches height)
      const petrolDips = [
        { dip: 10, litres: 1850 },
        { dip: 20, litres: 4200 },
        { dip: 30, litres: 7100 },
        { dip: 40, litres: 10500 },
        { dip: 50, litres: 14200 },
        { dip: 60, litres: 18100 },
        { dip: 70, litres: 22000 },
        { dip: 80, litres: 25600 },
        { dip: 90, litres: 28700 },
        { dip: 96, litres: 30000 },
      ];
      for (const pd of petrolDips) {
        await db.insert(dipCharts).values({
          tank_id: petrolTank.id,
          fuel_type: "Petrol",
          dip_value: pd.dip,
          unit: "inch",
          litres: pd.litres,
        });
      }

      // For Diesel Tank (40,000 L, ~110 inches height)
      const dieselDips = [
        { dip: 10, litres: 2200 },
        { dip: 20, litres: 5100 },
        { dip: 30, litres: 8900 },
        { dip: 40, litres: 13200 },
        { dip: 50, litres: 18000 },
        { dip: 60, litres: 23100 },
        { dip: 70, litres: 28300 },
        { dip: 80, litres: 33200 },
        { dip: 90, litres: 37400 },
        { dip: 100, litres: 39500 },
        { dip: 105, litres: 40000 },
      ];
      for (const dd of dieselDips) {
        await db.insert(dipCharts).values({
          tank_id: dieselTank.id,
          fuel_type: "Diesel",
          dip_value: dd.dip,
          unit: "inch",
          litres: dd.litres,
        });
      }
    }

    // Check if tank_khata has initial entries
    const khataCountRes = await tursoClient.execute("SELECT count(*) as count FROM tank_khata");
    const khataCount = (khataCountRes.rows[0]?.count as number) || 0;

    const todayDate = getTodayDatePK(); // DD-MM-YYYY format
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const day = String(yesterday.getDate()).padStart(2, "0");
    const month = String(yesterday.getMonth() + 1).padStart(2, "0");
    const year = yesterday.getFullYear();
    const yesterdayDate = `${day}-${month}-${year}`;

    if (khataCount === 0 && petrolTank && dieselTank) {
      // Seed sample initial records for both Diesel and Petrol
      await db.insert(tankKhata).values([
        {
          date: yesterdayDate,
          tank_id: dieselTank.id,
          fuel_type: "Diesel",
          dip_value: 64.5,
          dip_unit: "inch",
          dip_litres: 25420,
          tank_stock: 25420,
          register_stock: 25400,
          gain_loss: 20, // +20 L Gain (Green)
          remarks: "Evening shift dip checked. OK.",
        },
        {
          date: todayDate,
          tank_id: dieselTank.id,
          fuel_type: "Diesel",
          dip_value: 63.2,
          dip_unit: "inch",
          dip_litres: 24800,
          tank_stock: 24800,
          register_stock: 24815,
          gain_loss: -15, // -15 L Loss (Red)
          remarks: "Normal temperature evaporation variance",
        },
        {
          date: yesterdayDate,
          tank_id: petrolTank.id,
          fuel_type: "Petrol",
          dip_value: 61.8,
          dip_unit: "inch",
          dip_litres: 18800,
          tank_stock: 18800,
          register_stock: 18780,
          gain_loss: 20, // +20 L Gain (Green)
          remarks: "Inward tanker decanted smoothly",
        },
        {
          date: todayDate,
          tank_id: petrolTank.id,
          fuel_type: "Petrol",
          dip_value: 60.5,
          dip_unit: "inch",
          dip_litres: 18450,
          tank_stock: 18450,
          register_stock: 18440,
          gain_loss: 10, // +10 L Gain (Green)
          remarks: "Morning shift dip verification",
        },
      ]);
    }

    // Check if employees table has data
    const empCountRes = await tursoClient.execute("SELECT count(*) as count FROM employees");
    const empCount = (empCountRes.rows[0]?.count as number) || 0;

    if (empCount === 0) {
      const [e1] = await db
        .insert(employees)
        .values({
          name: "Muhammad Tariq Mehmood",
          phone: "0300-4567891",
          duty_type: "Manager / کیشیئر",
          salary: 55000,
          status: "Active",
        })
        .returning();

      const [e2] = await db
        .insert(employees)
        .values({
          name: "Muhammad Imran",
          phone: "0321-7654321",
          duty_type: "Nozzle Operator (فلنگ سٹاف)",
          salary: 32000,
          status: "Active",
        })
        .returning();

      const [e3] = await db
        .insert(employees)
        .values({
          name: "Bilal Ahmed Khan",
          phone: "0333-8899001",
          duty_type: "Nozzle Operator (فلنگ سٹاف)",
          salary: 32000,
          status: "Active",
        })
        .returning();

      const [e4] = await db
        .insert(employees)
        .values({
          name: "Zahid Hussain",
          phone: "0345-1122334",
          duty_type: "Night Shift Incharge",
          salary: 35000,
          status: "Active",
        })
        .returning();

      const [e5] = await db
        .insert(employees)
        .values({
          name: "Sher Muhammad",
          phone: "0312-9988776",
          duty_type: "Security Guard",
          salary: 28000,
          status: "Active",
        })
        .returning();

      // Seed sample today duties
      await db.insert(employeeDuty).values([
        {
          date: todayDate,
          employee_id: e1.id,
          shift: "Morning",
          nozzle_assigned: "Cash Counter & Office",
          present: 1,
          notes: "Chief cashier on duty",
        },
        {
          date: todayDate,
          employee_id: e2.id,
          shift: "Morning",
          nozzle_assigned: "Nozzle 1 & 2 (Petrol)",
          present: 1,
          notes: "Morning shift operator",
        },
        {
          date: todayDate,
          employee_id: e3.id,
          shift: "Morning",
          nozzle_assigned: "Nozzle 4 & 5 (Diesel)",
          present: 1,
          notes: "Diesel truck island",
        },
        {
          date: todayDate,
          employee_id: e4.id,
          shift: "Night",
          nozzle_assigned: "Nozzle 1, 2, 4 (All Island)",
          present: 1,
          notes: "Night shift duty scheduled",
        },
      ]);
    }

    // Seed sample pump_expenses if empty
    try {
      const expCountRes = await tursoClient.execute("SELECT count(*) as count FROM pump_expenses WHERE pump_id = 1");
      const expCount = (expCountRes.rows[0]?.count as number) || 0;
      if (expCount === 0) {
        const todayStr = getTodayDatePK();
        await tursoClient.execute({
          sql: `INSERT INTO pump_expenses (pump_id, category, amount, description, expense_date, supplier_name, bill_no, payment_method, created_at)
                VALUES 
                (1, 'electricity_bill', 145000, 'لیسکو کمرشل تھری فیز بجلی بل', ?, 'LESCO Sub-Division', 'LESCO-98214', 'bank_transfer', datetime('now')),
                (1, 'staff_salaries', 98000, 'عملہ کی ماہانہ تنخواہیں و ایڈوانس ادائیگی', ?, 'Pump Staff', 'PAY-1002', 'cash', datetime('now')),
                (1, 'maintenance', 16500, 'نوزل نمبر 2 کی مرمت اور ڈسپنسر کیلیبریشن', ?, 'Tariq Tech Services', 'INV-551', 'cash', datetime('now')),
                (1, 'oil_lubricants', 48000, 'ہیلکس انجن آئل و بریک آئل سپلائی کارٹن', ?, 'Shell Pakistan Depot', 'SH-7729', 'cheque', datetime('now')),
                (1, 'rent', 75000, 'پمپ زمین کا ماہانہ کرایہ', ?, 'Landlord Estate', 'RENT-OCT', 'bank_transfer', datetime('now')),
                (1, 'fuel_purchase', 520000, 'ڈیزل بوئزر انورڈ کسٹم سرچارج و ٹرانسپورٹ کرایہ', ?, 'PSO Logistics', 'PSO-8812', 'bank_transfer', datetime('now')),
                (1, 'office_misc', 6500, 'سٹاف چائے، چینی، صابن و صفائی میٹریل', ?, 'Al-Madina General Store', 'BILL-331', 'cash', datetime('now')),
                (1, 'bank_charges', 1250, 'بینک سٹیٹمنٹ فیس و پی او ایس ٹرمینل چارجز', ?, 'HBL Station Branch', 'HBL-TX-99', 'cash', datetime('now'));`,
          args: [todayStr, todayStr, todayStr, todayStr, todayStr, todayStr, todayStr, todayStr]
        });
      }
    } catch (e) {
      console.error("pump_expenses seed error:", e);
    }

    return NextResponse.json({
      success: true,
      message: "Database schema is verified, calibrated, and ready",
    });
  } catch (error: any) {
    console.error("Database initialization error:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
