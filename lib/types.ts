export type FuelType = "Petrol" | "Diesel" | "HiOctane";

export interface Pump {
  id: number;
  pump_name: string;
  owner_name: string;
  phone: string;
  email: string;
  city: string;
  cnic?: string | null;
  password_hash?: string;
  subscription_status: "active" | "trial" | "expired" | "paused";
  trial_ends_at: string;
  monthly_price?: number | null;
  created_at: string;
}

export interface User {
  id: number;
  pump_id: number;
  email: string;
  role: "owner" | "manager" | "cashier";
  name: string;
  created_at: string;
}

export interface SuperAdmin {
  id: number;
  email: string;
  name: string;
  created_at: string;
}

export interface AuthSession {
  userId: number;
  pumpId: number;
  email: string;
  name: string;
  role: "owner" | "manager" | "cashier";
  pumpName: string;
  city: string;
  subscriptionStatus: "active" | "trial" | "expired" | "paused";
  trialEndsAt: string;
  impersonating?: boolean;
}

export interface Tank {
  id: number;
  pump_id?: number;
  tank_no?: number;
  name: string;
  tank_name?: string;
  fuel_type: FuelType | string;
  product?: string;
  capacity: number;
  capacity_liters?: number;
  height_mm?: number;
  tank_height_mm?: number;
  current_dip_mm?: number;
  current_stock: number;
  current_stock_liters?: number;
  dip_chart_image_url?: string | null;
  has_dip_chart?: boolean | number;
  created_at?: string;
}

export interface Nozzle {
  id: number;
  pump_id?: number;
  name: string;
  tank_id: number;
  tank?: Tank;
}

export interface DailyRate {
  id: number;
  pump_id?: number;
  date: string;
  petrol_rate: number;
  diesel_rate: number;
  super_rate?: number;
  hioctane_rate: number;
  updated_at?: string;
}

export interface DailyReading {
  id: number;
  pump_id?: number;
  date: string;
  nozzle_id: number;
  start_time?: string;
  end_time?: string;
  start_reading?: number;
  end_reading?: number;
  morning_reading: number;
  evening_reading: number;
  litres_sold: number;
  rate: number;
  amount: number;
  nozzle?: Nozzle & { tank?: Tank };
  prevClosing?: number;
}

export interface FuelPurchase {
  id: number;
  pump_id?: number;
  date: string;
  fuel_type: FuelType;
  qty: number;
  rate: number;
  total_cost: number;
  supplier: string;
}

export interface Product {
  id: number;
  pump_id?: number;
  name: string;
  category: string;
  purchase_price: number;
  sale_price: number;
  stock_qty: number;
}

export interface ProductSale {
  id: number;
  pump_id?: number;
  date: string;
  product_id: number;
  qty: number;
  total: number;
  profit: number;
  product?: Product;
}

export interface CreditCustomer {
  id: number;
  pump_id?: number;
  name: string;
  company: string | null;
  vehicle_no: string | null;
  phone: string;
  total_credit?: number;
  total_paid?: number;
  balance?: number;
}

export interface CreditSale {
  id: number;
  pump_id?: number;
  customer_id: number;
  date: string;
  type: string;
  details: string | null;
  qty: number;
  total: number;
  is_payment: number;
  customer?: CreditCustomer;
}

export interface Expense {
  id: number;
  pump_id?: number;
  date: string;
  type?: string;
  category?: "electricity" | "tea" | "repair" | "staff_advance" | "cleaning" | "rent" | "other" | string;
  amount: number;
  description?: string | null;
  note?: string | null;
  bill_image_url?: string | null;
  created_by?: string | null;
  created_at?: string | null;
}

export type ExpenseCategory =
  | "fuel_purchase"
  | "staff_salaries"
  | "electricity_bill"
  | "rent"
  | "maintenance"
  | "oil_lubricants"
  | "office_misc"
  | "bank_charges";

export type PaymentMethod = "cash" | "bank_transfer" | "cheque" | "credit";

