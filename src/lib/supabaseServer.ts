import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { collection, getDocs, Firestore } from 'firebase/firestore/lite';

export const SUPABASE_TABLES = [
  'projects',
  'testimonials',
  'inquiries',
  'metrics',
  'categories',
  'quotations',
  'employees',
  'sales_deals',
  'employee_projects',
  'employee_withdrawals',
  'agents',
  'agent_projects',
  'notifications',
  'activity_logs'
] as const;

export type SupabaseTableName = (typeof SUPABASE_TABLES)[number];

let cachedClient: SupabaseClient | null = null;

export function getSupabaseConfigFromEnv() {
  const url =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.SUPABASE_PROJECT_URL ||
    '';

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    '';

  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'webdot-storage';
  return { url: url.trim(), key: key.trim(), bucket: bucket.trim() };
}

export function isSupabaseConfigured(): boolean {
  const { url, key } = getSupabaseConfigFromEnv();
  return Boolean(
    url &&
    key &&
    !url.includes('your-project-ref') &&
    !key.startsWith('MY_') &&
    /^https?:\/\//i.test(url)
  );
}

export function getSupabaseServerClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    const { url, key } = getSupabaseConfigFromEnv();
    cachedClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  }
  return cachedClient;
}

export function mapRecordToSupabaseRow(
  table: SupabaseTableName,
  record: Record<string, any>,
  docId?: string
): Record<string, any> {
  const id = String(record.id || docId || `${table}_${Date.now()}`);
  const now = new Date().toISOString();

  switch (table) {
    case 'projects':
      return {
        id,
        name: record.name || '',
        client: record.client || '',
        description: record.description || '',
        industry: record.industry || '',
        role: record.role || '',
        timeline: record.timeline || '',
        tags: record.tags || [],
        live_url: record.liveUrl || '',
        image: record.image || '',
        image_source: record.imageSource || 'screenshot',
        status: record.status || 'draft',
        last_updated: record.lastUpdated || '',
        results: record.results || [],
        details: record.details || {},
        payload: { ...record, id },
        updated_at: now
      };

    case 'testimonials':
      return {
        id,
        name: record.name || '',
        company: record.company || '',
        text: record.text || '',
        initials: record.initials || '',
        status: record.status || 'pending',
        payload: { ...record, id },
        updated_at: now
      };

    case 'inquiries':
      return {
        id,
        full_name: record.fullName || '',
        email: record.email || '',
        service: record.service || '',
        message: record.message || '',
        date: record.date || '',
        payload: { ...record, id },
        updated_at: now
      };

    case 'metrics':
      return {
        id,
        visitors: Number(record.visitors || 0),
        weekly_performance: record.weeklyPerformance || {},
        payload: { ...record, id },
        updated_at: now
      };

    case 'categories':
      return {
        id,
        name: record.name || id,
        payload: { ...record, id },
        updated_at: now
      };

    case 'quotations':
      return {
        id,
        client_name: record.clientName || '',
        client_company: record.clientCompany || '',
        client_email: record.clientEmail || '',
        project_name: record.projectName || '',
        date: record.date || '',
        valid_until: record.validUntil || '',
        currency: record.currency || 'USD',
        items: record.items || [],
        payment_milestones: record.paymentMilestones || [],
        terms: record.terms || [],
        total_amount: Number(record.totalAmount || 0),
        yearly_hosting_fee: Number(record.yearlyHostingFee || 0),
        yearly_hosting_label: record.yearlyHostingLabel || '',
        yearly_hosting_notes: record.yearlyHostingNotes || '',
        notes: record.notes || '',
        status: record.status || 'draft',
        created_by_employee_id: record.createdByEmployeeId || null,
        created_by_employee_name: record.createdByEmployeeName || null,
        created_by_employee_code: record.createdByEmployeeCode || null,
        linked_deal_id: record.linkedDealId || null,
        payload: { ...record, id },
        updated_at: now
      };

    case 'employees':
      return {
        id,
        uid: record.uid || id,
        name: record.name || '',
        email: record.email || '',
        phone: record.phone || '',
        employee_code: record.employeeCode || '',
        role: record.role || 'sales',
        upi_id: record.upiId || '',
        bank_details: record.bankDetails || '',
        joining_date: record.joiningDate || '',
        target_monthly_revenue: Number(record.targetMonthlyRevenue || 0),
        current_rank: record.currentRank || '',
        commission_percentage: Number(record.commissionPercentage ?? 10),
        wallet_balance: Number(record.walletBalance || 0),
        this_month_earnings: Number(record.thisMonthEarnings || 0),
        lifetime_earnings: Number(record.lifetimeEarnings || 0),
        today_calls_count: Number(record.todayCallsCount || 0),
        interested_clients_count: Number(record.interestedClientsCount || 0),
        photo_url: record.photoUrl || null,
        status: record.status || 'active',
        payload: { ...record, id },
        updated_at: now
      };

    case 'sales_deals':
      return {
        id,
        sr_number: record.srNumber || '',
        employee_id: record.employeeId || '',
        employee_name: record.employeeName || '',
        employee_code: record.employeeCode || '',
        client_name: record.clientName || '',
        company_name: record.companyName || '',
        business_type: record.businessType || '',
        phone: record.phone || record.clientPhone || '',
        whatsapp: record.whatsapp || record.clientWhatsapp || '',
        email: record.email || record.clientEmail || '',
        address: record.address || '',
        country: record.country || '',
        website: record.website || '',
        project_type: record.projectType || '',
        quotation_id: record.quotationId || null,
        total_project_value: Number(record.totalProjectValue ?? record.totalValue ?? 0),
        discount: Number(record.discount || 0),
        final_amount: Number(record.finalAmount || 0),
        yearly_hosting_fee: Number(record.yearlyHostingFee || 0),
        advance_received: Number(record.advanceReceived || 0),
        payment_method: record.paymentMethod || record.paymentMode || 'UPI',
        transaction_id: record.transactionId || '',
        payment_screenshot: record.paymentScreenshot || record.screenshotProofUrl || '',
        payment_notes: record.paymentNotes || '',
        signed_agreement_note: record.signedAgreementNote || '',
        requirement_pdf_note: record.requirementPdfNote || '',
        reference_images_count: Number(record.referenceImagesCount || 0),
        logo_provided: Boolean(record.logoProvided),
        client_approval_token: record.clientApprovalToken || null,
        client_approved: Boolean(record.clientApproved),
        client_approved_at: record.clientApprovedAt || null,
        client_approved_by: record.clientApprovedBy || null,
        client_approval_notes: record.clientApprovalNotes || null,
        client_declined_at: record.clientDeclinedAt || null,
        client_decline_reason: record.clientDeclineReason || null,
        status: record.status || 'Pending Client Approval',
        created_at: record.createdAt || now,
        approved_at: record.approvedAt || null,
        rejection_reason: record.rejectionReason || null,
        payload: { ...record, id },
        updated_at: now
      };

    case 'employee_projects':
      return {
        id,
        deal_id: record.dealId || '',
        employee_id: record.employeeId || '',
        employee_name: record.employeeName || '',
        employee_code: record.employeeCode || '',
        client_name: record.clientName || '',
        company_name: record.companyName || '',
        project_title: record.projectTitle || '',
        project_type: record.projectType || '',
        project_value: Number(record.projectValue || 0),
        advance_paid: Number(record.advancePaid || 0),
        remaining_balance: Number(record.remainingBalance || 0),
        phase: record.phase || 'Waiting',
        progress_percentage: Number(record.progressPercentage || 0),
        expected_delivery_days: Number(record.expectedDeliveryDays || 14),
        assigned_team: record.assignedTeam || [],
        final_payment_status: record.finalPaymentStatus || 'Pending',
        commission_status: record.commissionStatus || 'Pending Approval',
        commission_amount: Number(record.commissionAmount || 0),
        created_at: record.createdAt || now,
        last_updated: record.lastUpdated || now,
        activity_timeline: record.activityTimeline || [],
        internal_notes: record.internalNotes || '',
        client_notes: record.clientNotes || '',
        payload: { ...record, id },
        updated_at: now
      };

    case 'employee_withdrawals':
      return {
        id,
        employee_id: record.employeeId || '',
        employee_name: record.employeeName || '',
        employee_code: record.employeeCode || '',
        amount: Number(record.amount || 0),
        payment_method: record.paymentMethod || 'UPI',
        upi_id: record.upiId || '',
        bank_details: record.bankDetails || '',
        status: record.status || 'Pending',
        requested_at: record.requestedAt || now,
        processed_at: record.processedAt || null,
        admin_note: record.adminNote || null,
        payload: { ...record, id },
        updated_at: now
      };

    case 'agents':
      return {
        id,
        uid: record.uid || id,
        name: record.name || '',
        email: record.email || '',
        phone: record.phone || '',
        agent_code: record.agentCode || '',
        upi_id: record.upiId || '',
        registered_at: record.registeredAt || '',
        status: record.status || 'active',
        payload: { ...record, id },
        updated_at: now
      };

    case 'agent_projects':
      return {
        id,
        agent_id: record.agentId || '',
        agent_name: record.agentName || '',
        agent_code: record.agentCode || '',
        agent_upi_id: record.agentUpiId || '',
        client_name: record.clientName || '',
        client_contact: record.clientContact || '',
        project_title: record.projectTitle || '',
        category: record.category || '',
        deal_budget: Number(record.dealBudget || 0),
        advance_paid: Number(record.advancePaid || 0),
        project_notes: record.projectNotes || '',
        target_date: record.targetDate || '',
        submission_date: record.submissionDate || '',
        status: record.status || 'approved',
        payload: { ...record, id },
        updated_at: now
      };

    case 'notifications':
      return {
        id,
        employee_id: record.employeeId || '',
        title: record.title || '',
        message: record.message || '',
        type: record.type || 'system',
        read: Boolean(record.read),
        timestamp: record.timestamp || now,
        payload: { ...record, id },
        updated_at: now
      };

    case 'activity_logs':
      return {
        id,
        message: record.message || String(record),
        actor: record.actor || 'system',
        timestamp: record.timestamp || now,
        payload: { ...record, id },
        updated_at: now
      };
  }
}

