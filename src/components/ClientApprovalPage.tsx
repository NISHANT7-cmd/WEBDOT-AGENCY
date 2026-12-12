import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  FileText,
  Download,
  ShieldCheck,
  Server,
  Clock,
  AlertCircle,
  Building,
  User,
  Phone,
  Mail,
  ArrowLeft,
  Sparkles,
  CheckSquare
} from 'lucide-react';
import { db } from '../lib/firebase';
import {
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  updateDoc,
  setDoc
} from 'firebase/firestore';
import { SalesDeal, Quotation } from '../types';
import { generateQuotationPDF, formatUiCurrency } from '../utils/quotationPdf';
import { mirrorToSupabase } from '../utils/supabaseMirror';

interface ClientApprovalPageProps {
  dealId: string;
  token?: string;
  onReturnHome: () => void;
}

export default function ClientApprovalPage({ dealId, token, onReturnHome }: ClientApprovalPageProps) {
  const [loading, setLoading] = useState(true);
  const [deal, setDeal] = useState<SalesDeal | null>(null);
  const [dealDocId, setDealDocId] = useState<string>(dealId);
  const [quotation, setQuotation] = useState<Quotation | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const [agreedTerms, setAgreedTerms] = useState(false);
  const [clientSignature, setClientSignature] = useState('');
  const [clientNotes, setClientNotes] = useState('');
  const [declineMode, setDeclineMode] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [actionDone, setActionDone] = useState<'approved' | 'declined' | null>(null);

  useEffect(() => {
    const loadDealAndQuotation = async () => {
      setLoading(true);
      setErrorMsg('');

      let foundDeal: SalesDeal | null = null;
      let resolvedDocId = dealId;

      try {
        // 1. Direct document lookup by ID
        const snap = await getDoc(doc(db, 'sales_deals', dealId));
        if (snap.exists()) {
          foundDeal = { ...(snap.data() as SalesDeal), id: snap.id };
          resolvedDocId = snap.id;
        } else {
          // 2. Fallback query by `id` field
          const q = query(collection(db, 'sales_deals'), where('id', '==', dealId));
          const qSnap = await getDocs(q);
          if (!qSnap.empty) {
            const first = qSnap.docs[0];
            foundDeal = { ...(first.data() as SalesDeal), id: first.id };
            resolvedDocId = first.id;
          }
        }
      } catch (err) {
        console.warn('Firestore client approval lookup fallback:', err);
      }

      // 3. LocalStorage fallback (in case created offline)
      if (!foundDeal) {
        try {
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith('webdot_emp_deals_')) {
              const list: SalesDeal[] = JSON.parse(localStorage.getItem(key) || '[]');
              const match = list.find((d) => d.id === dealId);
              if (match) {
                foundDeal = match;
                break;
              }
            }
          }
        } catch {}
      }

      if (!foundDeal) {
        setErrorMsg('We could not find this deal approval request. Please verify the link shared by your WEBDot representative.');
        setLoading(false);
        return;
      }

      if (foundDeal.clientApprovalToken && token && foundDeal.clientApprovalToken !== token) {
        setErrorMsg('This approval link security token is invalid or expired. Please request a fresh link from your WEBDot representative.');
        setLoading(false);
        return;
      }

      setDeal(foundDeal);
      setDealDocId(resolvedDocId);
      setClientSignature(foundDeal.clientName || '');

      if (foundDeal.clientApproved || foundDeal.status === 'Waiting For Admin Approval' || foundDeal.status === 'Approved') {
        setActionDone('approved');
      } else if (foundDeal.status === 'Client Declined') {
        setActionDone('declined');
      }

      // Load linked quotation if available
      if (foundDeal.quotationId) {
        let foundQuote: Quotation | null = null;
        try {
          const qDoc = await getDoc(doc(db, 'quotations', foundDeal.quotationId));
          if (qDoc.exists()) {
            foundQuote = { ...(qDoc.data() as Quotation), id: qDoc.id };
          }
        } catch {}

        if (!foundQuote) {
          try {
            const localQuotes: Quotation[] = JSON.parse(localStorage.getItem('webdot_quotations') || '[]');
            foundQuote = localQuotes.find((q) => q.id === foundDeal?.quotationId) || null;
          } catch {}
        }
        setQuotation(foundQuote);
      }

      setLoading(false);
    };

    loadDealAndQuotation();
  }, [dealId, token]);

  const updateLocalDealCache = (updatedDeal: SalesDeal) => {
    try {
      const empKey = `webdot_emp_deals_${updatedDeal.employeeId}`;
      const existing: SalesDeal[] = JSON.parse(localStorage.getItem(empKey) || '[]');
      const idx = existing.findIndex((d) => d.id === updatedDeal.id);
      if (idx >= 0) {
        existing[idx] = updatedDeal;
      } else {
        existing.unshift(updatedDeal);
      }
      localStorage.setItem(empKey, JSON.stringify(existing));
    } catch {}
  };

  const handleApproveDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deal) return;

    if (!agreedTerms) {
      setErrorMsg('Please check the confirmation box to agree to the project scope, one-time development fee, and yearly hosting charges.');
      return;
    }

    if (!clientSignature.trim()) {
      setErrorMsg('Please enter your full name as your digital approval signature.');
      return;
    }

    setErrorMsg('');
    setIsProcessing(true);

    const approvedAt = new Date().toISOString();
    const updates: Partial<SalesDeal> = {
      status: 'Waiting For Admin Approval',
      clientApproved: true,
      clientApprovedAt: approvedAt,
      clientApprovedBy: clientSignature.trim(),
      clientApprovalNotes: clientNotes.trim() || 'Client approved scope, one-time development cost & yearly hosting continuation terms.'
    };

    try {
      await updateDoc(doc(db, 'sales_deals', dealDocId), updates);
    } catch (err) {
      try {
        await setDoc(doc(db, 'sales_deals', dealDocId), { ...deal, ...updates }, { merge: true });
      } catch (e2) {
        console.warn('Firestore approval update fallback:', e2);
      }
    }

    if (deal.quotationId) {
      try {
        await updateDoc(doc(db, 'quotations', deal.quotationId), { status: 'accepted' });
      } catch {}
      try {
        const localQuotes: Quotation[] = JSON.parse(localStorage.getItem('webdot_quotations') || '[]');
        const nextQuotes = localQuotes.map((q) => (q.id === deal.quotationId ? { ...q, status: 'accepted' as const } : q));
        localStorage.setItem('webdot_quotations', JSON.stringify(nextQuotes));
      } catch {}
      const quoteToMirror = quotation
        ? { ...quotation, status: 'accepted' as const }
        : {
            id: deal.quotationId,
            clientName: deal.clientName,
            clientCompany: deal.companyName,
            clientEmail: deal.email,
            projectName: `${deal.projectType} - ${deal.companyName}`,
            status: 'accepted'
          };
      mirrorToSupabase('quotations', quoteToMirror);
    }

    const notifObj = {
      id: `NOTIF-${Date.now()}`,
      employeeId: deal.employeeId,
      title: `Client Approved Deal ${deal.srNumber}`,
      message: `${clientSignature.trim()} approved "${deal.companyName}". Deal moved to Admin Command Center!`,
      type: 'deal',
      read: false,
      timestamp: approvedAt
    };
    try {
      await setDoc(doc(db, 'notifications', notifObj.id), notifObj);
    } catch {}
    mirrorToSupabase('notifications', notifObj);

    const updatedDeal: SalesDeal = { ...deal, ...updates };
    mirrorToSupabase('sales_deals', updatedDeal);
    updateLocalDealCache(updatedDeal);
    setDeal(updatedDeal);
    setActionDone('approved');
    setIsProcessing(false);
    window.dispatchEvent(new Event('deal_updated'));
    window.dispatchEvent(new Event('quotation_updated'));
  };

  const handleDeclineDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deal) return;

    if (!declineReason.trim()) {
      setErrorMsg('Please mention the requested changes or reason for declining.');
      return;
    }

    setErrorMsg('');
    setIsProcessing(true);

    const declinedAt = new Date().toISOString();
    const updates: Partial<SalesDeal> = {
      status: 'Client Declined',
      clientApproved: false,
      clientDeclinedAt: declinedAt,
      clientDeclineReason: declineReason.trim()
    };

    try {
      await updateDoc(doc(db, 'sales_deals', dealDocId), updates);
    } catch {}

    const updatedDeal: SalesDeal = { ...deal, ...updates };
    mirrorToSupabase('sales_deals', updatedDeal);
    updateLocalDealCache(updatedDeal);
    setDeal(updatedDeal);
    setActionDone('declined');
    setIsProcessing(false);
    window.dispatchEvent(new Event('deal_updated'));
  };

  const currency: 'USD' | 'INR' = quotation?.currency || 'INR';
  const itemsSubtotal = quotation?.items?.reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0) ?? 0;
  const rawGross =
    deal?.totalProjectValue != null
      ? Number(deal.totalProjectValue)
      : quotation?.subtotalAmount != null
      ? Number(quotation.subtotalAmount)
      : itemsSubtotal > 0
      ? itemsSubtotal
      : Number(quotation?.totalAmount || 0) + Number(quotation?.discount || 0);
  const grossTotal = Math.max(0, rawGross);
  const rawDiscount = Math.max(0, Number(deal?.discount ?? quotation?.discount ?? 0));
  const effectiveDiscount = Math.min(rawDiscount, grossTotal);
  const oneTimeTotal =
    deal?.finalAmount != null && (effectiveDiscount > 0 || !quotation)
      ? Math.max(0, Number(deal.finalAmount))
      : Math.max(0, grossTotal - effectiveDiscount);
  const yearlyHosting = quotation?.yearlyHostingFee ?? deal?.yearlyHostingFee ?? (currency === 'INR' ? 4999 : 240);

  const buildDownloadableQuotation = (): Quotation | null => {
    if (!deal && !quotation) return null;

    if (quotation) {
      const qItems = quotation.items && quotation.items.length > 0
        ? quotation.items
        : [
            {
              description: `${deal?.projectType || quotation.projectName} Design, Development & Launch (One-Time Payment)`,
              amount: grossTotal
            }
          ];
      const qSubtotal = qItems.reduce((s, it) => s + Math.max(0, Number(it.amount) || 0), 0) || grossTotal;
      const qDiscount = Math.min(Math.max(0, Number(deal?.discount ?? quotation.discount ?? 0)), qSubtotal);
      const qNet = Math.max(0, qSubtotal - qDiscount);

      return {
        ...quotation,
        subtotalAmount: qSubtotal,
        discount: qDiscount,
        totalAmount: qNet,
        paymentMilestones: (quotation.paymentMilestones || []).map((m) => ({
          ...m,
          amount: Math.round((qNet * (Number(m.percentage) || 0)) / 100)
        })),
        yearlyHostingFee: yearlyHosting
      };
    }

    if (!deal) return null;
    const totalAmt = oneTimeTotal;
    const advanceAmt = Number(deal.advanceReceived ?? Math.round(totalAmt * 0.4));
    const remainingAmt = Math.max(0, totalAmt - advanceAmt);
    const advPct = totalAmt > 0 ? Math.min(100, Math.round((advanceAmt / totalAmt) * 100)) : 40;
    return {
      id: deal.quotationId || `QT-${deal.srNumber}`,
      clientName: deal.clientName,
      clientCompany: deal.companyName,
      clientEmail: deal.email,
      projectName: `${deal.projectType} - ${deal.companyName}`,
      date: deal.createdAt ? deal.createdAt.split('T')[0] : new Date().toISOString().split('T')[0],
      validUntil: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      currency: 'INR',
      items: [
        {
          description: `${deal.projectType} Design, Development & Launch (One-Time Payment)`,
          amount: grossTotal
        }
      ],
      paymentMilestones: [
        {
          label: 'Advance Commencement Retainer',
          percentage: advPct,
          amount: advanceAmt,
          description: `Paid via ${deal.paymentMethod} (UTR: ${deal.transactionId})`
        },
        {
          label: 'Final Completion & Launch Balance',
          percentage: Math.max(0, 100 - advPct),
          amount: remainingAmt,
          description: 'Due upon final project review prior to production handover.'
        }
      ],
      terms: [
        'Website design and development is a one-time payment covered under this agreement.',
        'Annual hosting & continuation fees apply yearly after launch to keep the website live.'
      ],
      subtotalAmount: grossTotal,
      discount: effectiveDiscount,
      totalAmount: totalAmt,
      yearlyHostingFee: yearlyHosting,
      yearlyHostingLabel: 'Annual Cloud Hosting, SSL & Website Continuation Fee',
      yearlyHostingNotes:
        'Website development is a one-time charge. Yearly hosting fees apply annually to continue running the website on production servers.',
      notes: deal.paymentNotes,
      status: deal.clientApproved ? 'accepted' : 'sent',
      createdByEmployeeName: deal.employeeName,
      createdByEmployeeCode: deal.employeeCode
    };
  };

  return (
    <div className="min-h-screen bg-[#05070f] text-on-surface font-sans selection:bg-primary/30 pb-16 overflow-x-hidden">
      {/* Compact Single-Row Top Bar (Mobile-Friendly) */}
      <header className="border-b border-white/10 bg-[#070a14]/95 backdrop-blur-xl sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-white p-1 shadow-md shadow-primary/15 flex items-center justify-center shrink-0 border border-white/10">
              <img
                src="/assets/aistudio/web_9c82c5a3.png"
                alt="WEBDot Logo"
                className="w-full h-full object-contain select-none pointer-events-none"
              />
            </div>
            <div className="min-w-0 flex items-center gap-2">
              <span className="text-sm font-display font-extrabold text-white tracking-tight truncate">
                WEBDot
              </span>
              <span className="hidden sm:inline text-xs font-mono text-on-surface-variant whitespace-nowrap">
                · Client Approval Portal
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onReturnHome}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono text-on-surface-variant hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Visit Site</span>
            <span className="hidden sm:inline">Visit WEBDot Site</span>
          </button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-5 sm:space-y-6">
        {loading ? (
          <div className="glass-card p-10 sm:p-12 rounded-2xl sm:rounded-3xl border border-white/10 bg-[#090c17]/90 text-center space-y-3">
            <Sparkles className="w-8 h-8 text-primary mx-auto animate-pulse" />
            <div className="text-sm font-mono text-white font-bold">Loading Project Agreement &amp; Quotation...</div>
          </div>
        ) : !deal ? (
          <div className="glass-card p-8 sm:p-10 rounded-2xl sm:rounded-3xl border border-red-500/30 bg-red-500/5 text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
            <h1 className="text-xl font-display font-bold text-white">Approval Link Unavailable</h1>
            <p className="text-xs text-on-surface-variant max-w-md mx-auto">{errorMsg}</p>
            <button
              type="button"
              onClick={onReturnHome}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-primary text-background font-bold text-xs cursor-pointer"
            >
              Return to WEBDot Agency
            </button>
          </div>
        ) : (
          <>
            {/* Quiet Contextual Eyebrow */}
            <div className="flex items-center gap-2 text-[11px] font-mono text-on-surface-variant px-0.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">Official Client Deal &amp; Quotation Confirmation</span>
            </div>

            {/* Status Banner */}
            {actionDone === 'approved' && (
              <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-emerald-500/12 border border-emerald-500/35 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <h2 className="text-base font-display font-bold text-white leading-snug">
                        Project Approved &amp; Submitted to WEBDot Command Center
                      </h2>
                      <p className="text-xs text-emerald-200/80 mt-1.5 leading-relaxed">
                        Signed by <strong>{deal.clientApprovedBy || clientSignature}</strong>
                        {deal.clientApprovedAt ? ` on ${new Date(deal.clientApprovedAt).toLocaleString()}` : ''}.
                        Our engineering &amp; admin team has received this deal for immediate verification and kickoff.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1 border-t border-emerald-500/20 text-[11px] font-mono font-bold text-emerald-300">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{deal.status === 'Approved' ? 'Admin Verified' : 'Sent to Command Center'}</span>
                </div>
              </div>
            )}

            {actionDone === 'declined' && (
              <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-amber-500/15 border border-amber-500/40 flex items-start gap-3.5">
                <XCircle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-base font-display font-bold text-white">Revision / Change Request Logged</h2>
                  <p className="text-xs text-amber-200/80 mt-1 leading-relaxed">
                    Feedback recorded: &ldquo;{deal.clientDeclineReason}&rdquo;. Your representative ({deal.employeeName}) will share an updated proposal shortly.
                  </p>
                </div>
              </div>
            )}

            {/* Main Deal & Quotation Summary Card */}
            <div className="glass-card p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-white/10 bg-[#090c17]/90 space-y-5 sm:space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-on-surface-variant">
                    <span className="text-primary font-semibold">{deal.srNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>{deal.id}</span>
                    {deal.quotationId && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-cyan-300">{deal.quotationId}</span>
                      </>
                    )}
                  </div>
                  <h1 className="text-xl sm:text-2xl font-display font-extrabold text-white leading-tight break-words">
                    {deal.companyName} — {deal.projectType}
                  </h1>
                  <p className="text-xs text-on-surface-variant">
                    Prepared by <strong className="text-white">{deal.employeeName}</strong> ({deal.employeeCode})
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isDownloadingPdf}
                  onClick={async () => {
                    const qDoc = buildDownloadableQuotation();
                    if (!qDoc) return;
                    setIsDownloadingPdf(true);
                    setErrorMsg('');
                    try {
                      await generateQuotationPDF(qDoc);
                    } catch (err) {
                      console.error('PDF generation failed:', err);
                      setErrorMsg('Unable to generate Quotation PDF. Please try again.');
                    } finally {
                      setIsDownloadingPdf(false);
                    }
                  }}
                  className="min-h-[44px] w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <Download className="w-4 h-4 text-primary shrink-0" />
                  <span>{isDownloadingPdf ? 'Generating PDF...' : 'Download Quotation PDF'}</span>
                </button>
              </div>

              {/* Client & Payment Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2.5 min-w-0">
                  <div className="text-[10px] font-mono font-bold text-primary uppercase tracking-wider">Client Information</div>
                  <div className="flex items-center gap-2 text-white font-semibold min-w-0">
                    <User className="w-3.5 h-3.5 text-on-surface-variant shrink-0" />
                    <span className="truncate">{deal.clientName}</span>
                  </div>
                  <div className="flex items-center gap-2 text-on-surface-variant min-w-0">
                    <Building className="w-3.5 h-3.5 shrink-0" />
                    <span className="break-words">{deal.companyName} ({deal.businessType})</span>
                  </div>
                  <div className="flex items-center gap-2 text-on-surface-variant font-mono tabular-nums min-w-0">
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span className="break-all">{deal.phone}</span>
                  </div>
                  <div className="flex items-center gap-2 text-on-surface-variant font-mono min-w-0">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span className="break-all">{deal.email}</span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2.5 min-w-0">
                  <div className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-wider">Commercial &amp; Retainer Summary</div>
                  {effectiveDiscount > 0 && (
                    <>
                      <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
                        <span className="text-on-surface-variant">Gross Scope Subtotal</span>
                        <span className="font-mono tabular-nums text-on-surface">{formatUiCurrency(grossTotal, currency)}</span>
                      </div>
                      <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
                        <span className="text-on-surface-variant">Discount Allowed</span>
                        <span className="font-mono tabular-nums font-semibold text-emerald-400">-{formatUiCurrency(effectiveDiscount, currency)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
                    <span className="text-on-surface-variant">One-Time Development Total</span>
                    <span className="font-mono tabular-nums font-bold text-white">{formatUiCurrency(oneTimeTotal, currency)}</span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
                    <span className="text-on-surface-variant">Advance Retainer Logged</span>
                    <span className="font-mono tabular-nums font-bold text-emerald-400">{formatUiCurrency(deal.advanceReceived, currency)}</span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
                    <span className="text-on-surface-variant">Payment Mode / UTR</span>
                    <span className="font-mono text-white break-all text-right">{deal.paymentMethod} · {deal.transactionId}</span>
                  </div>
                </div>
              </div>

              {/* Quotation Scope Items (if linked) */}
              {quotation && quotation.items && quotation.items.length > 0 && (
                <div className="space-y-3">
                  <div className="text-xs font-mono font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-primary shrink-0" />
                    <span>Included One-Time Development Scope ({quotation.id})</span>
                  </div>
                  <div className="rounded-2xl border border-white/10 overflow-hidden bg-[#050811]">
                    <div className="divide-y divide-white/5 text-xs">
                      {quotation.items.map((item, idx) => (
                        <div key={idx} className="p-3.5 flex justify-between items-start sm:items-center gap-3">
                          <span className="text-on-surface leading-relaxed">{item.description}</span>
                          <span className="font-mono tabular-nums font-bold text-white shrink-0">
                            {formatUiCurrency(item.amount, currency)}
                          </span>
                        </div>
                      ))}
                      {effectiveDiscount > 0 && (
                        <>
                          <div className="p-3.5 flex justify-between items-center gap-3 bg-white/[0.015]">
                            <span className="text-on-surface-variant font-semibold">Subtotal (One-Time Scope)</span>
                            <span className="font-mono tabular-nums font-bold text-white shrink-0">
                              {formatUiCurrency(itemsSubtotal > 0 ? itemsSubtotal : grossTotal, currency)}
                            </span>
                          </div>
                          <div className="p-3.5 flex justify-between items-center gap-3 bg-emerald-500/10">
                            <span className="text-emerald-300 font-bold">Discount Allowed</span>
                            <span className="font-mono tabular-nums font-bold text-emerald-400 shrink-0">
                              -{formatUiCurrency(effectiveDiscount, currency)}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                    <div className="p-3.5 bg-white/[0.03] border-t border-white/10 flex flex-wrap justify-between items-center gap-2">
                      <div>
                        <span className="font-mono font-bold text-primary text-xs">TOTAL ONE-TIME DEVELOPMENT COST</span>
                        <div className="text-[10px] text-on-surface-variant">
                          {effectiveDiscount > 0 ? 'Net one-time payment after discount' : 'One-time payment for design, development & launch'}
                        </div>
                      </div>
                      <span className="font-mono tabular-nums font-black text-base text-primary">
                        {formatUiCurrency(oneTimeTotal, currency)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Yearly Website Hosting & Continuation Fee Clarity Box */}
              <div className="p-4 sm:p-5 rounded-2xl bg-blue-500/10 border border-blue-500/30 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2">
                  <div className="text-xs font-mono font-bold text-blue-300 uppercase tracking-wider flex items-center gap-2">
                    <Server className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>Yearly Hosting &amp; Continuation Fee</span>
                  </div>
                  <span className="text-sm font-mono tabular-nums font-black text-emerald-400">
                    {formatUiCurrency(yearlyHosting, currency)} / Year
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  {quotation?.yearlyHostingNotes ||
                    'Important: The website development cost listed above is a one-time payment. Hosting & server maintenance charges apply yearly to keep your website live, secure, and continuously running.'}
                </p>
                <div className="text-[11px] font-mono text-blue-200">
                  Plan: {quotation?.yearlyHostingLabel || 'Annual Cloud Hosting, SSL & Website Continuation Fee'}
                </div>
              </div>

              {/* Client Approval Action Form */}
              {!actionDone && (
                <div className="pt-4 border-t border-white/10 space-y-4">
                  {errorMsg && (
                    <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {!declineMode ? (
                    <form onSubmit={handleApproveDeal} className="space-y-4 bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-4 sm:p-5">
                      <div className="text-sm font-display font-bold text-white flex items-center gap-2">
                        <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Confirm &amp; Approve Project Deal</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">
                            Authorized Client Name / Signature *
                          </label>
                          <input
                            type="text"
                            required
                            value={clientSignature}
                            onChange={(e) => setClientSignature(e.target.value)}
                            placeholder="Enter your full name"
                            className="w-full min-h-[44px] bg-[#050811] border border-white/15 rounded-xl px-4 py-2.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">
                            Additional Remarks (Optional)
                          </label>
                          <input
                            type="text"
                            value={clientNotes}
                            onChange={(e) => setClientNotes(e.target.value)}
                            placeholder="E.g. Approved to proceed immediately"
                            className="w-full min-h-[44px] bg-[#050811] border border-white/15 rounded-xl px-4 py-2.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                          />
                        </div>
                      </div>

                      <label className="flex items-start gap-3 py-1 text-xs text-on-surface cursor-pointer select-none leading-relaxed">
                        <input
                          type="checkbox"
                          checked={agreedTerms}
                          onChange={(e) => setAgreedTerms(e.target.checked)}
                          className="mt-1 h-4 w-4 shrink-0 rounded border-white/20 bg-[#050811] text-emerald-500 focus:ring-emerald-500"
                        />
                        <span>
                          I confirm the project scope, one-time development fee ({formatUiCurrency(oneTimeTotal, currency)}), and recurring yearly website hosting continuation charges ({formatUiCurrency(yearlyHosting, currency)}/year), and authorize submission to the WEBDot Command Center.
                        </span>
                      </label>

                      <div className="flex flex-col sm:flex-row gap-3 pt-1">
                        <button
                          type="submit"
                          disabled={isProcessing}
                          className="min-h-[46px] flex-1 bg-emerald-500 hover:brightness-110 text-black font-extrabold py-3 px-6 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/20 transition-all"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>{isProcessing ? 'Approving & Sending...' : 'Approve Deal & Send to Command Center'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setErrorMsg('');
                            setDeclineMode(true);
                          }}
                          className="min-h-[44px] px-5 py-3 rounded-xl bg-white/5 border border-white/10 text-on-surface-variant hover:text-white text-xs font-bold cursor-pointer transition-colors"
                        >
                          Request Changes
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleDeclineDeal} className="space-y-4 bg-amber-500/5 border border-amber-500/20 rounded-2xl p-5">
                      <div className="text-sm font-display font-bold text-white flex items-center gap-2">
                        <Clock className="w-4 h-4 text-amber-400" />
                        Request Modifications Before Approval
                      </div>
                      <textarea
                        rows={3}
                        required
                        value={declineReason}
                        onChange={(e) => setDeclineReason(e.target.value)}
                        placeholder="Describe what changes you need in the quotation or deal terms..."
                        className="w-full bg-[#050811] border border-white/15 rounded-xl px-4 py-2.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => setDeclineMode(false)}
                          className="px-5 py-3 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-bold cursor-pointer"
                        >
                          Back to Approval
                        </button>
                        <button
                          type="submit"
                          disabled={isProcessing}
                          className="flex-1 bg-amber-500 text-black font-bold py-3 rounded-xl text-xs cursor-pointer"
                        >
                          {isProcessing ? 'Submitting Request...' : 'Submit Change Request'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