export interface PumpExpense {
  id: number;
  pump_id: number;
  category: ExpenseCategory | string;
  amount: number;
  description?: string | null;
  expense_date: string;
  supplier_name?: string | null;
  bill_no?: string | null;
  payment_method: PaymentMethod | string;
  bill_image_url?: string | null;
  created_at?: string;
}

export interface DipChart {
  id: number;
  pump_id?: number;
  tank_id?: number;
  fuel_type?: FuelType | string;
  dip_value: number;
  dip_mm?: number;
  unit: "mm" | "inch" | "cm" | string;
  litres: number;
  volume_liters?: number;
}

export interface StockLog {
  id: number;
  tank_id: number;
  pump_id?: number;
  date: string;
  dip_mm: number;
  calculated_stock_liters: number;
  received_liters: number;
  sale_liters: number;
  difference_liters: number;
  created_by?: string | null;
  created_at?: string | null;
  tank_name?: string;
  fuel_type?: string;
}

export interface DipVariation {
  id: number;
  tank_id: number;
  pump_id?: number;
  previous_dip_mm: number;
  current_dip_mm: number;
  difference_liters: number;
  variation_type: "low" | "high" | "normal" | string;
  reason_type: string;
  reason_note?: string | null;
  date: string;
  created_by?: string | null;
  created_at?: string | null;
  tank_name?: string;
  product?: string;
}

export interface TankKhata {
  id: number;
  pump_id?: number;
  date: string;
  tank_id: number;
  fuel_type: FuelType;
  dip_value: number;
  dip_unit: "inch" | "cm" | string;
  dip_litres: number;
  tank_stock: number;
  register_stock: number;
  gain_loss: number;
  remarks?: string | null;
  tankName?: string;
}

export interface Employee {
  id: number;
  pump_id?: number;
  name: string;
  phone: string;
  duty_type: string;
  salary: number;
  status: "Active" | "Inactive" | string;
}

export interface EmployeeDuty {
  id: number;
  pump_id?: number;
  date: string;
  employee_id: number;
  shift: "Morning" | "Evening" | "Night" | string;
  nozzle_assigned?: string | null;
  present: number;
  notes?: string | null;
  employee?: Employee;
  employeeName?: string;
  employeePhone?: string;
  duty_type?: string;
  salary?: number;
}

export interface DashboardMetrics {
  totalFuelSaleLitres: number;
  fuelRevenueRs: number;
  goodsRevenueRs: number;
  totalRevenueRs: number;
  creditOutstandingRs: number;
  totalExpensesRs: number;
  netProfitRs: number;
  tanks: {
    id: number;
    name: string;
    fuel_type: FuelType;
    capacity: number;
    current_stock: number;
    fill_percentage: number;
  }[];
}

export interface CashClosing {
  id: number;
  pump_id?: number;
  date: string;
  shift: "Morning" | "Evening" | "Night" | "FullDay" | string;
  total_nozzle_sale_rs: number;
  total_oil_products_sale_rs: number;
  total_sale_rs: number;
  total_udhar_rs: number;
  total_kharcha_rs: number;
  expected_cash_in_hand: number;
  actual_cash_submitted_rs: number;
  difference_rs: number;
  submitted_by?: string | null;
  receiver_name?: string | null;
  notes?: string | null;
  created_at?: string | null;
}

export interface PumpSettings {
  low_stock_threshold: number; // percentage, default 20
  pump_name: string;
  phone?: string;
  address?: string;
}

export interface AiAlert {
  id: number;
  pump_id: number;
  tank_id: number;
  tank_name?: string;
  product?: string;
  alert_type: "leakage" | "theft" | "unusual_loss" | "meter_drift" | string;
  avg_loss: number;
  days: number;
  severity: "warning" | "high" | "critical" | string;
  message: string;
  status: "active" | "investigating" | "resolved" | string;
  date: string;
  created_at?: string;
}

