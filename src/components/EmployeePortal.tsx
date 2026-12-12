import React, { useState, useEffect } from 'react';
import { 
  User, 
  Mail, 
  Lock, 
  Phone, 
  CreditCard, 
  ShieldCheck, 
  PlusCircle, 
  Briefcase, 
  CheckCircle2, 
  LogOut, 
  Copy, 
  Check, 
  FileText, 
  DollarSign, 
  Calendar, 
  Search, 
  ArrowRight,
  AlertCircle,
  Building,
  Globe,
  Tag,
  UserCheck,
  TrendingUp,
  Award,
  Clock,
  Upload,
  Image,
  FileCheck,
  Zap,
  ChevronRight,
  BarChart3,
  PieChart,
  Download,
  Filter,
  CheckSquare,
  XCircle,
  RefreshCw,
  Bell,
  Layers,
  Percent,
  Wallet,
  Send,
  Users,
  Eye,
  Activity,
  MapPin,
  ExternalLink,
  Menu,
  X,
  ChevronDown,
  Sparkles,
  Share2,
  Link2,
  Server,
  Trash2,
  Edit3,
  Sparkle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, auth } from '../lib/firebase';
import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  query, 
  where,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot
} from 'firebase/firestore';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  EmployeeProfile, 
  SalesDeal, 
  EmployeeProject, 
  EmployeeWithdrawal, 
  EmployeeNotification,
  ProjectServiceType,
  ProjectLifecyclePhase,
  EmployeeRole,
  Quotation,
  QuotationItem,
  PaymentMilestone
} from '../types';
import { generateQuotationPDF, formatUiCurrency } from '../utils/quotationPdf';
import { mirrorToSupabase } from '../utils/supabaseMirror';

interface EmployeePortalProps {
  onNavigateHome: () => void;
  categories: string[];
}

