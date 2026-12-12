export const SUPABASE_SCHEMA_SQL = `-- ============================================================
-- WEBDOT AGENCY — COMPLETE SUPABASE POSTGRESQL SCHEMA
-- Run this script once in your Supabase Dashboard -> SQL Editor
-- to create all database tables and storage bucket.
-- ============================================================

-- 1. Projects (Case Studies & Client Proposals)
CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  client TEXT NOT NULL,
  description TEXT,
  industry TEXT,
  role TEXT,
  timeline TEXT,
  tags JSONB DEFAULT '[]'::jsonb,
  live_url TEXT,
  image TEXT,
  image_source TEXT DEFAULT 'screenshot',
  status TEXT DEFAULT 'draft',
  last_updated TEXT,
  results JSONB DEFAULT '[]'::jsonb,
  details JSONB DEFAULT '{}'::jsonb,
  payload JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Testimonials (Client Reviews)
CREATE TABLE IF NOT EXISTS public.testimonials (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  company TEXT,
  text TEXT NOT NULL,
  initials TEXT,
  status TEXT DEFAULT 'pending',
  payload JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Inquiries (Website Leads & Consultation Requests)
CREATE TABLE IF NOT EXISTS public.inquiries (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  service TEXT,
  message TEXT,
  date TEXT,
  payload JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Metrics (Dashboard Traffic & Weekly Performance)
CREATE TABLE IF NOT EXISTS public.metrics (
  id TEXT PRIMARY KEY,
  visitors INTEGER DEFAULT 0,
  weekly_performance JSONB DEFAULT '{}'::jsonb,
  payload JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Categories (Project Industries & Filters)
CREATE TABLE IF NOT EXISTS public.categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  payload JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Quotations (Commercial Proposals + Yearly Hosting Continuation Fees)
CREATE TABLE IF NOT EXISTS public.quotations (
  id TEXT PRIMARY KEY,
  client_name TEXT NOT NULL,
  client_company TEXT,
  client_email TEXT,
  project_name TEXT NOT NULL,
  date TEXT,
  valid_until TEXT,
  currency TEXT DEFAULT 'USD',
  items JSONB DEFAULT '[]'::jsonb,
  payment_milestones JSONB DEFAULT '[]'::jsonb,
  terms JSONB DEFAULT '[]'::jsonb,
  total_amount NUMERIC DEFAULT 0,
  yearly_hosting_fee NUMERIC DEFAULT 0,
  yearly_hosting_label TEXT,
  yearly_hosting_notes TEXT,
  notes TEXT,
  status TEXT DEFAULT 'draft',
  created_by_employee_id TEXT,
  created_by_employee_name TEXT,
  created_by_employee_code TEXT,
  linked_deal_id TEXT,
  payload JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Employees (Registered Staff Directory & UPI Settlement Details)
CREATE TABLE IF NOT EXISTS public.employees (
  id TEXT PRIMARY KEY,
  uid TEXT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  employee_code TEXT,
  role TEXT DEFAULT 'sales',
  upi_id TEXT,
  bank_details TEXT,
  joining_date TEXT,
  target_monthly_revenue NUMERIC DEFAULT 500000,
  current_rank TEXT,
  commission_percentage NUMERIC DEFAULT 10,
  wallet_balance NUMERIC DEFAULT 0,
  this_month_earnings NUMERIC DEFAULT 0,
  lifetime_earnings NUMERIC DEFAULT 0,
  today_calls_count INTEGER DEFAULT 0,
  interested_clients_count INTEGER DEFAULT 0,
  photo_url TEXT,
  status TEXT DEFAULT 'active',
  payload JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Sales Deals (Client Approval Link & Admin Command Verification)
CREATE TABLE IF NOT EXISTS public.sales_deals (
  id TEXT PRIMARY KEY,
  sr_number TEXT,
  employee_id TEXT,
  employee_name TEXT,
  employee_code TEXT,
  client_name TEXT NOT NULL,
  company_name TEXT,
  business_type TEXT,
  phone TEXT,
  whatsapp TEXT,
  email TEXT,
  address TEXT,
  country TEXT,
  website TEXT,
  project_type TEXT,
  quotation_id TEXT,
  total_project_value NUMERIC DEFAULT 0,
  discount NUMERIC DEFAULT 0,
  final_amount NUMERIC DEFAULT 0,
  yearly_hosting_fee NUMERIC DEFAULT 0,
  advance_received NUMERIC DEFAULT 0,
  payment_method TEXT,
  transaction_id TEXT,
  payment_screenshot TEXT,
  payment_notes TEXT,
  signed_agreement_note TEXT,
  requirement_pdf_note TEXT,
  reference_images_count INTEGER DEFAULT 0,
  logo_provided BOOLEAN DEFAULT false,
  client_approval_token TEXT,
  client_approved BOOLEAN DEFAULT false,
  client_approved_at TEXT,
  client_approved_by TEXT,
  client_approval_notes TEXT,
  client_declined_at TEXT,
  client_decline_reason TEXT,
  status TEXT DEFAULT 'Pending Client Approval',
  created_at TEXT,
  approved_at TEXT,
  rejection_reason TEXT,
  payload JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Employee Projects (Active Delivery Lifecycle & Commissions)
CREATE TABLE IF NOT EXISTS public.employee_projects (
  id TEXT PRIMARY KEY,
  deal_id TEXT,
  employee_id TEXT,
  employee_name TEXT,
  employee_code TEXT,
  client_name TEXT,
  company_name TEXT,
  project_title TEXT,
  project_type TEXT,
  project_value NUMERIC DEFAULT 0,
  advance_paid NUMERIC DEFAULT 0,
  remaining_balance NUMERIC DEFAULT 0,
  phase TEXT DEFAULT 'Waiting',
  progress_percentage INTEGER DEFAULT 0,
  expected_delivery_days INTEGER DEFAULT 14,
  assigned_team JSONB DEFAULT '[]'::jsonb,
  final_payment_status TEXT DEFAULT 'Pending',
  commission_status TEXT DEFAULT 'Pending Approval',
  commission_amount NUMERIC DEFAULT 0,
  created_at TEXT,
  last_updated TEXT,
  activity_timeline JSONB DEFAULT '[]'::jsonb,
  internal_notes TEXT,
  client_notes TEXT,
  payload JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Employee Withdrawals (Commission Payout Requests)
CREATE TABLE IF NOT EXISTS public.employee_withdrawals (
  id TEXT PRIMARY KEY,
  employee_id TEXT,
  employee_name TEXT,
  employee_code TEXT,
  amount NUMERIC DEFAULT 0,
  payment_method TEXT,
  upi_id TEXT,
  bank_details TEXT,
  status TEXT DEFAULT 'Pending',
  requested_at TEXT,
  processed_at TEXT,
  admin_note TEXT,
  payload JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. Agents (Legacy / External Agent Profiles)
CREATE TABLE IF NOT EXISTS public.agents (
  id TEXT PRIMARY KEY,
  uid TEXT,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  agent_code TEXT,
  upi_id TEXT,
  registered_at TEXT,
  status TEXT DEFAULT 'active',
  payload JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. Agent Projects
CREATE TABLE IF NOT EXISTS public.agent_projects (
  id TEXT PRIMARY KEY,
  agent_id TEXT,
  agent_name TEXT,
  agent_code TEXT,
  agent_upi_id TEXT,
  client_name TEXT,
  client_contact TEXT,
  project_title TEXT,
  category TEXT,
  deal_budget NUMERIC DEFAULT 0,
  advance_paid NUMERIC DEFAULT 0,
  project_notes TEXT,
  target_date TEXT,
  submission_date TEXT,
  status TEXT DEFAULT 'approved',
  payload JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. Notifications (Employee & Workflow Alerts)
CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY,
  employee_id TEXT,
  title TEXT,
  message TEXT,
  type TEXT DEFAULT 'system',
  read BOOLEAN DEFAULT false,
  timestamp TEXT,
  payload JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. Activity Logs (System Audit History)
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id TEXT PRIMARY KEY,
  message TEXT,
  actor TEXT,
  timestamp TEXT,
  payload JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure Supabase Storage Bucket exists for project screenshots & payment proofs
INSERT INTO storage.buckets (id, name, public)
VALUES ('webdot-storage', 'webdot-storage', true)
ON CONFLICT (id) DO NOTHING;
`;