export interface NozzleSale {
  id: number;
  pump_id: number;
  tank_id: number;
  tank_name?: string;
  product?: string;
  nozzle_no: string;
  date: string;
  opening_reading: number;
  closing_reading: number;
  sale_liters: number;
  entered_by?: string;
  created_at?: string;
}

export interface DailyReconciliation {
  id: number;
  pump_id: number;
  tank_id: number;
  tank_name?: string;
  product?: string;
  date: string;
  dip_loss_liters: number;
  nozzle_sale_liters: number;
  difference: number;
  status: "matched" | "mismatch" | string;
  notes?: string | null;
  created_at?: string;
}

export interface Party {
  id: number;
  pump_id: number;
  name: string;
  phone: string;
  vehicle_no?: string | null;
  balance: number;
  credit_limit: number;
  status?: string;
  created_at?: string;
}

export interface PartyTransaction {
  id: number;
  pump_id: number;
  party_id: number;
  party_name?: string;
  phone?: string;
  type: "credit" | "debit";
  liters: number;
  rate: number;
  amount: number;
  date: string;
  description?: string | null;
  created_at?: string;
}

export interface FuelRate {
  id: number;
  pump_id: number;
  product: "Petrol" | "Diesel" | "Super" | "HOBC" | string;
  current_rate: number;
  last_effective_from: string;
  updated_at?: string;
}

export interface FuelRateHistory {
  id: number;
  pump_id: number;
  product: "Petrol" | "Diesel" | "Super" | "HOBC" | string;
  old_rate: number;
  new_rate: number;
  effective_from: string;
  effective_to?: string | null;
  reason?: string | null;
  changed_by?: string | null;
  created_at?: string;
}

export interface CashLoan {
  id: number;
  pump_id: number;
  person_type: "person" | "bank" | "company" | "other" | string;
  person_name: string;
  phone?: string | null;
  loan_type: "lena" | "dena" | string; // lena = Maine Liya (Payable), dena = Maine Diya (Receivable)
  amount: number;
  remaining_amount: number;
  reason?: string | null;
  loan_date: string;
  due_date?: string | null;
  status: "pending" | "partial" | "paid" | string;
  created_by?: string | null;
  created_at?: string;
}

export interface CashLoanTransaction {
  id: number;
  loan_id: number;
  pump_id: number;
  type: "pay" | "receive" | string;
  amount: number;
  date: string;
  note?: string | null;
  proof_image_url?: string | null;
  created_at?: string;
}

export interface Shift {
  id: number;
  pump_id: number;
  shift_name: "Morning" | "Evening" | "Night" | string;
  start_time: string;
  end_time?: string | null;
  staff_id?: number | null;
  staff_name?: string | null;
  date: string;
  opening_cash: number;
  closing_cash: number;
  total_sale_liters: number;
  total_income: number;
  status: "active" | "closed" | string;
  created_at?: string;
  readings?: ShiftNozzleReading[];
}

export interface ShiftNozzleReading {
  id: number;
  shift_id: number;
  nozzle_id: number;
  opening: number;
  closing: number;
  sale_liters: number;
  rate?: number;
  amount?: number;
  nozzle_name?: string;
  fuel_type?: string;
}

export interface AlertSettings {
  id?: number;
  pump_id: number;
  low_stock_alert: boolean | number;
  low_stock_percent: number;
  daily_report_alert: boolean | number;
  owner_phone?: string;
  updated_at?: string;
}

export interface DipVerificationRow {
  id: string | number;
  dip_cm: number;
  volume_litres: number;
  confidence: number; // 0 - 100
  flagged?: boolean;
  raw_text?: string;
  source?: "ocr" | "vision" | "csv" | "manual";
}

export interface DipChartCalibration {
  id?: number;
  pump_id: number;
  tank_id: number;
  chart_data: Array<{ dip_cm: number; volume_litres: number }>;
  source_type: "image_ocr" | "csv" | "manual";
  original_image_url?: string | null;
  is_verified: boolean;
  created_at?: string;
}