export default function EmployeePortal({ onNavigateHome, categories }: EmployeePortalProps) {
  // Auth state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [currentEmployee, setCurrentEmployee] = useState<EmployeeProfile | null>(() => {
    try {
      const saved = localStorage.getItem('webdot_employee_session');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Auth Form State
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmployeeCode, setRegEmployeeCode] = useState('');
  const [regRole, setRegRole] = useState<EmployeeRole>('sales');
  const [regUpiId, setRegUpiId] = useState('');
  const [regBankDetails, setRegBankDetails] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  // Active Tab & Nav State
  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'quotations' | 'create_deal' | 'my_deals' | 'project_tracker' | 'wallet' | 'profile' | 'leaderboard' | 'docs' | 'notifications'
  >('dashboard');
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [showNotifPopover, setShowNotifPopover] = useState(false);

  // Real-time Data Collections
  const [myDeals, setMyDeals] = useState<SalesDeal[]>([]);
  const [myProjects, setMyProjects] = useState<EmployeeProject[]>([]);
  const [myQuotations, setMyQuotations] = useState<Quotation[]>([]);
  const [withdrawals, setWithdrawals] = useState<EmployeeWithdrawal[]>([]);
  const [notifications, setNotifications] = useState<EmployeeNotification[]>([]);
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Quotation Builder State for Employee Portal
  const [showQuoteBuilder, setShowQuoteBuilder] = useState(false);
  const [editingQuoteId, setEditingQuoteId] = useState<string | null>(null);
  const [quoteClientName, setQuoteClientName] = useState('');
  const [quoteClientCompany, setQuoteClientCompany] = useState('');
  const [quoteClientEmail, setQuoteClientEmail] = useState('');
  const [quoteProjectName, setQuoteProjectName] = useState('');
  const [quoteDate, setQuoteDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [quoteValidUntil, setQuoteValidUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });
  const [quoteCurrency, setQuoteCurrency] = useState<'USD' | 'INR'>('INR');
  const [quoteDiscount, setQuoteDiscount] = useState<number>(0);
  const [quoteItems, setQuoteItems] = useState<QuotationItem[]>([
    { description: 'Custom UI/UX Design & Responsive Website Architecture (One-Time)', amount: 25000 },
    { description: 'Frontend + Backend Integration, Contact Forms & SEO Setup (One-Time)', amount: 30000 }
  ]);
  const [quoteMilestones, setQuoteMilestones] = useState<PaymentMilestone[]>([
    { label: 'Advance Commencement Retainer', percentage: 40, amount: 22000, description: 'Due upon quotation acceptance to initiate design & development.' },
    { label: 'Beta Review Milestone', percentage: 30, amount: 16500, description: 'Due upon staging preview & functional sign-off.' },
    { label: 'Final Launch & Handover', percentage: 30, amount: 16500, description: 'Due prior to live production deployment.' }
  ]);
  const [quoteTerms, setQuoteTerms] = useState<string[]>([
    'Website development charges cover one-time design, engineering, and deployment.',
    'Project kickoff begins after clearance of the initial 40% advance retainer.',
    'Annual hosting & domain continuation fees apply yearly to keep the website live and maintained.'
  ]);
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteStatus, setQuoteStatus] = useState<'draft' | 'sent' | 'accepted' | 'expired'>('sent');
  const [quoteYearlyHostingFee, setQuoteYearlyHostingFee] = useState<number>(4999);
  const [quoteYearlyHostingLabel, setQuoteYearlyHostingLabel] = useState('Annual Cloud Hosting, SSL & Website Continuation Fee');
  const [quoteYearlyHostingNotes, setQuoteYearlyHostingNotes] = useState(
    'Website design & development is a one-time payment. Yearly hosting & server maintenance charges apply annually after launch to keep the website live and running.'
  );
  const [quoteErrorMsg, setQuoteErrorMsg] = useState('');
  const [quoteSuccessMsg, setQuoteSuccessMsg] = useState('');

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Create Deal Form State
  const [srNumber, setSrNumber] = useState(`SR-${Math.floor(1000 + Math.random() * 9000)}`);
  const [selectedQuotationId, setSelectedQuotationId] = useState('');
  const [yearlyHostingFee, setYearlyHostingFee] = useState<number | ''>(4999);
  const [clientName, setClientName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [country, setCountry] = useState('India');
  const [website, setWebsite] = useState('');

  const [projectType, setProjectType] = useState<ProjectServiceType>('Business Website');
  const [totalProjectValue, setTotalProjectValue] = useState<number | ''>('');
  const [discount, setDiscount] = useState<number | ''>(0);
  const [advanceReceived, setAdvanceReceived] = useState<number | ''>('');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Bank Transfer' | 'Stripe' | 'Cash'>('UPI');
  const [transactionId, setTransactionId] = useState('');
  const [paymentScreenshot, setPaymentScreenshot] = useState<string>('');
  const [paymentNotes, setPaymentNotes] = useState('');

  const [signedAgreementNote, setSignedAgreementNote] = useState('Digitally signed contract attached.');
  const [requirementPdfNote, setRequirementPdfNote] = useState('Requirement specification sheet linked.');
  const [referenceImagesCount, setReferenceImagesCount] = useState<number>(2);
  const [logoProvided, setLogoProvided] = useState<boolean>(true);

  const [isSubmittingDeal, setIsSubmittingDeal] = useState(false);
  const [dealErrorMsg, setDealErrorMsg] = useState('');
  const [dealSuccessMsg, setDealSuccessMsg] = useState('');
  const [createdDealShareInfo, setCreatedDealShareInfo] = useState<{ deal: SalesDeal; url: string } | null>(null);
  const [copiedDealId, setCopiedDealId] = useState<string | null>(null);

  // Withdrawal Request Modal State
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState<number | ''>('');
  const [withdrawMethod, setWithdrawMethod] = useState<'UPI' | 'Bank Transfer'>('UPI');
  const [withdrawUpi, setWithdrawUpi] = useState('');
  const [withdrawBank, setWithdrawBank] = useState('');
  const [isSubmittingWithdraw, setIsSubmittingWithdraw] = useState(false);
  const [withdrawMsg, setWithdrawMsg] = useState('');

  // Selected Project for Detail View
  const [selectedProject, setSelectedProject] = useState<EmployeeProject | null>(null);

  // Sync Firebase Auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const docRef = doc(db, 'employees', user.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const profile = { id: docSnap.id, ...docSnap.data() } as EmployeeProfile;
            setCurrentEmployee(profile);
            localStorage.setItem('webdot_employee_session', JSON.stringify(profile));
          }
        } catch (e) {
          console.warn("Could not fetch employee profile from Firestore:", e);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  // Fetch employee deals, projects, quotations & wallet when logged in + live listeners
  useEffect(() => {
    if (!currentEmployee) return;
    const empId = currentEmployee.id;
    fetchEmployeeData(empId);
    setWithdrawUpi(currentEmployee.upiId || '');
    setWithdrawBank(currentEmployee.bankDetails || '');

    // Real-time deals listener so client approval updates appear immediately
    const dealsQuery = query(collection(db, 'sales_deals'), where('employeeId', '==', empId));
    const unsubDeals = onSnapshot(dealsQuery, (snap) => {
      const liveDeals: SalesDeal[] = [];
      snap.forEach((d) => liveDeals.push({ ...(d.data() as SalesDeal), id: d.id }));
      liveDeals.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setMyDeals(liveDeals);
      try {
        localStorage.setItem(`webdot_emp_deals_${empId}`, JSON.stringify(liveDeals));
      } catch {}
    }, (err) => {
      console.warn('Live deals listener fallback:', err);
    });

    // Real-time quotations listener
    const quotesQuery = query(collection(db, 'quotations'), where('createdByEmployeeId', '==', empId));
    const unsubQuotes = onSnapshot(quotesQuery, (snap) => {
      const liveQuotes: Quotation[] = [];
      snap.forEach((qDoc) => liveQuotes.push({ ...(qDoc.data() as Quotation), id: qDoc.id }));
      liveQuotes.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      setMyQuotations(liveQuotes);
    }, (err) => {
      console.warn('Live quotations listener fallback:', err);
    });

    // Real-time projects listener so lifecycle phase & commission approval updates appear immediately
    const projsQuery = query(collection(db, 'employee_projects'), where('employeeId', '==', empId));
    const unsubProjs = onSnapshot(projsQuery, (snap) => {
      const liveProjs: EmployeeProject[] = [];
      snap.forEach((pDoc) => liveProjs.push({ ...(pDoc.data() as EmployeeProject), id: pDoc.id }));
      liveProjs.sort((a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime());
      setMyProjects(liveProjs);
      try {
        localStorage.setItem(`webdot_emp_projs_${empId}`, JSON.stringify(liveProjs));
      } catch {}
    }, (err) => {
      console.warn('Live projects listener fallback:', err);
    });

    // Real-time employee profile listener so wallet & earnings update immediately on commission approval
    const unsubProfile = onSnapshot(doc(db, 'employees', empId), (docSnap) => {
      if (docSnap.exists()) {
        const refreshed = { id: docSnap.id, ...docSnap.data() } as EmployeeProfile;
        setCurrentEmployee(refreshed);
        try {
          localStorage.setItem('webdot_employee_session', JSON.stringify(refreshed));
        } catch {}
      }
    }, (err) => {
      console.warn('Live employee profile listener fallback:', err);
    });

    // Real-time notifications listener
    const notifsQuery = query(collection(db, 'notifications'), where('employeeId', '==', empId));
    const unsubNotifs = onSnapshot(notifsQuery, (snap) => {
      const liveNotifs: EmployeeNotification[] = [];
      snap.forEach((nDoc) => liveNotifs.push({ ...(nDoc.data() as EmployeeNotification), id: nDoc.id }));
      liveNotifs.sort((a, b) => new Date(b.timestamp || '').getTime() - new Date(a.timestamp || '').getTime());
      setNotifications(liveNotifs);
    }, (err) => {
      console.warn('Live notifications listener fallback:', err);
    });

    const handleSyncEvents = () => fetchEmployeeData(empId);
    window.addEventListener('deal_updated', handleSyncEvents);
    window.addEventListener('quotation_updated', handleSyncEvents);
    window.addEventListener('employee_updated', handleSyncEvents);

    return () => {
      unsubDeals();
      unsubQuotes();
      unsubProjs();
      unsubProfile();
      unsubNotifs();
      window.removeEventListener('deal_updated', handleSyncEvents);
      window.removeEventListener('quotation_updated', handleSyncEvents);
      window.removeEventListener('employee_updated', handleSyncEvents);
    };
  }, [currentEmployee?.id]);

  const fetchEmployeeData = async (empId: string) => {
    try {
      // Refresh current employee profile from Firestore to keep wallet & stats live
      try {
        const docSnap = await getDoc(doc(db, 'employees', empId));
        if (docSnap.exists()) {
          const refreshed = { id: docSnap.id, ...docSnap.data() } as EmployeeProfile;
          setCurrentEmployee(refreshed);
          localStorage.setItem('webdot_employee_session', JSON.stringify(refreshed));
        }
      } catch (pErr) {
        console.warn("Could not refresh live employee profile:", pErr);
      }

      // 1. Deals
      const dealsQuery = query(collection(db, 'sales_deals'), where('employeeId', '==', empId));
      const dealsSnap = await getDocs(dealsQuery);
      const fetchedDeals: SalesDeal[] = [];
      dealsSnap.forEach((d) => fetchedDeals.push({ ...(d.data() as SalesDeal), id: d.id }));
      fetchedDeals.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setMyDeals(fetchedDeals);

      // 2. Projects
      const projQuery = query(collection(db, 'employee_projects'), where('employeeId', '==', empId));
      const projSnap = await getDocs(projQuery);
      const fetchedProjects: EmployeeProject[] = [];
      projSnap.forEach((p) => fetchedProjects.push({ id: p.id, ...p.data() } as EmployeeProject));
      fetchedProjects.sort((a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime());
      setMyProjects(fetchedProjects);

      // 3. Withdrawals
      const wQuery = query(collection(db, 'employee_withdrawals'), where('employeeId', '==', empId));
      const wSnap = await getDocs(wQuery);
      const fetchedW: EmployeeWithdrawal[] = [];
      wSnap.forEach((w) => fetchedW.push({ id: w.id, ...w.data() } as EmployeeWithdrawal));
      fetchedW.sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
      setWithdrawals(fetchedW);

      // 4. Quotations
      try {
        const qQuery = query(collection(db, 'quotations'), where('createdByEmployeeId', '==', empId));
        const qSnap = await getDocs(qQuery);
        const fetchedQ: Quotation[] = [];
        qSnap.forEach((qd) => fetchedQ.push({ ...(qd.data() as Quotation), id: qd.id }));
        fetchedQ.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        setMyQuotations(fetchedQ);
      } catch (qErr) {
        try {
          const localQ: Quotation[] = JSON.parse(localStorage.getItem('webdot_quotations') || '[]');
          setMyQuotations(localQ.filter(q => q.createdByEmployeeId === empId));
        } catch {}
      }

      // Save Local Cache
      localStorage.setItem(`webdot_emp_deals_${empId}`, JSON.stringify(fetchedDeals));
      localStorage.setItem(`webdot_emp_projs_${empId}`, JSON.stringify(fetchedProjects));
    } catch (e) {
      console.warn("Falling back to cached local storage data:", e);
      try {
        const dCache = localStorage.getItem(`webdot_emp_deals_${empId}`);
        if (dCache) setMyDeals(JSON.parse(dCache));
        const pCache = localStorage.getItem(`webdot_emp_projs_${empId}`);
        if (pCache) setMyProjects(JSON.parse(pCache));
        const localQ: Quotation[] = JSON.parse(localStorage.getItem('webdot_quotations') || '[]');
        setMyQuotations(localQ.filter(q => q.createdByEmployeeId === empId));
      } catch {}
    }
  };

  // Handle Account Registration
  const handleRegisterAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');

    if (!regName.trim() || !regEmail.trim() || !regUpiId.trim() || !regPassword) {
      setAuthError('Please fill in all mandatory fields including your UPI ID.');
      return;
    }

    if (regPassword.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }

    if (!regUpiId.includes('@')) {
      setAuthError('Please enter a valid UPI ID (e.g. employee@upi, 9876543210@paytm).');
      return;
    }

    setIsSubmittingAuth(true);

    try {
      let uid = `emp_${Date.now()}`;
      try {
        const credential = await createUserWithEmailAndPassword(auth, regEmail.trim(), regPassword);
        uid = credential.user.uid;
      } catch (fbErr: any) {
        if (fbErr.code === 'auth/email-already-in-use') {
          setAuthError('An employee account with this email already exists.');
          setIsSubmittingAuth(false);
          return;
        }
      }

      const generatedCode = regEmployeeCode.trim().toUpperCase() || `WD-EMP-${Math.floor(100 + Math.random() * 900)}`;

      const newEmployee: EmployeeProfile = {
        id: uid,
        uid: uid,
        name: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim() || '+91 9876543210',
        employeeCode: generatedCode,
        role: regRole,
        upiId: regUpiId.trim(),
        bankDetails: regBankDetails.trim() || 'HDFC Bank - A/C: 5010098234 - IFSC: HDFC0001234',
        joiningDate: new Date().toISOString().split('T')[0],
        targetMonthlyRevenue: 500000,
        currentRank: 'Senior Business Associate',
        commissionPercentage: 10,
        walletBalance: 0,
        thisMonthEarnings: 0,
        lifetimeEarnings: 0,
        todayCallsCount: 18,
        interestedClientsCount: 4,
        status: 'active'
      };

      try {
        await setDoc(doc(db, 'employees', uid), newEmployee);
      } catch (e) {
        console.warn("Firestore direct write notice:", e);
      }
      mirrorToSupabase('employees', newEmployee);

      // Update local storage cache of all registered employees for instant Command Portal sync
      try {
        const stored = localStorage.getItem('webdot_registered_employees');
        let list: EmployeeProfile[] = stored ? JSON.parse(stored) : [];
        if (!list.some(e => e.id === newEmployee.id || e.email === newEmployee.email)) {
          list.push(newEmployee);
          localStorage.setItem('webdot_registered_employees', JSON.stringify(list));
        }
      } catch (e) {
        console.warn("Local storage update notice:", e);
      }

      window.dispatchEvent(new Event('employee_updated'));

      setCurrentEmployee(newEmployee);
      localStorage.setItem('webdot_employee_session', JSON.stringify(newEmployee));
      setAuthSuccess('Employee Account Registered Successfully! Welcome to WEBDot Portal.');
      setIsSubmittingAuth(false);
    } catch (err: any) {
      setAuthError(err.message || 'Failed to register account.');
      setIsSubmittingAuth(false);
    }
  };

  // Handle Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    const searchInput = loginEmail.trim();

    if (!searchInput || !loginPassword) {
      setAuthError('Please enter your registered Email or Employee Code and Password.');
      return;
    }

    setIsSubmittingAuth(true);

    try {
      let loggedUid = '';
      if (searchInput.includes('@')) {
        try {
          const cred = await signInWithEmailAndPassword(auth, searchInput, loginPassword);
          loggedUid = cred.user.uid;
        } catch (e) {}
      }

      if (loggedUid) {
        const docSnap = await getDoc(doc(db, 'employees', loggedUid));
        if (docSnap.exists()) {
          const profile = { id: docSnap.id, ...docSnap.data() } as EmployeeProfile;
          setCurrentEmployee(profile);
          localStorage.setItem('webdot_employee_session', JSON.stringify(profile));
          setIsSubmittingAuth(false);
          return;
        }
      }

      // Query Firestore for employee matching email, employeeCode, or ID
      try {
        const empSnap = await getDocs(collection(db, 'employees'));
        let foundEmp: EmployeeProfile | null = null;

        empSnap.forEach((docSnap) => {
          const emp = { id: docSnap.id, ...docSnap.data() } as EmployeeProfile;
          const searchLower = searchInput.toLowerCase();
          if (
            emp.id === searchInput ||
            emp.uid === searchInput ||
            (emp.email && emp.email.toLowerCase() === searchLower) ||
            (emp.employeeCode && emp.employeeCode.toLowerCase() === searchLower)
          ) {
            foundEmp = emp;
          }
        });

        if (foundEmp) {
          setCurrentEmployee(foundEmp);
          localStorage.setItem('webdot_employee_session', JSON.stringify(foundEmp));
          setIsSubmittingAuth(false);
          return;
        }
      } catch (fErr) {
        console.warn("Firestore query during login warning:", fErr);
      }

      // Local Directory Backup Check
      try {
        const stored = localStorage.getItem('webdot_registered_employees');
        if (stored) {
          const list: EmployeeProfile[] = JSON.parse(stored);
          const searchLower = searchInput.toLowerCase();
          const match = list.find(
            emp =>
              emp.id === searchInput ||
              emp.uid === searchInput ||
              (emp.email && emp.email.toLowerCase() === searchLower) ||
              (emp.employeeCode && emp.employeeCode.toLowerCase() === searchLower)
          );
          if (match) {
            setCurrentEmployee(match);
            localStorage.setItem('webdot_employee_session', JSON.stringify(match));
            setIsSubmittingAuth(false);
            return;
          }
        }
      } catch (lErr) {
        console.warn("Local storage lookup warning:", lErr);
      }

      setAuthError('No registered employee account found with this Email / Employee Code. Please register your account first or verify your login credentials.');
      setIsSubmittingAuth(false);
    } catch (err: any) {
      setAuthError(err.message || 'Invalid login credentials.');
      setIsSubmittingAuth(false);
    }
  };

  const handleLogout = () => {
    signOut(auth).catch(() => {});
    setCurrentEmployee(null);
    localStorage.removeItem('webdot_employee_session');
  };

  const getApprovalUrl = (deal: SalesDeal) => {
    const token = deal.clientApprovalToken || '';
    return `${window.location.origin}/?approveDeal=${encodeURIComponent(deal.id)}&token=${encodeURIComponent(token)}`;
  };

  const getWhatsAppShareUrl = (deal: SalesDeal) => {
    const approvalUrl = getApprovalUrl(deal);
    const hostingText = deal.yearlyHostingFee
      ? `\nYearly Website Continuation & Hosting Fee: ₹${Number(deal.yearlyHostingFee).toLocaleString()}/year`
      : '';
    const msg = `Hello ${deal.clientName},\n\nThank you for choosing WEBDot Agency for *${deal.companyName}* (${deal.projectType}).\n\nOne-Time Development Value: ₹${(deal.finalAmount ?? 0).toLocaleString()}${hostingText}\n40% Advance Logged: ₹${(deal.advanceReceived ?? 0).toLocaleString()}\n\nPlease review and approve your project agreement using this official link:\n${approvalUrl}`;
    const cleanPhone = (deal.whatsapp || deal.phone || '').replace(/[^\d]/g, '');
    return cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  const handleCopyApprovalLink = async (deal: SalesDeal) => {
    const url = getApprovalUrl(deal);
    try {
      await navigator.clipboard.writeText(url);
    } catch {}
    setCopiedDealId(deal.id);
    setTimeout(() => setCopiedDealId(null), 2500);
  };

  // Quotation Management Handlers
  const totalQuoteAmount = quoteItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const clampedQuoteDiscount = Math.min(Math.max(0, Number(quoteDiscount) || 0), totalQuoteAmount);
  const finalQuoteTotal = Math.max(0, totalQuoteAmount - clampedQuoteDiscount);

  const resetQuotationForm = () => {
    setShowQuoteBuilder(false);
    setEditingQuoteId(null);
    setQuoteErrorMsg('');
    setQuoteClientName('');
    setQuoteClientCompany('');
    setQuoteClientEmail('');
    setQuoteProjectName('');
    setQuoteDate(new Date().toISOString().split('T')[0]);
    const exp = new Date();
    exp.setDate(exp.getDate() + 30);
    setQuoteValidUntil(exp.toISOString().split('T')[0]);
    setQuoteCurrency('INR');
    setQuoteDiscount(0);
    setQuoteItems([
      { description: 'Custom UI/UX Design & Responsive Website Architecture (One-Time)', amount: 25000 },
      { description: 'Frontend + Backend Integration, Contact Forms & SEO Setup (One-Time)', amount: 30000 }
    ]);
    setQuoteMilestones([
      { label: 'Advance Commencement Retainer', percentage: 40, amount: 22000, description: 'Due upon quotation acceptance to initiate design & development.' },
      { label: 'Beta Review Milestone', percentage: 30, amount: 16500, description: 'Due upon staging preview & functional sign-off.' },
      { label: 'Final Launch & Handover', percentage: 30, amount: 16500, description: 'Due prior to live production deployment.' }
    ]);
    setQuoteTerms([
      'Website development charges cover one-time design, engineering, and deployment.',
      'Project kickoff begins after clearance of the initial 40% advance retainer.',
      'Annual hosting & domain continuation fees apply yearly to keep the website live and maintained.'
    ]);
    setQuoteNotes('');
    setQuoteStatus('sent');
    setQuoteYearlyHostingFee(4999);
    setQuoteYearlyHostingLabel('Annual Cloud Hosting, SSL & Website Continuation Fee');
    setQuoteYearlyHostingNotes(
      'Website design & development is a one-time payment. Yearly hosting & server maintenance charges apply annually after launch to keep the website live and running.'
    );
  };

  const handleEditQuotation = (q: Quotation) => {
    setShowQuoteBuilder(true);
    setEditingQuoteId(q.id);
    setQuoteErrorMsg('');
    setQuoteClientName(q.clientName);
    setQuoteClientCompany(q.clientCompany);
    setQuoteClientEmail(q.clientEmail);
    setQuoteProjectName(q.projectName);
    setQuoteDate(q.date);
    setQuoteValidUntil(q.validUntil);
    setQuoteCurrency(q.currency || 'INR');
    setQuoteDiscount(Math.max(0, Number(q.discount || 0)));
    setQuoteItems(q.items || []);
    setQuoteMilestones(q.paymentMilestones || []);
    setQuoteTerms(q.terms || []);
    setQuoteNotes(q.notes || '');
    setQuoteStatus(q.status || 'sent');
    setQuoteYearlyHostingFee(q.yearlyHostingFee ?? ((q.currency || 'INR') === 'INR' ? 4999 : 240));
    setQuoteYearlyHostingLabel(q.yearlyHostingLabel || 'Annual Cloud Hosting, SSL & Website Continuation Fee');
    setQuoteYearlyHostingNotes(
      q.yearlyHostingNotes ||
      'Website design & development is a one-time payment. Yearly hosting & server maintenance charges apply annually after launch to keep the website live and running.'
    );
  };

  const handleSaveQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee) return;
    setQuoteErrorMsg('');
    setQuoteSuccessMsg('');

    if (!quoteClientName.trim() || !quoteProjectName.trim()) {
      setQuoteErrorMsg('Client contact name and project target name are required.');
      return;
    }

    const totalPct = quoteMilestones.reduce((s, m) => s + (Number(m.percentage) || 0), 0);
    if (totalPct !== 100) {
      setQuoteErrorMsg(`Milestone percentages must add up to 100%. Current total: ${totalPct}%`);
      return;
    }

    const qId = editingQuoteId || `QT-${Math.floor(100000 + Math.random() * 900000)}`;
    const newQuotation: Quotation = {
      id: qId,
      clientName: quoteClientName.trim(),
      clientCompany: quoteClientCompany.trim() || 'Independent',
      clientEmail: quoteClientEmail.trim(),
      projectName: quoteProjectName.trim(),
      date: quoteDate,
      validUntil: quoteValidUntil,
      currency: quoteCurrency,
      items: quoteItems,
      paymentMilestones: quoteMilestones.map(m => ({
        ...m,
        amount: Math.round((finalQuoteTotal * (Number(m.percentage) || 0)) / 100)
      })),
      terms: quoteTerms,
      subtotalAmount: totalQuoteAmount,
      discount: clampedQuoteDiscount,
      totalAmount: finalQuoteTotal,
      yearlyHostingFee: Number(quoteYearlyHostingFee) || 0,
      yearlyHostingLabel: quoteYearlyHostingLabel.trim(),
      yearlyHostingNotes: quoteYearlyHostingNotes.trim(),
      notes: quoteNotes,
      status: quoteStatus,
      createdByEmployeeId: currentEmployee.id,
      createdByEmployeeName: currentEmployee.name,
      createdByEmployeeCode: currentEmployee.employeeCode
    };

    try {
      await setDoc(doc(db, 'quotations', qId), newQuotation);
    } catch (err) {
      console.warn('Firestore quotation save warning:', err);
    }
    mirrorToSupabase('quotations', newQuotation);

    try {
      const existing: Quotation[] = JSON.parse(localStorage.getItem('webdot_quotations') || '[]');
      const idx = existing.findIndex(item => item.id === qId);
      if (idx >= 0) {
        existing[idx] = newQuotation;
      } else {
        existing.unshift(newQuotation);
      }
      localStorage.setItem('webdot_quotations', JSON.stringify(existing));
    } catch {}

    setMyQuotations(prev => {
      const exists = prev.some(q => q.id === qId);
      return exists ? prev.map(q => (q.id === qId ? newQuotation : q)) : [newQuotation, ...prev];
    });
    window.dispatchEvent(new Event('quotation_updated'));
    setQuoteSuccessMsg(`Quotation ${qId} saved! You can download the PDF or convert it into a client deal.`);
    resetQuotationForm();
  };

  const handleDeleteQuotation = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'quotations', id));
    } catch {}
    mirrorToSupabase('quotations', { id }, 'delete');
    try {
      const existing: Quotation[] = JSON.parse(localStorage.getItem('webdot_quotations') || '[]');
      localStorage.setItem('webdot_quotations', JSON.stringify(existing.filter(q => q.id !== id)));
    } catch {}
    setMyQuotations(prev => prev.filter(q => q.id !== id));
    window.dispatchEvent(new Event('quotation_updated'));
  };

  const handleUseQuotationForDeal = (q: Quotation) => {
    const itemsSum = (q.items || []).reduce((s, it) => s + (Number(it.amount) || 0), 0);
    const quoteDiscount = Math.max(0, Number(q.discount || 0));
    const grossVal = q.subtotalAmount ?? (itemsSum > 0 ? itemsSum : Number(q.totalAmount || 0) + quoteDiscount);
    const netVal = Math.max(0, grossVal - quoteDiscount);

    setSelectedQuotationId(q.id);
    setClientName(q.clientName || '');
    setCompanyName(q.clientCompany || '');
    setEmail(q.clientEmail || '');
    setTotalProjectValue(grossVal);
    setDiscount(quoteDiscount);
    setYearlyHostingFee(q.yearlyHostingFee ?? 4999);
    setAdvanceReceived(Math.round(netVal * 0.4));
    setPaymentNotes(`Linked to Commercial Quotation ${q.id} (${q.projectName})`);
    setCreatedDealShareInfo(null);
    setDealSuccessMsg('');
    setDealErrorMsg('');
    setActiveTab('create_deal');
  };

  // Submit New Sales Deal (Enters Pending Client Approval until client approves via shareable link)
  const handleSubmitDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee) return;

    setDealSuccessMsg('');
    setDealErrorMsg('');
    setCreatedDealShareInfo(null);

    const grossVal = Math.max(0, Number(totalProjectValue || 0));
    const safeDiscount = Math.min(Math.max(0, Number(discount || 0)), grossVal);
    const finalVal = Math.max(0, grossVal - safeDiscount);

    if (!srNumber.trim() || !clientName.trim() || !companyName.trim() || !phone.trim() || !totalProjectValue) {
      setDealErrorMsg('Please complete all required fields (SR Number, Client Name, Company, Phone, Total Value).');
      return;
    }

    if (!transactionId.trim()) {
      setDealErrorMsg('Please enter a valid Transaction ID / UTR number for payment verification.');
      return;
    }

    setIsSubmittingDeal(true);

    const proofUrl = paymentScreenshot || `https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&auto=format&fit=crop&q=80`;
    const dealId = `DEAL-${Math.floor(1000 + Math.random() * 9000)}`;
    const approvalToken = Math.random().toString(36).substring(2, 10) + Date.now().toString(36).slice(-4);

    const newDeal: SalesDeal = {
      id: dealId,
      srNumber: srNumber.trim().toUpperCase(),
      employeeId: currentEmployee.id,
      employeeName: currentEmployee.name,
      employeeCode: currentEmployee.employeeCode,
      quotationId: selectedQuotationId || undefined,
      yearlyHostingFee: yearlyHostingFee === '' ? 4999 : Number(yearlyHostingFee),
      
      clientName: clientName.trim(),
      companyName: companyName.trim(),
      businessType: businessType.trim() || projectType,
      phone: phone.trim(),
      whatsapp: whatsapp.trim() || phone.trim(),
      email: email.trim() || `${clientName.toLowerCase().replace(/\s+/g, '')}@client.com`,
      address: address.trim() || 'Suite 402, Business Bay',
      country: country,
      website: website.trim(),
      
      projectType: projectType,
      totalProjectValue: grossVal,
      discount: safeDiscount,
      finalAmount: finalVal,
      
      advanceReceived: Number(advanceReceived || 0),
      paymentMethod: paymentMethod,
      transactionId: transactionId.trim().toUpperCase(),
      paymentScreenshot: proofUrl,
      paymentNotes: paymentNotes.trim() || '40% advance retainer cleared via bank gateway.',
      
      signedAgreementNote: signedAgreementNote,
      requirementPdfNote: requirementPdfNote,
      referenceImagesCount: referenceImagesCount,
      logoProvided: logoProvided,
      
      clientApprovalToken: approvalToken,
      clientApproved: false,
      status: 'Pending Client Approval',
      createdAt: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, 'sales_deals', dealId), newDeal);
    } catch (err) {
      console.warn("Could not write directly to Firestore, saving locally:", err);
    }
    mirrorToSupabase('sales_deals', newDeal);

    if (selectedQuotationId) {
      const linkedQ = myQuotations.find(q => q.id === selectedQuotationId);
      const quoteItemsSubtotal = linkedQ?.items?.reduce((s, it) => s + (Number(it.amount) || 0), 0) || grossVal;
      const updatedMilestones = linkedQ?.paymentMilestones?.map(m => ({
        ...m,
        amount: Math.round((finalVal * (Number(m.percentage) || 0)) / 100)
      }));

      const quotePatch: Partial<Quotation> = {
        linkedDealId: dealId,
        status: 'sent',
        subtotalAmount: quoteItemsSubtotal,
        discount: safeDiscount,
        totalAmount: finalVal,
        ...(updatedMilestones ? { paymentMilestones: updatedMilestones } : {})
      };

      try {
        await updateDoc(doc(db, 'quotations', selectedQuotationId), quotePatch);
      } catch {}

      if (linkedQ) {
        const mergedQuote: Quotation = { ...linkedQ, ...quotePatch };
        mirrorToSupabase('quotations', mergedQuote);
        setMyQuotations(prev => prev.map(q => (q.id === selectedQuotationId ? mergedQuote : q)));
        try {
          const existingQuotes: Quotation[] = JSON.parse(localStorage.getItem('webdot_quotations') || '[]');
          const nextQuotes = existingQuotes.map(q => (q.id === selectedQuotationId ? mergedQuote : q));
          localStorage.setItem('webdot_quotations', JSON.stringify(nextQuotes));
        } catch {}
        window.dispatchEvent(new Event('quotation_updated'));
      }
    }

    const updatedDeals = [newDeal, ...myDeals];
    setMyDeals(updatedDeals);
    localStorage.setItem(`webdot_emp_deals_${currentEmployee.id}`, JSON.stringify(updatedDeals));
    window.dispatchEvent(new Event('deal_updated'));

    const shareUrl = getApprovalUrl(newDeal);
    setCreatedDealShareInfo({ deal: newDeal, url: shareUrl });
    setIsSubmittingDeal(false);
    setDealSuccessMsg(`Deal "${newDeal.companyName}" (${newDeal.srNumber}) created! Share the client approval link below — it will move to the Command Center once the client approves.`);

    // Reset Form
    setSrNumber(`SR-${Math.floor(1000 + Math.random() * 9000)}`);
    setSelectedQuotationId('');
    setYearlyHostingFee(4999);
    setClientName('');
    setCompanyName('');
    setBusinessType('');
    setPhone('');
    setWhatsapp('');
    setEmail('');
    setAddress('');
    setWebsite('');
    setTotalProjectValue('');
    setDiscount(0);
    setAdvanceReceived('');
    setTransactionId('');
    setPaymentScreenshot('');
    setPaymentNotes('');
  };

  // Submit Withdrawal Request
  const handleSubmitWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee) return;

    if (!withdrawAmount || Number(withdrawAmount) <= 0) {
      setWithdrawMsg('Please enter a valid withdrawal amount.');
      return;
    }

    if (Number(withdrawAmount) > (currentEmployee?.walletBalance ?? 0)) {
      setWithdrawMsg(`Requested amount exceeds current wallet balance of ₹${(currentEmployee?.walletBalance ?? 0).toLocaleString()}.`);
      return;
    }

    setIsSubmittingWithdraw(true);

    const newRequest: EmployeeWithdrawal = {
      id: `WTH-${Math.floor(1000 + Math.random() * 9000)}`,
      employeeId: currentEmployee.id,
      employeeName: currentEmployee.name,
      employeeCode: currentEmployee.employeeCode,
      amount: Number(withdrawAmount),
      paymentMethod: withdrawMethod,
      upiId: withdrawUpi.trim() || currentEmployee.upiId,
      bankDetails: withdrawBank.trim() || currentEmployee.bankDetails,
      status: 'Pending',
      requestedAt: new Date().toISOString()
    };

    try {
      await addDoc(collection(db, 'employee_withdrawals'), newRequest);
    } catch (e) {}
    mirrorToSupabase('employee_withdrawals', newRequest);

    const updatedW = [newRequest, ...withdrawals];
    setWithdrawals(updatedW);

    setIsSubmittingWithdraw(false);
    setWithdrawMsg(`Withdrawal request for ₹${Number(withdrawAmount).toLocaleString()} submitted for Admin verification!`);

    setTimeout(() => {
      setShowWithdrawModal(false);
      setWithdrawMsg('');
      setWithdrawAmount('');
    }, 2000);
  };

  // Simulated Payment Proof Selector
  const handleSelectSampleProof = (sampleUrl: string) => {
    setPaymentScreenshot(sampleUrl);
  };

  // Upload Payment Receipt to Supabase Storage (with data URL fallback)
  const handleUploadPaymentProofFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentEmployee) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setPaymentScreenshot(dataUrl);
      try {
        const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const uploadPath = `payment-proofs/${currentEmployee.id}/${Date.now()}-${cleanName}`;
        const res = await fetch('/api/supabase/storage/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path: uploadPath,
            base64Data: dataUrl,
            contentType: file.type || 'image/png'
          })
        });
        const data = await res.json();
        if (data?.success && data?.publicUrl) {
          setPaymentScreenshot(data.publicUrl);
        }
      } catch {
        // Keep base64 preview fallback if server/storage unavailable
      }
    };
    reader.readAsDataURL(file);
  };

  // Calculated KPI Metrics
  const dealsCreated = myDeals.length;
  const dealsPendingClient = myDeals.filter(d => d.status === 'Pending Client Approval').length;
  const dealsPending = myDeals.filter(d => d.status === 'Waiting For Admin Approval').length;
  const dealsApproved = myDeals.filter(d => d.status === 'Approved').length;
  const projectsRunning = myProjects.filter(p => p.phase !== 'Completed').length;
  const completedProjects = myProjects.filter(p => p.phase === 'Completed').length;
  
  const totalCommissionEarned = myProjects.reduce((sum, p) => sum + (p.commissionAmount || 0), 0);
  const pendingCommission = myProjects
    .filter(p => p.commissionStatus === 'Pending Approval')
    .reduce((sum, p) => sum + (p.commissionAmount || 0), 0);

  const filteredDeals = myDeals.filter(d => {
    const matchSearch = 
      d.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.srNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.phone.includes(searchTerm);
    const matchStatus = statusFilter === 'all' || d.status.toLowerCase().includes(statusFilter.toLowerCase());
    return matchSearch && matchStatus;
  });

  const filteredProjects = myProjects.filter(p => {
    const matchSearch = 
      p.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = statusFilter === 'all' || p.phase.toLowerCase().includes(statusFilter.toLowerCase());
    return matchSearch && matchStatus;
  });

  return (
    <div className="min-h-screen bg-[#05070f] text-on-surface font-sans selection:bg-primary/30">
      
      {/* SEPARATE EMPLOYEE PORTAL NAVBAR */}
      <header className="border-b border-white/10 bg-[#070a14]/95 backdrop-blur-xl sticky top-0 z-50 shadow-2xl">
        {/* Top Bar: Brand, Identity, Quick Actions & User Dropdown */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex justify-between items-center gap-4">
          
          {/* Brand & Employee Identity */}
          <div className="flex items-center gap-3">
            <div 
              onClick={onNavigateHome}
              className="w-9 h-9 rounded-xl bg-white p-1 cursor-pointer shadow-lg shadow-primary/20 border border-white/10 flex items-center justify-center shrink-0 hover:scale-105 transition-transform"
              title="Return to Public Website"
            >
              <img
                src="/assets/aistudio/web_9c82c5a3.png"
                alt="WEBDot Logo"
                className="w-full h-full object-contain select-none pointer-events-none"
              />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-extrabold text-white tracking-wider uppercase flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  WEBDot Employee Console
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  LIVE NODE
                </span>
              </div>
              
              <div className="text-[10px] text-on-surface-variant font-mono flex items-center gap-2 mt-0.5">
                <span>
                  Role: <strong className="text-emerald-400">{currentEmployee ? currentEmployee.role.replace('_', ' ').toUpperCase() : 'SALES EXECUTIVE'}</strong>
                </span>
                {currentEmployee && (
                  <>
                    <span>•</span>
                    <span className="text-white font-bold">ID: {currentEmployee.employeeCode}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Toolbar: Quick Deal Button, Wallet Pill, Notifications & Profile */}
          <div className="flex items-center gap-2 sm:gap-3">
            
            {/* Quick Submit Deal Button */}
            {currentEmployee && (
              <button
                onClick={() => {
                  setActiveTab('create_deal');
                  setIsMobileNavOpen(false);
                }}
                className="hidden md:flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 text-black font-extrabold text-xs hover:brightness-110 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>+ Submit Deal</span>
              </button>
            )}

            {/* Quick Wallet Pill */}
            {currentEmployee && (
              <button
                onClick={() => {
                  setActiveTab('wallet');
                  setIsMobileNavOpen(false);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-mono text-xs font-bold hover:bg-emerald-500/20 transition-all cursor-pointer shrink-0"
                title="Click to view Wallet & Commissions"
              >
                <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                <span>₹{(currentEmployee?.walletBalance ?? 0).toLocaleString()}</span>
              </button>
            )}

            {/* Notification Bell */}
            {currentEmployee && (
              <div className="relative">
                <button
                  onClick={() => setShowNotifPopover(!showNotifPopover)}
                  className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-on-surface-variant hover:text-white transition-all relative cursor-pointer"
                  title="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-400 rounded-full border-2 border-[#070a14]"></span>
                </button>

                {/* Notifications Popover Dropdown */}
                <AnimatePresence>
                  {showNotifPopover && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute right-0 mt-2 w-80 bg-[#0a0d1a] border border-white/10 rounded-2xl p-4 shadow-2xl z-50 space-y-3"
                    >
                      <div className="flex justify-between items-center border-b border-white/10 pb-2">
                        <span className="text-xs font-mono font-bold text-white uppercase flex items-center gap-1.5">
                          <Bell className="w-3.5 h-3.5 text-emerald-400" />
                          Employee Activity Alerts
                        </span>
                        <button 
                          onClick={() => setShowNotifPopover(false)}
                          className="text-2xs text-on-surface-variant hover:text-white"
                        >
                          Close
                        </button>
                      </div>

                      <div className="space-y-2 text-xs">
                        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
                          <div className="font-bold">✓ 40% Retainer Verified</div>
                          <div className="text-[10px] text-on-surface-variant mt-0.5">Admin approved SR-4912. ₹8,500 commission credited to wallet!</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-primary/10 border border-primary/20 text-primary">
                          <div className="font-bold">🚀 Project In Development Phase</div>
                          <div className="text-[10px] text-on-surface-variant mt-0.5">Project PRJ-8102 advanced to Development Phase (70%).</div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Main Agency Site Switcher */}
            <button
              onClick={onNavigateHome}
              className="hidden sm:flex text-2xs font-mono text-on-surface-variant hover:text-white px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 transition-all items-center gap-1.5 cursor-pointer"
              title="Switch to Public Agency Website"
            >
              <Globe className="w-3.5 h-3.5 text-primary" />
              <span>Agency Site</span>
            </button>

            {/* User Profile / Logout */}
            {currentEmployee && (
              <button
                onClick={handleLogout}
                className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-all font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                title="Sign Out of Employee Session"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}

            {/* Mobile Menu Toggle */}
            {currentEmployee && (
              <button
                onClick={() => setIsMobileNavOpen(!isMobileNavOpen)}
                className="lg:hidden p-2 rounded-xl bg-white/5 border border-white/10 text-white"
              >
                {isMobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            )}

          </div>
        </div>

        {/* Feature Navigation Sub-Bar for Logged-In Employees */}
        {currentEmployee && (
          <div className="border-t border-white/5 bg-[#050711]/80 px-4 sm:px-6 py-2 overflow-x-auto scrollbar-none">
            <div className="max-w-7xl mx-auto flex items-center gap-2">
              
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-3.5 py-1.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'dashboard'
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                    : 'text-on-surface-variant hover:text-white hover:bg-white/5'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Overview
              </button>

              <button
                onClick={() => setActiveTab('quotations')}
                className={`px-3.5 py-1.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'quotations'
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                    : 'text-cyan-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Quotations
                <span className="px-1.5 py-0.5 rounded-full bg-white/10 text-2xs font-bold">{myQuotations.length}</span>
              </button>

              <button
                onClick={() => setActiveTab('create_deal')}
                className={`px-3.5 py-1.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'create_deal'
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                    : 'text-emerald-400 hover:bg-emerald-500/10'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5" />
                Submit Deal
                <span className="px-1.5 py-0.5 rounded-md bg-amber-400 text-black text-[9px] font-extrabold">40% Retainer</span>
              </button>

              <button
                onClick={() => setActiveTab('my_deals')}
                className={`px-3.5 py-1.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'my_deals'
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                    : 'text-on-surface-variant hover:text-white hover:bg-white/5'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                My Deals
                <span className="px-1.5 py-0.5 rounded-full bg-white/10 text-2xs font-bold">{myDeals.length}</span>
              </button>

              <button
                onClick={() => setActiveTab('project_tracker')}
                className={`px-3.5 py-1.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'project_tracker'
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                    : 'text-on-surface-variant hover:text-white hover:bg-white/5'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Project Lifecycle
                <span className="px-1.5 py-0.5 rounded-full bg-white/10 text-2xs font-bold">{myProjects.length}</span>
              </button>

              <button
                onClick={() => setActiveTab('wallet')}
                className={`px-3.5 py-1.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'wallet'
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                    : 'text-on-surface-variant hover:text-white hover:bg-white/5'
                }`}
              >
                <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                Wallet & Payouts
              </button>

              <button
                onClick={() => setActiveTab('leaderboard')}
                className={`px-3.5 py-1.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'leaderboard'
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                    : 'text-on-surface-variant hover:text-white hover:bg-white/5'
                }`}
              >
                <Award className="w-3.5 h-3.5 text-amber-400" />
                Leaderboard
              </button>

              <button
                onClick={() => setActiveTab('docs')}
                className={`px-3.5 py-1.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'docs'
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                    : 'text-on-surface-variant hover:text-white hover:bg-white/5'
                }`}
              >
                <FileCheck className="w-3.5 h-3.5" />
                Doc Center
              </button>

              <button
                onClick={() => setActiveTab('profile')}
                className={`px-3.5 py-1.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'profile'
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                    : 'text-on-surface-variant hover:text-white hover:bg-white/5'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                Profile
              </button>

            </div>
          </div>
        )}

        {/* Mobile Navigation Drawer Overlay */}
        <AnimatePresence>
          {isMobileNavOpen && currentEmployee && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="lg:hidden border-t border-white/10 bg-[#070a16] px-4 py-4 space-y-3"
            >
              <div className="grid grid-cols-2 gap-2 text-xs font-mono font-bold">
                <button
                  onClick={() => { setActiveTab('dashboard'); setIsMobileNavOpen(false); }}
                  className="p-3 rounded-xl bg-white/5 border border-white/10 text-left flex items-center gap-2 text-white"
                >
                  <BarChart3 className="w-4 h-4 text-emerald-400" /> Overview
                </button>

                <button
                  onClick={() => { setActiveTab('quotations'); setIsMobileNavOpen(false); }}
                  className="p-3 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-left flex items-center gap-2 text-cyan-300"
                >
                  <FileText className="w-4 h-4 text-cyan-400" /> Quotations ({myQuotations.length})
                </button>

                <button
                  onClick={() => { setActiveTab('create_deal'); setIsMobileNavOpen(false); }}
                  className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-left flex items-center gap-2 text-emerald-300"
                >
                  <PlusCircle className="w-4 h-4 text-emerald-400" /> + Submit Deal
                </button>

                <button
                  onClick={() => { setActiveTab('my_deals'); setIsMobileNavOpen(false); }}
                  className="p-3 rounded-xl bg-white/5 border border-white/10 text-left flex items-center gap-2 text-white"
                >
                  <FileText className="w-4 h-4 text-primary" /> My Deals ({myDeals.length})
                </button>

                <button
                  onClick={() => { setActiveTab('project_tracker'); setIsMobileNavOpen(false); }}
                  className="p-3 rounded-xl bg-white/5 border border-white/10 text-left flex items-center gap-2 text-white"
                >
                  <Layers className="w-4 h-4 text-amber-400" /> Projects ({myProjects.length})
                </button>

                <button
                  onClick={() => { setActiveTab('wallet'); setIsMobileNavOpen(false); }}
                  className="p-3 rounded-xl bg-white/5 border border-white/10 text-left flex items-center gap-2 text-white"
                >
                  <Wallet className="w-4 h-4 text-emerald-400" /> Wallet (₹{(currentEmployee?.walletBalance ?? 0).toLocaleString()})
                </button>

                <button
                  onClick={() => { setActiveTab('leaderboard'); setIsMobileNavOpen(false); }}
                  className="p-3 rounded-xl bg-white/5 border border-white/10 text-left flex items-center gap-2 text-white"
                >
                  <Award className="w-4 h-4 text-amber-400" /> Leaderboard
                </button>
              </div>

              <div className="pt-2 border-t border-white/10 flex justify-between items-center text-xs font-mono">
                <button
                  onClick={onNavigateHome}
                  className="text-on-surface-variant hover:text-white flex items-center gap-1"
                >
                  <Globe className="w-3.5 h-3.5" /> Agency Website
                </button>

                <button
                  onClick={handleLogout}
                  className="text-red-400 flex items-center gap-1 font-bold"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main View Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">

        {/* 1. NOT LOGGED IN -> AUTH SCREEN */}
        {!currentEmployee ? (
          <div className="max-w-xl mx-auto space-y-6 pt-6">
            
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-mono font-bold uppercase tracking-wider">
                <UserCheck className="w-4 h-4" /> Agency Employee Login
              </div>
              <h1 className="text-2xl sm:text-3xl font-display font-black text-white">
                WEBDot Hidden Employee Portal
              </h1>
              <p className="text-xs text-on-surface-variant max-w-md mx-auto">
                Authorized role-based access control (RBAC) console for Sales Executives, Designers, Developers, and Operations.
              </p>
            </div>

            {/* Auth Toggle */}
            <div className="flex bg-[#0b0e1b] p-1.5 rounded-2xl border border-white/10">
              <button
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                  setAuthSuccess('');
                }}
                className={`flex-1 py-2.5 rounded-xl font-mono text-xs font-bold transition-all cursor-pointer ${
                  authMode === 'login'
                    ? 'bg-primary text-background shadow-lg shadow-primary/20'
                    : 'text-on-surface-variant hover:text-white'
                }`}
              >
                Employee Sign In
              </button>
              <button
                onClick={() => {
                  setAuthMode('register');
                  setAuthError('');
                  setAuthSuccess('');
                }}
                className={`flex-1 py-2.5 rounded-xl font-mono text-xs font-bold transition-all cursor-pointer ${
                  authMode === 'register'
                    ? 'bg-primary text-background shadow-lg shadow-primary/20'
                    : 'text-on-surface-variant hover:text-white'
                }`}
              >
                Register Employee Account
              </button>
            </div>

            {/* Notifications */}
            {authError && (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-start gap-2.5 animate-fadeIn">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>{authError}</div>
              </div>
            )}
            {authSuccess && (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-start gap-2.5 animate-fadeIn">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <div>{authSuccess}</div>
              </div>
            )}

            {/* Auth Forms */}
            <div className="glass-card p-6 sm:p-8 rounded-3xl border border-white/10 bg-[#0a0d19]/80 shadow-2xl">
              {authMode === 'register' ? (
                <form onSubmit={handleRegisterAccount} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="E.g. Rahul Sharma"
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Official Email *</label>
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="rahul@webdot.agency"
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Phone Number *</label>
                      <input
                        type="text"
                        required
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="+91 9876543210"
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Employee Role</label>
                      <select
                        value={regRole}
                        onChange={(e) => setRegRole(e.target.value as EmployeeRole)}
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                      >
                        <option value="sales">Sales Employee (Deals & Wallet)</option>
                        <option value="designer">Designer (UI/UX Phase)</option>
                        <option value="developer">Developer (Development Phase)</option>
                        <option value="admin">Admin Operations</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Employee Code (Optional)</label>
                      <input
                        type="text"
                        value={regEmployeeCode}
                        onChange={(e) => setRegEmployeeCode(e.target.value)}
                        placeholder="E.g. WD-EMP-101"
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Mandatory UPI ID Section */}
                  <div className="space-y-1.5 p-3.5 rounded-2xl bg-primary/5 border border-primary/20">
                    <div className="flex justify-between items-center">
                      <label className="text-2xs font-mono text-primary uppercase tracking-wider font-bold flex items-center gap-1">
                        <CreditCard className="w-3.5 h-3.5" /> Mandatory UPI ID (For 10% Commission Payout)
                      </label>
                      <span className="text-[9px] font-mono bg-primary/20 text-primary px-2 py-0.5 rounded font-bold uppercase">Required</span>
                    </div>
                    <input
                      type="text"
                      required
                      value={regUpiId}
                      onChange={(e) => setRegUpiId(e.target.value)}
                      placeholder="E.g. rahul@ybl, 9876543210@paytm, or name@icici"
                      className="w-full bg-[#050811] border border-primary/30 rounded-xl px-4 py-2.5 text-xs text-white focus:border-primary focus:outline-none font-mono font-semibold"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Password *</label>
                      <input
                        type="password"
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Confirm Password *</label>
                      <input
                        type="password"
                        required
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmittingAuth}
                    className="w-full bg-primary text-background font-bold py-3.5 rounded-xl text-xs hover:brightness-110 transition-all cursor-pointer shadow-lg shadow-primary/20 mt-2 flex items-center justify-center gap-2"
                  >
                    {isSubmittingAuth ? (
                      <span>Registering Employee...</span>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>Register Employee Account</span>
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Employee Email</label>
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="employee@webdot.agency"
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Password</label>
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmittingAuth}
                    className="w-full bg-primary text-background font-bold py-3.5 rounded-xl text-xs hover:brightness-110 transition-all cursor-pointer shadow-lg shadow-primary/20 mt-2 flex items-center justify-center gap-2"
                  >
                    {isSubmittingAuth ? (
                      <span>Authenticating...</span>
                    ) : (
                      <>
                        <ArrowRight className="w-4 h-4" />
                        <span>Sign In to Dashboard</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

          </div>
        ) : (
          /* 2. LOGGED IN EMPLOYEE DASHBOARD */
          <div className="space-y-8 animate-fadeIn">
            
            {/* Hero Profile Banner */}
            <div className="glass-card p-6 sm:p-8 rounded-3xl border border-white/10 bg-gradient-to-br from-[#0d1224] via-[#090c17] to-[#05070f] relative overflow-hidden">
              <div className="absolute top-0 right-0 w-80 h-80 bg-primary/5 rounded-full blur-3xl pointer-events-none"></div>

              <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 relative z-10">
                
                <div className="flex items-start gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-primary to-secondary p-0.5 shrink-0">
                    <div className="w-full h-full bg-[#080b16] rounded-[14px] flex items-center justify-center text-xl font-display font-black text-white">
                      {currentEmployee.name.charAt(0)}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-primary/20 text-primary border border-primary/30 text-2xs font-mono font-bold px-3 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
                        <Zap className="w-3 h-3" />
                        {currentEmployee.role.replace('_', ' ').toUpperCase()}
                      </span>
                      <span className="bg-white/5 border border-white/10 text-on-surface-variant text-2xs font-mono font-bold px-2.5 py-0.5 rounded-full">
                        ID: {currentEmployee.employeeCode}
                      </span>
                      <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-2xs font-mono font-bold px-2.5 py-0.5 rounded-full">
                        RANK: {currentEmployee.currentRank}
                      </span>
                    </div>

                    <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white">
                      {currentEmployee.name}
                    </h1>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-on-surface-variant font-mono">
                      <span>Email: <strong className="text-white">{currentEmployee.email}</strong></span>
                      <span>•</span>
                      <span>UPI: <strong className="text-primary">{currentEmployee.upiId}</strong></span>
                    </div>
                  </div>
                </div>

                {/* Quick Wallet & Action Box */}
                <div className="bg-[#060914] p-4 sm:p-5 rounded-2xl border border-primary/30 flex flex-wrap items-center gap-6 shadow-2xl shrink-0">
                  <div>
                    <div className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider font-bold">Wallet Balance</div>
                    <div className="text-xl sm:text-2xl font-display font-black text-primary mt-0.5">
                      ₹{(currentEmployee?.walletBalance ?? 0).toLocaleString()}
                    </div>
                  </div>

                  <div className="border-l border-white/10 pl-6">
                    <div className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider font-bold">This Month</div>
                    <div className="text-sm font-mono font-bold text-emerald-400 mt-0.5">
                      ₹{(currentEmployee?.thisMonthEarnings ?? 0).toLocaleString()}
                    </div>
                  </div>

                  <button
                    onClick={() => setShowWithdrawModal(true)}
                    className="bg-primary text-background font-bold text-xs px-4 py-2.5 rounded-xl hover:brightness-110 transition-all cursor-pointer shadow-lg shadow-primary/20 flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Withdraw
                  </button>
                </div>

              </div>
            </div>

            {/* 10 MANDATORY KPI CARDS GRID */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              
              <div className="glass-card p-4 rounded-2xl border border-white/10 bg-[#090c17]/60">
                <div className="flex justify-between items-center text-on-surface-variant text-[10px] font-mono font-bold uppercase">
                  <span>Today's Calls</span>
                  <Phone className="w-3.5 h-3.5 text-primary" />
                </div>
                <div className="text-xl font-display font-extrabold text-white mt-1">
                  {currentEmployee.todayCallsCount || 24}
                </div>
                <div className="text-[9px] font-mono text-emerald-400 mt-0.5">Cold call logs</div>
              </div>

              <div className="glass-card p-4 rounded-2xl border border-white/10 bg-[#090c17]/60">
                <div className="flex justify-between items-center text-on-surface-variant text-[10px] font-mono font-bold uppercase">
                  <span>Interested Clients</span>
                  <Users className="w-3.5 h-3.5 text-secondary" />
                </div>
                <div className="text-xl font-display font-extrabold text-secondary mt-1">
                  {currentEmployee.interestedClientsCount || 6}
                </div>
                <div className="text-[9px] font-mono text-on-surface-variant mt-0.5">Hot lead pipeline</div>
              </div>

              <div className="glass-card p-4 rounded-2xl border border-white/10 bg-[#090c17]/60">
                <div className="flex justify-between items-center text-on-surface-variant text-[10px] font-mono font-bold uppercase">
                  <span>Deals Created</span>
                  <PlusCircle className="w-3.5 h-3.5 text-primary" />
                </div>
                <div className="text-xl font-display font-extrabold text-white mt-1">
                  {dealsCreated}
                </div>
                <div className="text-[9px] font-mono text-on-surface-variant mt-0.5">Submitted proposals</div>
              </div>

              <div className="glass-card p-4 rounded-2xl border border-white/10 bg-[#090c17]/60">
                <div className="flex justify-between items-center text-on-surface-variant text-[10px] font-mono font-bold uppercase">
                  <span>Deals Pending</span>
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <div className="text-xl font-display font-extrabold text-amber-400 mt-1">
                  {dealsPending}
                </div>
                <div className="text-[9px] font-mono text-amber-400/80 mt-0.5">Waiting Admin Verification</div>
              </div>

              <div className="glass-card p-4 rounded-2xl border border-white/10 bg-[#090c17]/60">
                <div className="flex justify-between items-center text-on-surface-variant text-[10px] font-mono font-bold uppercase">
                  <span>Deals Approved</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="text-xl font-display font-extrabold text-emerald-400 mt-1">
                  {dealsApproved}
                </div>
                <div className="text-[9px] font-mono text-emerald-400/80 mt-0.5">Admin Verified</div>
              </div>

              <div className="glass-card p-4 rounded-2xl border border-white/10 bg-[#090c17]/60">
                <div className="flex justify-between items-center text-on-surface-variant text-[10px] font-mono font-bold uppercase">
                  <span>Projects Running</span>
                  <Activity className="w-3.5 h-3.5 text-primary" />
                </div>
                <div className="text-xl font-display font-extrabold text-primary mt-1">
                  {projectsRunning}
                </div>
                <div className="text-[9px] font-mono text-primary/80 mt-0.5">UI / Dev / Launch</div>
              </div>

              <div className="glass-card p-4 rounded-2xl border border-white/10 bg-[#090c17]/60">
                <div className="flex justify-between items-center text-on-surface-variant text-[10px] font-mono font-bold uppercase">
                  <span>Completed Projects</span>
                  <FileCheck className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="text-xl font-display font-extrabold text-emerald-400 mt-1">
                  {completedProjects}
                </div>
                <div className="text-[9px] font-mono text-emerald-400/80 mt-0.5">Delivered to client</div>
              </div>

              <div className="glass-card p-4 rounded-2xl border border-white/10 bg-[#090c17]/60">
                <div className="flex justify-between items-center text-on-surface-variant text-[10px] font-mono font-bold uppercase">
                  <span>Commission Earned</span>
                  <Percent className="w-3.5 h-3.5 text-primary" />
                </div>
                <div className="text-xl font-display font-extrabold text-primary mt-1">
                  ₹{(totalCommissionEarned ?? 0).toLocaleString()}
                </div>
                <div className="text-[9px] font-mono text-primary/80 mt-0.5">10% of closed deals</div>
              </div>

              <div className="glass-card p-4 rounded-2xl border border-white/10 bg-[#090c17]/60">
                <div className="flex justify-between items-center text-on-surface-variant text-[10px] font-mono font-bold uppercase">
                  <span>Pending Commission</span>
                  <CreditCard className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <div className="text-xl font-display font-extrabold text-amber-400 mt-1">
                  ₹{(pendingCommission ?? 0).toLocaleString()}
                </div>
                <div className="text-[9px] font-mono text-amber-400/80 mt-0.5">Awaiting final payment</div>
              </div>

              <div className="glass-card p-4 rounded-2xl border border-white/10 bg-[#090c17]/60">
                <div className="flex justify-between items-center text-on-surface-variant text-[10px] font-mono font-bold uppercase">
                  <span>Monthly Earnings</span>
                  <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="text-xl font-display font-extrabold text-emerald-400 mt-1">
                  ₹{(currentEmployee?.thisMonthEarnings ?? 0).toLocaleString()}
                </div>
                <div className="text-[9px] font-mono text-emerald-400/80 mt-0.5">Jul 2026 payout</div>
              </div>

            </div>

            {/* NAVIGATION TABS BAR */}
            <div className="flex flex-wrap gap-2 border-b border-white/10 pb-4 overflow-x-auto">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-4 py-2.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'dashboard'
                    ? 'bg-primary text-background shadow-lg shadow-primary/10'
                    : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                Overview
              </button>

              <button
                onClick={() => setActiveTab('quotations')}
                className={`px-4 py-2.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'quotations'
                    ? 'bg-primary text-background shadow-lg shadow-primary/10'
                    : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
                }`}
              >
                <FileText className="w-4 h-4" />
                Quotations ({myQuotations.length})
              </button>

              <button
                onClick={() => setActiveTab('create_deal')}
                className={`px-4 py-2.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'create_deal'
                    ? 'bg-primary text-background shadow-lg shadow-primary/10'
                    : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
                }`}
              >
                <PlusCircle className="w-4 h-4" />
                Create New Deal
              </button>

              <button
                onClick={() => setActiveTab('my_deals')}
                className={`px-4 py-2.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'my_deals'
                    ? 'bg-primary text-background shadow-lg shadow-primary/10'
                    : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
                }`}
              >
                <FileText className="w-4 h-4" />
                My Deals ({myDeals.length})
              </button>

              <button
                onClick={() => setActiveTab('project_tracker')}
                className={`px-4 py-2.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'project_tracker'
                    ? 'bg-primary text-background shadow-lg shadow-primary/10'
                    : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
                }`}
              >
                <Layers className="w-4 h-4" />
                Project Tracker ({myProjects.length})
              </button>

              <button
                onClick={() => setActiveTab('wallet')}
                className={`px-4 py-2.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'wallet'
                    ? 'bg-primary text-background shadow-lg shadow-primary/10'
                    : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
                }`}
              >
                <Wallet className="w-4 h-4" />
                Wallet & Commissions
              </button>

              <button
                onClick={() => setActiveTab('leaderboard')}
                className={`px-4 py-2.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'leaderboard'
                    ? 'bg-primary text-background shadow-lg shadow-primary/10'
                    : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
                }`}
              >
                <Award className="w-4 h-4" />
                Leaderboard
              </button>

              <button
                onClick={() => setActiveTab('docs')}
                className={`px-4 py-2.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'docs'
                    ? 'bg-primary text-background shadow-lg shadow-primary/10'
                    : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
                }`}
              >
                <FileCheck className="w-4 h-4" />
                Doc Center
              </button>

              <button
                onClick={() => setActiveTab('profile')}
                className={`px-4 py-2.5 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'profile'
                    ? 'bg-primary text-background shadow-lg shadow-primary/10'
                    : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
                }`}
              >
                <User className="w-4 h-4" />
                Profile & Targets
              </button>
            </div>

            {/* TAB CONTENT 1: OVERVIEW DASHBOARD */}
            {activeTab === 'dashboard' && (
              <div className="space-y-6">
                
                {/* Sales Targets & Quick Action Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  
                  {/* Revenue Target Progress */}
                  <div className="glass-card p-6 rounded-3xl border border-white/10 bg-[#090c17]/80 md:col-span-2 space-y-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-xs font-mono font-bold text-primary uppercase tracking-wider">Monthly Revenue Target</div>
                        <h3 className="text-xl font-display font-extrabold text-white mt-1">July 2026 Sales Goal</h3>
                      </div>
                      <span className="text-xs font-mono font-bold bg-primary/20 text-primary border border-primary/30 px-3 py-1 rounded-full">
                        ₹3,20,000 / ₹5,00,000
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-mono text-on-surface-variant">
                        <span>Target Progress</span>
                        <span className="text-white font-bold">64% Achieved</span>
                      </div>
                      <div className="w-full h-3 bg-white/5 rounded-full overflow-hidden border border-white/10">
                        <div className="h-full bg-gradient-to-r from-primary to-secondary rounded-full" style={{ width: '64%' }}></div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4 pt-2 text-center border-t border-white/5">
                      <div>
                        <div className="text-[10px] font-mono text-on-surface-variant uppercase">Conversion Rate</div>
                        <div className="text-sm font-mono font-bold text-emerald-400 mt-0.5">28.5%</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-mono text-on-surface-variant uppercase">Avg Deal Size</div>
                        <div className="text-sm font-mono font-bold text-white mt-0.5">₹80,000</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-mono text-on-surface-variant uppercase">Next Incentive Tier</div>
                        <div className="text-sm font-mono font-bold text-secondary mt-0.5">+2% Bonus</div>
                      </div>
                    </div>
                  </div>

                  {/* Create New Deal & Quotation Quick Entry Card */}
                  <div className="glass-card p-6 rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/10 via-[#0a0d1a] to-[#05070f] flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-2xl bg-primary text-background flex items-center justify-center font-bold">
                          <PlusCircle className="w-6 h-6" />
                        </div>
                        {dealsPendingClient > 0 && (
                          <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-mono font-bold">
                            {dealsPendingClient} Awaiting Client
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-display font-bold text-white">Quote & Close a Client</h3>
                      <p className="text-xs text-on-surface-variant">
                        Generate an official PDF quotation with yearly hosting breakdown, then create a deal and share the client approval link.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <button
                        onClick={() => {
                          setShowQuoteBuilder(true);
                          setActiveTab('quotations');
                        }}
                        className="w-full bg-white/10 border border-white/15 text-white font-bold py-2.5 rounded-xl text-xs hover:bg-white/15 transition-all cursor-pointer flex items-center justify-center gap-2"
                      >
                        <FileText className="w-4 h-4 text-cyan-400" />
                        <span>Generate Client Quotation</span>
                      </button>
                      <button
                        onClick={() => setActiveTab('create_deal')}
                        className="w-full bg-primary text-background font-bold py-3 rounded-xl text-xs hover:brightness-110 transition-all cursor-pointer shadow-lg shadow-primary/20 flex items-center justify-center gap-2"
                      >
                        <PlusCircle className="w-4 h-4" />
                        <span>Create New Deal Now</span>
                      </button>
                    </div>
                  </div>

                </div>

                {/* Recent Deals & Active Projects Table Preview */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  
                  {/* Recent Deals */}
                  <div className="glass-card p-6 rounded-3xl border border-white/10 bg-[#090c17]/80 space-y-4">
                    <div className="flex justify-between items-center">
                      <h3 className="text-sm font-display font-bold text-white flex items-center gap-2">
                        <FileText className="w-4 h-4 text-primary" />
                        Recent Deals Created
                      </h3>
                      <button
                        onClick={() => setActiveTab('my_deals')}
                        className="text-2xs font-mono text-primary hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        View All ({myDeals.length}) <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="space-y-3">
                      {myDeals.slice(0, 4).map((deal) => (
                        <div key={deal.id} className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 flex justify-between items-center">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-2xs font-bold text-primary">{deal.srNumber}</span>
                              <span className="font-semibold text-xs text-white">{deal.companyName}</span>
                            </div>
                            <div className="text-[10px] text-on-surface-variant font-mono mt-0.5">
                              {deal.clientName} • {deal.projectType}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs font-mono font-bold text-emerald-400">₹{(deal.finalAmount ?? 0).toLocaleString()}</div>
                            <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold">
                              {deal.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Active Projects Tracker */}
                  <div className="glass-card p-6 rounded-3xl border border-white/10 bg-[#090c17]/80 space-y-4">
                    <div className="flex justify-between items-center">
                      <h3 className="text-sm font-display font-bold text-white flex items-center gap-2">
                        <Layers className="w-4 h-4 text-secondary" />
                        Active Project Tracker
                      </h3>
                      <button
                        onClick={() => setActiveTab('project_tracker')}
                        className="text-2xs font-mono text-secondary hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        View All ({myProjects.length}) <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="space-y-3">
                      {myProjects.slice(0, 4).map((proj) => (
                        <div key={proj.id} className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
                          <div className="flex justify-between items-start">
                            <div>
                              <div className="font-semibold text-xs text-white">{proj.clientName} ({proj.companyName})</div>
                              <div className="text-[10px] text-on-surface-variant font-mono">{proj.projectTitle}</div>
                            </div>
                            <span className="text-[9px] font-mono px-2.5 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/30 font-bold">
                              {proj.phase}
                            </span>
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] font-mono text-on-surface-variant">
                              <span>Progress</span>
                              <span className="text-white font-bold">{proj.progressPercentage}%</span>
                            </div>
                            <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                              <div className="h-full bg-primary rounded-full" style={{ width: `${proj.progressPercentage}%` }}></div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                </div>

              </div>
            )}

            {/* TAB CONTENT: EMPLOYEE QUOTATIONS & BUILDER */}
            {activeTab === 'quotations' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <h2 className="text-xl font-display font-bold text-white flex items-center gap-2">
                      <FileText className="w-5 h-5 text-cyan-400" />
                      Client Quotations & Proposal Builder
                    </h2>
                    <p className="text-xs text-on-surface-variant">
                      Generate official PDF quotations separating one-time development cost from yearly website continuation & hosting fees.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (showQuoteBuilder) {
                        resetQuotationForm();
                      } else {
                        resetQuotationForm();
                        setShowQuoteBuilder(true);
                      }
                    }}
                    className="bg-primary text-background font-bold px-5 py-2.5 rounded-xl text-xs hover:brightness-110 transition-all cursor-pointer shadow-lg shadow-primary/20 flex items-center gap-2 shrink-0"
                  >
                    {showQuoteBuilder ? <X className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
                    <span>{showQuoteBuilder ? 'Back to Quotations List' : 'Create New Quotation'}</span>
                  </button>
                </div>

                {quoteSuccessMsg && (
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span className="font-semibold">{quoteSuccessMsg}</span>
                  </div>
                )}

                {quoteErrorMsg && (
                  <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <span>{quoteErrorMsg}</span>
                  </div>
                )}

                {!showQuoteBuilder ? (
                  <div className="glass-card rounded-2xl border border-white/10 overflow-hidden bg-[#090c17]/80">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-white/5 bg-white/[0.02] text-[10px] font-mono text-on-surface-variant font-bold uppercase tracking-wider">
                            <th className="p-4 pl-6">Quote ID</th>
                            <th className="p-4">Client & Company</th>
                            <th className="p-4">Project Scope</th>
                            <th className="p-4">One-Time Dev Budget</th>
                            <th className="p-4">Yearly Hosting</th>
                            <th className="p-4">Status</th>
                            <th className="p-4 text-right pr-6">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-xs">
                          {myQuotations.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="p-12 text-center text-on-surface-variant font-mono text-xs">
                                <FileText className="w-8 h-8 text-on-surface-variant/30 mx-auto mb-2" />
                                No quotations generated yet. Click "Create New Quotation" to build one for your client.
                              </td>
                            </tr>
                          ) : (
                            myQuotations.map((q) => {
                              const curr: 'USD' | 'INR' = q.currency || 'INR';
                              const hostFee = q.yearlyHostingFee ?? (curr === 'INR' ? 4999 : 240);
                              return (
                                <tr key={q.id} className="hover:bg-white/[0.02] transition-colors">
                                  <td className="p-4 pl-6 font-mono font-bold text-primary">{q.id}</td>
                                  <td className="p-4">
                                    <div className="font-semibold text-white">{q.clientName}</div>
                                    <div className="text-[10px] text-on-surface-variant font-mono">{q.clientCompany || 'Independent'}</div>
                                  </td>
                                  <td className="p-4 text-on-surface font-medium">{q.projectName}</td>
                                  <td className="p-4 font-mono font-bold text-white">
                                    <div>{formatUiCurrency(q.totalAmount ?? 0, curr)}</div>
                                    {Number(q.discount || 0) > 0 && (
                                      <div className="text-[10px] text-emerald-400 font-normal">
                                        Discount: -{formatUiCurrency(Number(q.discount), curr)}
                                      </div>
                                    )}
                                  </td>
                                  <td className="p-4 font-mono font-bold text-emerald-400">
                                    {formatUiCurrency(hostFee, curr)}/yr
                                  </td>
                                  <td className="p-4">
                                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase ${
                                      q.status === 'accepted'
                                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                        : q.status === 'sent'
                                        ? 'bg-primary/20 text-primary border border-primary/30'
                                        : 'bg-white/5 text-on-surface-variant border border-white/10'
                                    }`}>
                                      {q.status}
                                    </span>
                                  </td>
                                  <td className="p-4 text-right pr-6">
                                    <div className="flex items-center justify-end gap-2">
                                      <button
                                        type="button"
                                        onClick={() => handleUseQuotationForDeal(q)}
                                        className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 text-[10px] font-mono font-bold cursor-pointer flex items-center gap-1"
                                        title="Create Deal from this Quotation"
                                      >
                                        <PlusCircle className="w-3 h-3" /> Create Deal
                                      </button>
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          try {
                                            await generateQuotationPDF(q);
                                          } catch (pdfErr) {
                                            console.error('Failed to generate quotation PDF:', pdfErr);
                                            setQuoteErrorMsg('Could not generate Quotation PDF. Please try again.');
                                          }
                                        }}
                                        className="p-2 rounded-xl bg-primary/10 border border-primary/20 text-primary hover:bg-primary/20 cursor-pointer"
                                        title="Download Quotation PDF"
                                      >
                                        <Download className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleEditQuotation(q)}
                                        className="p-2 rounded-xl bg-white/5 border border-white/10 text-on-surface-variant hover:text-white cursor-pointer"
                                        title="Edit Quotation"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteQuotation(q.id)}
                                        className="p-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 cursor-pointer"
                                        title="Delete Quotation"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSaveQuotation} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left Builder Form */}
                    <div className="lg:col-span-7 glass-card p-6 rounded-3xl border border-white/10 bg-[#090c17]/90 space-y-5">
                      <div className="flex justify-between items-center border-b border-white/5 pb-3">
                        <div className="font-display font-bold text-base text-white">
                          {editingQuoteId ? `Edit Quotation (${editingQuoteId})` : 'New Client Quotation Wizard'}
                        </div>
                        <button type="button" onClick={resetQuotationForm} className="text-on-surface-variant hover:text-white p-1.5">
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Client Name *</label>
                          <input
                            type="text"
                            required
                            value={quoteClientName}
                            onChange={(e) => setQuoteClientName(e.target.value)}
                            placeholder="E.g. Vikram Kapoor"
                            className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:border-primary focus:outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Company Name</label>
                          <input
                            type="text"
                            value={quoteClientCompany}
                            onChange={(e) => setQuoteClientCompany(e.target.value)}
                            placeholder="E.g. Kapoor Retail Pvt Ltd"
                            className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:border-primary focus:outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Client Email</label>
                          <input
                            type="email"
                            value={quoteClientEmail}
                            onChange={(e) => setQuoteClientEmail(e.target.value)}
                            placeholder="vikram@kapoorretail.in"
                            className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:border-primary focus:outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Target Project Name *</label>
                          <input
                            type="text"
                            required
                            value={quoteProjectName}
                            onChange={(e) => setQuoteProjectName(e.target.value)}
                            placeholder="E.g. E-Commerce Web Platform"
                            className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:border-primary focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-1">
                          <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Currency</label>
                          <select
                            value={quoteCurrency}
                            onChange={(e) => {
                              const next = e.target.value as 'USD' | 'INR';
                              setQuoteCurrency(next);
                              if (!editingQuoteId) {
                                setQuoteYearlyHostingFee(next === 'INR' ? 4999 : 240);
                              }
                            }}
                            className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:border-primary focus:outline-none"
                          >
                            <option value="INR">INR (₹)</option>
                            <option value="USD">USD ($)</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Issue Date</label>
                          <input
                            type="date"
                            required
                            value={quoteDate}
                            onChange={(e) => setQuoteDate(e.target.value)}
                            className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:border-primary focus:outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Valid Until</label>
                          <input
                            type="date"
                            required
                            value={quoteValidUntil}
                            onChange={(e) => setQuoteValidUntil(e.target.value)}
                            className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:border-primary focus:outline-none"
                          />
                        </div>
                      </div>

                      {/* Deliverables (One-time dev cost) */}
                      <div className="space-y-2.5 pt-3 border-t border-white/5">
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-mono font-bold text-white uppercase">Scope Deliverables (One-Time Development)</span>
                          <button
                            type="button"
                            onClick={() => setQuoteItems(prev => [...prev, { description: 'Custom feature module...', amount: 10000 }])}
                            className="text-2xs font-mono font-bold text-primary bg-primary/10 border border-primary/20 px-2.5 py-1 rounded-lg cursor-pointer"
                          >
                            + Add Item
                          </button>
                        </div>
                        {quoteItems.map((item, idx) => (
                          <div key={idx} className="flex gap-2 items-center bg-[#050811]/60 p-2.5 rounded-xl border border-white/5">
                            <input
                              type="text"
                              required
                              value={item.description}
                              onChange={(e) => {
                                const val = e.target.value;
                                setQuoteItems(prev => prev.map((it, i) => (i === idx ? { ...it, description: val } : it)));
                              }}
                              className="flex-1 bg-[#050811] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-primary focus:outline-none"
                            />
                            <div className="flex items-center gap-1 bg-[#050811] border border-white/10 rounded-xl px-3 py-2 w-32 shrink-0">
                              <span className="text-xs text-on-surface-variant font-mono">{quoteCurrency === 'INR' ? '₹' : '$'}</span>
                              <input
                                type="number"
                                required
                                min={0}
                                value={item.amount}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value) || 0;
                                  setQuoteItems(prev => prev.map((it, i) => (i === idx ? { ...it, amount: val } : it)));
                                }}
                                className="w-full bg-transparent text-xs text-white font-mono outline-none"
                              />
                            </div>
                            {quoteItems.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setQuoteItems(prev => prev.filter((_, i) => i !== idx))}
                                className="p-2 rounded-xl bg-red-500/10 text-red-400 hover:bg-red-500/20 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Discount Allowed & Net Summary */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20">
                        <div className="space-y-1">
                          <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Scope Subtotal</label>
                          <div className="bg-[#050811] border border-white/10 rounded-xl px-3.5 py-2 text-xs font-mono font-bold text-white">
                            {formatUiCurrency(totalQuoteAmount, quoteCurrency)}
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-2xs font-mono text-emerald-300 uppercase font-bold">Discount Allowed ({quoteCurrency === 'INR' ? '₹' : '$'})</label>
                          <div className="flex items-center gap-1 bg-[#050811] border border-emerald-500/30 rounded-xl px-3 py-2">
                            <span className="text-xs text-emerald-400 font-mono">{quoteCurrency === 'INR' ? '₹' : '$'}</span>
                            <input
                              type="number"
                              min={0}
                              max={totalQuoteAmount}
                              value={quoteDiscount}
                              onChange={(e) => setQuoteDiscount(Math.max(0, parseInt(e.target.value) || 0))}
                              className="w-full bg-transparent text-xs text-emerald-300 font-mono font-bold outline-none"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-2xs font-mono text-primary uppercase font-bold">Net One-Time Total</label>
                          <div className="bg-[#0a1224] border border-primary/30 rounded-xl px-3.5 py-2 text-xs font-mono font-black text-primary">
                            {formatUiCurrency(finalQuoteTotal, quoteCurrency)}
                          </div>
                        </div>
                      </div>

                      {/* Milestones */}
                      <div className="space-y-2.5 pt-3 border-t border-white/5">
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-mono font-bold text-white uppercase">Payment Milestones ({quoteMilestones.reduce((s, m) => s + (Number(m.percentage) || 0), 0)}%)</span>
                          <button
                            type="button"
                            onClick={() => setQuoteMilestones(prev => [...prev, { label: 'Phase Delivery', percentage: 10, amount: 0, description: 'Due upon milestone sign-off.' }])}
                            className="text-2xs font-mono font-bold text-secondary bg-secondary/10 border border-secondary/20 px-2.5 py-1 rounded-lg cursor-pointer"
                          >
                            + Add Milestone
                          </button>
                        </div>
                        {quoteMilestones.map((m, idx) => (
                          <div key={idx} className="bg-[#050811]/50 p-3 rounded-xl border border-white/5 space-y-2">
                            <div className="flex gap-2 items-center">
                              <input
                                type="text"
                                required
                                value={m.label}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setQuoteMilestones(prev => prev.map((item, i) => (i === idx ? { ...item, label: val } : item)));
                                }}
                                className="flex-1 bg-[#050811] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white"
                              />
                              <div className="flex items-center gap-1 bg-[#050811] border border-white/10 rounded-xl px-2.5 py-1.5 w-20">
                                <input
                                  type="number"
                                  required
                                  min={1}
                                  max={100}
                                  value={m.percentage}
                                  onChange={(e) => {
                                    const val = parseInt(e.target.value) || 0;
                                    setQuoteMilestones(prev => prev.map((item, i) => (i === idx ? { ...item, percentage: val } : item)));
                                  }}
                                  className="w-full bg-transparent text-xs text-white font-mono text-right outline-none"
                                />
                                <span className="text-xs text-on-surface-variant">%</span>
                              </div>
                              <span className="text-xs font-mono font-bold text-emerald-400 w-24 text-right">
                                {formatUiCurrency(Math.round((finalQuoteTotal * (Number(m.percentage) || 0)) / 100), quoteCurrency)}
                              </span>
                            </div>
                            <input
                              type="text"
                              required
                              value={m.description}
                              onChange={(e) => {
                                const val = e.target.value;
                                setQuoteMilestones(prev => prev.map((item, i) => (i === idx ? { ...item, description: val } : item)));
                              }}
                              className="w-full bg-[#050811]/80 border border-white/5 rounded-lg px-3 py-1 text-xs text-on-surface-variant"
                            />
                          </div>
                        ))}
                      </div>

                      {/* Yearly Website Continuation & Hosting Fee Section */}
                      <div className="space-y-3 pt-3 border-t border-white/5 bg-blue-500/5 p-4 rounded-2xl border border-blue-500/20">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-mono text-blue-300 font-bold uppercase flex items-center gap-1.5">
                            <Server className="w-4 h-4 text-blue-400" />
                            Yearly Website Continuation & Hosting Fees
                          </div>
                          <span className="text-[10px] font-mono text-blue-300 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                            End of PDF
                          </span>
                        </div>
                        <p className="text-[11px] text-on-surface-variant">
                          Clarifies that website development cost is a one-time payment while hosting is charged yearly to keep the website running.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2 space-y-1">
                            <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Hosting Plan Title</label>
                            <input
                              type="text"
                              value={quoteYearlyHostingLabel}
                              onChange={(e) => setQuoteYearlyHostingLabel(e.target.value)}
                              className="w-full bg-[#050811] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Yearly Fee ({quoteCurrency === 'INR' ? '₹' : '$'})</label>
                            <input
                              type="number"
                              min={0}
                              value={quoteYearlyHostingFee}
                              onChange={(e) => setQuoteYearlyHostingFee(parseInt(e.target.value) || 0)}
                              className="w-full bg-[#050811] border border-white/10 rounded-xl px-3 py-2 text-xs text-emerald-400 font-mono font-bold"
                            />
                          </div>
                        </div>
                        <textarea
                          rows={2}
                          value={quoteYearlyHostingNotes}
                          onChange={(e) => setQuoteYearlyHostingNotes(e.target.value)}
                          className="w-full bg-[#050811] border border-white/10 rounded-xl px-3 py-2 text-xs text-white resize-none"
                        />
                      </div>

                      <div className="flex gap-3 pt-2">
                        <button
                          type="button"
                          onClick={resetQuotationForm}
                          className="flex-1 bg-white/5 border border-white/10 text-white font-bold py-3 rounded-xl text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="flex-1 bg-primary text-background font-bold py-3 rounded-xl text-xs hover:brightness-110 cursor-pointer shadow-lg shadow-primary/20"
                        >
                          {editingQuoteId ? 'Update Quotation' : 'Save Quotation'}
                        </button>
                      </div>
                    </div>

                    {/* Right Live Preview */}
                    <div className="lg:col-span-5 bg-white text-slate-800 rounded-3xl p-6 space-y-3.5 shadow-2xl relative overflow-hidden lg:sticky lg:top-28 border border-slate-200">
                      <div className="pointer-events-none absolute top-0 right-0 w-24 h-16 overflow-hidden">
                        <div className="absolute -top-6 -right-8 w-28 h-12 bg-blue-100/90 rotate-[32deg]"></div>
                        <div className="absolute -top-8 -right-8 w-24 h-10 bg-[#0b2545] rotate-[32deg]"></div>
                      </div>
                      <div className="relative z-10 flex items-center justify-between text-[8px] font-mono font-bold text-blue-700 uppercase">
                        <span className="inline-flex items-center gap-1">
                          <Sparkle className="w-2.5 h-2.5" /> Live PDF Preview
                        </span>
                      </div>
                      <div className="relative z-10 flex justify-between items-center border-b-2 border-[#0b2545] pb-2.5 gap-3">
                        <img
                          src="/assets/aistudio/webdot_539e8d2d.png"
                          alt="WEBDot Agency Logo"
                          className="h-8 w-auto object-contain select-none pointer-events-none"
                        />
                        <div className="text-right text-[7.5px] text-slate-500 shrink-0">
                          <div className="font-bold text-[#0b2545]">hello@webdot.agency</div>
                          <div>Valid Until: {quoteValidUntil}</div>
                        </div>
                      </div>
                      <div className="relative z-10 flex items-baseline justify-between gap-2">
                        <div>
                          <div className="text-xs font-black tracking-tight">
                            <span className="text-[#0b2545]">PROJECT </span>
                            <span className="text-[#124ea3]">QUOTATION</span>
                          </div>
                          <div className="w-7 h-0.5 bg-[#124ea3] mt-0.5"></div>
                        </div>
                        <div className="text-[7.5px] text-slate-500 truncate">By {currentEmployee.name}</div>
                      </div>
                      <div className="relative z-10 flex items-center gap-1.5 text-[9.5px] font-bold">
                        <span className="w-1 h-3 rounded-full bg-[#124ea3] shrink-0"></span>
                        <span className="text-[#0b2545]">Target:</span>
                        <span className="text-[#124ea3] truncate">{quoteProjectName || 'Target Project Name'}</span>
                      </div>
                      <div className="relative z-10 text-[8.5px] text-slate-600">
                        For: <strong className="text-[#0b2545]">{quoteClientName || 'Client'}</strong> ({quoteClientCompany || 'Company'})
                      </div>
                      <div className="relative z-10 rounded-xl border border-slate-200 overflow-hidden">
                        <div className="bg-[#0b2545] text-white text-[7.5px] font-bold px-2.5 py-1.5 flex justify-between">
                          <span>SCOPE (ONE-TIME DEV)</span>
                          <span>COST ({quoteCurrency})</span>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {quoteItems.map((item, i) => (
                            <div key={i} className="flex justify-between text-[8.5px] px-2.5 py-1.5 gap-2">
                              <span className="line-clamp-1">{item.description}</span>
                              <span className="font-mono tabular-nums font-semibold text-[#0b2545] shrink-0">{formatUiCurrency(item.amount, quoteCurrency)}</span>
                            </div>
                          ))}
                        </div>
                        {clampedQuoteDiscount > 0 && (
                          <div className="divide-y divide-slate-100 border-t border-slate-200 text-[8.5px]">
                            <div className="flex justify-between px-2.5 py-1.5 bg-slate-50 text-slate-600 font-semibold">
                              <span>Subtotal (One-Time Scope)</span>
                              <span className="font-mono tabular-nums text-[#0b2545]">{formatUiCurrency(totalQuoteAmount, quoteCurrency)}</span>
                            </div>
                            <div className="flex justify-between px-2.5 py-1.5 bg-emerald-50 text-emerald-700 font-bold">
                              <span>Discount Allowed</span>
                              <span className="font-mono tabular-nums">-{formatUiCurrency(clampedQuoteDiscount, quoteCurrency)}</span>
                            </div>
                          </div>
                        )}
                        <div className="bg-[#e8f1fd] border-t border-blue-200 px-2.5 py-2 flex justify-between items-center gap-2">
                          <div>
                            <div className="text-[8px] font-black text-[#0b2545]">TOTAL ONE-TIME DEVELOPMENT</div>
                            <div className="text-[6.8px] text-slate-600 italic">
                              {clampedQuoteDiscount > 0 ? 'Net one-time payment after discount' : 'One-time payment for build & launch'}
                            </div>
                          </div>
                          <div className="text-[11px] font-mono tabular-nums font-extrabold text-[#124ea3] shrink-0">{formatUiCurrency(finalQuoteTotal, quoteCurrency)}</div>
                        </div>
                      </div>

                      <div className="relative z-10 bg-[#f0f7ff] border border-blue-300 rounded-xl p-2.5 space-y-1">
                        <div className="text-[7.5px] font-black text-[#0b2545] uppercase">
                          Yearly Website Continuation &amp; Hosting Fees
                        </div>
                        <p className="text-[7px] text-slate-600 leading-normal">{quoteYearlyHostingNotes}</p>
                        <div className="flex justify-between items-center pt-1 border-t border-blue-200/70 gap-2">
                          <span className="text-[7.5px] font-bold text-slate-800 truncate">{quoteYearlyHostingLabel}</span>
                          <span className="text-[9px] font-mono tabular-nums font-extrabold text-[#124ea3] shrink-0">
                            {formatUiCurrency(quoteYearlyHostingFee || 0, quoteCurrency)} / Year
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await generateQuotationPDF({
                              id: editingQuoteId || 'QT-DRAFT',
                              clientName: quoteClientName || 'Client',
                              clientCompany: quoteClientCompany || 'Independent',
                              clientEmail: quoteClientEmail,
                              projectName: quoteProjectName || 'Website Project',
                              date: quoteDate,
                              validUntil: quoteValidUntil,
                              currency: quoteCurrency,
                              items: quoteItems,
                              paymentMilestones: quoteMilestones.map(m => ({
                                ...m,
                                amount: Math.round((finalQuoteTotal * (Number(m.percentage) || 0)) / 100)
                              })),
                              terms: quoteTerms,
                              subtotalAmount: totalQuoteAmount,
                              discount: clampedQuoteDiscount,
                              totalAmount: finalQuoteTotal,
                              yearlyHostingFee: Number(quoteYearlyHostingFee) || 0,
                              yearlyHostingLabel: quoteYearlyHostingLabel,
                              yearlyHostingNotes: quoteYearlyHostingNotes,
                              notes: quoteNotes,
                              status: quoteStatus,
                              createdByEmployeeId: currentEmployee.id,
                              createdByEmployeeName: currentEmployee.name,
                              createdByEmployeeCode: currentEmployee.employeeCode
                            });
                          } catch (pdfErr) {
                            console.error('Failed to generate draft PDF:', pdfErr);
                            setQuoteErrorMsg('Could not generate Quotation PDF. Please try again.');
                          }
                        }}
                        className="w-full bg-slate-900 hover:bg-blue-600 text-white font-bold py-2.5 rounded-xl text-[10px] flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download Quotation PDF</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* TAB CONTENT 2: CREATE NEW DEAL WIZARD */}
            {activeTab === 'create_deal' && (
              <div className="glass-card p-6 sm:p-8 rounded-3xl border border-white/10 bg-[#090c17]/80 space-y-6">
                
                <div className="border-b border-white/5 pb-4 space-y-1">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-2xs font-mono font-bold uppercase">
                    <PlusCircle className="w-3.5 h-3.5" /> Client Deal Registration
                  </div>
                  <h2 className="text-xl font-display font-bold text-white">Create New Client Deal</h2>
                  <p className="text-xs text-on-surface-variant">
                    Create a client deal, share the approval link with your client, and once the client approves it moves automatically to the Command Center.
                  </p>
                </div>

                {dealErrorMsg && (
                  <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <span>{dealErrorMsg}</span>
                  </div>
                )}

                {dealSuccessMsg && (
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-3 animate-fadeIn">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span className="font-semibold">{dealSuccessMsg}</span>
                  </div>
                )}

                {createdDealShareInfo && (
                  <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-500/15 via-[#08101c] to-cyan-500/10 border border-emerald-500/40 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-mono font-bold text-emerald-400 uppercase flex items-center gap-1.5">
                          <Share2 className="w-4 h-4" />
                          Share Client Approval Link ({createdDealShareInfo.deal.srNumber})
                        </div>
                        <p className="text-xs text-on-surface-variant mt-1">
                          Send this link to <strong className="text-white">{createdDealShareInfo.deal.clientName}</strong>. As soon as they confirm and approve, this deal will enter the Admin Command Center.
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-mono font-bold uppercase shrink-0">
                        Pending Client Approval
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        readOnly
                        value={createdDealShareInfo.url}
                        className="flex-1 bg-[#050811] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs font-mono text-cyan-300 select-all"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopyApprovalLink(createdDealShareInfo.deal)}
                        className="px-4 py-2.5 rounded-xl bg-primary text-background font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                      >
                        {copiedDealId === createdDealShareInfo.deal.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        <span>{copiedDealId === createdDealShareInfo.deal.id ? 'Copied!' : 'Copy Link'}</span>
                      </button>
                      <a
                        href={getWhatsAppShareUrl(createdDealShareInfo.deal)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2.5 rounded-xl bg-emerald-500 text-black font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 hover:brightness-110"
                      >
                        <Send className="w-4 h-4" />
                        <span>Share via WhatsApp</span>
                      </a>
                      <a
                        href={createdDealShareInfo.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2.5 rounded-xl bg-white/10 border border-white/15 text-white font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 hover:bg-white/15"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>Preview</span>
                      </a>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setActiveTab('my_deals')}
                        className="text-xs font-mono text-primary hover:underline cursor-pointer"
                      >
                        View Deal in My Deals →
                      </button>
                    </div>
                  </div>
                )}

                {myQuotations.length > 0 && (
                  <div className="p-4 rounded-2xl bg-cyan-500/5 border border-cyan-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono font-bold text-cyan-300 uppercase">Link Generated Quotation (Optional)</div>
                      <div className="text-[11px] text-on-surface-variant">Auto-fill client details, development total & yearly hosting fee from a saved quotation.</div>
                    </div>
                    <select
                      value={selectedQuotationId}
                      onChange={(e) => {
                        const qId = e.target.value;
                        setSelectedQuotationId(qId);
                        const found = myQuotations.find(q => q.id === qId);
                        if (found) handleUseQuotationForDeal(found);
                      }}
                      className="bg-[#050811] border border-cyan-500/30 rounded-xl px-3.5 py-2 text-xs text-white min-w-[240px]"
                    >
                      <option value="">-- Select Quotation --</option>
                      {myQuotations.map(q => (
                        <option key={q.id} value={q.id}>
                          {q.id} • {q.clientName} ({formatUiCurrency(q.totalAmount, q.currency || 'INR')})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <form onSubmit={handleSubmitDeal} className="space-y-8">
                  
                  {/* SECTION A: CLIENT DETAILS */}
                  <div className="space-y-4">
                    <div className="text-xs font-mono font-bold text-primary uppercase tracking-wider flex items-center gap-1.5 border-b border-white/5 pb-2">
                      <User className="w-4 h-4" />
                      1. Client Details
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold flex items-center justify-between">
                          <span>SR Number (Mandatory) *</span>
                          <span className="text-[9px] text-primary">Required</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={srNumber}
                          onChange={(e) => setSrNumber(e.target.value)}
                          placeholder="SR-1092"
                          className="w-full bg-[#050811] border border-primary/30 rounded-xl px-4 py-2.5 text-xs text-white focus:border-primary focus:outline-none font-mono font-bold"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Client Name *</label>
                        <input
                          type="text"
                          required
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          placeholder="E.g. Dr. Rajesh Mehta"
                          className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Company Name *</label>
                        <input
                          type="text"
                          required
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="E.g. Apex Health Speciality Clinics"
                          className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Business Type</label>
                        <input
                          type="text"
                          value={businessType}
                          onChange={(e) => setBusinessType(e.target.value)}
                          placeholder="E.g. Healthcare / Hospital"
                          className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Phone Number *</label>
                        <input
                          type="text"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 9876543210"
                          className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">WhatsApp Number</label>
                        <input
                          type="text"
                          value={whatsapp}
                          onChange={(e) => setWhatsapp(e.target.value)}
                          placeholder="+91 9876543210"
                          className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Client Email</label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="client@apexhealth.com"
                          className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Address & City</label>
                        <input
                          type="text"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Bandram West, Mumbai, MH"
                          className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Country</label>
                        <input
                          type="text"
                          value={country}
                          onChange={(e) => setCountry(e.target.value)}
                          placeholder="India / UAE / USA"
                          className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* SECTION B: PROJECT DETAILS & SERVICE TYPE */}
                  <div className="space-y-4">
                    <div className="text-xs font-mono font-bold text-primary uppercase tracking-wider flex items-center gap-1.5 border-b border-white/5 pb-2">
                      <Briefcase className="w-4 h-4" />
                      2. Project Details
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Project Category / Type *</label>
                        <select
                          value={projectType}
                          onChange={(e) => setProjectType(e.target.value as ProjectServiceType)}
                          className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none font-semibold"
                        >
                          <option value="Business Website">Business Website</option>
                          <option value="E-Commerce">E-Commerce</option>
                          <option value="Healthcare">Healthcare</option>
                          <option value="Hotel">Hotel</option>
                          <option value="Restaurant">Restaurant</option>
                          <option value="Portfolio">Portfolio</option>
                          <option value="AI Automation">AI Automation</option>
                          <option value="AI Chatbot">AI Chatbot</option>
                          <option value="Voice Agent">Voice Agent</option>
                          <option value="CRM">CRM</option>
                          <option value="Custom">Custom Web Platform</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Existing Website URL (Optional)</label>
                        <input
                          type="text"
                          value={website}
                          onChange={(e) => setWebsite(e.target.value)}
                          placeholder="https://apexhealth.com"
                          className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* SECTION C: PRICING & PAYMENT */}
                  <div className="space-y-4">
                    <div className="text-xs font-mono font-bold text-primary uppercase tracking-wider flex items-center gap-1.5 border-b border-white/5 pb-2">
                      <DollarSign className="w-4 h-4" />
                      3. Pricing & 40% Advance Payment
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Total Project Value (₹) *</label>
                        <input
                          type="number"
                          required
                          min={0}
                          value={totalProjectValue}
                          onChange={(e) => setTotalProjectValue(e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder="E.g. 75000"
                          className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white font-mono font-bold focus:border-primary focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Discount Allowed (₹)</label>
                        <input
                          type="number"
                          min={0}
                          value={discount}
                          onChange={(e) => setDiscount(e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder="E.g. 5000"
                          className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white font-mono font-bold focus:border-primary focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Final Deal Amount (₹)</label>
                        <div className="w-full bg-[#0a0f22] border border-primary/30 rounded-xl px-4 py-2.5 text-xs text-emerald-400 font-mono font-black">
                          ₹{Math.max(0, Number(totalProjectValue || 0) - Number(discount || 0)).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-blue-500/5 border border-blue-500/20 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                      <div>
                        <div className="text-xs font-mono font-bold text-blue-300 flex items-center gap-1.5">
                          <Server className="w-3.5 h-3.5 text-blue-400" />
                          Yearly Website Continuation & Hosting Fee (₹ / Year)
                        </div>
                        <div className="text-[10px] text-on-surface-variant mt-0.5">
                          Website development is a one-time fee; hosting charges apply annually to keep the website live.
                        </div>
                      </div>
                      <input
                        type="number"
                        min={0}
                        value={yearlyHostingFee}
                        onChange={(e) => setYearlyHostingFee(e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="E.g. 4999"
                        className="w-full bg-[#050811] border border-blue-500/30 rounded-xl px-4 py-2.5 text-xs text-blue-300 font-mono font-bold focus:border-primary focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-primary/5 border border-primary/20">
                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-primary uppercase font-bold">40% Advance Received (₹) *</label>
                        <input
                          type="number"
                          required
                          min={0}
                          value={advanceReceived}
                          onChange={(e) => setAdvanceReceived(e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder="E.g. 30000"
                          className="w-full bg-[#050811] border border-primary/40 rounded-xl px-4 py-2.5 text-xs text-emerald-400 font-mono font-black focus:border-primary focus:outline-none"
                        />
                        <div className="text-[10px] text-on-surface-variant font-mono">Min 40% = ₹{Math.round(Math.max(0, Number(totalProjectValue || 0) - Number(discount || 0)) * 0.4).toLocaleString()}</div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-primary uppercase font-bold">Payment Method</label>
                        <select
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value as any)}
                          className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:border-primary focus:outline-none"
                        >
                          <option value="UPI">UPI Transfer</option>
                          <option value="Bank Transfer">Bank NEFT / IMPS</option>
                          <option value="Stripe">Stripe / Credit Card</option>
                          <option value="Cash">Cash Handover</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-2xs font-mono text-primary uppercase font-bold">Transaction ID / UTR *</label>
                        <input
                          type="text"
                          required
                          value={transactionId}
                          onChange={(e) => setTransactionId(e.target.value)}
                          placeholder="E.g. UTR4091823901"
                          className="w-full bg-[#050811] border border-primary/40 rounded-xl px-4 py-2.5 text-xs text-white font-mono font-bold focus:border-primary focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* PAYMENT SCREENSHOT PROOF SELECTION */}
                    <div className="space-y-2">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5 text-primary" />
                        Payment Proof Screenshot Upload *
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="border-2 border-dashed border-white/10 rounded-2xl p-4 text-center hover:border-primary/50 transition-all bg-[#050811]">
                          <Image className="w-8 h-8 text-primary mx-auto mb-2" />
                          <div className="text-xs font-semibold text-white">Upload Payment Receipt / Screenshot</div>
                          <p className="text-[10px] text-on-surface-variant mt-0.5">Drag & drop image file or select preset verification proof</p>
                          
                          <div className="flex flex-wrap justify-center gap-2 mt-3">
                            <label className="text-[10px] font-mono px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30 transition-all cursor-pointer">
                              Upload Receipt Image
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleUploadPaymentProofFile}
                                className="hidden"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => handleSelectSampleProof("https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&auto=format&fit=crop&q=80")}
                              className="text-[10px] font-mono px-3 py-1 rounded-lg bg-primary/20 text-primary border border-primary/30 hover:bg-primary/30 transition-all cursor-pointer"
                            >
                              Use Standard Receipt Proof
                            </button>
                          </div>
                        </div>

                        {paymentScreenshot && (
                          <div className="p-3 rounded-2xl bg-[#050811] border border-emerald-500/30 flex items-center gap-3">
                            <img src={paymentScreenshot} alt="Payment Proof" className="w-16 h-16 object-cover rounded-xl border border-white/10" />
                            <div>
                              <div className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Proof Attached
                              </div>
                              <div className="text-[10px] font-mono text-on-surface-variant mt-0.5">
                                Verified UTR: {transactionId || 'Pending Input'}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                  </div>

                  {/* SUBMIT BUTTON */}
                  <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="text-[11px] text-on-surface-variant font-mono">
                      Next Step: Deal will be set to <strong className="text-amber-300">Pending Client Approval</strong> and move to Command Center once the client approves the link.
                    </div>
                    <button
                      type="submit"
                      disabled={isSubmittingDeal}
                      className="bg-primary text-background font-bold text-xs px-8 py-4 rounded-xl hover:brightness-110 transition-all cursor-pointer shadow-lg shadow-primary/20 flex items-center gap-2 shrink-0"
                    >
                      {isSubmittingDeal ? (
                        <span>Creating Deal & Link...</span>
                      ) : (
                        <>
                          <Share2 className="w-4 h-4" />
                          <span>Create Deal & Get Client Approval Link</span>
                        </>
                      )}
                    </button>
                  </div>

                </form>

              </div>
            )}

            {/* TAB CONTENT 3: MY DEALS TABLE */}
            {activeTab === 'my_deals' && (
              <div className="space-y-6">
                
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    <div className="relative w-full sm:w-72">
                      <Search className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-3" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Search SR Number, Client, Company..."
                        className="w-full bg-[#090c17] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-xs text-on-surface focus:border-primary"
                      />
                    </div>

                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="bg-[#090c17] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-on-surface focus:border-primary"
                    >
                      <option value="all">All Statuses</option>
                      <option value="pending client">Pending Client Approval</option>
                      <option value="waiting">Waiting Admin Approval</option>
                      <option value="approved">Approved</option>
                      <option value="declined">Declined by Client</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>

                  <div className="text-xs font-mono text-on-surface-variant">
                    Showing <strong>{filteredDeals.length}</strong> deals
                  </div>
                </div>

                <div className="glass-card rounded-2xl border border-white/10 overflow-hidden bg-[#090c17]/80">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/5 bg-white/[0.02] text-[10px] font-mono text-on-surface-variant font-bold uppercase tracking-wider">
                          <th className="p-4 pl-6">SR Number</th>
                          <th className="p-4">Client & Company</th>
                          <th className="p-4">Project Type</th>
                          <th className="p-4">Deal Value & Hosting</th>
                          <th className="p-4">40% Advance</th>
                          <th className="p-4">UTR / Txn ID</th>
                          <th className="p-4">Client Approval Link</th>
                          <th className="p-4 text-right pr-6">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-xs">
                        {filteredDeals.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="p-12 text-center text-on-surface-variant font-mono text-xs">
                              <FileText className="w-8 h-8 text-on-surface-variant/30 mx-auto mb-2" />
                              No sales deals found matching criteria.
                            </td>
                          </tr>
                        ) : (
                          filteredDeals.map((deal) => (
                            <tr key={deal.id} className="hover:bg-white/[0.02] transition-colors">
                              <td className="p-4 pl-6 font-mono text-primary font-bold">
                                <div>{deal.srNumber}</div>
                                {deal.quotationId && (
                                  <div className="text-[9px] text-cyan-400 font-normal">{deal.quotationId}</div>
                                )}
                              </td>
                              <td className="p-4">
                                <div className="font-semibold text-white">{deal.companyName}</div>
                                <div className="text-[10px] text-on-surface-variant font-mono">{deal.clientName} • {deal.phone}</div>
                              </td>
                              <td className="p-4 font-medium text-on-surface">{deal.projectType}</td>
                              <td className="p-4 font-mono">
                                <div className="font-bold text-white">₹{(deal.finalAmount ?? 0).toLocaleString()}</div>
                                {deal.yearlyHostingFee !== undefined && (
                                  <div className="text-[10px] text-blue-300">+₹{Number(deal.yearlyHostingFee).toLocaleString()}/yr hosting</div>
                                )}
                              </td>
                              <td className="p-4 font-mono font-bold text-emerald-400">₹{(deal.advanceReceived ?? 0).toLocaleString()}</td>
                              <td className="p-4 font-mono text-on-surface-variant text-[11px]">{deal.transactionId}</td>
                              <td className="p-4">
                                {deal.status === 'Pending Client Approval' ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleCopyApprovalLink(deal)}
                                      className="px-2.5 py-1 rounded-lg bg-primary/15 border border-primary/30 text-primary hover:bg-primary/25 text-[10px] font-mono font-bold flex items-center gap-1 cursor-pointer"
                                    >
                                      {copiedDealId === deal.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                      {copiedDealId === deal.id ? 'Copied' : 'Copy Link'}
                                    </button>
                                    <a
                                      href={getWhatsAppShareUrl(deal)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 text-[10px] font-mono font-bold"
                                      title="Share via WhatsApp"
                                    >
                                      WA
                                    </a>
                                    <a
                                      href={getApprovalUrl(deal)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-white hover:bg-white/10"
                                      title="Open Client Approval View"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  </div>
                                ) : deal.clientApproved ? (
                                  <span className="text-[10px] font-mono text-emerald-400 font-bold flex items-center gap-1">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Client Approved
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-mono text-on-surface-variant">—</span>
                                )}
                              </td>
                              <td className="p-4 text-right pr-6">
                                <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase inline-block ${
                                  deal.status === 'Approved'
                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                    : deal.status === 'Rejected' || deal.status === 'Client Declined'
                                    ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                    : deal.status === 'Pending Client Approval'
                                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                }`}>
                                  {deal.status}
                                </span>
                                {deal.status === 'Waiting For Admin Approval' && deal.clientApproved && (
                                  <div className="text-[9px] text-emerald-400 font-mono mt-1">In Command Center</div>
                                )}
                                {deal.clientDeclineReason && (
                                  <div className="text-[9px] text-red-400 font-mono mt-1 max-w-[160px] ml-auto truncate" title={deal.clientDeclineReason}>
                                    {deal.clientDeclineReason}
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            )}

            {/* TAB CONTENT 4: PROJECT TRACKER WITH REALTIME PHASES */}
            {activeTab === 'project_tracker' && (
              <div className="space-y-6">
                
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-xl font-display font-bold text-white">Project Lifecycle Tracker</h2>
                    <p className="text-xs text-on-surface-variant">Realtime progress across UI/UX, Development, Launch, and Final Commissioning.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {myProjects.map((proj) => (
                    <div key={proj.id} className="glass-card p-6 rounded-3xl border border-white/10 bg-[#090c17]/80 space-y-4">
                      
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="text-2xs font-mono text-primary font-bold">PROJECT ID: {proj.id}</div>
                          <h3 className="text-base font-display font-extrabold text-white mt-0.5">{proj.clientName}</h3>
                          <p className="text-xs text-on-surface-variant">{proj.companyName} • {proj.projectType}</p>
                        </div>
                        <span className="px-3 py-1 rounded-full text-2xs font-mono font-bold uppercase bg-primary/20 text-primary border border-primary/30">
                          {proj.phase}
                        </span>
                      </div>

                      {/* Phase Step Pipeline Indicator */}
                      <div className="grid grid-cols-5 gap-1.5 pt-2">
                        {['Waiting', 'UI/UX Phase', 'Development Phase', 'Launch Phase', 'Completed'].map((ph, idx) => {
                          const phases = ['Waiting', 'UI/UX Phase', 'Development Phase', 'Launch Phase', 'Completed'];
                          const currentIdx = phases.indexOf(proj.phase);
                          const isPastOrCurrent = idx <= currentIdx;

                          return (
                            <div key={ph} className="space-y-1 text-center">
                              <div className={`h-1.5 rounded-full ${isPastOrCurrent ? 'bg-primary' : 'bg-white/10'}`}></div>
                              <div className={`text-[9px] font-mono leading-tight ${isPastOrCurrent ? 'text-primary font-bold' : 'text-on-surface-variant/50'}`}>
                                {ph.replace(' Phase', '')}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Stats & Commission Grid */}
                      <div className="grid grid-cols-3 gap-2 p-3 rounded-2xl bg-white/[0.02] border border-white/5 text-center text-xs font-mono">
                        <div>
                          <div className="text-[9px] text-on-surface-variant uppercase">Project Value</div>
                          <div className="font-bold text-white mt-0.5">₹{(proj.projectValue ?? 0).toLocaleString()}</div>
                        </div>
                        <div>
                          <div className="text-[9px] text-on-surface-variant uppercase">Delivery Target</div>
                          <div className="font-bold text-amber-400 mt-0.5">{proj.expectedDeliveryDays} Days</div>
                        </div>
                        <div>
                          <div className="text-[9px] text-on-surface-variant uppercase">Your 10% Commission</div>
                          <div className="font-bold text-emerald-400 mt-0.5">₹{(proj.commissionAmount ?? 0).toLocaleString()}</div>
                          <div className={`text-[9px] font-bold mt-0.5 ${
                            proj.commissionStatus === 'Approved' || proj.commissionStatus === 'Paid'
                              ? 'text-emerald-400'
                              : 'text-amber-400'
                          }`}>
                            {proj.commissionStatus === 'Approved' || proj.commissionStatus === 'Paid'
                              ? 'Approved & Credited'
                              : proj.commissionStatus}
                          </div>
                        </div>
                      </div>

                    </div>
                  ))}
                </div>

              </div>
            )}

            {/* TAB CONTENT 5: WALLET & COMMISSIONS */}
            {activeTab === 'wallet' && (
              <div className="space-y-6">
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="glass-card p-6 rounded-3xl border border-primary/30 bg-[#090c17]/80 space-y-2">
                    <div className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Wallet Balance</div>
                    <div className="text-3xl font-display font-black text-primary">₹{(currentEmployee?.walletBalance ?? 0).toLocaleString()}</div>
                    <div className="text-[10px] text-on-surface-variant font-mono">Ready for withdrawal to {currentEmployee?.upiId}</div>
                  </div>

                  <div className="glass-card p-6 rounded-3xl border border-white/10 bg-[#090c17]/80 space-y-2">
                    <div className="text-2xs font-mono text-on-surface-variant uppercase font-bold">This Month Earnings</div>
                    <div className="text-3xl font-display font-black text-emerald-400">₹{(currentEmployee?.thisMonthEarnings ?? 0).toLocaleString()}</div>
                    <div className="text-[10px] text-emerald-400/80 font-mono">10% Commissions cleared</div>
                  </div>

                  <div className="glass-card p-6 rounded-3xl border border-white/10 bg-[#090c17]/80 space-y-2">
                    <div className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Lifetime Earnings</div>
                    <div className="text-3xl font-display font-black text-secondary">₹{(currentEmployee?.lifetimeEarnings ?? 0).toLocaleString()}</div>
                    <div className="text-[10px] text-on-surface-variant font-mono">Total payouts received</div>
                  </div>
                </div>

                <div className="glass-card p-6 rounded-3xl border border-white/10 bg-[#090c17]/80 space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="text-sm font-display font-bold text-white flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-primary" />
                      Withdrawal Payout Requests
                    </h3>
                    <button
                      onClick={() => setShowWithdrawModal(true)}
                      className="bg-primary text-background font-bold text-xs px-4 py-2 rounded-xl hover:brightness-110 transition-all cursor-pointer shadow-lg shadow-primary/20 flex items-center gap-1.5"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      Request Withdrawal
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/5 font-mono text-[10px] text-on-surface-variant font-bold uppercase">
                          <th className="py-3 px-4">Request ID</th>
                          <th className="py-3 px-4">Amount</th>
                          <th className="py-3 px-4">Method</th>
                          <th className="py-3 px-4">Destination</th>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {withdrawals.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-on-surface-variant font-mono">
                              No withdrawal requests submitted yet.
                            </td>
                          </tr>
                        ) : (
                          withdrawals.map((w) => (
                            <tr key={w.id}>
                              <td className="py-3 px-4 font-mono text-primary font-bold">{w.id}</td>
                              <td className="py-3 px-4 font-mono font-bold text-emerald-400">₹{(w.amount ?? 0).toLocaleString()}</td>
                              <td className="py-3 px-4">{w.paymentMethod}</td>
                              <td className="py-3 px-4 font-mono text-on-surface-variant">{w.upiId || w.bankDetails}</td>
                              <td className="py-3 px-4 font-mono text-on-surface-variant">{new Date(w.requestedAt).toLocaleDateString()}</td>
                              <td className="py-3 px-4 text-right">
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                                  {w.status}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            )}

            {/* TAB CONTENT 6: LEADERBOARD */}
            {activeTab === 'leaderboard' && (
              <div className="glass-card p-6 sm:p-8 rounded-3xl border border-white/10 bg-[#090c17]/80 space-y-6">
                <div className="border-b border-white/5 pb-4 space-y-1">
                  <h2 className="text-xl font-display font-bold text-white flex items-center gap-2">
                    <Award className="w-5 h-5 text-amber-400" />
                    Top Agency Sales Performers
                  </h2>
                  <p className="text-xs text-on-surface-variant">July 2026 Monthly Sales Leaderboard & Revenue Rankings.</p>
                </div>

                <div className="space-y-3">
                  {[
                    { rank: '🥇', name: 'Rahul Sharma', code: 'WD-EMP-101', revenue: 850000, deals: 11 },
                    { rank: '🥈', name: 'Aman Patel', code: 'WD-EMP-104', revenue: 620000, deals: 8 },
                    { rank: '🥉', name: 'Priya Verma', code: 'WD-EMP-108', revenue: 580000, deals: 7 },
                    { rank: '#4', name: currentEmployee.name, code: currentEmployee.employeeCode, revenue: 320000, deals: myDeals.length }
                  ].map((leader, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <span className="text-xl font-bold font-mono w-8 text-center">{leader.rank}</span>
                        <div>
                          <div className="font-bold text-sm text-white">{leader.name}</div>
                          <div className="text-[10px] font-mono text-on-surface-variant">{leader.code} • {leader.deals} Deals Closed</div>
                        </div>
                      </div>
                      <div className="text-right font-mono">
                        <div className="text-sm font-black text-emerald-400">₹{(leader.revenue ?? 0).toLocaleString()}</div>
                        <div className="text-[10px] text-on-surface-variant">Revenue Generated</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB CONTENT 7: DOCUMENT CENTER */}
            {activeTab === 'docs' && (
              <div className="glass-card p-6 sm:p-8 rounded-3xl border border-white/10 bg-[#090c17]/80 space-y-6">
                <div className="border-b border-white/5 pb-4">
                  <h2 className="text-xl font-display font-bold text-white">Agency Document Center</h2>
                  <p className="text-xs text-on-surface-variant">Download templates for Quotations, Client Invoices, MSA Agreements, and Completion Certificates.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[
                    { title: 'Standard Client Agreement (MSA)', desc: 'Legal terms, IP transfer & milestone clauses.' },
                    { title: 'Project Quotation Template', desc: 'Commercial scope breakdown & payment schedule.' },
                    { title: 'Client Tax Invoice Form', desc: 'Official invoice receipt with GST/PAN details.' },
                    { title: 'Requirement Gathering Sheet', desc: 'Client onboarding & tech stack checklist.' },
                    { title: 'Project Completion Certificate', desc: 'Final sign-off and delivery handover template.' }
                  ].map((docItem, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
                      <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                        <FileCheck className="w-4 h-4" />
                      </div>
                      <div className="font-bold text-xs text-white">{docItem.title}</div>
                      <p className="text-[10px] text-on-surface-variant">{docItem.desc}</p>
                      <button className="text-[10px] font-mono text-primary hover:underline flex items-center gap-1 pt-1 cursor-pointer">
                        <Download className="w-3 h-3" /> Download PDF
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB CONTENT 8: PROFILE & TARGETS */}
            {activeTab === 'profile' && (
              <div className="glass-card p-6 sm:p-8 rounded-3xl border border-white/10 bg-[#090c17]/80 space-y-6">
                <div className="border-b border-white/5 pb-4">
                  <h2 className="text-xl font-display font-bold text-white">Employee Profile & Settlement Details</h2>
                  <p className="text-xs text-on-surface-variant">Update your UPI ID and Bank account for direct commission settlements.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs font-mono">
                  <div className="space-y-2 p-4 rounded-2xl bg-white/[0.02] border border-white/5">
                    <div className="text-primary font-bold uppercase">Employee Record</div>
                    <div>Name: <span className="text-white font-bold">{currentEmployee.name}</span></div>
                    <div>Code: <span className="text-white">{currentEmployee.employeeCode}</span></div>
                    <div>Role: <span className="text-white">{currentEmployee.role.toUpperCase()}</span></div>
                    <div>Joining Date: <span className="text-white">{currentEmployee.joiningDate}</span></div>
                  </div>

                  <div className="space-y-2 p-4 rounded-2xl bg-primary/5 border border-primary/20">
                    <div className="text-primary font-bold uppercase">Payment Settlement Details</div>
                    <div>Registered UPI: <span className="text-emerald-400 font-bold">{currentEmployee.upiId}</span></div>
                    <div>Bank Details: <span className="text-white">{currentEmployee.bankDetails}</span></div>
                    <div>Commission Rate: <span className="text-primary font-bold">10% Standard</span></div>
                  </div>
                </div>
              </div>
            )}

          </div>
        )}

      </div>

      {/* WITHDRAWAL MODAL */}
      {showWithdrawModal && currentEmployee && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#090c17] border border-white/10 rounded-3xl p-6 sm:p-8 max-w-md w-full space-y-4">
            
            <div className="flex justify-between items-center border-b border-white/5 pb-3">
              <h3 className="text-lg font-display font-bold text-white flex items-center gap-2">
                <Send className="w-5 h-5 text-primary" />
                Request Wallet Withdrawal
              </h3>
              <button onClick={() => setShowWithdrawModal(false)} className="text-on-surface-variant hover:text-white cursor-pointer">✕</button>
            </div>

            {withdrawMsg && (
              <div className="p-3 rounded-xl bg-primary/10 border border-primary/20 text-primary text-xs font-mono">
                {withdrawMsg}
              </div>
            )}

            <form onSubmit={handleSubmitWithdrawal} className="space-y-4">
              <div className="space-y-1">
                <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Available Wallet Balance</label>
                <div className="text-lg font-display font-black text-emerald-400 font-mono">₹{(currentEmployee?.walletBalance ?? 0).toLocaleString()}</div>
              </div>

              <div className="space-y-1">
                <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Withdrawal Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={currentEmployee.walletBalance}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="E.g. 10000"
                  className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white font-mono font-bold focus:border-primary"
                />
              </div>

              <div className="space-y-1">
                <label className="text-2xs font-mono text-on-surface-variant uppercase font-bold">Settlement UPI ID</label>
                <input
                  type="text"
                  required
                  value={withdrawUpi}
                  onChange={(e) => setWithdrawUpi(e.target.value)}
                  className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmittingWithdraw}
                className="w-full bg-primary text-background font-bold py-3 rounded-xl text-xs hover:brightness-110 transition-all cursor-pointer shadow-lg shadow-primary/20"
              >
                {isSubmittingWithdraw ? 'Submitting Request...' : 'Confirm Withdrawal Request'}
              </button>
            </form>

          </div>
        </div>
      )}

    </div>
  );
}