export async function upsertRecordToSupabase(
  table: SupabaseTableName,
  record: Record<string, any>,
  docId?: string
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const client = getSupabaseServerClient();
  if (!client) return { ok: false, skipped: true, error: 'Supabase not configured' };

  try {
    const row = mapRecordToSupabaseRow(table, record, docId);
    const { error } = await client.from(table).upsert(row, { onConflict: 'id' });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Supabase upsert failed' };
  }
}

export async function deleteRecordFromSupabase(
  table: SupabaseTableName,
  id: string
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const client = getSupabaseServerClient();
  if (!client) return { ok: false, skipped: true };

  try {
    const { error } = await client.from(table).delete().eq('id', id);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Supabase delete failed' };
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function syncAllFirestoreToSupabase(
  firestoreDb: Firestore | null,
  extraRecords?: Partial<Record<SupabaseTableName, Record<string, any>[]>>
) {
  const client = getSupabaseServerClient();
  if (!client) {
    return {
      success: false,
      configured: false,
      error: 'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_ANON_KEY) are not configured on the server.',
      syncedCounts: {} as Record<string, number>,
      errors: {} as Record<string, string>
    };
  }

  const syncedCounts: Record<string, number> = {};
  const errors: Record<string, string> = {};
  let needsSchemaSetup = false;

  await Promise.all(
    SUPABASE_TABLES.map(async (table) => {
      const mergedMap = new Map<string, Record<string, any>>();

      // 1. Read existing records from Firestore with a fast serverless-safe timeout
      if (firestoreDb) {
        try {
          const snap = await withTimeout(
            getDocs(collection(firestoreDb, table)),
            3500,
            `Firestore read (${table})`
          );
          snap.forEach((docSnap) => {
            const data = docSnap.data() || {};
            const docId = String(data.id || docSnap.id);
            mergedMap.set(docId, { ...data, id: docId });
          });
        } catch {
          // Collection might not exist, be empty, or slow on cold start; continue with extraRecords
        }
      }

      // 2. Merge optional client-side / localStorage records sent along
      const extraList = extraRecords?.[table];
      if (Array.isArray(extraList)) {
        for (const item of extraList) {
          if (item && typeof item === 'object') {
            const itemId = String(item.id || `${table}_${mergedMap.size + 1}`);
            if (!mergedMap.has(itemId)) {
              mergedMap.set(itemId, { ...item, id: itemId });
            }
          }
        }
      }

      const rows = Array.from(mergedMap.values()).map((rec) =>
        mapRecordToSupabaseRow(table, rec, rec.id)
      );

      if (rows.length === 0) {
        syncedCounts[table] = 0;
        return;
      }

      // 3. Upsert in batches of 200 rows
      const batchSize = 200;
      let tableError: string | null = null;
      for (let i = 0; i < rows.length; i += batchSize) {
        const chunk = rows.slice(i, i + batchSize);
        const { error } = await client.from(table).upsert(chunk, { onConflict: 'id' });
        if (error) {
          tableError = error.message;
          break;
        }
      }

      if (tableError) {
        errors[table] = tableError;
        syncedCounts[table] = 0;
        if (
          tableError.includes('does not exist') ||
          tableError.includes('schema cache') ||
          tableError.includes('Could not find the table')
        ) {
          needsSchemaSetup = true;
        }
      } else {
        syncedCounts[table] = rows.length;
      }
    })
  );

  const totalSynced = Object.values(syncedCounts).reduce((a, b) => a + b, 0);
  return {
    success: Object.keys(errors).length === 0,
    configured: true,
    needsSchemaSetup,
    totalSynced,
    syncedCounts,
    errors
  };
}

export async function uploadFileToSupabaseStorage(
  filePath: string,
  base64Data: string,
  contentType = 'image/png'
): Promise<{ ok: boolean; publicUrl?: string; error?: string }> {
  const client = getSupabaseServerClient();
  if (!client) {
    return { ok: false, error: 'Supabase not configured on server' };
  }

  try {
    const { bucket } = getSupabaseConfigFromEnv();
    const cleaned = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const buffer = Buffer.from(cleaned, 'base64');

    const { error } = await client.storage.from(bucket).upload(filePath, buffer, {
      contentType,
      upsert: true
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    const { data } = client.storage.from(bucket).getPublicUrl(filePath);
    return { ok: true, publicUrl: data.publicUrl };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Storage upload failed' };
  }
}
