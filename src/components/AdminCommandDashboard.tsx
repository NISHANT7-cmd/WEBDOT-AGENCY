import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  PlusCircle, Trash2, CheckCircle, Eye, EyeOff, UserPlus, 
  Settings, TrendingUp, Sparkles, MessageSquare, Briefcase, 
  Layers, RefreshCw, Star, Ban, Mail, Check, Terminal, ExternalLink, ShieldAlert,
  DollarSign, Clock, Globe, Cpu, Wand2, Activity, FileText, Download, Edit3, X, Sparkle, Percent,
  ShieldCheck, CheckCircle2, XCircle, Send, Wallet, Users, Copy, Search, Filter, CreditCard, Shield,
  UserX, UserCheck, Phone, Server, Database
} from 'lucide-react';
import { generateQuotationPDF, formatUiCurrency } from '../utils/quotationPdf';
import { mirrorToSupabase } from '../utils/supabaseMirror';
import { SUPABASE_SCHEMA_SQL } from '../lib/supabaseSchemaSql';
import { 
  Project, 
  Testimonial, 
  Inquiry, 
  StatItem, 
  Quotation, 
  QuotationItem, 
  PaymentMilestone,
  SalesDeal,
  EmployeeProject,
  EmployeeWithdrawal,
  ProjectLifecyclePhase,
  EmployeeProfile,
  EmployeeRole,
  EmployeeNotification
} from '../types';
import { db } from '../lib/firebase';
import { collection, getDocs, getDoc, doc, updateDoc, setDoc, addDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import { resolveProjectImage } from '../utils/imageResolver';

interface AdminCommandDashboardProps {
  projects: Project[];
  testimonials: Testimonial[];
  inquiries: Inquiry[];
  stats: StatItem[];
  systemLogs: string[];
  onAddLog: (message: string) => void;
  onToggleProjectStatus: (id: string) => void;
  onAddProject: (project: Project) => void;
  onDeleteProject: (id: string) => void;
  onApproveProject: (id: string) => void;
  onApproveTestimonial: (id: string) => void;
  onRejectTestimonial: (id: string) => void;
  onDeleteInquiry: (id: string) => void;
  onTriggerMockTraffic: () => void;
  onLockPortal?: () => void;
  categories?: string[];
  onAddCategory?: (category: string) => Promise<void>;
  onDeleteCategory?: (category: string) => Promise<void>;
  quotations?: Quotation[];
  onSaveQuotation?: (quotation: Quotation) => Promise<void>;
  onDeleteQuotation?: (id: string) => Promise<void>;
}

export default function AdminCommandDashboard({
  projects,
  testimonials,
  inquiries,
  stats,
  systemLogs,
  onAddLog,
  onToggleProjectStatus,
  onAddProject,
  onDeleteProject,
  onApproveProject,
  onApproveTestimonial,
  onRejectTestimonial,
  onDeleteInquiry,
  onTriggerMockTraffic,
  onLockPortal,
  categories = [],
  onAddCategory,
  onDeleteCategory,
  quotations = [],
  onSaveQuotation,
  onDeleteQuotation
}: AdminCommandDashboardProps) {
  // Authentication Guard States
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem('webdot_authenticated') === 'true';
  });
  const [passcode, setPasscode] = useState('');
  const [loginError, setLoginError] = useState(false);

  // Terminal Console States
  const [consoleInput, setConsoleInput] = useState('');
  const [terminalHistory, setTerminalHistory] = useState<string[]>([]);
  const terminalBottomRef = React.useRef<HTMLDivElement>(null);

  // States for adding a new project
  const [showAddProjectModal, setShowAddProjectModal] = useState(false);
  const [newProject, setNewProject] = useState({
    name: '',
    client: '',
    description: '',
    industry: categories[0] || 'Luxury Real Estate',
    role: '',
    timeline: '',
    tagsString: '',
    liveUrl: 'https://webdot.agency',
    image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80',
    imageSource: 'screenshot' as 'screenshot' | 'custom',
    status: 'draft' as 'published' | 'draft',
    challenge: '',
    solution: '',
    resultsStr1: '32%', resultsLbl1: 'Fuel efficiency improvement',
    resultsStr2: '2.5s', resultsLbl2: 'Average latency',
    resultsStr3: '50k', resultsLbl3: 'Active requests'
  });

  const [showAdminNewCategoryInput, setShowAdminNewCategoryInput] = useState(false);
  const [adminNewCategoryName, setAdminNewCategoryName] = useState('');
  const [panelNewCategoryName, setPanelNewCategoryName] = useState('');

  React.useEffect(() => {
    if (categories.length > 0 && (!newProject.industry || newProject.industry === 'Luxury Real Estate' && !categories.includes('Luxury Real Estate'))) {
      setNewProject(prev => ({ ...prev, industry: categories[0] }));
    }
  }, [categories]);

  // Table active filter state
  const [projectFilter, setProjectFilter] = useState<'all' | 'published' | 'draft' | 'pending'>('all');

  // Tab controller
  const [activePortalTab, setActivePortalTab] = useState<'operations' | 'quotations' | 'sales_deals' | 'employees'>('operations');

  // Registered Employees Management States
  const [adminEmployees, setAdminEmployees] = useState<EmployeeProfile[]>([]);
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(false);
  const [employeeSearchTerm, setEmployeeSearchTerm] = useState('');
  const [employeeRoleFilter, setEmployeeRoleFilter] = useState<string>('all');
  const [employeeStatusFilter, setEmployeeStatusFilter] = useState<string>('all');
  const [copiedUpiId, setCopiedUpiId] = useState<string | null>(null);

  // Supabase Database Sync States
  const [isSyncingSupabase, setIsSyncingSupabase] = useState(false);
  const [copiedSchemaSql, setCopiedSchemaSql] = useState(false);
  const [supabaseSyncResult, setSupabaseSyncResult] = useState<{
    success?: boolean;
    configured?: boolean;
    needsSchemaSetup?: boolean;
    totalSynced?: number;
    syncedCounts?: Record<string, number>;
    errors?: Record<string, string>;
    error?: string;
  } | null>(null);

  // Modals for Registered Employee Management
  const [showAddEmployeeModal, setShowAddEmployeeModal] = useState(false);
  const [newEmpData, setNewEmpData] = useState({
    name: '',
    email: '',
    phone: '',
    employeeCode: '',
    role: 'sales' as EmployeeRole,
    upiId: '',
    bankDetails: '',
    targetMonthlyRevenue: 500000,
    commissionPercentage: 10,
    initialWallet: 0
  });

  const [showEditEmployeeModal, setShowEditEmployeeModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeProfile | null>(null);

  const [showAdjustWalletModal, setShowAdjustWalletModal] = useState(false);
  const [walletEmployee, setWalletEmployee] = useState<EmployeeProfile | null>(null);
  const [walletAdjustAmount, setWalletAdjustAmount] = useState<number | ''>('');
  const [walletAdjustType, setWalletAdjustType] = useState<'credit' | 'debit'>('credit');
  const [walletAdjustNote, setWalletAdjustNote] = useState('');

  // Default seed employees if database is empty
  const defaultSeedEmployees: EmployeeProfile[] = [
    {
      id: 'emp-101',
      uid: 'emp-101',
      name: 'Aarav Sharma',
      email: 'aarav.sharma@webdot.agency',
      phone: '+91 98765 43210',
      employeeCode: 'WD-EMP-101',
      role: 'sales',
      upiId: 'aarav.sharma@okicici',
      bankDetails: 'HDFC Bank - A/C: 50100982341 - IFSC: HDFC0001234',
      joiningDate: '2025-01-15',
      targetMonthlyRevenue: 500000,
      currentRank: 'Senior Business Associate',
      commissionPercentage: 10,
      walletBalance: 45000,
      thisMonthEarnings: 25000,
      lifetimeEarnings: 180000,
      todayCallsCount: 22,
      interestedClientsCount: 6,
      status: 'active'
    },
    {
      id: 'emp-102',
      uid: 'emp-102',
      name: 'Priya Patel',
      email: 'priya.patel@webdot.agency',
      phone: '+91 98123 45678',
      employeeCode: 'WD-EMP-102',
      role: 'designer',
      upiId: 'priya.patel@ybl',
      bankDetails: 'ICICI Bank - A/C: 001105021234 - IFSC: ICIC0000011',
      joiningDate: '2025-02-01',
      targetMonthlyRevenue: 400000,
      currentRank: 'Lead UI/UX Designer',
      commissionPercentage: 10,
      walletBalance: 32000,
      thisMonthEarnings: 18000,
      lifetimeEarnings: 125000,
      todayCallsCount: 12,
      interestedClientsCount: 3,
      status: 'active'
    },
    {
      id: 'emp-103',
      uid: 'emp-103',
      name: 'Rohan Verma',
      email: 'rohan.verma@webdot.agency',
      phone: '+91 97654 32109',
      employeeCode: 'WD-EMP-103',
      role: 'developer',
      upiId: 'rohan.verma@paytm',
      bankDetails: 'SBI - A/C: 31209845671 - IFSC: SBIN0004512',
      joiningDate: '2025-03-10',
      targetMonthlyRevenue: 600000,
      currentRank: 'Fullstack Systems Architect',
      commissionPercentage: 10,
      walletBalance: 68000,
      thisMonthEarnings: 34000,
      lifetimeEarnings: 210000,
      todayCallsCount: 15,
      interestedClientsCount: 5,
      status: 'active'
    },
    {
      id: 'emp-104',
      uid: 'emp-104',
      name: 'Ananya Deshmukh',
      email: 'ananya.d@webdot.agency',
      phone: '+91 99887 76655',
      employeeCode: 'WD-EMP-104',
      role: 'sales',
      upiId: 'ananya.deshmukh@upi',
      bankDetails: 'Axis Bank - A/C: 918020034567 - IFSC: UTIB0000212',
      joiningDate: '2025-04-20',
      targetMonthlyRevenue: 500000,
      currentRank: 'Senior Growth Specialist',
      commissionPercentage: 10,
      walletBalance: 15000,
      thisMonthEarnings: 15000,
      lifetimeEarnings: 85000,
      todayCallsCount: 28,
      interestedClientsCount: 8,
      status: 'active'
    },
    {
      id: 'emp-105',
      uid: 'emp-105',
      name: 'Rahul Sharma',
      email: 'rahul.sharma@webdot.agency',
      phone: '+91 98234 56789',
      employeeCode: 'WD-EMP-105',
      role: 'sales',
      upiId: 'rahul.sharma@okicici',
      bankDetails: 'HDFC Bank - A/C: 50100982345 - IFSC: HDFC0001234',
      joiningDate: '2026-07-28',
      targetMonthlyRevenue: 500000,
      currentRank: 'Sales & Growth Associate',
      commissionPercentage: 10,
      walletBalance: 25000,
      thisMonthEarnings: 25000,
      lifetimeEarnings: 150000,
      todayCallsCount: 25,
      interestedClientsCount: 7,
      status: 'active'
    }
  ];

  // Helper to merge employees from Firestore, local storage, and seeds without duplicates
  const mergeEmployeeLists = (primary: EmployeeProfile[], secondary: EmployeeProfile[]) => {
    const map = new Map<string, EmployeeProfile>();
    primary.forEach(emp => {
      const key = (emp.email || emp.employeeCode || emp.id).toLowerCase();
      map.set(key, emp);
    });
    secondary.forEach(emp => {
      const key = (emp.email || emp.employeeCode || emp.id).toLowerCase();
      if (!map.has(key)) {
        map.set(key, emp);
      }
    });
    return Array.from(map.values());
  };

  // Fetch registered employees from Firestore and setup real-time listener
  const fetchAdminEmployees = async () => {
    setIsLoadingEmployees(true);
    try {
      // Check local storage backup list first
      let localReg: EmployeeProfile[] = [];
      try {
        const stored = localStorage.getItem('webdot_registered_employees');
        if (stored) localReg = JSON.parse(stored);
      } catch (e) {
        console.warn("Could not read local employee cache:", e);
      }

      const snap = await getDocs(collection(db, 'employees'));
      const fetched: EmployeeProfile[] = [];
      snap.forEach((d) => fetched.push({ id: d.id, ...d.data() } as EmployeeProfile));

      // Merge Firestore documents with local storage registrations
      let merged = mergeEmployeeLists(fetched, localReg);

      if (merged.length === 0) {
        // If no employees exist in Firestore or local storage, initialize with default seed employees
        merged = defaultSeedEmployees;
        for (const emp of defaultSeedEmployees) {
          await setDoc(doc(db, 'employees', emp.id), emp).catch(() => {});
          mirrorToSupabase('employees', emp);
        }
      }

      setAdminEmployees(merged);
      localStorage.setItem('webdot_registered_employees', JSON.stringify(merged));
    } catch (e) {
      console.warn("Falling back to default employee list:", e);
      let localReg: EmployeeProfile[] = [];
      try {
        const stored = localStorage.getItem('webdot_registered_employees');
        if (stored) localReg = JSON.parse(stored);
      } catch {}
      const fallbackMerged = mergeEmployeeLists(localReg, defaultSeedEmployees);
      setAdminEmployees(fallbackMerged);
    } finally {
      setIsLoadingEmployees(false);
    }
  };

  // Sales Deals & Lifecycle Projects Verification States
  const [adminDeals, setAdminDeals] = useState<SalesDeal[]>([]);
  const [adminProjects, setAdminProjects] = useState<EmployeeProject[]>([]);
  const [adminWithdrawals, setAdminWithdrawals] = useState<EmployeeWithdrawal[]>([]);
  const [isLoadingDeals, setIsLoadingDeals] = useState(false);
  const [approvingProjId, setApprovingProjId] = useState<string | null>(null);

  // Fetch Sales Deals and Employee Projects for Admin
  const fetchAdminDealsData = async () => {
    setIsLoadingDeals(true);
    try {
      // 1. Fetch Sales Deals
      const dealsSnap = await getDocs(collection(db, 'sales_deals'));
      const fetchedDeals: SalesDeal[] = [];
      dealsSnap.forEach((d) => fetchedDeals.push({ id: d.id, ...d.data() } as SalesDeal));
      fetchedDeals.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setAdminDeals(fetchedDeals);

      // 2. Fetch Projects
      const projSnap = await getDocs(collection(db, 'employee_projects'));
      const fetchedProjs: EmployeeProject[] = [];
      projSnap.forEach((p) => fetchedProjs.push({ id: p.id, ...p.data() } as EmployeeProject));
      fetchedProjs.sort((a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime());
      setAdminProjects(fetchedProjs);

      // 3. Fetch Withdrawals
      const wSnap = await getDocs(collection(db, 'employee_withdrawals'));
      const fetchedW: EmployeeWithdrawal[] = [];
      wSnap.forEach((w) => fetchedW.push({ id: w.id, ...w.data() } as EmployeeWithdrawal));
      fetchedW.sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
      setAdminWithdrawals(fetchedW);
    } catch (e) {
      console.warn("Falling back to local storage deals:", e);
    } finally {
      setIsLoadingDeals(false);
    }
  };

  React.useEffect(() => {
    fetchAdminDealsData();
    fetchAdminEmployees();

    // 1. Subscribe to real-time Firestore employees updates
    let unsubscribeEmployees = () => {};
    try {
      unsubscribeEmployees = onSnapshot(collection(db, 'employees'), (snapshot) => {
        const fetched: EmployeeProfile[] = [];
        snapshot.forEach((docSnap) => {
          fetched.push({ id: docSnap.id, ...docSnap.data() } as EmployeeProfile);
        });
        if (fetched.length > 0) {
          let localReg: EmployeeProfile[] = [];
          try {
            const stored = localStorage.getItem('webdot_registered_employees');
            if (stored) localReg = JSON.parse(stored);
          } catch {}
          const merged = mergeEmployeeLists(fetched, localReg);
          setAdminEmployees(merged);
          localStorage.setItem('webdot_registered_employees', JSON.stringify(merged));
        }
      }, (err) => {
        console.warn("Real-time employees snapshot listener notice:", err);
      });
    } catch (e) {
      console.warn("Could not attach employees onSnapshot:", e);
    }

    // 1b. Subscribe to real-time Firestore sales_deals updates so client approvals move to Command Center immediately
    let unsubscribeDeals = () => {};
    try {
      unsubscribeDeals = onSnapshot(collection(db, 'sales_deals'), (snapshot) => {
        const fetchedDeals: SalesDeal[] = [];
        snapshot.forEach((docSnap) => {
          fetchedDeals.push({ id: docSnap.id, ...docSnap.data() } as SalesDeal);
        });
        fetchedDeals.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setAdminDeals(fetchedDeals);
      }, (err) => {
        console.warn("Real-time sales_deals snapshot listener notice:", err);
      });
    } catch (e) {
      console.warn("Could not attach sales_deals onSnapshot:", e);
    }

    // 1c. Subscribe to real-time Firestore employee_projects updates
    let unsubscribeProjects = () => {};
    try {
      unsubscribeProjects = onSnapshot(collection(db, 'employee_projects'), (snapshot) => {
        const fetchedProjs: EmployeeProject[] = [];
        snapshot.forEach((docSnap) => {
          fetchedProjs.push({ id: docSnap.id, ...docSnap.data() } as EmployeeProject);
        });
        fetchedProjs.sort((a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime());
        setAdminProjects(fetchedProjs);
      }, (err) => {
        console.warn("Real-time employee_projects snapshot listener notice:", err);
      });
    } catch (e) {
      console.warn("Could not attach employee_projects onSnapshot:", e);
    }

    // 2. Listen to custom window update events & cross-tab storage changes
    const handleEmployeeUpdateEvent = () => {
      fetchAdminEmployees();
    };
    const handleDealUpdateEvent = () => {
      fetchAdminDealsData();
    };

    window.addEventListener('employee_updated', handleEmployeeUpdateEvent);
    window.addEventListener('deal_updated', handleDealUpdateEvent);
    window.addEventListener('storage', handleEmployeeUpdateEvent);

    return () => {
      unsubscribeEmployees();
      unsubscribeDeals();
      unsubscribeProjects();
      window.removeEventListener('employee_updated', handleEmployeeUpdateEvent);
      window.removeEventListener('deal_updated', handleDealUpdateEvent);
      window.removeEventListener('storage', handleEmployeeUpdateEvent);
    };
  }, []);

  const handleCopyUpi = (upiId: string) => {
    if (!upiId) return;
    navigator.clipboard.writeText(upiId);
    setCopiedUpiId(upiId);
    setTimeout(() => setCopiedUpiId(null), 2000);
  };

  const handleSaveNewEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmpData.name.trim() || !newEmpData.email.trim() || !newEmpData.upiId.trim()) {
      alert('Please enter employee Name, Email, and UPI ID.');
      return;
    }

    const newId = `WD-EMP-${Math.floor(100 + Math.random() * 900)}`;
    const empCode = newEmpData.employeeCode.trim().toUpperCase() || newId;

    const profile: EmployeeProfile = {
      id: newId,
      uid: newId,
      name: newEmpData.name.trim(),
      email: newEmpData.email.trim(),
      phone: newEmpData.phone.trim() || '+91 98765 43210',
      employeeCode: empCode,
      role: newEmpData.role,
      upiId: newEmpData.upiId.trim(),
      bankDetails: newEmpData.bankDetails.trim() || 'HDFC Bank - IFSC: HDFC0001234',
      joiningDate: new Date().toISOString().split('T')[0],
      targetMonthlyRevenue: Number(newEmpData.targetMonthlyRevenue) || 500000,
      currentRank: newEmpData.role === 'sales' ? 'Business Associate' : newEmpData.role === 'designer' ? 'UI/UX Specialist' : 'Software Engineer',
      commissionPercentage: Number(newEmpData.commissionPercentage) || 10,
      walletBalance: Number(newEmpData.initialWallet) || 0,
      thisMonthEarnings: 0,
      lifetimeEarnings: Number(newEmpData.initialWallet) || 0,
      todayCallsCount: 15,
      interestedClientsCount: 3,
      status: 'active'
    };

    try {
      await setDoc(doc(db, 'employees', newId), profile);
      mirrorToSupabase('employees', profile);
      setAdminEmployees(prev => {
        const next = [profile, ...prev];
        localStorage.setItem('webdot_registered_employees', JSON.stringify(next));
        return next;
      });
      window.dispatchEvent(new Event('employee_updated'));
      setShowAddEmployeeModal(false);
      setNewEmpData({
        name: '',
        email: '',
        phone: '',
        employeeCode: '',
        role: 'sales',
        upiId: '',
        bankDetails: '',
        targetMonthlyRevenue: 500000,
        commissionPercentage: 10,
        initialWallet: 0
      });
      onAddLog(`EMPLOYEE_REGISTERED: New employee ${profile.name} (${profile.employeeCode}) stored with UPI ID: ${profile.upiId}`);
    } catch (err: any) {
      alert('Error registering employee: ' + err.message);
    }
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;

    try {
      await setDoc(doc(db, 'employees', editingEmployee.id), editingEmployee, { merge: true });
      mirrorToSupabase('employees', editingEmployee);
      setAdminEmployees(prev => {
        const next = prev.map(emp => emp.id === editingEmployee.id ? editingEmployee : emp);
        localStorage.setItem('webdot_registered_employees', JSON.stringify(next));
        return next;
      });
      window.dispatchEvent(new Event('employee_updated'));
      setShowEditEmployeeModal(false);
      setEditingEmployee(null);
      onAddLog(`EMPLOYEE_UPDATED: Updated employee profile for ${editingEmployee.name} (${editingEmployee.employeeCode}). UPI ID: ${editingEmployee.upiId}`);
    } catch (err: any) {
      alert('Error updating employee profile: ' + err.message);
    }
  };

  const handleToggleEmployeeStatus = async (emp: EmployeeProfile) => {
    const newStatus: 'active' | 'suspended' = emp.status === 'active' ? 'suspended' : 'active';
    try {
      await updateDoc(doc(db, 'employees', emp.id), { status: newStatus }).catch(() => {});
      mirrorToSupabase('employees', { ...emp, status: newStatus });
      setAdminEmployees(prev => prev.map(e => e.id === emp.id ? { ...e, status: newStatus } : e));
      onAddLog(`EMPLOYEE_STATUS_CHANGED: ${emp.name} set to '${newStatus.toUpperCase()}'.`);
    } catch (err: any) {
      alert('Error changing employee status: ' + err.message);
    }
  };

  const handleAdjustWalletSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletEmployee || !walletAdjustAmount || Number(walletAdjustAmount) <= 0) return;

    const amt = Number(walletAdjustAmount);
    const newBal = walletAdjustType === 'credit' 
      ? walletEmployee.walletBalance + amt 
      : Math.max(0, walletEmployee.walletBalance - amt);
    
    const newLifetime = walletAdjustType === 'credit'
      ? walletEmployee.lifetimeEarnings + amt
      : walletEmployee.lifetimeEarnings;

    try {
      await updateDoc(doc(db, 'employees', walletEmployee.id), {
        walletBalance: newBal,
        lifetimeEarnings: newLifetime
      }).catch(() => {});
      mirrorToSupabase('employees', {
        ...walletEmployee,
        walletBalance: newBal,
        lifetimeEarnings: newLifetime
      });

      setAdminEmployees(prev => prev.map(e => e.id === walletEmployee.id ? {
        ...e,
        walletBalance: newBal,
        lifetimeEarnings: newLifetime
      } : e));

      setShowAdjustWalletModal(false);
      onAddLog(`EMPLOYEE_WALLET_ADJUSTED: ${walletAdjustType.toUpperCase()} ₹${amt.toLocaleString()} for ${walletEmployee.name}. New Balance: ₹${newBal.toLocaleString()}`);
      setWalletEmployee(null);
      setWalletAdjustAmount('');
      setWalletAdjustNote('');
    } catch (err: any) {
      alert('Error adjusting wallet balance: ' + err.message);
    }
  };

  const handleDeleteEmployee = async (empId: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete employee record for "${name}"? This action cannot be undone.`)) return;

    try {
      await deleteDoc(doc(db, 'employees', empId)).catch(() => {});
      mirrorToSupabase('employees', { id: empId }, 'delete');
      setAdminEmployees(prev => prev.filter(e => e.id !== empId));
      onAddLog(`EMPLOYEE_DELETED: Employee record ${empId} (${name}) removed from database.`);
    } catch (err: any) {
      alert('Error deleting employee: ' + err.message);
    }
  };

  const filteredEmployees = adminEmployees.filter(emp => {
    const matchesSearch = 
      emp.name.toLowerCase().includes(employeeSearchTerm.toLowerCase()) ||
      emp.employeeCode.toLowerCase().includes(employeeSearchTerm.toLowerCase()) ||
      emp.email.toLowerCase().includes(employeeSearchTerm.toLowerCase()) ||
      emp.upiId.toLowerCase().includes(employeeSearchTerm.toLowerCase()) ||
      (emp.phone && emp.phone.includes(employeeSearchTerm));

    const matchesRole = employeeRoleFilter === 'all' || emp.role === employeeRoleFilter;
    const matchesStatus = employeeStatusFilter === 'all' || emp.status === employeeStatusFilter;

    return matchesSearch && matchesRole && matchesStatus;
  });

  const pendingDealsCount = adminDeals.filter(d => d.status === 'Waiting For Admin Approval').length;

  // Handle Admin Approve Deal
  const handleApproveDeal = async (deal: SalesDeal) => {
    try {
      // 1. Update deal status
      const approvedAt = new Date().toISOString();
      const dealRef = doc(db, 'sales_deals', deal.id);
      await updateDoc(dealRef, { status: 'Approved', approvedAt }).catch(() => {});
      mirrorToSupabase('sales_deals', { ...deal, status: 'Approved', approvedAt });

      // 2. Automatically create project
      const projId = `PRJ-${Math.floor(1000 + Math.random() * 9000)}`;
      const commVal = Math.round(deal.finalAmount * 0.1);

      const newProj: EmployeeProject = {
        id: projId,
        dealId: deal.id,
        employeeId: deal.employeeId,
        employeeName: deal.employeeName,
        employeeCode: deal.employeeCode,
        clientName: deal.clientName,
        companyName: deal.companyName,
        projectTitle: `${deal.companyName} - ${deal.projectType}`,
        projectType: deal.projectType,
        projectValue: deal.finalAmount,
        advancePaid: deal.advanceReceived,
        remainingBalance: deal.finalAmount - deal.advanceReceived,
        phase: 'Waiting',
        progressPercentage: 10,
        expectedDeliveryDays: 14,
        assignedTeam: [
          { role: 'UI/UX Designer', name: 'Ananya Sharma' },
          { role: 'Lead Developer', name: 'Vikram Malhotra' }
        ],
        finalPaymentStatus: 'Pending',
        commissionStatus: 'Pending Approval',
        commissionAmount: commVal,
        createdAt: new Date().toISOString(),
        lastUpdated: new Date().toISOString(),
        activityTimeline: [
          {
            timestamp: new Date().toISOString(),
            title: 'Deal Created & Verified by Admin',
            note: `Payment UTR ${deal.transactionId} verified. Project ${projId} created automatically.`,
            author: 'Super Admin'
          }
        ]
      };

      await setDoc(doc(db, 'employee_projects', projId), newProj).catch(() => {});
      mirrorToSupabase('employee_projects', newProj);

      setAdminDeals(prev => prev.map(d => d.id === deal.id ? { ...d, status: 'Approved' } : d));
      setAdminProjects(prev => [newProj, ...prev]);

      onAddLog(`DEAL_APPROVED: Deal ${deal.srNumber} (${deal.companyName}) approved. Project ${projId} launched with ₹${commVal.toLocaleString()} commission!`);
    } catch (err: any) {
      alert('Error approving deal: ' + err.message);
    }
  };

  // Handle Admin Reject Deal
  const handleRejectDeal = async (dealId: string) => {
    const reason = window.prompt('Please enter rejection reason (e.g. UTR Invalid, Incorrect Advance):');
    if (!reason) return;

    try {
      await updateDoc(doc(db, 'sales_deals', dealId), { status: 'Rejected', rejectionReason: reason }).catch(() => {});
      const targetDeal = adminDeals.find(d => d.id === dealId);
      if (targetDeal) {
        mirrorToSupabase('sales_deals', { ...targetDeal, status: 'Rejected', rejectionReason: reason });
      }
      setAdminDeals(prev => prev.map(d => d.id === dealId ? { ...d, status: 'Rejected', rejectionReason: reason } : d));
      onAddLog(`DEAL_REJECTED: Deal ${dealId} rejected by Admin. Reason: ${reason}`);
    } catch (e) {}
  };

  // Handle Admin Change Project Lifecycle Phase
  const handleUpdateProjectPhase = async (projId: string, newPhase: ProjectLifecyclePhase) => {
    const phaseProgMap: Record<ProjectLifecyclePhase, number> = {
      'Waiting': 10,
      'UI/UX Phase': 35,
      'Development Phase': 70,
      'Launch Phase': 90,
      'Completed': 100
    };

    const prog = phaseProgMap[newPhase];
    const lastUpdated = new Date().toISOString();

    try {
      await updateDoc(doc(db, 'employee_projects', projId), {
        phase: newPhase,
        progressPercentage: prog,
        lastUpdated
      }).catch(() => {});

      const targetProj = adminProjects.find(p => p.id === projId);
      if (targetProj) {
        mirrorToSupabase('employee_projects', {
          ...targetProj,
          phase: newPhase,
          progressPercentage: prog,
          lastUpdated
        });
      }

      setAdminProjects(prev => prev.map(p => {
        if (p.id === projId) {
          return {
            ...p,
            phase: newPhase,
            progressPercentage: prog,
            lastUpdated
          };
        }
        return p;
      }));

      onAddLog(`PROJECT_PHASE_CHANGED: Project ${projId} updated to '${newPhase}' (${prog}%).`);
    } catch (e) {}
  };

  // Handle Admin Approve Agent/Employee Commission on Completed Project
  const handleApproveProjectCommission = async (proj: EmployeeProject) => {
    if (proj.commissionStatus === 'Approved' || proj.commissionStatus === 'Paid' || approvingProjId === proj.id) {
      return;
    }

    setApprovingProjId(proj.id);
    const now = new Date().toISOString();
    const commissionAmount = Number(proj.commissionAmount || Math.round((proj.projectValue || 0) * 0.1));

    try {
      const updatedTimeline = [
        ...(Array.isArray(proj.activityTimeline) ? proj.activityTimeline : []),
        {
          timestamp: now,
          title: 'Agent Commission Approved & Credited',
          note: `₹${commissionAmount.toLocaleString()} (10% commission) approved by Super Admin and credited to ${proj.employeeName}'s wallet.`,
          author: 'Super Admin'
        }
      ];

      const updatedProject: EmployeeProject = {
        ...proj,
        commissionStatus: 'Approved',
        commissionAmount,
        finalPaymentStatus: 'Received',
        lastUpdated: now,
        activityTimeline: updatedTimeline
      };

      // 1. Update employee_projects in Firestore & Supabase
      await setDoc(doc(db, 'employee_projects', proj.id), updatedProject, { merge: true }).catch(() => {});
      mirrorToSupabase('employee_projects', updatedProject);
      setAdminProjects(prev => prev.map(p => (p.id === proj.id ? updatedProject : p)));

      // 2. Credit employee wallet, monthly earnings, and lifetime earnings
      let targetEmp = adminEmployees.find(
        e => e.id === proj.employeeId || e.uid === proj.employeeId || (proj.employeeCode && e.employeeCode === proj.employeeCode)
      );

      if (!targetEmp && proj.employeeId) {
        try {
          const empSnap = await getDoc(doc(db, 'employees', proj.employeeId));
          if (empSnap.exists()) {
            targetEmp = { id: empSnap.id, ...empSnap.data() } as EmployeeProfile;
          }
        } catch {}
      }

      if (targetEmp) {
        const updatedEmp: EmployeeProfile = {
          ...targetEmp,
          walletBalance: Number(targetEmp.walletBalance || 0) + commissionAmount,
          thisMonthEarnings: Number(targetEmp.thisMonthEarnings || 0) + commissionAmount,
          lifetimeEarnings: Number(targetEmp.lifetimeEarnings || 0) + commissionAmount
        };

        await setDoc(doc(db, 'employees', targetEmp.id), updatedEmp, { merge: true }).catch(() => {});
        mirrorToSupabase('employees', updatedEmp);

        setAdminEmployees(prev => {
          const updatedList = prev.map(e => (e.id === updatedEmp.id ? updatedEmp : e));
          try {
            localStorage.setItem('webdot_registered_employees', JSON.stringify(updatedList));
          } catch {}
          return updatedList;
        });

        try {
          const currentSession = localStorage.getItem('webdot_employee_session');
          if (currentSession) {
            const parsed = JSON.parse(currentSession);
            if (parsed?.id === updatedEmp.id || parsed?.uid === updatedEmp.uid) {
              localStorage.setItem('webdot_employee_session', JSON.stringify(updatedEmp));
            }
          }
        } catch {}
      }

      // 3. Create Employee Notification in Firestore & Supabase
      const notifId = `notif-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
      const notifRecord: EmployeeNotification = {
        id: notifId,
        employeeId: targetEmp?.id || proj.employeeId,
        title: `Commission Approved: ₹${commissionAmount.toLocaleString()}`,
        message: `Your 10% commission for completed project ${proj.id} (${proj.companyName}) has been approved and credited to your wallet.`,
        type: 'commission',
        read: false,
        timestamp: now
      };
      await setDoc(doc(db, 'notifications', notifId), notifRecord).catch(() => {});
      mirrorToSupabase('notifications', notifRecord);

      window.dispatchEvent(new Event('employee_updated'));
      window.dispatchEvent(new Event('deal_updated'));

      onAddLog(`COMMISSION_APPROVED: Released ₹${commissionAmount.toLocaleString()} commission for ${proj.id} (${proj.companyName}) to ${proj.employeeName} (${proj.employeeCode}).`);
    } catch (err: any) {
      alert('Error approving commission: ' + err.message);
    } finally {
      setApprovingProjId(null);
    }
  };

  // Handle Admin Approve Withdrawal Payout
  const handleApproveWithdrawal = async (wId: string) => {
    try {
      const processedAt = new Date().toISOString();
      await updateDoc(doc(db, 'employee_withdrawals', wId), { status: 'Paid', processedAt }).catch(() => {});
      const targetW = adminWithdrawals.find(w => w.id === wId);
      if (targetW) {
        mirrorToSupabase('employee_withdrawals', { ...targetW, status: 'Paid', processedAt });
      }
      setAdminWithdrawals(prev => prev.map(w => w.id === wId ? { ...w, status: 'Paid' } : w));
      onAddLog(`WITHDRAWAL_PAID: Payout ${wId} marked as Paid by Admin.`);
    } catch (e) {}
  };

  // Full existing database sync to Supabase
  const handleSyncAllToSupabase = async () => {
    setIsSyncingSupabase(true);
    setSupabaseSyncResult(null);

    try {
      // Collect local fallback records across localStorage and state so even offline-created items get saved
      const localDeals: SalesDeal[] = [...adminDeals];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('webdot_emp_deals_')) {
            const list: SalesDeal[] = JSON.parse(localStorage.getItem(key) || '[]');
            for (const d of list) {
              if (d?.id && !localDeals.some(existing => existing.id === d.id)) {
                localDeals.push(d);
              }
            }
          }
        }
      } catch {}

      let localAgents: any[] = [];
      try {
        const savedAgent = localStorage.getItem('webdot_agent_session');
        if (savedAgent) localAgents = [JSON.parse(savedAgent)];
      } catch {}

      let localAgentProjects: any[] = [];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('webdot_agent_projects_')) {
            const list = JSON.parse(localStorage.getItem(key) || '[]');
            if (Array.isArray(list)) localAgentProjects.push(...list);
          }
        }
      } catch {}

      const sanitizePayload = <T,>(val: T): T => {
        try {
          return JSON.parse(
            JSON.stringify(val, (_k, v) =>
              typeof v === 'string' && v.startsWith('data:') && v.length > 200000
                ? `${v.slice(0, 128)}...[truncated-for-sync]`
                : v
            )
          );
        } catch {
          return val;
        }
      };

      const visitorsStat = stats.find((s) => s.id === 'visitors');
      const leadsStat = stats.find((s) => s.id === 'leads');
      const parsedVisitors = visitorsStat
        ? visitorsStat.value.endsWith('k')
          ? Math.round(parseFloat(visitorsStat.value) * 1000)
          : Number(String(visitorsStat.value).replace(/,/g, '')) || 8420
        : 8420;

      const extraRecords = sanitizePayload({
        projects,
        testimonials,
        inquiries,
        metrics: [
          {
            id: 'dashboard',
            visitors: parsedVisitors,
            weeklyPerformance: {
              traffic: visitorsStat?.sparkline || [180, 100, 150, 50, 120, 80, 150],
              leads: leadsStat?.sparkline || [15, 5, 12, 8, 15, 5, 10]
            }
          }
        ],
        categories: categories.map(cat => ({
          id: cat.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-'),
          name: cat
        })),
        quotations,
        employees: adminEmployees,
        sales_deals: localDeals,
        employee_projects: adminProjects,
        employee_withdrawals: adminWithdrawals,
        agents: localAgents,
        agent_projects: localAgentProjects
      });

      const res = await fetch('/api/supabase/sync-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ extraRecords })
      });

      const rawText = await res.text();
      let data: any = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        data = null;
      }

      if (!data) {
        const snippet = rawText ? rawText.slice(0, 160).trim() : `HTTP ${res.status}`;
        setSupabaseSyncResult({
          success: false,
          configured: false,
          error: `Server returned non-JSON response (${res.status}): ${snippet}. Check Vercel Function Logs if this persists.`
        });
        onAddLog(`SUPABASE_SYNC_ERROR: Server returned ${res.status} non-JSON response.`);
        return;
      }

      setSupabaseSyncResult(data);
      if (data.success) {
        onAddLog(`SUPABASE_SYNC_COMPLETE: Synced ${data.totalSynced || 0} records across all 14 Supabase tables.`);
      } else {
        onAddLog(`SUPABASE_SYNC_NOTICE: ${data.error || 'One or more tables require SQL schema setup.'}`);
      }
    } catch (err: any) {
      setSupabaseSyncResult({
        success: false,
        configured: false,
        error: err?.message || 'Could not reach Supabase sync endpoint.'
      });
    } finally {
      setIsSyncingSupabase(false);
    }
  };

  const handleCopySupabaseSchema = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setCopiedSchemaSql(true);
      setTimeout(() => setCopiedSchemaSql(false), 2500);
    } catch {}
  };

  const handleDownloadSupabaseSchema = () => {
    const blob = new Blob([SUPABASE_SCHEMA_SQL], { type: 'application/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'webdot-supabase-schema.sql';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Quotation Portal states
  const [isEditingQuotation, setIsEditingQuotation] = useState(false);
  const [editingQuotationId, setEditingQuotationId] = useState<string | null>(null);

  // Form states for Quotation Editor
  const [quoteClientName, setQuoteClientName] = useState('');
  const [quoteClientCompany, setQuoteClientCompany] = useState('');
  const [quoteClientEmail, setQuoteClientEmail] = useState('');
  const [quoteProjectName, setQuoteProjectName] = useState('');
  const [quoteDate, setQuoteDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [quoteValidUntil, setQuoteValidUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30); // 30 days valid by default
    return d.toISOString().split('T')[0];
  });
  const [quoteItems, setQuoteItems] = useState<{ description: string; amount: number }[]>([
    { description: 'UX/UI High-Fidelity Interactive Wireframing & Prototyping', amount: 3500 },
    { description: 'Responsive Frontend Interface Development (React + Tailwind CSS)', amount: 4800 },
    { description: 'Custom Express API Middleware Integration & Cloud Firestore Hookup', amount: 4200 }
  ]);
  const [quoteMilestones, setQuoteMilestones] = useState<{ label: string; percentage: number; amount: number; description: string }[]>([
    { label: 'Advance Commencement Retainer', percentage: 40, amount: 5000, description: 'Due upon execution of agreement before engineering kick-off.' },
    { label: 'Beta Prototype Milestone Delivery', percentage: 30, amount: 3750, description: 'Due upon client approval of core layout and visual architecture.' },
    { label: 'Final Deployment & Production Launch', percentage: 30, amount: 3750, description: 'Due prior to transferring server ownership and final release.' }
  ]);
  const [quoteTerms, setQuoteTerms] = useState<string[]>([
    'Project commencement is contingent upon the clearance of the initial advance commencement retainer payment.',
    'All requested source assets, creative copies, and API secrets must be delivered by the client in a timely manner.',
    'Intellectual property ownership and source repositories will transfer to the client upon final complete payment.',
    'Standard scope support is valid for 30 days post-launch. Subsequent requests will require separate SLA agreements.'
  ]);
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteStatus, setQuoteStatus] = useState<'draft' | 'sent' | 'accepted' | 'expired'>('draft');
  const [quoteCurrency, setQuoteCurrency] = useState<'USD' | 'INR'>('USD');
  const [quoteDiscount, setQuoteDiscount] = useState<number>(0);
  const [quoteYearlyHostingFee, setQuoteYearlyHostingFee] = useState<number>(240);
  const [quoteYearlyHostingLabel, setQuoteYearlyHostingLabel] = useState('Annual Cloud Hosting, SSL & Website Continuation Fee');
  const [quoteYearlyHostingNotes, setQuoteYearlyHostingNotes] = useState(
    'Website design & development is a one-time payment. Yearly hosting & server maintenance charges apply annually after launch to keep the website live and running.'
  );

  const totalQuoteAmount = quoteItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const clampedQuoteDiscount = Math.min(Math.max(0, Number(quoteDiscount) || 0), totalQuoteAmount);
  const finalQuoteTotal = Math.max(0, totalQuoteAmount - clampedQuoteDiscount);

  // Automatically sync milestone amounts whenever finalQuoteTotal or percentages change
  React.useEffect(() => {
    setQuoteMilestones(prev => prev.map(m => ({
      ...m,
      amount: Math.round((finalQuoteTotal * (Number(m.percentage) || 0)) / 100)
    })));
  }, [finalQuoteTotal]);

  const resetQuotationForm = () => {
    setIsEditingQuotation(false);
    setEditingQuotationId(null);
    setQuoteClientName('');
    setQuoteClientCompany('');
    setQuoteClientEmail('');
    setQuoteProjectName('');
    setQuoteDate(new Date().toISOString().split('T')[0]);
    
    const expiry = new Date();
    expiry.setDate(expiry.getDate() + 30);
    setQuoteValidUntil(expiry.toISOString().split('T')[0]);

    setQuoteCurrency('USD');
    setQuoteDiscount(0);
    setQuoteItems([
      { description: 'UX/UI High-Fidelity Interactive Wireframing & Prototyping', amount: 3500 },
      { description: 'Responsive Frontend Interface Development (React + Tailwind CSS)', amount: 4800 },
      { description: 'Custom Express API Middleware Integration & Cloud Firestore Hookup', amount: 4200 }
    ]);
    setQuoteMilestones([
      { label: 'Advance Commencement Retainer', percentage: 40, amount: 5000, description: 'Due upon execution of agreement before engineering kick-off.' },
      { label: 'Beta Prototype Milestone Delivery', percentage: 30, amount: 3750, description: 'Due upon client approval of core layout and visual architecture.' },
      { label: 'Final Deployment & Production Launch', percentage: 30, amount: 3750, description: 'Due prior to transferring server ownership and final release.' }
    ]);
    setQuoteTerms([
      'Project commencement is contingent upon the clearance of the initial advance commencement retainer payment.',
      'All requested source assets, creative copies, and API secrets must be delivered by the client in a timely manner.',
      'Intellectual property ownership and source repositories will transfer to the client upon final complete payment.',
      'Standard scope support is valid for 30 days post-launch. Subsequent requests will require separate SLA agreements.'
    ]);
    setQuoteNotes('');
    setQuoteStatus('draft');
    setQuoteYearlyHostingFee(240);
    setQuoteYearlyHostingLabel('Annual Cloud Hosting, SSL & Website Continuation Fee');
    setQuoteYearlyHostingNotes(
      'Website design & development is a one-time payment. Yearly hosting & server maintenance charges apply annually after launch to keep the website live and running.'
    );
  };

  const handleLoadQuotationForEdit = (q: Quotation) => {
    setIsEditingQuotation(true);
    setEditingQuotationId(q.id);
    setQuoteClientName(q.clientName);
    setQuoteClientCompany(q.clientCompany);
    setQuoteClientEmail(q.clientEmail);
    setQuoteProjectName(q.projectName);
    setQuoteDate(q.date);
    setQuoteValidUntil(q.validUntil);
    setQuoteCurrency(q.currency || 'USD');
    setQuoteDiscount(Math.max(0, Number(q.discount || 0)));
    setQuoteItems(q.items);
    setQuoteMilestones(q.paymentMilestones);
    setQuoteTerms(q.terms);
    setQuoteNotes(q.notes || '');
    setQuoteStatus(q.status);
    setQuoteYearlyHostingFee(q.yearlyHostingFee ?? (q.currency === 'INR' ? 4999 : 240));
    setQuoteYearlyHostingLabel(q.yearlyHostingLabel || 'Annual Cloud Hosting, SSL & Website Continuation Fee');
    setQuoteYearlyHostingNotes(
      q.yearlyHostingNotes ||
      'Website design & development is a one-time payment. Yearly hosting & server maintenance charges apply annually after launch to keep the website live and running.'
    );
  };

  const handleFormSubmitQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteClientName || !quoteProjectName) return;

    // Validate milestone percentages sum to 100
    const totalPercentage = quoteMilestones.reduce((sum, m) => sum + (Number(m.percentage) || 0), 0);
    if (totalPercentage !== 100) {
      alert(`Milestone percentages must sum up exactly to 100%. Current sum: ${totalPercentage}%`);
      return;
    }

    const quotationData: Quotation = {
      id: editingQuotationId || `QT-${Math.floor(100000 + Math.random() * 900000)}`,
      clientName: quoteClientName,
      clientCompany: quoteClientCompany,
      clientEmail: quoteClientEmail,
      projectName: quoteProjectName,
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
      status: quoteStatus
    };

    if (onSaveQuotation) {
      await onSaveQuotation(quotationData);
    }
    resetQuotationForm();
  };

  const handleDownloadQuotationPDF = async (quotation: Quotation) => {
    try {
      await generateQuotationPDF(quotation);
      onAddLog(`PDF_GENERATED: Downloaded quotation PDF for '${quotation.clientName}'.`);
    } catch (pdfErr) {
      console.error("Failed to generate PDF:", pdfErr);
      alert("Error generating PDF. Please check console.");
    }
  };

  // AI Cost Estimator States
  const [calculatorUrl, setCalculatorUrl] = useState('');
  const [calculatorNotes, setCalculatorNotes] = useState('');
  const [calculatorMarket, setCalculatorMarket] = useState<'US' | 'IN' | 'EU'>('US');
  const [isCalculating, setIsCalculating] = useState(false);
  const [calculationProgress, setCalculationProgress] = useState('');
  const [calculationResult, setCalculationResult] = useState<any>(null);
  const [calculatorScanSuccess, setCalculatorScanSuccess] = useState<boolean | null>(null);
  const [calcError, setCalcError] = useState<string | null>(null);

  const triggerCalculation = async () => {
    if (!calculatorUrl.trim()) return;
    setIsCalculating(true);
    setCalcError(null);
    setCalculationResult(null);
    setCalculatorScanSuccess(null);

    const steps = [
      "Initializing AI Spider bots...",
      "Resolving URL DNS & Ping responses...",
      "Parsing page layout nodes & structural CSS rules...",
      "Inspecting asset sizes & script loaders...",
      "Analyzing third-party integrations & payment gateways...",
      "Synthesizing high-fidelity pricing arrays..."
    ];

    for (let i = 0; i < steps.length; i++) {
      setCalculationProgress(steps[i]);
      await new Promise(resolve => setTimeout(resolve, 800));
    }

    try {
      const response = await fetch("/api/calculate-cost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: calculatorUrl, notes: calculatorNotes, market: calculatorMarket })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Estimation failed");
      }

      setCalculationResult(data.estimation);
      setCalculatorScanSuccess(data.scanSuccess);
      const symbol = data.estimation.currencySymbol || '$';
      onAddLog(`AI_ESTIMATOR_SUCCESS: Calculated pricing for ${calculatorUrl} (${symbol}${data.estimation.estimatedCostMin.toLocaleString()} - ${symbol}${data.estimation.estimatedCostMax.toLocaleString()}) (Scan: ${data.scanSuccess ? "Success" : "Bypassed"})`);
    } catch (err: any) {
      console.error(err);
      setCalcError(err.message || "Could not complete calculation. Please try again.");
      onAddLog(`AI_ESTIMATOR_ERROR: Calculation failed for ${calculatorUrl}`);
    } finally {
      setIsCalculating(false);
    }
  };

  const handlePopulateCatalog = (res: any) => {
    if (!res) return;
    const symbol = res.currencySymbol || '$';
    setNewProject({
      name: `${calculatorUrl.replace(/^(https?:\/\/)?(www\.)?/, '')} Rebuild`,
      client: calculatorUrl.replace(/^(https?:\/\/)?(www\.)?/, '').split('.')[0].toUpperCase() || 'Web Client',
      description: `A proposed high-performance modern redesign. Scope includes: ${res.keyFeaturesDetected?.slice(0, 4).join(', ') || 'Custom design and hosting'}. Recommended framework: ${res.architecture || 'Next.js'}.`,
      industry: 'Luxury Retail',
      role: 'Fullstack Dev & Designer',
      timeline: `${res.timelineWeeksMin}-${res.timelineWeeksMax} Weeks`,
      tagsString: res.techStack?.slice(0, 3).join(', ') || 'React, Tailwind',
      liveUrl: calculatorUrl,
      image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80',
      status: 'draft',
      challenge: `The client has a legacy platform at ${calculatorUrl} that suffers from design limitations and sluggish load speeds.`,
      solution: `Created a highly modern ${res.architecture} layout built with ${res.techStack?.slice(0, 3).join(', ')}. Engineered Stripe checkouts, high-contrast typography, and sub-second asset fetching.`,
      resultsStr1: `${symbol}${(res.estimatedCostMin / 1000).toFixed(0)}k`, resultsLbl1: 'Minimum Estimated Valuation',
      resultsStr2: `${res.timelineWeeksMin}w`, resultsLbl2: 'Estimated Initial Milestone',
      resultsStr3: res.complexity || 'Medium', resultsLbl3: 'Calculated Complexity Tier'
    });
    setShowAddProjectModal(true);
    onAddLog('AI_ESTIMATOR: Populated website analysis parameters into case-study wizard');
  };

  // Handle Authentication submit
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPass = passcode.trim().toLowerCase();
    if (cleanPass === 'admin123' || cleanPass === 'webdot-admin') {
      setIsAuthenticated(true);
      sessionStorage.setItem('webdot_authenticated', 'true');
      onAddLog('SECURITY_ACCESS_GRANTED: Root admin authentication successful');
    } else {
      setLoginError(true);
      onAddLog('SECURITY_ALERT: Unauthorized login attempt detected with bad passcode');
      setTimeout(() => setLoginError(false), 2000);
    }
  };

  // Quick Bypass Demo mode
  const handleQuickBypass = () => {
    setIsAuthenticated(true);
    sessionStorage.setItem('webdot_authenticated', 'true');
    onAddLog('SECURITY_ACCESS_GRANTED: Root admin logged in via demo quick bypass');
  };

  // Handle Command Console Submission
  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consoleInput.trim()) return;

    const cmd = consoleInput.trim();
    const cleanCmd = cmd.toLowerCase();
    
    // Append to local terminal input history
    setTerminalHistory(prev => [...prev, `admin@webdot:~$ ${cmd}`]);

    if (cleanCmd === '/help') {
      setTerminalHistory(prev => [
        ...prev,
        'Available Terminal Operations:',
        '  /help          - Show this operational diagnostic menu',
        '  /stats         - Print live metric counters and active leads info',
        '  /traffic       - Inject synthetic high-fidelity leads and hits',
        '  /catalog       - Open cases catalog item creator modal',
        '  /approve-all   - Bulk authorize all pending reviews in the queue',
        '  /approve-cases - Bulk authorize all client-submitted project studies',
        '  /leads         - List active scheduler inquiries directly',
        '  /clear         - Reset local console visual buffers'
      ]);
      onAddLog('TERMINAL_COMMAND: Executed help diagnostics');
    } else if (cleanCmd === '/stats') {
      setTerminalHistory(prev => [
        ...prev,
        `System Status:`,
        `  - Projects: ${projects.length} loaded (${projects.filter(p => p.status === 'published').length} active)`,
        `  - Leads recorded: ${inquiries.length}`,
        `  - Pending Reviews: ${testimonials.filter(t => t.status === 'pending').length}`,
        `  - Pending Projects: ${projects.filter(p => p.status === 'pending').length}`
      ]);
      onAddLog('TERMINAL_COMMAND: Queried system statistics');
    } else if (cleanCmd === '/traffic') {
      onTriggerMockTraffic();
      setTerminalHistory(prev => [...prev, '>> Injecting high-volume sample lead payload... SUCCESS.']);
    } else if (cleanCmd === '/catalog') {
      setShowAddProjectModal(true);
      setTerminalHistory(prev => [...prev, '>> Spawning Case Study Catalog wizard modal...']);
      onAddLog('TERMINAL_COMMAND: Triggered catalog wizard layout');
    } else if (cleanCmd === '/approve-all') {
      const pendings = testimonials.filter(t => t.status === 'pending');
      if (pendings.length === 0) {
        setTerminalHistory(prev => [...prev, '>> Operational Feed is already clear. No reviews to authorize.']);
      } else {
        pendings.forEach(t => onApproveTestimonial(t.id));
        setTerminalHistory(prev => [...prev, `>> Bulk approved ${pendings.length} pending client testimonials.`]);
      }
      onAddLog(`TERMINAL_COMMAND: Authorized bulk reviews action (${pendings.length} entries)`);
    } else if (cleanCmd === '/approve-cases') {
      const pendings = projects.filter(p => p.status === 'pending');
      if (pendings.length === 0) {
        setTerminalHistory(prev => [...prev, '>> Project queue is clean. No submitted case studies to authorize.']);
      } else {
        pendings.forEach(p => onApproveProject(p.id));
        setTerminalHistory(prev => [...prev, `>> Bulk approved ${pendings.length} client-submitted project case studies.`]);
      }
      onAddLog(`TERMINAL_COMMAND: Authorized bulk case-studies action (${pendings.length} entries)`);
    } else if (cleanCmd === '/leads') {
      if (inquiries.length === 0) {
        setTerminalHistory(prev => [...prev, '>> No inquiries currently recorded in system memory.']);
      } else {
        setTerminalHistory(prev => [
          ...prev,
          'Active inquiries list:',
          ...inquiries.map((inq, i) => `  [${i + 1}] ${inq.fullName} (${inq.email}) - Service: ${inq.service}`)
        ]);
      }
      onAddLog('TERMINAL_COMMAND: Queried database leads index');
    } else if (cleanCmd === '/clear') {
      setTerminalHistory([]);
      onAddLog('TERMINAL_COMMAND: Cleared console buffer');
    } else {
      setTerminalHistory(prev => [...prev, `bash: command not found: ${cmd}. Type /help for assistance.`]);
    }

    setConsoleInput('');
  };

  // Auto scroll terminal to bottom
  React.useEffect(() => {
    if (terminalBottomRef.current) {
      terminalBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [terminalHistory, systemLogs]);

  const filteredProjects = projects.filter(p => {
    if (projectFilter === 'published') return p.status === 'published';
    if (projectFilter === 'draft') return p.status === 'draft';
    if (projectFilter === 'pending') return p.status === 'pending';
    return true;
  });

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProject.name || !newProject.client) return;

    const tags = newProject.tagsString
      ? newProject.tagsString.split(',').map(t => t.trim())
      : ['Custom Project'];

    const projectToAdd: Project = {
      id: newProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name: newProject.name,
      client: newProject.client,
      description: newProject.description || 'Custom premium build engineered by WEBDot Studio.',
      industry: newProject.industry,
      role: newProject.role || 'Design & Development',
      timeline: newProject.timeline || '3 Months',
      tags: tags,
      liveUrl: newProject.liveUrl || 'https://webdot.agency',
      image: newProject.image,
      imageSource: newProject.imageSource,
      status: newProject.status,
      lastUpdated: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
      results: [
        { value: newProject.resultsStr1, label: newProject.resultsLbl1, colorClass: 'text-primary' },
        { value: newProject.resultsStr2, label: newProject.resultsLbl2, colorClass: 'text-secondary' },
        { value: newProject.resultsStr3, label: newProject.resultsLbl3, colorClass: 'text-tertiary' }
      ],
      details: {
        challenge: newProject.challenge || 'Understanding legacy system friction and user dropoff.',
        solution: newProject.solution || 'A custom glassmorphic React platform utilizing lightning-fast routes.',
        technologyStack: [
          { name: 'React 19', icon: 'deployed_code' },
          { name: 'Tailwind CSS', icon: 'palette' },
          { name: 'Node.js', icon: 'database' }
        ],
        screenshots: [
          { title: 'Main Dashboard', image: newProject.image }
        ],
        testimonial: {
          quote: 'Absolute lifesavers. Beautiful aesthetic paired with real performance.',
          author: newProject.client,
          role: 'Founder'
        }
      }
    };

    onAddProject(projectToAdd);
    setShowAddProjectModal(false);
    // Reset form
    setNewProject({
      name: '', client: '', description: '', industry: categories[0] || 'Luxury Real Estate', role: '', timeline: '', tagsString: '',
      liveUrl: 'https://webdot.agency',
      image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80',
      imageSource: 'screenshot',
      status: 'draft', challenge: '', solution: '',
      resultsStr1: '32%', resultsLbl1: 'Fuel efficiency',
      resultsStr2: '2.5s', resultsLbl2: 'Average latency',
      resultsStr3: '50k', resultsLbl3: 'Active requests'
    });
  };

  // Sparkline mini SVG drawer
  const drawSparkline = (points: number[]) => {
    const width = 120;
    const height = 40;
    const maxVal = Math.max(...points, 1);
    const step = width / (points.length - 1);
    const coords = points.map((p, i) => {
      const x = i * step;
      const y = height - (p / maxVal) * (height - 6) - 3;
      return `${x},${y}`;
    });
    return (
      <svg className="w-[120px] h-[40px] opacity-80" viewBox={`0 0 ${width} ${height}`}>
        <polyline
          fill="none"
          stroke="#b4c5ff"
          strokeWidth="2.5"
          points={coords.join(' ')}
        />
      </svg>
    );
  };

  // Dynamic Weekly Performance chart generators
  const getSvgPathForSparkline = (points: number[]) => {
    if (!points || points.length === 0) return '';
    const width = 700;
    const height = 150;
    const maxVal = Math.max(...points, 1);
    const step = width / (points.length - 1);
    
    const coords = points.map((p, i) => {
      const x = i * step;
      // Scale y to leave padding
      const y = height - (p / maxVal) * (height - 40) - 20;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    
    return `M ${coords.join(' L ')}`;
  };

  const getSvgAreaPathForSparkline = (points: number[]) => {
    if (!points || points.length === 0) return '';
    const linePath = getSvgPathForSparkline(points);
    return `${linePath} L 700,150 L 0,150 Z`;
  };

  const renderCirclesForSparkline = (points: number[], color: string) => {
    if (!points || points.length === 0) return null;
    const width = 700;
    const height = 150;
    const maxVal = Math.max(...points, 1);
    const step = width / (points.length - 1);
    
    return points.map((p, i) => {
      const x = i * step;
      const y = height - (p / maxVal) * (height - 40) - 20;
      return (
        <circle 
          key={i} 
          cx={x.toFixed(1)} 
          cy={y.toFixed(1)} 
          r="4.5" 
          fill={color} 
          className="transition-all duration-300 hover:scale-150 hover:brightness-125" 
        />
      );
    });
  };

  if (!isAuthenticated) {
    return (
      <div className="relative w-full min-h-screen bg-[#050816] pt-28 pb-16 flex items-center justify-center overflow-hidden">
        {/* Ambient background blob */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/10 glow-blob z-0 pointer-events-none"></div>
        <div className="absolute inset-0 grid-pattern opacity-40 z-0 pointer-events-none"></div>

        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 w-full max-w-md p-8 glass-card rounded-3xl border border-white/10 shadow-2xl space-y-8"
        >
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-[10px] font-mono font-bold uppercase tracking-widest text-red-400">
              <ShieldAlert className="w-3.5 h-3.5" />
              RESTRICTED ENTRY GATEWAY
            </div>
            <h2 className="font-display text-2xl font-extrabold text-on-surface tracking-tight">
              WEBDot Security Terminal
            </h2>
            <p className="text-xs text-on-surface-variant max-w-xs mx-auto">
              Please enter credentials to unlock active command systems and catalog engines.
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider font-semibold">Terminal Passcode</label>
              <input 
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-on-surface text-center font-mono focus:outline-none focus:border-primary transition-all"
                required
              />
            </div>

            {loginError && (
              <p className="text-xs text-red-400 font-mono text-center">
                ❌ AUTH_ERROR: Credentials rejected.
              </p>
            )}

            <button 
              type="submit"
              className="w-full bg-primary text-background font-bold py-3.5 rounded-xl text-xs hover:brightness-110 active:scale-95 transition-all shadow-lg shadow-primary/10 flex items-center justify-center gap-1.5"
            >
              <Terminal className="w-4 h-4" /> Unlock Console
            </button>
          </form>

          <div className="border-t border-white/5 pt-4 text-center space-y-3">
            <div className="text-[10px] text-on-surface-variant font-mono">
              Demo Access Hint: <span className="text-primary font-bold">admin123</span> or <span className="text-secondary font-bold">webdot-admin</span>
            </div>
            <button 
              onClick={handleQuickBypass}
              className="text-[11px] font-bold text-on-surface/60 hover:text-white underline transition-colors"
            >
              Or Use Instant Demo Bypass &rarr;
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="relative w-full overflow-hidden bg-background pt-24 pb-16">
      
      {/* Grid Pattern Background overlay to look tech/brutalist */}
      <div className="absolute inset-0 grid-pattern opacity-60 z-0 pointer-events-none"></div>

      <div className="relative z-10 w-full max-w-7xl mx-auto px-gutter space-y-12">
        
        {/* Header Block with triggerable operations */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-white/5 pb-8">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white p-1.5 shadow-xl shadow-primary/20 border border-white/10 flex items-center justify-center shrink-0 mt-1">
              <img
                src="/assets/aistudio/web_9c82c5a3.png"
                alt="WEBDot Logo"
                className="w-full h-full object-contain select-none pointer-events-none"
              />
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-primary font-bold uppercase tracking-widest mb-1.5">
                <Terminal className="w-4 h-4 text-secondary" />
                SYSTEM PORTAL v4.12
              </div>
              <h1 className="font-display text-4xl md:text-5xl font-extrabold text-on-surface tracking-tighter">
                Agency Command Portal
              </h1>
              <p className="text-on-surface-variant text-sm mt-1">
                Active operational monitoring, testimonial orchestration queue, project catalogs, and real-time lead analytics.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 md:gap-4">
            {onLockPortal && (
              <button
                onClick={onLockPortal}
                className="flex items-center gap-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 px-5 py-3 rounded-xl font-bold text-xs transition-all active:scale-95"
                title="Immediately deauthorizes this browser and hides all Admin Portal entries from the navbar"
              >
                <EyeOff className="w-3.5 h-3.5" />
                Lock & Hide Portal
              </button>
            )}

            <button
              onClick={onTriggerMockTraffic}
              className="flex items-center gap-2 bg-secondary/15 hover:bg-secondary/25 border border-secondary/25 text-secondary px-5 py-3 rounded-xl font-bold text-xs transition-all active:scale-95"
            >
              <RefreshCw className="w-3.5 h-3.5 animate-spin-slow" />
              Inject Sample Lead & Traffic
            </button>
            
            <button
              onClick={() => setShowAddProjectModal(true)}
              className="flex items-center gap-2 bg-primary-container text-on-primary-container hover:brightness-110 px-5 py-3 rounded-xl font-bold text-xs transition-all active:scale-95 shadow-lg shadow-primary-container/15"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Add Catalog Item
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2.5 border-b border-white/5 pb-4">
          <button
            onClick={() => setActivePortalTab('operations')}
            className={`px-5 py-3 rounded-xl font-bold text-xs font-mono transition-all uppercase tracking-wider flex items-center gap-2 ${
              activePortalTab === 'operations' 
                ? 'bg-primary-container text-on-primary-container shadow-lg shadow-primary-container/10 border border-primary/20' 
                : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
            }`}
          >
            <Activity className="w-4 h-4" />
            Command Operations
          </button>

          <button
            onClick={() => {
              setActivePortalTab('sales_deals');
              fetchAdminDealsData();
            }}
            className={`px-5 py-3 rounded-xl font-bold text-xs font-mono transition-all uppercase tracking-wider flex items-center gap-2 ${
              activePortalTab === 'sales_deals' 
                ? 'bg-emerald-500/20 text-emerald-400 shadow-lg shadow-emerald-500/10 border border-emerald-500/30 font-extrabold' 
                : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Sales Deals & Lifecycle Verification
            {pendingDealsCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500 text-black font-extrabold animate-pulse">
                {pendingDealsCount} NEW
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setActivePortalTab('quotations');
              resetQuotationForm();
            }}
            className={`px-5 py-3 rounded-xl font-bold text-xs font-mono transition-all uppercase tracking-wider flex items-center gap-2 ${
              activePortalTab === 'quotations' 
                ? 'bg-primary-container text-on-primary-container shadow-lg shadow-primary-container/10 border border-primary/20' 
                : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
            }`}
          >
            <FileText className="w-4 h-4 text-secondary" />
            Quotation Document Portal
          </button>

          <button
            onClick={() => {
              setActivePortalTab('employees');
              fetchAdminEmployees();
            }}
            className={`px-5 py-3 rounded-xl font-bold text-xs font-mono transition-all uppercase tracking-wider flex items-center gap-2 ${
              activePortalTab === 'employees' 
                ? 'bg-purple-500/20 text-purple-300 shadow-lg shadow-purple-500/10 border border-purple-500/30 font-extrabold' 
                : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
            }`}
          >
            <Users className="w-4 h-4 text-purple-400" />
            Registered Employees & UPI Directory
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-purple-500/30 text-purple-300 font-extrabold border border-purple-500/30">
              {adminEmployees.length} STAFF
            </span>
          </button>
        </div>

        {activePortalTab === 'operations' ? (
          <>
            {/* METRICS ROW (4 Cards) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat) => (
            <div key={stat.id} className="glass-card p-6 rounded-2xl flex justify-between items-center relative overflow-hidden group">
              <div className="space-y-2">
                <span className="text-xs text-on-surface-variant uppercase tracking-wider font-semibold block">{stat.label}</span>
                <div className="font-display text-3xl font-extrabold text-on-surface flex items-baseline gap-2">
                  {stat.value}
                  <span className={`text-xs font-mono font-bold ${stat.status === 'growth' ? 'text-primary' : 'text-on-surface-variant/70'}`}>
                    {stat.change}
                  </span>
                </div>
              </div>
              <div>
                {drawSparkline(stat.sparkline)}
              </div>
            </div>
          ))}
        </div>

        {/* THE CORE ANALYTICS GRAPH SECTION */}
        <div className="glass-card p-8 rounded-3xl space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/5 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-primary animate-ping"></span>
                <h3 className="font-display text-lg font-bold text-on-surface">Weekly Strategic Performance & Lead Generation</h3>
              </div>
              <p className="text-xs text-on-surface-variant">Real-time performance tracking of incoming inquiries against historical SEO organic traffic vectors.</p>
            </div>
            
            <div className="flex items-center gap-4 text-xs font-mono">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-primary"></span>
                <span className="text-on-surface-variant">Client Inquiries</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-secondary"></span>
                <span className="text-on-surface-variant">Mock Session Hits (x100)</span>
              </div>
            </div>
          </div>

          {/* CUSTOM STYLISH SVG GRAPH AREA */}
          <div className="w-full h-64 relative bg-background/50 rounded-2xl border border-white/5 p-4 flex flex-col justify-between overflow-hidden">
            {/* Grid background lines */}
            <div className="absolute inset-x-0 top-1/4 border-t border-white/5"></div>
            <div className="absolute inset-x-0 top-2/4 border-t border-white/5"></div>
            <div className="absolute inset-x-0 top-3/4 border-t border-white/5"></div>
            
            {/* SVG Visualizer */}
            <div className="w-full h-44 relative mt-4">
              {(() => {
                const leadStat = stats.find(s => s.id === 'leads');
                const visitorStat = stats.find(s => s.id === 'visitors');

                const leadSpark = leadStat ? leadStat.sparkline : [15, 5, 12, 8, 15, 5, 10];
                const visitorSpark = visitorStat ? visitorStat.sparkline : [18, 10, 15, 5, 12, 8, 15];

                return (
                  <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 700 150">
                    {/* Area primary */}
                    <path
                      d={getSvgAreaPathForSparkline(leadSpark)}
                      fill="url(#primaryGrad)"
                      opacity="0.15"
                      className="transition-all duration-500"
                    />
                    {/* Area secondary */}
                    <path
                      d={getSvgAreaPathForSparkline(visitorSpark)}
                      fill="url(#secondaryGrad)"
                      opacity="0.1"
                      className="transition-all duration-500"
                    />

                    {/* Line primary */}
                    <path
                      d={getSvgPathForSparkline(leadSpark)}
                      fill="none"
                      stroke="#b4c5ff"
                      strokeWidth="3"
                      strokeLinecap="round"
                      className="transition-all duration-500"
                    />
                    
                    {/* Line secondary */}
                    <path
                      d={getSvgPathForSparkline(visitorSpark)}
                      fill="none"
                      stroke="#d2bbff"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray="4 4"
                      className="transition-all duration-500"
                    />

                    {/* Dot markers */}
                    {renderCirclesForSparkline(leadSpark, "#b4c5ff")}
                    {renderCirclesForSparkline(visitorSpark, "#d2bbff")}

                    <defs>
                      <linearGradient id="primaryGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#b4c5ff" />
                        <stop offset="100%" stopColor="#b4c5ff" stopOpacity="0" />
                      </linearGradient>
                      <linearGradient id="secondaryGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#d2bbff" />
                        <stop offset="100%" stopColor="#d2bbff" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                  </svg>
                );
              })()}
            </div>

            {/* X Axis Labels */}
            <div className="flex justify-between text-[10px] font-mono text-on-surface-variant font-bold border-t border-white/5 pt-2">
              <span>MON</span>
              <span>TUE</span>
              <span>WED</span>
              <span>THU</span>
              <span>FRI</span>
              <span>SAT</span>
              <span>SUN</span>
            </div>
          </div>
        </div>

        {/* BOTTOM HALF MODULES */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT: Project catalogs (col-span-7) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold text-on-surface">Live Case-Study Catalogs</h2>
                <p className="text-xs text-on-surface-variant">Toggle display status or manage live projects dynamically on the landing grid.</p>
              </div>

              {/* Status table filter */}
              <div className="flex gap-1.5 bg-surface-container-low p-1 rounded-xl border border-white/5">
                {(['all', 'published', 'draft', 'pending'] as const).map(f => (
                  <button
                    key={f}
                    onClick={() => setProjectFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-[10px] uppercase font-bold tracking-wider transition-all ${
                      projectFilter === f
                        ? 'bg-primary text-background'
                        : 'text-on-surface-variant hover:text-white'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {/* Projects list */}
            <div className="glass-card rounded-2xl overflow-hidden border border-white/5">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-white/5 bg-white/[0.02] text-xs uppercase tracking-widest text-on-surface-variant font-semibold">
                      <th className="py-4 px-6">Name</th>
                      <th className="py-4 px-6">Industry</th>
                      <th className="py-4 px-6">Status</th>
                      <th className="py-4 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredProjects.map((p) => (
                      <tr key={p.id} className="hover:bg-white/[0.01] transition-colors group">
                        <td className="py-4 px-6">
                          <div className="font-semibold text-on-surface">{p.name}</div>
                          <div className="text-xs text-on-surface-variant font-mono">{p.client}</div>
                        </td>
                        <td className="py-4 px-6 text-on-surface-variant text-xs font-medium">
                          {p.industry}
                        </td>
                        <td className="py-4 px-6">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            p.status === 'published' 
                              ? 'bg-primary/10 text-primary border border-primary/20' 
                              : p.status === 'pending'
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                              : 'bg-white/5 text-on-surface-variant border border-white/10'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${p.status === 'published' ? 'bg-primary' : p.status === 'pending' ? 'bg-amber-400' : 'bg-on-surface-variant/60'}`}></span>
                            {p.status}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {p.status === 'pending' ? (
                              <button
                                onClick={() => onApproveProject(p.id)}
                                title="Approve & Publish case study"
                                className="p-2 rounded-lg bg-primary/10 hover:bg-primary/20 border border-primary/20 text-primary transition-all"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                            ) : (
                              <button
                                onClick={() => onToggleProjectStatus(p.id)}
                                title={p.status === 'published' ? 'Draft case study' : 'Publish case study'}
                                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-on-surface-variant hover:text-white transition-all"
                              >
                                {p.status === 'published' ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            )}
                            <button
                              onClick={() => onDeleteProject(p.id)}
                              title="Delete case study"
                              className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 hover:text-red-300 transition-all"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* AI Website Cost Estimator Card */}
            <div className="glass-card p-6 md:p-8 rounded-3xl space-y-6 border border-white/5 bg-surface-container-low mt-8">
              <div className="flex items-center justify-between border-b border-white/5 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-primary animate-pulse" />
                    <h3 className="font-display text-lg font-bold text-on-surface">AI Client Web Cost Estimator</h3>
                  </div>
                  <p className="text-xs text-on-surface-variant">Analyze a live client website to generate accurate development estimates, complexity scores, and pitch points.</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider font-semibold">Target URL</label>
                  <div className="relative">
                    <Globe className="absolute left-4 top-3.5 w-4 h-4 text-on-surface-variant" />
                    <input 
                      type="text"
                      value={calculatorUrl}
                      onChange={(e) => setCalculatorUrl(e.target.value)}
                      placeholder="e.g. apple.com, striping.io, customclientsite.org"
                      className="w-full bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-3 text-sm text-on-surface focus:outline-none focus:border-primary transition-all placeholder-on-surface-variant/40"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider font-semibold">Additional Client Context / Tech Preferences</label>
                  <textarea 
                    rows={3}
                    value={calculatorNotes}
                    onChange={(e) => setCalculatorNotes(e.target.value)}
                    placeholder="e.g. Include custom checkout, support Stripe split routing, requires content management backend with headless Strapi..."
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-on-surface focus:outline-none focus:border-primary transition-all resize-none placeholder-on-surface-variant/40"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider font-semibold">Target Regional Market Pricing</label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {[
                      { code: 'US', label: 'US / Global', desc: 'USD ($) • Premium US Rates', icon: '🇺🇸' },
                      { code: 'IN', label: 'Indian Domestic', desc: 'INR (₹) • Startup & Local Rates', icon: '🇮🇳' },
                      { code: 'EU', label: 'European Union', desc: 'EUR (€) • GDPR & high UX focus', icon: '🇪🇺' }
                    ].map((m) => (
                      <button
                        key={m.code}
                        type="button"
                        onClick={() => setCalculatorMarket(m.code as any)}
                        className={`p-3.5 rounded-xl border text-left transition-all relative flex flex-col justify-between min-h-20 cursor-pointer ${
                          calculatorMarket === m.code
                            ? 'border-primary bg-primary/5 text-on-surface'
                            : 'border-white/5 bg-white/[0.02] hover:bg-white/[0.04] text-on-surface-variant'
                        }`}
                      >
                        <div className="flex justify-between items-center w-full gap-1">
                          <span className="text-xs font-bold leading-tight">{m.label}</span>
                          <span className="text-sm shrink-0">{m.icon}</span>
                        </div>
                        <span className="text-[10px] font-mono text-on-surface-variant opacity-85 leading-tight mt-1">{m.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {calcError && (
                  <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-400 font-mono">
                    ⚠️ Error: {calcError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={isCalculating || !calculatorUrl.trim()}
                  onClick={triggerCalculation}
                  className={`w-full font-bold py-3.5 rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    isCalculating || !calculatorUrl.trim()
                      ? 'bg-white/5 text-on-surface-variant/50 border border-white/5 cursor-not-allowed'
                      : 'bg-primary text-background hover:brightness-110 active:scale-98 shadow-lg shadow-primary/15'
                  }`}
                >
                  {isCalculating ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{calculationProgress}</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      <span>Scan URL & Calculate Cost</span>
                    </>
                  )}
                </button>
              </div>

              {/* ESTIMATION RESULTS PANELS */}
              {calculationResult && (
                <motion.div 
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6 pt-4 border-t border-white/5"
                >
                  {/* Scan Status Badge Notification */}
                  {calculatorScanSuccess !== null && (
                    <div className={`p-3.5 rounded-xl text-xs flex items-center gap-2.5 border ${
                      calculatorScanSuccess 
                        ? 'bg-emerald-500/5 border-emerald-500/10 text-emerald-400' 
                        : 'bg-amber-500/5 border-amber-500/10 text-amber-400'
                    }`}>
                      <span className="text-sm shrink-0">{calculatorScanSuccess ? '🌐' : '💡'}</span>
                      <div className="space-y-0.5">
                        <div className="font-bold">
                          {calculatorScanSuccess ? 'Website Successfully Scanned' : 'AI Spec-Heuristic Engine Activated'}
                        </div>
                        <p className="text-[11px] text-on-surface-variant leading-relaxed opacity-90">
                          {calculatorScanSuccess 
                            ? 'Page nodes, structural frameworks, and DOM trees analyzed.' 
                            : 'Target URL offline or unresolvable. Pricing calculated via architectural heuristics.'}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-primary/5 border border-primary/10 p-5 rounded-2xl">
                    <div className="space-y-1">
                      <span className="text-[10px] font-mono text-primary uppercase tracking-wider font-bold">Recommended Pricing Bracket ({calculationResult.currency || 'USD'})</span>
                      <h4 className="font-display text-2xl sm:text-3xl font-extrabold text-on-surface flex items-baseline gap-1">
                        {calculationResult.currencySymbol || '$'}{calculationResult.estimatedCostMin?.toLocaleString()} 
                        <span className="text-sm font-normal text-on-surface-variant px-1">to</span> 
                        {calculationResult.currencySymbol || '$'}{calculationResult.estimatedCostMax?.toLocaleString()}
                      </h4>
                    </div>
                    <div className="text-left sm:text-right space-y-1">
                      <span className="text-[10px] font-mono text-secondary uppercase tracking-wider font-bold block">Production Timeline</span>
                      <span className="font-display text-lg font-bold text-on-surface">
                        {calculationResult.timelineWeeksMin} - {calculationResult.timelineWeeksMax} Weeks
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-white/[0.02] border border-white/5 p-4 rounded-xl space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs text-on-surface-variant">
                        <Activity className="w-3.5 h-3.5 text-secondary" />
                        <span className="font-mono text-[10px] uppercase font-bold">Complexity Matrix</span>
                      </div>
                      <div className="font-bold text-sm text-on-surface">{calculationResult.complexity}</div>
                    </div>

                    <div className="bg-white/[0.02] border border-white/5 p-4 rounded-xl space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs text-on-surface-variant">
                        <Cpu className="w-3.5 h-3.5 text-primary" />
                        <span className="font-mono text-[10px] uppercase font-bold">Architecture Model</span>
                      </div>
                      <div className="font-bold text-sm text-on-surface">{calculationResult.architecture}</div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider font-bold">Detected Key Features</span>
                    <div className="flex flex-wrap gap-2">
                      {calculationResult.keyFeaturesDetected?.map((feature: string, idx: number) => (
                        <span key={`f-${idx}`} className="text-2xs font-mono text-on-surface-variant bg-white/5 border border-white/5 px-2.5 py-1 rounded-lg">
                          ✦ {feature}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider font-bold">Suggested Tech Stack</span>
                    <div className="flex flex-wrap gap-2">
                      {calculationResult.techStack?.map((tech: string, idx: number) => (
                        <span key={`t-${idx}`} className="text-2xs font-mono text-primary bg-primary/10 border border-primary/10 px-2.5 py-1 rounded-lg font-bold">
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <span className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider font-bold block">Detailed Effort Breakdown</span>
                    <div className="space-y-2.5">
                      {calculationResult.costBreakdown?.map((phase: any, idx: number) => (
                        <div key={`p-${idx}`} className="bg-white/[0.01] border border-white/5 p-3 rounded-xl flex items-center justify-between text-xs gap-4">
                          <div className="space-y-0.5 max-w-md">
                            <div className="font-bold text-on-surface">{phase.category}</div>
                            <div className="text-[11px] text-on-surface-variant line-clamp-1">{phase.details}</div>
                          </div>
                          <div className="font-mono font-bold text-primary shrink-0">
                            {calculationResult.currencySymbol || '$'}{phase.cost?.toLocaleString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-primary/5 border border-primary/10 p-4 rounded-xl space-y-2">
                    <span className="text-[10px] font-mono text-primary uppercase tracking-wider font-bold block">Pitch Strategy & Negotiation Hooks</span>
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      {calculationResult.monetizationAdvice}
                    </p>
                  </div>

                  <div className="border border-white/5 p-4 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white/[0.01]">
                    <div className="space-y-1">
                      <span className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider font-semibold block">Suggested Monthly Support SLA</span>
                      <div className="text-xs text-on-surface-variant font-medium">
                        Retainer coverage: <span className="text-on-surface font-semibold">{calculationResult.maintenanceModel?.servicesIncluded?.slice(0, 3).join(', ')}</span>
                      </div>
                    </div>
                    <div className="font-mono text-sm font-bold text-secondary text-right">
                      {calculationResult.currencySymbol || '$'}{calculationResult.maintenanceModel?.monthlyCost}/mo
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => handlePopulateCatalog(calculationResult)}
                      className="w-full bg-primary/10 border border-primary/20 text-primary hover:brightness-110 font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>Export to Case Studies Draft Wizard</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </div>
          </div>

          {/* RIGHT: Operational feedback channels (col-span-5) */}
          <div className="lg:col-span-5 space-y-8">
            
            {/* Case Studies Approval Queue */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-bold text-on-surface flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-primary" />
                    Case-Study Approval Queue
                  </h3>
                  <p className="text-xs text-on-surface-variant">Review project/case study submissions from customers or clients.</p>
                </div>
              </div>

              <div className="space-y-4">
                {projects.filter(p => p.status === 'pending').length === 0 ? (
                  <div className="glass-card p-8 rounded-2xl text-center space-y-2 bg-surface-container-low border border-white/5">
                    <CheckCircle className="w-8 h-8 text-primary mx-auto mb-1 opacity-80" />
                    <p className="text-xs text-on-surface font-semibold">Project Queue Clear</p>
                    <p className="text-[10px] text-on-surface-variant">No client-submitted project studies are currently awaiting verification.</p>
                  </div>
                ) : (
                  projects.filter(p => p.status === 'pending').map((proj) => (
                    <motion.div 
                      key={proj.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="glass-card p-6 rounded-2xl space-y-4 border-l-2 border-l-primary bg-surface-container-low"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <div className="font-semibold text-on-surface text-sm">{proj.name}</div>
                          <div className="text-xs text-on-surface-variant font-mono">By {proj.client} ({proj.industry})</div>
                        </div>
                        <span className="text-[10px] font-mono text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                          {proj.timeline}
                        </span>
                      </div>
                      
                      <p className="text-xs text-on-surface-variant line-clamp-3 leading-relaxed">
                        {proj.description}
                      </p>

                      {proj.results && proj.results.length > 0 && (
                        <div className="bg-white/[0.02] border border-white/5 p-3 rounded-xl flex items-center justify-between text-xs font-mono">
                          <span className="text-on-surface-variant">Metric:</span>
                          <span className="font-bold text-primary">{proj.results[0].value} <span className="text-on-surface-variant font-normal">({proj.results[0].label})</span></span>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1.5">
                        {proj.tags.slice(0, 3).map(t => (
                          <span key={t} className="text-[9px] font-mono text-on-surface-variant bg-white/5 px-2 py-0.5 rounded">
                            {t}
                          </span>
                        ))}
                      </div>
                      
                      <div className="flex items-center gap-2.5 pt-2 border-t border-white/5">
                        <button
                          onClick={() => onApproveProject(proj.id)}
                          className="flex-1 bg-primary text-background font-bold py-2 rounded-xl text-2xs transition-all hover:brightness-110 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve & Publish
                        </button>
                        <button
                          onClick={() => onDeleteProject(proj.id)}
                          className="flex-1 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 font-bold py-2 rounded-xl text-2xs transition-all flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Reject / Delete
                        </button>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </div>

            {/* Testimonials Approval Queue */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-bold text-on-surface flex items-center gap-2">
                    <Star className="w-5 h-5 text-secondary" />
                    Review Authorization Feed
                  </h3>
                  <p className="text-xs text-on-surface-variant">Review client testimonials. Approved ones move immediately to the landing page carousel.</p>
                </div>
              </div>

              <div className="space-y-4">
                {testimonials.filter(t => t.status === 'pending').length === 0 ? (
                  <div className="glass-card p-8 rounded-2xl text-center space-y-2 bg-surface-container-low">
                    <CheckCircle className="w-8 h-8 text-primary mx-auto mb-1 opacity-80" />
                    <p className="text-xs text-on-surface font-semibold">Queue Clear</p>
                    <p className="text-[10px] text-on-surface-variant">All submitted user feedback have been authorized or rejected.</p>
                  </div>
                ) : (
                  testimonials.filter(t => t.status === 'pending').map((test) => (
                    <motion.div 
                      key={test.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="glass-card p-6 rounded-2xl space-y-4 border-l-2 border-l-secondary"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center font-bold font-display text-sm">
                          {test.initials}
                        </div>
                        <div>
                          <div className="font-semibold text-on-surface text-sm">{test.name}</div>
                          <div className="text-xs text-on-surface-variant font-mono">{test.company}</div>
                        </div>
                      </div>
                      <p className="text-xs text-on-surface-variant italic leading-relaxed">
                        "{test.text}"
                      </p>
                      
                      <div className="flex items-center gap-2.5 pt-2 border-t border-white/5">
                        <button
                          onClick={() => onApproveTestimonial(test.id)}
                          className="flex-1 bg-primary/10 hover:bg-primary/20 border border-primary/20 text-primary font-bold py-2 rounded-xl text-2xs transition-all flex items-center justify-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => onRejectTestimonial(test.id)}
                          className="flex-1 bg-white/5 hover:bg-white/10 border border-white/10 text-on-surface-variant font-bold py-2 rounded-xl text-2xs transition-all flex items-center justify-center gap-1"
                        >
                          <Ban className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </div>

            {/* Inquiries Leads Stream */}
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-on-surface flex items-center gap-2">
                  <Mail className="w-5 h-5 text-tertiary" />
                  Live Leads & Scheduler Requests
                </h3>
                <p className="text-xs text-on-surface-variant font-medium">Real-time repository of booked consulting calls and lead submissions.</p>
              </div>

              <div className="space-y-4 max-h-[350px] overflow-y-auto custom-scrollbar pr-2">
                {inquiries.length === 0 ? (
                  <div className="glass-card p-8 rounded-2xl text-center space-y-2 bg-surface-container-low">
                    <p className="text-xs text-on-surface-variant">No inquiries on record.</p>
                  </div>
                ) : (
                  inquiries.map((inq) => (
                    <motion.div 
                      key={inq.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="glass-card p-5 rounded-2xl space-y-3 relative group"
                    >
                      <button
                        onClick={() => onDeleteInquiry(inq.id)}
                        className="absolute top-4 right-4 p-1.5 rounded-lg bg-white/5 hover:bg-red-500/10 text-on-surface-variant hover:text-red-400 border border-transparent hover:border-red-500/15 opacity-0 group-hover:opacity-100 transition-all duration-300"
                        title="Mark inquiry handled"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      <div className="space-y-1">
                        <span className="text-[10px] font-mono uppercase bg-tertiary/10 text-tertiary px-2 py-0.5 rounded border border-tertiary/10">
                          {inq.service}
                        </span>
                        <h4 className="font-bold text-on-surface text-sm pt-1">{inq.fullName}</h4>
                        <p className="text-xs text-on-surface-variant font-mono">{inq.email}</p>
                      </div>
                      
                      <p className="text-xs text-on-surface-variant leading-relaxed bg-white/[0.02] p-3 rounded-xl border border-white/5">
                        {inq.message}
                      </p>

                      <div className="text-[10px] text-on-surface-variant/70 font-mono text-right">
                        Received: {inq.date}
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </div>

            {/* Project Categories Manager */}
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-on-surface flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-xl">category</span>
                  Project Categories Manager
                </h3>
                <p className="text-xs text-on-surface-variant">Add, view, and purge categories used for filtering case-study catalogs dynamically.</p>
              </div>

              <div className="glass-card p-6 rounded-2xl bg-surface-container-low border border-white/5 space-y-4">
                {/* Add Category Form */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="E.g. AI Logistics, Fintech"
                    value={panelNewCategoryName}
                    onChange={(e) => setPanelNewCategoryName(e.target.value)}
                    onKeyDown={async (e) => {
                      if (e.key === 'Enter') {
                        const trimmed = panelNewCategoryName.trim();
                        if (trimmed && onAddCategory) {
                          await onAddCategory(trimmed);
                          setPanelNewCategoryName('');
                        }
                      }
                    }}
                    className="flex-1 bg-[#11131b] border border-white/10 rounded-xl px-4 py-2 text-xs text-on-surface focus:outline-none focus:border-primary transition-all"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const trimmed = panelNewCategoryName.trim();
                      if (trimmed && onAddCategory) {
                        await onAddCategory(trimmed);
                        setPanelNewCategoryName('');
                      }
                    }}
                    className="bg-primary hover:brightness-110 text-background px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1"
                  >
                    Add
                  </button>
                </div>

                {/* List of categories with delete buttons */}
                <div className="flex flex-wrap gap-2 pt-1 max-h-[160px] overflow-y-auto custom-scrollbar">
                  {categories.map((cat) => (
                    <div
                      key={cat}
                      className="flex items-center gap-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl px-3 py-1 text-xs text-on-surface transition-all group/tag"
                    >
                      <span className="font-mono text-[11px] font-semibold text-on-surface-variant group-hover/tag:text-white transition-all">{cat}</span>
                      {onDeleteCategory && (
                        <button
                          type="button"
                          onClick={() => onDeleteCategory(cat)}
                          className="text-on-surface-variant hover:text-red-400 p-0.5 rounded transition-all focus:outline-none cursor-pointer"
                          title={`Delete category: ${cat}`}
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12"></path>
                          </svg>
                        </button>
                      )}
                    </div>
                  ))}
                  {categories.length === 0 && (
                    <div className="text-xs text-on-surface-variant text-center w-full py-4 font-mono">
                      No categories registered in the database.
                    </div>
                  )}
                </div>
              </div>
            </div>

          </div>

        </div>

        {/* SUPABASE DATABASE TABLES & FULL BACKUP SYNC */}
        <div className="glass-card p-6 md:p-8 rounded-3xl space-y-5 border border-emerald-500/20 bg-emerald-950/10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5 text-emerald-400" />
                <h3 className="font-display text-lg font-bold text-on-surface">
                  Supabase Database Tables & Backup Sync
                </h3>
              </div>
              <p className="text-xs text-on-surface-variant max-w-2xl">
                Save all existing agency records across all 14 database tables (projects, testimonials, inquiries, metrics, categories, quotations, employees, deals, delivery phases, payouts, agents, notifications, and logs) into your connected Supabase database.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleCopySupabaseSchema}
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono font-bold text-on-surface flex items-center gap-2 cursor-pointer"
              >
                {copiedSchemaSql ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-primary" />}
                <span>{copiedSchemaSql ? 'SQL Copied' : 'Copy schema.sql'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadSupabaseSchema}
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono font-bold text-on-surface flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-secondary" />
                <span>Download schema.sql</span>
              </button>

              <button
                type="button"
                onClick={handleSyncAllToSupabase}
                disabled={isSyncingSupabase}
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:brightness-110 text-black font-extrabold text-xs flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/20 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSupabase ? 'animate-spin' : ''}`} />
                <span>{isSyncingSupabase ? 'Saving Database...' : 'Save Existing Database to Supabase'}</span>
              </button>
            </div>
          </div>

          {supabaseSyncResult && (
            <div className="space-y-4">
              {supabaseSyncResult.error && !supabaseSyncResult.syncedCounts && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs space-y-1">
                  <div className="font-bold">Action Needed on Server Environment</div>
                  <p>{supabaseSyncResult.error}</p>
                </div>
              )}

              {supabaseSyncResult.needsSchemaSetup && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs space-y-1">
                  <div className="font-bold">Run SQL Schema in Supabase First</div>
                  <p>
                    Click <strong>Copy schema.sql</strong> above, paste it into your Supabase Dashboard &rarr; SQL Editor, click <strong>Run</strong>, and then click <strong>Save Existing Database to Supabase</strong> again.
                  </p>
                </div>
              )}

              {supabaseSyncResult.syncedCounts && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className={supabaseSyncResult.success ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                      {supabaseSyncResult.success
                        ? `All 14 tables synced (${supabaseSyncResult.totalSynced || 0} total records saved)`
                        : `Partial sync completed (${supabaseSyncResult.totalSynced || 0} records saved)`}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                    {Object.entries(supabaseSyncResult.syncedCounts).map(([tableName, count]) => {
                      const err = supabaseSyncResult.errors?.[tableName];
                      return (
                        <div
                          key={tableName}
                          className={`p-3 rounded-xl border text-xs font-mono ${
                            err
                              ? 'bg-red-500/10 border-red-500/30 text-red-300'
                              : 'bg-[#050811] border-white/10 text-on-surface'
                          }`}
                          title={err || `${tableName}: ${count} records synced`}
                        >
                          <div className="text-[10px] text-on-surface-variant truncate">{tableName}</div>
                          <div className="font-bold text-sm mt-0.5">{err ? 'Error' : count}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* INTERACTIVE CONSOLE TERMINAL MODULE */}
        <div className="glass-card p-6 md:p-8 rounded-3xl space-y-4 border border-white/10 relative overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/5 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Terminal className="w-5 h-5 text-secondary" />
                <h3 className="font-display text-lg font-bold text-on-surface">Live Diagnostic Console & Command Line</h3>
              </div>
              <p className="text-xs text-on-surface-variant">Execute micro-terminal command lines or monitor system stdout events.</p>
            </div>
            
            {/* Control indicators */}
            <div className="flex gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500/40"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/40"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-green-500/40"></span>
            </div>
          </div>

          <div className="bg-[#050811] border border-white/5 rounded-2xl p-5 font-mono text-xs text-green-400 space-y-2 h-72 overflow-y-auto custom-scrollbar flex flex-col justify-between">
            <div className="space-y-1.5">
              {/* Event Stream logs */}
              {systemLogs.map((log, idx) => (
                <div key={`sys-${idx}`} className="opacity-70 text-on-surface-variant">
                  {log}
                </div>
              ))}

              {/* Input Command executions */}
              {terminalHistory.map((hist, idx) => (
                <div key={`hist-${idx}`} className={hist.startsWith('admin@webdot') ? 'text-primary font-semibold' : 'text-green-300'}>
                  {hist}
                </div>
              ))}

              {/* Invisible anchor for scrolling */}
              <div ref={terminalBottomRef} />
            </div>

            {/* Prompt Line */}
            <form onSubmit={handleCommandSubmit} className="flex items-center gap-2 pt-4 border-t border-white/5 mt-auto">
              <span className="text-primary font-bold">admin@webdot:~$</span>
              <input 
                type="text"
                value={consoleInput}
                onChange={(e) => setConsoleInput(e.target.value)}
                placeholder="Type /help for diagnostic commands list..."
                className="flex-1 bg-transparent border-none outline-none text-green-400 font-mono text-xs focus:ring-0 placeholder-green-700"
                autoComplete="off"
                spellCheck="false"
              />
            </form>
          </div>
        </div>

      </>
    ) : activePortalTab === 'sales_deals' ? (
      <div className="space-y-10 animate-fadeIn">
        {/* TOP STATUS HEADER */}
        <div className="glass-card p-6 rounded-3xl border border-emerald-500/20 bg-emerald-950/20 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-2xs font-mono font-bold uppercase">
              <ShieldCheck className="w-3.5 h-3.5" />
              SUPER ADMIN CONTROL CENTER
            </div>
            <h2 className="font-display text-2xl font-extrabold text-on-surface">
              Sales Deals & Project Lifecycle Management
            </h2>
            <p className="text-xs text-on-surface-variant max-w-2xl">
              Verify client advance payments (40%), approve submitted sales deals, manage phase progress (UI/UX &rarr; Dev &rarr; Launch), and clear 10% commission payouts.
            </p>
          </div>
          
          <button
            onClick={fetchAdminDealsData}
            className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-xs font-mono text-on-surface flex items-center gap-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingDeals ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </div>

        {/* SECTION 1: PENDING SALES DEALS VERIFICATION */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-bold text-on-surface flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-400" />
                Pending Deals Verification Queue ({pendingDealsCount})
              </h3>
              <p className="text-xs text-on-surface-variant">Review agent submission details and payment proof before authorizing project creation.</p>
            </div>
          </div>

          {adminDeals.filter(d => d.status === 'Waiting For Admin Approval').length === 0 ? (
            <div className="glass-card p-8 rounded-2xl text-center space-y-2 bg-surface-container-low border border-white/5">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
              <p className="text-sm font-semibold text-on-surface">No Client-Approved Deals Requiring Verification</p>
              <p className="text-xs text-on-surface-variant">Deals created by employees appear here automatically once the respected client approves via their shareable link.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6">
              {adminDeals.filter(d => d.status === 'Waiting For Admin Approval').map((deal) => {
                const phoneVal = deal.phone || (deal as any).clientPhone || 'N/A';
                const emailVal = deal.email || (deal as any).clientEmail || 'N/A';
                const waVal = deal.whatsapp || (deal as any).clientWhatsapp || phoneVal;
                const payMethod = deal.paymentMethod || (deal as any).paymentMode || 'UPI';
                const proofUrl = deal.paymentScreenshot || (deal as any).screenshotProofUrl || '';
                const totalVal = deal.totalProjectValue ?? (deal as any).totalValue ?? 0;

                return (
                <motion.div
                  key={deal.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="glass-card p-6 rounded-3xl border border-amber-500/30 bg-amber-950/10 space-y-6"
                >
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/10 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-1 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono text-xs font-bold">
                          {deal.srNumber}
                        </span>
                        {deal.clientApproved && (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono text-[10px] font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Client Approved {deal.clientApprovedBy ? `(${deal.clientApprovedBy})` : ''}
                          </span>
                        )}
                        {deal.quotationId && (
                          <span className="px-2.5 py-1 rounded-full bg-primary/15 text-primary border border-primary/30 font-mono text-[10px] font-bold">
                            Quote: {deal.quotationId}
                          </span>
                        )}
                        <h4 className="font-display text-lg font-bold text-on-surface">
                          {deal.companyName} ({deal.clientName})
                        </h4>
                      </div>
                      <p className="text-xs text-on-surface-variant mt-1 font-mono">
                        Agent: <span className="text-primary font-bold">{deal.employeeName} ({deal.employeeCode})</span> &bull; Submitted: {new Date(deal.createdAt).toLocaleDateString()}
                        {deal.clientApprovedAt && (
                          <> &bull; <span className="text-emerald-400">Client Signed: {new Date(deal.clientApprovedAt).toLocaleString()}</span></>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => handleRejectDeal(deal.id)}
                        className="px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" /> Reject Deal
                      </button>

                      <button
                        onClick={() => handleApproveDeal(deal)}
                        className="px-5 py-2.5 rounded-xl bg-emerald-500 text-black font-extrabold text-xs hover:brightness-110 flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Verify Payment & Launch Project
                      </button>
                    </div>
                  </div>

                  {/* DEAL DETAILS GRID */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-background/50 p-4 rounded-2xl border border-white/5 text-xs">
                    <div>
                      <span className="text-2xs font-mono text-on-surface-variant uppercase block">Contact Details</span>
                      <p className="font-semibold text-on-surface mt-0.5">{phoneVal}</p>
                      <p className="text-on-surface-variant font-mono">{emailVal}</p>
                      <p className="text-emerald-400 font-mono">WA: {waVal}</p>
                    </div>

                    <div>
                      <span className="text-2xs font-mono text-on-surface-variant uppercase block">Scope & Category</span>
                      <p className="font-semibold text-on-surface mt-0.5">{deal.projectType}</p>
                      <p className="text-on-surface-variant">Vertical: {deal.businessType}</p>
                      {deal.yearlyHostingFee ? (
                        <p className="text-blue-400 font-mono text-[11px] mt-1">Yearly Hosting: ₹{Number(deal.yearlyHostingFee).toLocaleString()}/yr</p>
                      ) : null}
                    </div>

                    <div>
                      <span className="text-2xs font-mono text-on-surface-variant uppercase block">Commercial Breakdown</span>
                      <p className="text-on-surface-variant line-through">₹{(totalVal ?? 0).toLocaleString()}</p>
                      <p className="font-bold text-emerald-400">Final: ₹{(deal.finalAmount ?? 0).toLocaleString()} (Disc: ₹{(deal.discount ?? 0).toLocaleString()})</p>
                      <p className="text-amber-400 font-mono font-bold mt-1">40% Advance Paid: ₹{(deal.advanceReceived ?? 0).toLocaleString()}</p>
                    </div>

                    <div>
                      <span className="text-2xs font-mono text-on-surface-variant uppercase block">Payment Verification Proof</span>
                      <p className="font-semibold text-on-surface mt-0.5">Mode: <span className="uppercase text-primary">{payMethod}</span></p>
                      <p className="text-xs font-mono text-emerald-300 font-bold">UTR: {deal.transactionId}</p>
                      {proofUrl && (
                        <a 
                          href={proofUrl} 
                          target="_blank" 
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-2xs text-secondary hover:underline font-mono font-bold mt-1"
                        >
                          <ExternalLink className="w-3 h-3" /> View Payment Receipt
                        </a>
                      )}
                    </div>
                  </div>
                </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* SECTION 2: ALL APPROVED PROJECTS & LIFECYCLE CONTROLLER */}
        <div className="space-y-4 pt-6 border-t border-white/10">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold text-on-surface flex items-center gap-2">
              <Layers className="w-5 h-5 text-primary" />
              Project Lifecycle Phase Manager & Commission Release
            </h3>
            <p className="text-xs text-on-surface-variant">Track project delivery through UI/UX, Development, Launch, and mark 10% agent commission approvals.</p>
          </div>

          <div className="glass-card rounded-3xl border border-white/10 overflow-hidden bg-surface-container-low">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.02] text-on-surface-variant font-mono text-2xs uppercase">
                    <th className="p-4 pl-6">Project ID</th>
                    <th className="p-4">Client & Company</th>
                    <th className="p-4">Agent</th>
                    <th className="p-4">Value / Advance</th>
                    <th className="p-4">Current Lifecycle Phase</th>
                    <th className="p-4">10% Agent Commission</th>
                    <th className="p-4 text-right pr-6">Phase Control Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {adminProjects.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-on-surface-variant">
                        No active projects recorded. Approve pending deals above to start a project.
                      </td>
                    </tr>
                  ) : (
                    adminProjects.map((proj) => (
                      <tr key={proj.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="p-4 pl-6 font-mono font-bold text-primary">{proj.id}</td>
                        <td className="p-4">
                          <div className="font-bold text-on-surface">{proj.companyName}</div>
                          <div className="text-[10px] text-on-surface-variant font-mono">{proj.clientName} &bull; {proj.projectType}</div>
                        </td>
                        <td className="p-4 font-mono text-on-surface-variant">
                          {proj.employeeName} ({proj.employeeCode})
                        </td>
                        <td className="p-4 font-mono">
                          <div className="text-on-surface font-bold">₹{(proj.projectValue ?? 0).toLocaleString()}</div>
                          <div className="text-[10px] text-emerald-400">₹{(proj.advancePaid ?? 0).toLocaleString()} (40% Paid)</div>
                        </td>
                        <td className="p-4">
                          <div className="space-y-1">
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase bg-primary/20 text-primary border border-primary/20">
                              {proj.phase} ({proj.progressPercentage}%)
                            </span>
                            <div className="w-24 h-1.5 bg-white/10 rounded-full overflow-hidden mt-1">
                              <div className="h-full bg-primary" style={{ width: `${proj.progressPercentage}%` }}></div>
                            </div>
                          </div>
                        </td>
                        <td className="p-4 font-mono">
                          <div className="font-bold text-amber-400">₹{(proj.commissionAmount ?? 0).toLocaleString()}</div>
                          {proj.commissionStatus === 'Approved' || proj.commissionStatus === 'Paid' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 font-bold">
                              <CheckCircle2 className="w-3 h-3" />
                              Approved &amp; Credited
                            </span>
                          ) : proj.phase === 'Completed' ? (
                            <span className="text-[10px] text-emerald-300 font-bold">
                              Ready to Approve
                            </span>
                          ) : (
                            <span className="text-[10px] text-amber-400">
                              {proj.commissionStatus}
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-right pr-6">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <select
                              value={proj.phase}
                              onChange={(e) => handleUpdateProjectPhase(proj.id, e.target.value as ProjectLifecyclePhase)}
                              className="bg-[#050811] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-on-surface focus:outline-none focus:border-primary font-mono cursor-pointer"
                            >
                              <option value="Waiting">Waiting</option>
                              <option value="UI/UX Phase">UI/UX Phase (35%)</option>
                              <option value="Development Phase">Development Phase (70%)</option>
                              <option value="Launch Phase">Launch Phase (90%)</option>
                              <option value="Completed">Completed (100%)</option>
                            </select>

                            {proj.commissionStatus === 'Approved' || proj.commissionStatus === 'Paid' ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-mono text-[11px] font-bold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Commission Approved
                              </span>
                            ) : proj.phase === 'Completed' ? (
                              <button
                                type="button"
                                onClick={() => handleApproveProjectCommission(proj)}
                                disabled={approvingProjId === proj.id}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-mono text-[11px] font-extrabold transition-all shadow-lg shadow-emerald-500/20 cursor-pointer disabled:opacity-60"
                                title="Approve & release 10% commission directly to the employee's wallet"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {approvingProjId === proj.id
                                  ? 'Approving...'
                                  : `Approve Commission (₹${(proj.commissionAmount ?? 0).toLocaleString()})`}
                              </button>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-on-surface-variant font-mono text-[10px]"
                                title="Set phase to Completed (100%) to unlock commission release"
                              >
                                Complete 100% to Approve
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* SECTION 3: EMPLOYEE WITHDRAWAL REQUESTS */}
        <div className="space-y-4 pt-6 border-t border-white/10">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold text-on-surface flex items-center gap-2">
              <Wallet className="w-5 h-5 text-emerald-400" />
              Agent Commission Withdrawal Requests ({adminWithdrawals.filter(w => w.status === 'Pending').length})
            </h3>
            <p className="text-xs text-on-surface-variant">Review and process employee wallet commission payout requests via UPI or Direct Bank Transfer.</p>
          </div>

          <div className="glass-card rounded-3xl border border-white/10 overflow-hidden bg-surface-container-low">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.02] text-on-surface-variant font-mono text-2xs uppercase">
                    <th className="p-4 pl-6">Req ID</th>
                    <th className="p-4">Agent Name</th>
                    <th className="p-4">Amount</th>
                    <th className="p-4">Payout Destination (UPI)</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right pr-6">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {adminWithdrawals.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-on-surface-variant">
                        No withdrawal requests recorded.
                      </td>
                    </tr>
                  ) : (
                    adminWithdrawals.map((w) => (
                      <tr key={w.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="p-4 pl-6 font-mono font-bold text-on-surface-variant">{w.id}</td>
                        <td className="p-4 font-bold text-on-surface">{w.employeeName} ({w.employeeCode})</td>
                        <td className="p-4 font-mono font-extrabold text-emerald-400">₹{(w.amount ?? 0).toLocaleString()}</td>
                        <td className="p-4 font-mono text-primary font-bold">{w.upiId || w.bankDetails || 'Not specified'}</td>
                        <td className="p-4">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase ${
                            w.status === 'Paid' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/20 text-amber-300 border border-amber-500/20 animate-pulse'
                          }`}>
                            {w.status}
                          </span>
                        </td>
                        <td className="p-4 text-right pr-6">
                          {w.status === 'Pending' ? (
                            <button
                              onClick={() => handleApproveWithdrawal(w.id)}
                              className="px-4 py-1.5 rounded-xl bg-emerald-500 text-black font-extrabold text-xs hover:brightness-110 transition-all cursor-pointer shadow-md"
                            >
                              Approve Payout
                            </button>
                          ) : (
                            <span className="text-2xs font-mono text-on-surface-variant font-semibold">Processed</span>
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

      </div>
    ) : activePortalTab === 'employees' ? (
      <div className="space-y-8 animate-fadeIn">
        {/* HEADER BLOCK */}
        <div className="glass-card p-6 md:p-8 rounded-3xl border border-purple-500/20 bg-purple-950/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-2xs font-mono font-bold uppercase tracking-wider">
              <Users className="w-3.5 h-3.5" />
              REGISTERED EMPLOYEES & DIRECTORY MANAGEMENT
            </div>
            <h2 className="font-display text-2xl md:text-3xl font-extrabold text-on-surface">
              Staff Records & UPI Payout Directory
            </h2>
            <p className="text-xs text-on-surface-variant max-w-2xl">
              Store, inspect, and manage all registered agency employees. Track mandatory UPI IDs for direct commission payouts, bank details, monthly targets, and live wallet balances.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={fetchAdminEmployees}
              className="flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 text-on-surface px-4 py-2.5 rounded-xl font-bold text-xs transition-all active:scale-95 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingEmployees ? 'animate-spin' : ''}`} />
              Refresh Directory
            </button>

            <button
              onClick={() => setShowAddEmployeeModal(true)}
              className="flex items-center gap-2 bg-purple-600 hover:bg-purple-500 text-white px-5 py-2.5 rounded-xl font-bold text-xs transition-all active:scale-95 shadow-lg shadow-purple-600/20 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Register New Employee
            </button>
          </div>
        </div>

        {/* METRICS SUMMARY ROW */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-card p-5 rounded-2xl border border-white/5 bg-surface-container-low space-y-1">
            <div className="text-[10px] font-mono text-on-surface-variant uppercase font-bold tracking-wider">Total Registered Employees</div>
            <div className="font-display text-2xl font-extrabold text-on-surface flex items-baseline justify-between">
              <span>{adminEmployees.length} Members</span>
              <Users className="w-5 h-5 text-purple-400 opacity-80" />
            </div>
            <div className="text-[11px] text-purple-300 font-mono font-medium">Verified Staff Records</div>
          </div>

          <div className="glass-card p-5 rounded-2xl border border-white/5 bg-surface-container-low space-y-1">
            <div className="text-[10px] font-mono text-on-surface-variant uppercase font-bold tracking-wider">Active Status Accounts</div>
            <div className="font-display text-2xl font-extrabold text-emerald-400 flex items-baseline justify-between">
              <span>{adminEmployees.filter(e => e.status === 'active').length} Active</span>
              <UserCheck className="w-5 h-5 text-emerald-400 opacity-80" />
            </div>
            <div className="text-[11px] text-emerald-300/80 font-mono font-medium">{adminEmployees.filter(e => e.status === 'suspended').length} Suspended</div>
          </div>

          <div className="glass-card p-5 rounded-2xl border border-white/5 bg-surface-container-low space-y-1">
            <div className="text-[10px] font-mono text-on-surface-variant uppercase font-bold tracking-wider">Total Wallet Balances Due</div>
            <div className="font-display text-2xl font-extrabold text-secondary flex items-baseline justify-between">
              <span>₹{adminEmployees.reduce((acc, e) => acc + (e.walletBalance || 0), 0).toLocaleString()}</span>
              <Wallet className="w-5 h-5 text-secondary opacity-80" />
            </div>
            <div className="text-[11px] text-secondary/80 font-mono font-medium">Pending Payout Liabilities</div>
          </div>

          <div className="glass-card p-5 rounded-2xl border border-white/5 bg-surface-container-low space-y-1">
            <div className="text-[10px] font-mono text-on-surface-variant uppercase font-bold tracking-wider">Total Disbursed Earnings</div>
            <div className="font-display text-2xl font-extrabold text-primary flex items-baseline justify-between">
              <span>₹{adminEmployees.reduce((acc, e) => acc + (e.lifetimeEarnings || 0), 0).toLocaleString()}</span>
              <DollarSign className="w-5 h-5 text-primary opacity-80" />
            </div>
            <div className="text-[11px] text-primary/80 font-mono font-medium">Cumulative Staff Commissions</div>
          </div>
        </div>

        {/* CONTROLS BAR: SEARCH & FILTERS */}
        <div className="glass-card p-4 rounded-2xl border border-white/5 bg-surface-container-low flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-on-surface-variant" />
            <input
              type="text"
              placeholder="Search by Employee Name, WD-Code, Email, Phone, or UPI ID..."
              value={employeeSearchTerm}
              onChange={(e) => setEmployeeSearchTerm(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-xs text-on-surface focus:outline-none focus:border-purple-500 transition-all placeholder-on-surface-variant/50"
            />
            {employeeSearchTerm && (
              <button
                onClick={() => setEmployeeSearchTerm('')}
                className="absolute right-3 top-2.5 text-on-surface-variant hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-xl px-3 py-1.5">
              <Filter className="w-3.5 h-3.5 text-on-surface-variant" />
              <span className="text-[10px] font-mono text-on-surface-variant uppercase font-bold">Role:</span>
              <select
                value={employeeRoleFilter}
                onChange={(e) => setEmployeeRoleFilter(e.target.value)}
                className="bg-transparent text-xs text-on-surface font-mono font-semibold focus:outline-none cursor-pointer"
              >
                <option value="all" className="bg-[#0b0f19] text-white">All Roles</option>
                <option value="sales" className="bg-[#0b0f19] text-white">Sales & Business</option>
                <option value="designer" className="bg-[#0b0f19] text-white">UI/UX Designer</option>
                <option value="developer" className="bg-[#0b0f19] text-white">Developer</option>
                <option value="admin" className="bg-[#0b0f19] text-white">Admin</option>
                <option value="super_admin" className="bg-[#0b0f19] text-white">Super Admin</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-xl px-3 py-1.5">
              <span className="text-[10px] font-mono text-on-surface-variant uppercase font-bold">Status:</span>
              <select
                value={employeeStatusFilter}
                onChange={(e) => setEmployeeStatusFilter(e.target.value)}
                className="bg-transparent text-xs text-on-surface font-mono font-semibold focus:outline-none cursor-pointer"
              >
                <option value="all" className="bg-[#0b0f19] text-white">All Statuses</option>
                <option value="active" className="bg-[#0b0f19] text-white">Active Only</option>
                <option value="suspended" className="bg-[#0b0f19] text-white">Suspended Only</option>
              </select>
            </div>

            {(employeeSearchTerm || employeeRoleFilter !== 'all' || employeeStatusFilter !== 'all') && (
              <button
                onClick={() => {
                  setEmployeeSearchTerm('');
                  setEmployeeRoleFilter('all');
                  setEmployeeStatusFilter('all');
                }}
                className="text-xs text-purple-400 hover:underline font-mono font-semibold px-2 py-1 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {/* REGISTERED EMPLOYEES DIRECTORY TABLE */}
        <div className="glass-card rounded-2xl border border-white/10 overflow-hidden">
          <div className="p-5 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
            <div className="font-display font-semibold text-sm text-on-surface flex items-center gap-2">
              <Users className="w-4 h-4 text-purple-400" />
              Registered Employees Directory & UPI Payout Ledger
            </div>
            <span className="text-2xs font-mono text-purple-300 bg-purple-500/10 px-3 py-1 rounded-full border border-purple-500/20 font-bold uppercase">
              Showing {filteredEmployees.length} of {adminEmployees.length} Staff Records
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/5 bg-white/[0.01] text-[10px] font-mono text-on-surface-variant font-bold uppercase tracking-wider">
                  <th className="p-4 pl-6">Employee & Role</th>
                  <th className="p-4">Contact Info</th>
                  <th className="p-4">UPI ID & Bank (Payout Details)</th>
                  <th className="p-4">Wallet Balance</th>
                  <th className="p-4">Monthly Target & Comm.</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 pr-6 text-right">Actions & Management</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs">
                {filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-12 text-center text-on-surface-variant font-mono">
                      No employee records matched your search or filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-white/[0.02] transition-colors group">
                      {/* 1. Employee & Role */}
                      <td className="p-4 pl-6">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center font-mono font-bold text-purple-300 text-sm shrink-0">
                            {emp.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-on-surface text-sm flex items-center gap-1.5">
                              {emp.name}
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 text-purple-300 border border-white/10 font-semibold">
                                {emp.employeeCode}
                              </span>
                            </div>
                            <div className="text-[11px] text-on-surface-variant font-mono flex items-center gap-2 mt-0.5">
                              <span className="capitalize px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/20 font-bold text-[10px]">
                                {emp.role.replace('_', ' ')}
                              </span>
                              <span>Joined {emp.joiningDate || '2025-01-01'}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 2. Contact Info */}
                      <td className="p-4">
                        <div className="space-y-1 font-mono text-[11px]">
                          <div className="text-on-surface flex items-center gap-1">
                            <Mail className="w-3 h-3 text-on-surface-variant" />
                            <span>{emp.email}</span>
                          </div>
                          <div className="text-on-surface-variant flex items-center gap-1">
                            <Phone className="w-3 h-3 text-on-surface-variant" />
                            <span>{emp.phone || 'N/A'}</span>
                          </div>
                        </div>
                      </td>

                      {/* 3. UPI ID & Bank Details */}
                      <td className="p-4">
                        <div className="space-y-1.5">
                          {/* Prominent UPI Badge with 1-click Copy */}
                          <div className="inline-flex items-center gap-2 bg-purple-950/40 border border-purple-500/30 rounded-xl px-3 py-1.5 group/upi hover:border-purple-400 transition-all">
                            <CreditCard className="w-3.5 h-3.5 text-purple-400" />
                            <span className="font-mono font-bold text-purple-200 text-xs">
                              {emp.upiId || 'Not Set'}
                            </span>
                            {emp.upiId && (
                              <button
                                type="button"
                                onClick={() => handleCopyUpi(emp.upiId)}
                                className="ml-1 p-1 hover:bg-purple-500/20 rounded text-purple-300 hover:text-white transition-all cursor-pointer"
                                title="Copy UPI ID for payment transfer"
                              >
                                {copiedUpiId === emp.upiId ? (
                                  <span className="text-[10px] font-mono font-bold text-emerald-400 flex items-center gap-0.5">
                                    <Check className="w-3 h-3" /> Copied!
                                  </span>
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                          {emp.bankDetails && (
                            <div className="text-[10px] font-mono text-on-surface-variant truncate max-w-[220px]" title={emp.bankDetails}>
                              {emp.bankDetails}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* 4. Wallet Balance & Lifetime */}
                      <td className="p-4">
                        <div className="space-y-0.5">
                          <div className="font-mono font-bold text-secondary text-sm">
                            ₹{(emp.walletBalance || 0).toLocaleString()}
                          </div>
                          <div className="text-[10px] font-mono text-on-surface-variant">
                            Lifetime: ₹{(emp.lifetimeEarnings || 0).toLocaleString()}
                          </div>
                          <button
                            onClick={() => {
                              setWalletEmployee(emp);
                              setWalletAdjustAmount('');
                              setWalletAdjustType('credit');
                              setShowAdjustWalletModal(true);
                            }}
                            className="mt-1 text-[10px] font-mono text-purple-400 hover:text-purple-300 hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <Wallet className="w-3 h-3" /> Adjust Balance
                          </button>
                        </div>
                      </td>

                      {/* 5. Target & Commission */}
                      <td className="p-4">
                        <div className="space-y-0.5 font-mono text-xs">
                          <div className="text-on-surface font-semibold">
                            Target: ₹{(emp.targetMonthlyRevenue || 500000).toLocaleString()}
                          </div>
                          <div className="text-emerald-400 font-bold text-[11px]">
                            {emp.commissionPercentage || 10}% Commission
                          </div>
                        </div>
                      </td>

                      {/* 6. Status */}
                      <td className="p-4">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase ${
                          emp.status === 'active' 
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                            : 'bg-red-500/20 text-red-400 border border-red-500/30'
                        }`}>
                          {emp.status}
                        </span>
                      </td>

                      {/* 7. Actions */}
                      <td className="p-4 pr-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {/* Edit Button */}
                          <button
                            onClick={() => {
                              setEditingEmployee({ ...emp });
                              setShowEditEmployeeModal(true);
                            }}
                            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-on-surface-variant hover:text-white transition-all cursor-pointer"
                            title="Edit Employee & UPI Details"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          {/* Toggle Status Button */}
                          <button
                            onClick={() => handleToggleEmployeeStatus(emp)}
                            className={`p-2 rounded-lg border transition-all cursor-pointer ${
                              emp.status === 'active'
                                ? 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/20 text-amber-400'
                                : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20 text-emerald-400'
                            }`}
                            title={emp.status === 'active' ? 'Suspend Employee Account' : 'Reactivate Employee Account'}
                          >
                            {emp.status === 'active' ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                          </button>

                          {/* Delete Button */}
                          <button
                            onClick={() => handleDeleteEmployee(emp.id, emp.name)}
                            className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 hover:text-red-300 transition-all cursor-pointer"
                            title="Delete Employee Record"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    ) : (
      <div className="space-y-8 animate-fadeIn">
        {/* Header / Actions Row */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-surface-container-low p-6 rounded-2xl border border-white/5">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-on-surface flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              Client Quotations Engine
            </h2>
            <p className="text-xs text-on-surface-variant">
              Generate customized, highly professional commercial proposals with integrated milestone structures and printable PDF outputs.
            </p>
          </div>
          {!isEditingQuotation && (
            <button
              onClick={() => {
                resetQuotationForm();
                setIsEditingQuotation(true);
              }}
              className="flex items-center gap-2 bg-primary text-background hover:brightness-110 px-5 py-3 rounded-xl font-bold text-xs transition-all active:scale-95 shadow-lg shadow-primary/10 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              Create New Quotation
            </button>
          )}
        </div>

        {/* List state */}
        {!isEditingQuotation ? (
          <div className="space-y-6">
            {/* Quotations Table */}
            <div className="glass-card rounded-2xl border border-white/10 overflow-hidden">
              <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
                <div className="font-display font-semibold text-sm text-on-surface">Registered Quotation Records</div>
                <span className="text-2xs font-mono text-primary bg-primary/10 px-2.5 py-1 rounded-lg border border-primary/20 font-bold uppercase">
                  {quotations?.length || 0} Total Quotes
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/5 bg-white/[0.01] text-[10px] font-mono text-on-surface-variant font-bold uppercase tracking-wider">
                      <th className="p-4 pl-6">Quote ID</th>
                      <th className="p-4">Client & Company</th>
                      <th className="p-4">Target Project</th>
                      <th className="p-4">Val Until</th>
                      <th className="p-4">Total Budget</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 text-right pr-6">Operational Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-xs">
                    {!quotations || quotations.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-12 text-center text-on-surface-variant font-mono text-xs">
                          <FileText className="w-10 h-10 text-on-surface-variant/40 mx-auto mb-3" />
                          No commercial quotations registered. Click 'Create New Quotation' above to launch the builder wizard.
                        </td>
                      </tr>
                    ) : (
                      quotations.map((q) => {
                        const qCurr: 'USD' | 'INR' = q.currency || 'USD';
                        const qHosting = q.yearlyHostingFee ?? (qCurr === 'INR' ? 4999 : 240);
                        return (
                        <tr key={q.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="p-4 pl-6 font-mono font-semibold text-primary">
                            <div>{q.id}</div>
                            {q.createdByEmployeeName && (
                              <div className="text-[9px] text-secondary font-normal mt-0.5">
                                By {q.createdByEmployeeName} ({q.createdByEmployeeCode || 'Agent'})
                              </div>
                            )}
                          </td>
                          <td className="p-4">
                            <div className="font-semibold text-on-surface">{q.clientName}</div>
                            <div className="text-[10px] text-on-surface-variant font-mono">{q.clientCompany || 'Independent'}</div>
                          </td>
                          <td className="p-4">
                            <div className="font-semibold text-on-surface">{q.projectName}</div>
                          </td>
                          <td className="p-4 font-mono text-on-surface-variant">{q.validUntil}</td>
                          <td className="p-4 font-mono">
                            <div className="font-bold text-secondary">{formatUiCurrency(q.totalAmount ?? 0, qCurr)} <span className="text-[9px] text-on-surface-variant font-normal">one-time</span></div>
                            {Number(q.discount || 0) > 0 && (
                              <div className="text-[10px] text-amber-400 font-semibold mt-0.5">
                                Discount: -{formatUiCurrency(Number(q.discount), qCurr)}
                              </div>
                            )}
                            <div className="text-[10px] text-emerald-400 font-semibold mt-0.5">
                              + {formatUiCurrency(qHosting, qCurr)}/yr hosting
                            </div>
                          </td>
                          <td className="p-4">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase ${
                              q.status === 'accepted' ? 'bg-primary/25 text-primary border border-primary/20' :
                              q.status === 'sent' ? 'bg-secondary/25 text-secondary border border-secondary/20 font-semibold' :
                              q.status === 'expired' ? 'bg-red-500/20 text-red-400 border border-red-500/20' :
                              'bg-white/5 text-on-surface-variant border border-white/5'
                            }`}>
                              {q.status}
                            </span>
                          </td>
                          <td className="p-4 text-right pr-6">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleDownloadQuotationPDF(q)}
                                className="p-2 rounded-xl bg-primary/10 border border-primary/10 text-primary hover:bg-primary/20 hover:text-white transition-all cursor-pointer"
                                title="Download PDF Document"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleLoadQuotationForEdit(q)}
                                className="p-2 rounded-xl bg-white/5 border border-white/5 text-on-surface-variant hover:bg-white/15 hover:text-white transition-all cursor-pointer"
                                title="Edit Quotation"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {onDeleteQuotation && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteQuotation(q.id)}
                                  className="p-2 rounded-xl bg-red-500/5 border border-red-500/10 text-red-400 hover:bg-red-500/20 hover:text-red-300 transition-all cursor-pointer"
                                  title="Delete Record"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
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
          </div>
        ) : (
          /* Builder Wizard */
          <form onSubmit={handleFormSubmitQuotation} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Left Form (lg:col-span-7) */}
            <div className="lg:col-span-7 space-y-6">
              <div className="glass-card p-6 md:p-8 rounded-3xl border border-white/10 space-y-6 bg-surface-container-low">
                
                <div className="flex justify-between items-center border-b border-white/5 pb-4">
                  <div className="font-display font-bold text-lg text-on-surface">
                    {editingQuotationId ? `Edit Quotation Details (${editingQuotationId})` : 'New Quotation Builder Wizard'}
                  </div>
                  <button
                    type="button"
                    onClick={resetQuotationForm}
                    className="text-on-surface-variant hover:text-white p-2 rounded-xl hover:bg-white/5 transition-all"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Meta info block */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Client Contact Name</label>
                    <input
                      type="text"
                      required
                      value={quoteClientName}
                      onChange={(e) => setQuoteClientName(e.target.value)}
                      placeholder="E.g. Jennifer Lawrence"
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Client Company Name</label>
                    <input
                      type="text"
                      value={quoteClientCompany}
                      onChange={(e) => setQuoteClientCompany(e.target.value)}
                      placeholder="E.g. Zenith Realty Corp"
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Client Email Address</label>
                    <input
                      type="email"
                      value={quoteClientEmail}
                      onChange={(e) => setQuoteClientEmail(e.target.value)}
                      placeholder="E.g. jennifer@zenithrealty.com"
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Quotation Document Status</label>
                    <select
                      value={quoteStatus}
                      onChange={(e: any) => setQuoteStatus(e.target.value)}
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                    >
                      <option value="draft">Draft (Private)</option>
                      <option value="sent">Sent to Client</option>
                      <option value="accepted">Accepted / Approved</option>
                      <option value="expired">Expired</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Target Project Name</label>
                  <input
                    type="text"
                    required
                    value={quoteProjectName}
                    onChange={(e) => setQuoteProjectName(e.target.value)}
                    placeholder="E.g. Next-Gen Immersive Real Estate Platform"
                    className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Currency</label>
                    <select
                      value={quoteCurrency}
                      onChange={(e) => {
                        const next = e.target.value as 'USD' | 'INR';
                        setQuoteCurrency(next);
                        if (!editingQuotationId) {
                          setQuoteYearlyHostingFee(next === 'INR' ? 4999 : 240);
                        }
                      }}
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="INR">INR (₹)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Issue Date</label>
                    <input
                      type="date"
                      required
                      value={quoteDate}
                      onChange={(e) => setQuoteDate(e.target.value)}
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Offer Validity Expiry</label>
                    <input
                      type="date"
                      required
                      value={quoteValidUntil}
                      onChange={(e) => setQuoteValidUntil(e.target.value)}
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                    />
                  </div>
                </div>

                {/* Items list */}
                <div className="space-y-3 pt-4 border-t border-white/5">
                  <div className="flex justify-between items-center">
                    <div className="text-xs font-mono text-on-surface font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-primary" />
                      Project Scope Deliverables & Budget Breakdowns
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuoteItems(prev => [...prev, { description: 'New project scope deliverable description...', amount: 1500 }])}
                      className="text-2xs font-mono font-bold text-primary hover:underline flex items-center gap-1 bg-primary/10 border border-primary/20 px-2 py-1 rounded cursor-pointer"
                    >
                      + Add Item
                    </button>
                  </div>

                  <div className="space-y-3">
                    {quoteItems.map((item, index) => (
                      <div key={index} className="flex gap-2.5 items-center bg-[#050811]/50 p-3 rounded-xl border border-white/5 animate-fadeIn">
                        <input
                          type="text"
                          required
                          value={item.description}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuoteItems(prev => prev.map((it, i) => (i === index ? { ...it, description: val } : it)));
                          }}
                          placeholder="Deliverable details"
                          className="flex-1 bg-[#050811] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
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
                              setQuoteItems(prev => prev.map((it, i) => (i === index ? { ...it, amount: val } : it)));
                            }}
                            className="w-full bg-transparent border-none outline-none text-xs text-on-surface font-mono p-0 focus:ring-0"
                          />
                        </div>
                        {quoteItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setQuoteItems(prev => prev.filter((_, i) => i !== index))}
                            className="p-2 rounded-xl bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-transparent transition-all shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Discount Allowed & Net Total */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 mt-2">
                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Gross Subtotal</label>
                      <div className="bg-[#050811] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-on-surface font-mono font-bold">
                        {formatUiCurrency(totalQuoteAmount, quoteCurrency)}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-emerald-300 uppercase tracking-wider font-bold">Discount Allowed ({quoteCurrency === 'INR' ? '₹' : '$'})</label>
                      <div className="flex items-center gap-1 bg-[#050811] border border-emerald-500/30 rounded-xl px-3 py-2">
                        <span className="text-xs text-emerald-400 font-mono">{quoteCurrency === 'INR' ? '₹' : '$'}</span>
                        <input
                          type="number"
                          min={0}
                          max={totalQuoteAmount}
                          value={quoteDiscount}
                          onChange={(e) => setQuoteDiscount(Math.max(0, parseInt(e.target.value) || 0))}
                          className="w-full bg-transparent border-none outline-none text-xs text-emerald-300 font-mono font-bold p-0 focus:ring-0"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-primary uppercase tracking-wider font-bold">Net One-Time Budget</label>
                      <div className="bg-[#0a1224] border border-primary/30 rounded-xl px-3.5 py-2 text-xs text-primary font-mono font-black">
                        {formatUiCurrency(finalQuoteTotal, quoteCurrency)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Payment Schedule Milestones */}
                <div className="space-y-3 pt-4 border-t border-white/5">
                  <div className="flex justify-between items-center">
                    <div className="text-xs font-mono text-on-surface font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <DollarSign className="w-4 h-4 text-secondary" />
                      Milestone Payment Schedule
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuoteMilestones(prev => [...prev, { label: 'New Milestone Delivery', percentage: 20, amount: 0, description: 'Due upon completion of this technical phase.' }])}
                      className="text-2xs font-mono font-bold text-secondary hover:underline flex items-center gap-1 bg-secondary/10 border border-secondary/20 px-2 py-1 rounded cursor-pointer"
                    >
                      + Add Milestone
                    </button>
                  </div>

                  {/* Percent total indicator */}
                  {(() => {
                    const sumPct = quoteMilestones.reduce((s, m) => s + (Number(m.percentage) || 0), 0);
                    return (
                      <div className={`p-3 rounded-xl text-xs font-mono font-bold flex items-center justify-between border ${
                        sumPct === 100 
                          ? 'bg-primary/5 border-primary/20 text-primary' 
                          : 'bg-red-500/5 border-red-500/20 text-red-400'
                      }`}>
                        <span className="flex items-center gap-1">
                          <Percent className="w-4 h-4" />
                          Milestone Percentages Distribution Balance
                        </span>
                        <span>{sumPct}% / 100%</span>
                      </div>
                    );
                  })()}

                  <div className="space-y-4">
                    {quoteMilestones.map((m, index) => (
                      <div key={index} className="bg-[#050811]/40 p-4 rounded-xl border border-white/5 space-y-3 animate-fadeIn">
                        <div className="flex gap-2 items-center">
                          <input
                            type="text"
                            required
                            value={m.label}
                            onChange={(e) => {
                              const val = e.target.value;
                              setQuoteMilestones(prev => prev.map((it, i) => (i === index ? { ...it, label: val } : it)));
                            }}
                            placeholder="Milestone Phase Name (e.g. Commencement Retainer)"
                            className="flex-1 bg-[#050811] border border-white/10 rounded-xl px-3.5 py-1.5 text-xs text-on-surface font-semibold focus:border-primary focus:outline-none transition-all"
                          />
                          <div className="flex items-center gap-1 bg-[#050811] border border-white/10 rounded-xl px-3 py-1.5 w-24 shrink-0">
                            <input
                              type="number"
                              required
                              min={1}
                              max={100}
                              value={m.percentage}
                              onChange={(e) => {
                                const val = parseInt(e.target.value) || 0;
                                setQuoteMilestones(prev => prev.map((it, i) => (i === index ? { ...it, percentage: val } : it)));
                              }}
                              className="w-full bg-transparent border-none outline-none text-xs text-on-surface font-mono text-right p-0 focus:ring-0"
                            />
                            <span className="text-xs text-on-surface-variant font-mono">%</span>
                          </div>
                          <span className="text-xs font-mono font-bold text-secondary w-24 text-right shrink-0">
                            {formatUiCurrency(m.amount ?? 0, quoteCurrency)}
                          </span>
                          {quoteMilestones.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setQuoteMilestones(prev => prev.filter((_, i) => i !== index))}
                              className="p-1.5 rounded-xl bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-transparent transition-all shrink-0 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          required
                          value={m.description}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuoteMilestones(prev => prev.map((it, i) => (i === index ? { ...it, description: val } : it)));
                          }}
                          placeholder="Describe structural criteria (e.g., clearance of retainer before kick-off)"
                          className="w-full bg-[#050811]/80 border border-white/5 rounded-lg px-3 py-1 text-xs text-on-surface-variant focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Agency Terms & Conditions */}
                <div className="space-y-3 pt-4 border-t border-white/5">
                  <div className="flex justify-between items-center">
                    <div className="text-xs font-mono text-on-surface font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <CheckCircle className="w-4 h-4 text-primary" />
                      Commercial Terms & Conditions
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuoteTerms(prev => [...prev, 'All commercial adjustments inside active cycles must be documented and signed in writing.'])}
                      className="text-2xs font-mono font-bold text-primary hover:underline flex items-center gap-1 bg-primary/10 border border-primary/20 px-2 py-1 rounded cursor-pointer"
                    >
                      + Add Term
                    </button>
                  </div>

                  <div className="space-y-2">
                    {quoteTerms.map((term, index) => (
                      <div key={index} className="flex gap-2.5 items-center bg-[#050811]/30 p-2.5 rounded-xl border border-white/5 animate-fadeIn">
                        <span className="text-xs font-mono text-primary font-bold">{index + 1}.</span>
                        <input
                          type="text"
                          required
                          value={term}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuoteTerms(prev => prev.map((it, i) => (i === index ? val : it)));
                          }}
                          placeholder="Enter legal/operational condition"
                          className="flex-1 bg-[#050811] border border-white/10 rounded-xl px-3.5 py-1.5 text-xs text-on-surface-variant focus:border-primary focus:outline-none transition-all"
                        />
                        {quoteTerms.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setQuoteTerms(prev => prev.filter((_, i) => i !== index))}
                            className="p-1.5 rounded-xl bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-transparent transition-all shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Extra Notes */}
                <div className="space-y-1 pt-4 border-t border-white/5">
                  <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Additional Project Context Notes (Private or Public Contract Notes)</label>
                  <textarea
                    rows={3}
                    value={quoteNotes}
                    onChange={(e) => setQuoteNotes(e.target.value)}
                    placeholder="E.g., Any specialized server configurations, SLA warranty notes, custom integration credits..."
                    className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface resize-none focus:outline-none focus:border-primary"
                  />
                </div>

                {/* Yearly Website Hosting & Continuation Fees (Recurring Annual at end of PDF) */}
                <div className="space-y-3 pt-4 border-t border-white/5 bg-blue-500/5 p-4 rounded-2xl border border-blue-500/20">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-mono text-blue-300 font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Server className="w-4 h-4 text-blue-400" />
                      Yearly Website Continuation & Hosting Fees (Recurring)
                    </div>
                    <span className="text-[10px] font-mono text-blue-300 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                      Appended at end of PDF
                    </span>
                  </div>
                  <p className="text-[11px] text-on-surface-variant">
                    Development cost above is a one-time fee. Specify the recurring annual hosting charge needed to keep the website live.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2 space-y-1">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Hosting Plan Label</label>
                      <input
                        type="text"
                        value={quoteYearlyHostingLabel}
                        onChange={(e) => setQuoteYearlyHostingLabel(e.target.value)}
                        placeholder="Annual Cloud Hosting, SSL & Website Continuation Fee"
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-on-surface focus:border-primary focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Yearly Fee ({quoteCurrency === 'INR' ? '₹' : '$'} / yr)</label>
                      <div className="flex items-center gap-1 bg-[#050811] border border-white/10 rounded-xl px-3 py-2">
                        <span className="text-xs text-on-surface-variant font-mono">{quoteCurrency === 'INR' ? '₹' : '$'}</span>
                        <input
                          type="number"
                          min={0}
                          value={quoteYearlyHostingFee}
                          onChange={(e) => setQuoteYearlyHostingFee(parseInt(e.target.value) || 0)}
                          className="w-full bg-transparent border-none outline-none text-xs text-on-surface font-mono p-0 focus:ring-0"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Yearly Continuation Explanation</label>
                    <textarea
                      rows={2}
                      value={quoteYearlyHostingNotes}
                      onChange={(e) => setQuoteYearlyHostingNotes(e.target.value)}
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-on-surface resize-none focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                {/* Submit Actions */}
                <div className="flex gap-4 pt-4 border-t border-white/5">
                  <button
                    type="button"
                    onClick={resetQuotationForm}
                    className="flex-1 bg-white/5 border border-white/10 text-on-surface font-bold py-3.5 rounded-xl text-xs hover:bg-white/10 transition-all cursor-pointer"
                  >
                    Cancel & Discard
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-primary text-background font-bold py-3.5 rounded-xl text-xs hover:brightness-110 transition-all cursor-pointer shadow-lg shadow-primary/15"
                  >
                    {editingQuotationId ? 'Save & Update Quotation' : 'Finalize & Store Quotation'}
                  </button>
                </div>

              </div>
            </div>

            {/* Right Interactive Live-Preview (lg:col-span-5) */}
            <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
              <div className="glass-card p-6 rounded-3xl border border-slate-200 bg-white text-slate-800 space-y-4 shadow-2xl overflow-hidden relative">
                
                {/* Executive Corner Ribbons */}
                <div className="pointer-events-none absolute top-0 right-0 w-24 h-16 overflow-hidden">
                  <div className="absolute -top-6 -right-8 w-28 h-12 bg-blue-100/90 rotate-[32deg]"></div>
                  <div className="absolute -top-8 -right-8 w-24 h-10 bg-[#0b2545] rotate-[32deg]"></div>
                </div>
                <div className="pointer-events-none absolute bottom-0 left-0 w-20 h-14 overflow-hidden">
                  <div className="absolute -bottom-6 -left-8 w-24 h-10 bg-blue-100/90 rotate-[32deg]"></div>
                  <div className="absolute -bottom-8 -left-8 w-20 h-9 bg-[#0b2545] rotate-[32deg]"></div>
                </div>

                {/* Live Tag */}
                <div className="relative z-10 flex items-center justify-between text-[8px] font-mono font-bold text-blue-700 uppercase tracking-wider">
                  <span className="inline-flex items-center gap-1">
                    <Sparkle className="w-2.5 h-2.5" /> Live PDF Preview
                  </span>
                </div>

                {/* PDF Header */}
                <div className="relative z-10 flex items-center justify-between gap-3 border-b-2 border-[#0b2545] pb-3">
                  <div className="flex items-center gap-3">
                    <img
                      src="/assets/aistudio/webdot_539e8d2d.png"
                      alt="WEBDot Agency Logo"
                      className="h-9 w-auto object-contain select-none pointer-events-none"
                    />
                    <div className="h-7 w-px bg-slate-300 hidden sm:block"></div>
                    <div className="text-[8px] text-[#0b2545] space-y-0.5 hidden sm:block">
                      <div className="flex items-center gap-1 font-medium">
                        <Mail className="w-2.5 h-2.5" /> hello@webdot.agency
                      </div>
                      <div className="flex items-center gap-1 font-medium">
                        <Globe className="w-2.5 h-2.5" /> https://webdot.agency
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quotation title */}
                <div className="relative z-10 flex items-baseline justify-between gap-2">
                  <div>
                    <div className="text-sm font-black tracking-tight">
                      <span className="text-[#0b2545]">PROJECT </span>
                      <span className="text-[#124ea3]">QUOTATION</span>
                    </div>
                    <div className="w-8 h-0.5 bg-[#124ea3] mt-0.5"></div>
                  </div>
                  <span className="text-[7.5px] text-slate-500">WEBDot Executive Desk</span>
                </div>

                {/* Side-by-Side Metadata Cards */}
                <div className="relative z-10 grid grid-cols-2 gap-2.5 text-[8.5px]">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                    <div className="bg-[#e8f1fd] border-b border-blue-200/70 px-2.5 py-1.5 font-bold text-[#0b2545] text-[7.5px] tracking-wide uppercase flex items-center gap-1">
                      <FileText className="w-2.5 h-2.5" /> Quotation Details
                    </div>
                    <div className="p-2.5 space-y-1 text-slate-700">
                      <div className="flex justify-between gap-1"><span className="font-semibold">ID:</span><span className="font-mono truncate">{editingQuotationId || 'QT-DRAFT'}</span></div>
                      <div className="flex justify-between gap-1"><span className="font-semibold">Issued:</span><span className="tabular-nums">{quoteDate}</span></div>
                      <div className="flex justify-between gap-1"><span className="font-semibold">Valid:</span><span className="tabular-nums">{quoteValidUntil}</span></div>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                    <div className="bg-[#e8f1fd] border-b border-blue-200/70 px-2.5 py-1.5 font-bold text-[#0b2545] text-[7.5px] tracking-wide uppercase flex items-center gap-1">
                      <Users className="w-2.5 h-2.5" /> Prepared For Client
                    </div>
                    <div className="p-2.5 space-y-1 text-slate-700">
                      <div className="flex justify-between gap-1"><span className="font-semibold">Client:</span><span className="truncate font-semibold">{quoteClientName || 'Client Name'}</span></div>
                      <div className="flex justify-between gap-1"><span className="font-semibold">Company:</span><span className="truncate">{quoteClientCompany || 'Company'}</span></div>
                      <div className="flex justify-between gap-1"><span className="font-semibold">Email:</span><span className="font-mono text-[7.5px] truncate">{quoteClientEmail || 'N/A'}</span></div>
                    </div>
                  </div>
                </div>

                {/* Target project name */}
                <div className="relative z-10 flex items-center gap-1.5 text-[10px] font-bold">
                  <span className="w-1 h-3.5 rounded-full bg-[#124ea3] shrink-0"></span>
                  <span className="text-[#0b2545]">Project Target:</span>
                  <span className="text-[#124ea3] truncate">{quoteProjectName || 'Project Target Scope Name'}</span>
                </div>

                {/* Table scope */}
                <div className="relative z-10 rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-[#0b2545] text-white text-[7.5px] font-bold px-3 py-2 flex justify-between tracking-wide">
                    <span>SCOPE DESCRIPTION (ONE-TIME DEV)</span>
                    <span>COST ({quoteCurrency})</span>
                  </div>
                  <div className="divide-y divide-slate-100 text-[8.5px] bg-white">
                    {quoteItems.map((item, idx) => (
                      <div key={idx} className="px-3 py-2 flex justify-between items-center text-slate-700 gap-2">
                        <span className="line-clamp-1">{item.description}</span>
                        <span className="font-mono tabular-nums font-semibold text-[#0b2545] shrink-0">{formatUiCurrency(Number(item.amount) || 0, quoteCurrency)}</span>
                      </div>
                    ))}
                  </div>
                  {clampedQuoteDiscount > 0 && (
                    <div className="divide-y divide-slate-100 border-t border-slate-200 text-[8.5px]">
                      <div className="px-3 py-1.5 flex justify-between items-center bg-slate-50 text-slate-600 font-semibold">
                        <span>Subtotal (One-Time Scope)</span>
                        <span className="font-mono tabular-nums text-[#0b2545]">{formatUiCurrency(totalQuoteAmount, quoteCurrency)}</span>
                      </div>
                      <div className="px-3 py-1.5 flex justify-between items-center bg-emerald-50 text-emerald-700 font-bold">
                        <span>Discount Allowed</span>
                        <span className="font-mono tabular-nums">-{formatUiCurrency(clampedQuoteDiscount, quoteCurrency)}</span>
                      </div>
                    </div>
                  )}
                  <div className="bg-[#e8f1fd] border-t border-blue-200 px-3 py-2.5 flex justify-between items-center gap-2">
                    <div>
                      <span className="font-bold text-[#0b2545] text-[8.5px] block">TOTAL ONE-TIME DEVELOPMENT BUDGET</span>
                      <span className="text-[7px] text-slate-600 italic">
                        {clampedQuoteDiscount > 0
                          ? '(Net one-time payment after discount for design, development & deployment)'
                          : '(One-time payment for design, development & deployment)'}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums font-extrabold text-[#124ea3] text-xs shrink-0">{formatUiCurrency(finalQuoteTotal ?? 0, quoteCurrency)}</span>
                  </div>
                </div>

                {/* Milestones Schedule Mock */}
                <div className="relative z-10 space-y-2 pt-1">
                  <div className="flex items-center gap-1.5 font-bold text-[#0b2545] text-[8.5px] tracking-wide uppercase">
                    <span className="w-1 h-3 rounded-full bg-[#124ea3]"></span>
                    Payment Milestones &amp; Schedule
                  </div>
                  <div className="space-y-2 text-[8px] pl-2 border-l border-blue-200 ml-1">
                    {quoteMilestones.map((milestone, idx) => {
                      const calculatedAmt = Math.round((finalQuoteTotal * (Number(milestone.percentage) || 0)) / 100);
                      return (
                        <div key={idx} className="relative pl-3 flex justify-between items-start gap-2">
                          <span className="absolute -left-[4.5px] top-1 w-2 h-2 rounded-full bg-[#124ea3]"></span>
                          <div>
                            <div className="text-[#0b2545] font-bold">{milestone.label || `Milestone Phase ${idx + 1}`} ({milestone.percentage}%)</div>
                            <p className="text-slate-500 text-[7px] leading-snug">{milestone.description || 'Milestone clearance conditions details...'}</p>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-[#e8f1fd] font-mono tabular-nums font-bold text-[#124ea3] text-[8px] shrink-0">
                            {formatUiCurrency(calculatedAmt ?? 0, quoteCurrency)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Terms T&C Mock */}
                <div className="relative z-10 space-y-1 pt-1">
                  <div className="flex items-center gap-1.5 font-bold text-[#0b2545] text-[8.5px] tracking-wide uppercase">
                    <span className="w-1 h-3 rounded-full bg-[#124ea3]"></span>
                    Terms &amp; Conditions
                  </div>
                  <div className="space-y-0.5 text-[7.5px] text-slate-600 leading-normal font-sans pl-2">
                    {quoteTerms.map((term, idx) => (
                      <div key={idx} className="flex gap-1.5">
                        <span className="font-bold text-[#0b2545]">{idx + 1}.</span>
                        <p>{term}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Yearly Hosting Continuation Box (3-Column Card) */}
                <div className="relative z-10 bg-[#f0f7ff] border border-blue-300 rounded-xl p-2.5 grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-2 flex justify-center border-r border-blue-200 pr-2">
                    <Server className="w-5 h-5 text-[#124ea3]" />
                  </div>
                  <div className="col-span-6 border-r border-blue-200 pr-2 space-y-0.5">
                    <div className="text-[7.5px] font-black text-[#0b2545] uppercase leading-tight">
                      Yearly Website Continuation &amp; Hosting
                    </div>
                    <p className="text-[6.8px] text-slate-600 leading-snug line-clamp-3">
                      {quoteYearlyHostingNotes}
                    </p>
                  </div>
                  <div className="col-span-4 space-y-0.5">
                    <div className="text-[6.8px] font-semibold text-slate-700 leading-tight line-clamp-2">{quoteYearlyHostingLabel}</div>
                    <div className="text-[9.5px] font-mono tabular-nums font-extrabold text-[#124ea3]">
                      {formatUiCurrency(quoteYearlyHostingFee || 0, quoteCurrency)} / Year
                    </div>
                  </div>
                </div>

                <div className="relative z-10 text-center text-[7px] font-bold tracking-widest uppercase text-[#0b2545]/80 italic pt-1">
                  Let&apos;s Build Something Extraordinary Together
                </div>

                {/* Download trigger */}
                <div className="pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      const tempQuote: Quotation = {
                        id: editingQuotationId || 'QT-MOCK',
                        clientName: quoteClientName || 'Jane Doe',
                        clientCompany: quoteClientCompany || 'Zenith Corp',
                        clientEmail: quoteClientEmail || 'jane@zenith.com',
                        projectName: quoteProjectName || 'Modern Web Application Platform',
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
                        status: quoteStatus
                      };
                      handleDownloadQuotationPDF(tempQuote);
                    }}
                    className="w-full bg-slate-900 hover:bg-blue-600 text-white font-bold py-2.5 rounded-xl text-[10px] flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Instant Download Draft PDF</span>
                  </button>
                </div>

              </div>
            </div>

          </form>
        )}
      </div>
    )}

  </div>

      {/* CREATE / ADD CATALOG MODAL */}
      <AnimatePresence>
        {showAddProjectModal && (
          <div className="fixed inset-0 z-[100] bg-background/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-2xl bg-surface-container rounded-3xl border border-white/10 shadow-2xl p-8 max-h-[90vh] overflow-y-auto custom-scrollbar"
            >
              <button
                onClick={() => setShowAddProjectModal(false)}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-white/10 transition-colors"
              >
                <Trash2 className="w-5 h-5 text-on-surface" />
              </button>

              <h2 className="font-display text-2xl font-bold text-on-surface mb-2">Create Case-Study Catalog</h2>
              <p className="text-xs text-on-surface-variant mb-6">Input client credentials, technology stacks, and custom diagnostic metrics to launch on the site.</p>

              <form onSubmit={handleCreateProject} className="space-y-6">
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-on-surface-variant">Project Name</label>
                    <input 
                      type="text" 
                      value={newProject.name}
                      onChange={(e) => setNewProject({...newProject, name: e.target.value})}
                      placeholder="E.g. Lunar Launch"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-on-surface focus:outline-none focus:border-primary transition-all"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-on-surface-variant">Client Name</label>
                    <input 
                      type="text" 
                      value={newProject.client}
                      onChange={(e) => setNewProject({...newProject, client: e.target.value})}
                      placeholder="E.g. Lunar Corp"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-on-surface focus:outline-none focus:border-primary transition-all"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs text-on-surface-variant">Client Description Summary</label>
                  <textarea 
                    rows={2}
                    value={newProject.description}
                    onChange={(e) => setNewProject({...newProject, description: e.target.value})}
                    placeholder="Brief description that displays on the cards grid..."
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-on-surface focus:outline-none focus:border-primary transition-all resize-none"
                    required
                  ></textarea>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-on-surface-variant">Industry Vertical</label>
                    <select 
                      value={showAdminNewCategoryInput ? "__new__" : newProject.industry}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "__new__") {
                          setShowAdminNewCategoryInput(true);
                        } else {
                          setShowAdminNewCategoryInput(false);
                          setNewProject({...newProject, industry: val});
                        }
                      }}
                      className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-2 text-xs text-on-surface focus:outline-none focus:border-primary transition-all"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                      <option value="__new__">+ Add New Category...</option>
                    </select>

                    {showAdminNewCategoryInput && (
                      <div className="mt-2 flex gap-2">
                        <input 
                          type="text"
                          placeholder="Category name"
                          value={adminNewCategoryName}
                          onChange={(e) => setAdminNewCategoryName(e.target.value)}
                          className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-1 text-xs text-on-surface focus:outline-none focus:border-primary transition-all"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const trimmed = adminNewCategoryName.trim();
                            if (trimmed && onAddCategory) {
                              await onAddCategory(trimmed);
                              setNewProject(prev => ({ ...prev, industry: trimmed }));
                              setShowAdminNewCategoryInput(false);
                              setAdminNewCategoryName('');
                            }
                          }}
                          className="bg-primary hover:brightness-110 text-on-primary px-3 py-1 rounded-xl text-[10px] font-bold transition-all"
                        >
                          Add
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-on-surface-variant">Studio Role</label>
                    <input 
                      type="text" 
                      value={newProject.role}
                      onChange={(e) => setNewProject({...newProject, role: e.target.value})}
                      placeholder="E.g. Fullstack Dev"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-on-surface focus:outline-none focus:border-primary transition-all"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-on-surface-variant">Timeline</label>
                    <input 
                      type="text" 
                      value={newProject.timeline}
                      onChange={(e) => setNewProject({...newProject, timeline: e.target.value})}
                      placeholder="E.g. 3 Months"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-on-surface focus:outline-none focus:border-primary transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-4">
                  <div className="space-y-1 col-span-1">
                    <label className="text-xs text-on-surface-variant">Image Source Option</label>
                    <select
                      value={newProject.imageSource}
                      onChange={(e) => setNewProject({...newProject, imageSource: e.target.value as 'screenshot' | 'custom'})}
                      className="w-full bg-surface-container-high border border-white/10 rounded-xl px-3 py-2 text-xs text-on-surface focus:outline-none focus:border-primary transition-all font-mono"
                    >
                      <option value="screenshot">Live Screenshot</option>
                      <option value="custom">Custom Banner Link</option>
                    </select>
                  </div>
                  <div className="space-y-1 col-span-1">
                    <label className="text-xs text-on-surface-variant">Tags (comma separated)</label>
                    <input 
                      type="text" 
                      value={newProject.tagsString}
                      onChange={(e) => setNewProject({...newProject, tagsString: e.target.value})}
                      placeholder="E.g. App Dev, Case Study 2024"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-on-surface focus:outline-none focus:border-primary transition-all"
                    />
                  </div>
                  <div className="space-y-1 col-span-1">
                    <label className="text-xs text-on-surface-variant">Banner Image Link</label>
                    <input 
                      type="text" 
                      value={newProject.image}
                      onChange={(e) => setNewProject({...newProject, image: e.target.value})}
                      placeholder={newProject.imageSource === 'screenshot' ? 'Calculated from Live URL...' : 'https://...'}
                      disabled={newProject.imageSource === 'screenshot'}
                      className={`w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-on-surface focus:outline-none focus:border-primary transition-all ${
                        newProject.imageSource === 'screenshot' ? 'opacity-40 cursor-not-allowed' : ''
                      }`}
                    />
                  </div>
                  <div className="space-y-1 col-span-1">
                    <label className="text-xs text-on-surface-variant">Live Project URL</label>
                    <input 
                      type="text" 
                      value={newProject.liveUrl}
                      onChange={(e) => setNewProject({...newProject, liveUrl: e.target.value})}
                      placeholder="https://..."
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-on-surface focus:outline-none focus:border-primary transition-all"
                    />
                  </div>
                </div>

                <div className="border-t border-white/5 pt-4 space-y-4">
                  <h4 className="text-xs uppercase tracking-widest text-primary font-bold">Metrics Visualizers</h4>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs text-on-surface-variant">Metric 1</label>
                      <input 
                        type="text" 
                        value={newProject.resultsStr1}
                        onChange={(e) => setNewProject({...newProject, resultsStr1: e.target.value})}
                        placeholder="E.g. +140%"
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-on-surface"
                      />
                      <input 
                        type="text" 
                        value={newProject.resultsLbl1}
                        onChange={(e) => setNewProject({...newProject, resultsLbl1: e.target.value})}
                        placeholder="Label"
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-on-surface-variant mt-1"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-on-surface-variant">Metric 2</label>
                      <input 
                        type="text" 
                        value={newProject.resultsStr2}
                        onChange={(e) => setNewProject({...newProject, resultsStr2: e.target.value})}
                        placeholder="E.g. 1.2s"
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-on-surface"
                      />
                      <input 
                        type="text" 
                        value={newProject.resultsLbl2}
                        onChange={(e) => setNewProject({...newProject, resultsLbl2: e.target.value})}
                        placeholder="Label"
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-on-surface-variant mt-1"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-on-surface-variant">Metric 3</label>
                      <input 
                        type="text" 
                        value={newProject.resultsStr3}
                        onChange={(e) => setNewProject({...newProject, resultsStr3: e.target.value})}
                        placeholder="E.g. 1.5M"
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-on-surface"
                      />
                      <input 
                        type="text" 
                        value={newProject.resultsLbl3}
                        onChange={(e) => setNewProject({...newProject, resultsLbl3: e.target.value})}
                        placeholder="Label"
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-on-surface-variant mt-1"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 border-t border-white/5 pt-4">
                  <div className="space-y-1">
                    <label className="text-xs text-on-surface-variant">The Challenge narrative</label>
                    <textarea 
                      rows={3}
                      value={newProject.challenge}
                      onChange={(e) => setNewProject({...newProject, challenge: e.target.value})}
                      placeholder="Describe the client's initial business problem..."
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-xs text-on-surface resize-none"
                    ></textarea>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-on-surface-variant">The Solution narrative</label>
                    <textarea 
                      rows={3}
                      value={newProject.solution}
                      onChange={(e) => setNewProject({...newProject, solution: e.target.value})}
                      placeholder="Describe how WEBDot's implementation solved it..."
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-xs text-on-surface resize-none"
                    ></textarea>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                  <button 
                    type="button"
                    onClick={() => setShowAddProjectModal(false)}
                    className="flex-1 bg-white/5 border border-white/10 text-on-surface font-bold py-3.5 rounded-xl text-xs hover:bg-white/10 transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 bg-primary text-background font-bold py-3.5 rounded-xl text-xs hover:brightness-110 transition-all"
                  >
                    Create Catalog Item
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
        {/* REGISTER NEW EMPLOYEE MODAL */}
        {showAddEmployeeModal && (
          <div className="fixed inset-0 z-[100] bg-background/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-2xl bg-[#0a0e1a] rounded-3xl border border-purple-500/20 shadow-2xl p-8 max-h-[90vh] overflow-y-auto custom-scrollbar"
            >
              <button
                type="button"
                onClick={() => setShowAddEmployeeModal(false)}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-white/10 transition-colors text-on-surface"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="space-y-2 mb-6">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-[10px] font-mono font-bold uppercase">
                  <UserPlus className="w-3.5 h-3.5" /> STAFF ONBOARDING
                </div>
                <h3 className="text-xl font-bold font-display text-on-surface">
                  Register Agency Staff & UPI Details
                </h3>
                <p className="text-xs text-on-surface-variant">
                  Add employee profile information, assign role, set targets, and record mandatory UPI ID for automatic commission disbursements.
                </p>
              </div>

              <form onSubmit={handleSaveNewEmployee} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={newEmpData.name}
                      onChange={(e) => setNewEmpData({...newEmpData, name: e.target.value})}
                      placeholder="e.g. Vikram Malhotra"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={newEmpData.email}
                      onChange={(e) => setNewEmpData({...newEmpData, email: e.target.value})}
                      placeholder="e.g. vikram@webdot.agency"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Phone Number</label>
                    <input
                      type="text"
                      value={newEmpData.phone}
                      onChange={(e) => setNewEmpData({...newEmpData, phone: e.target.value})}
                      placeholder="+91 98765 43210"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Employee Code</label>
                    <input
                      type="text"
                      value={newEmpData.employeeCode}
                      onChange={(e) => setNewEmpData({...newEmpData, employeeCode: e.target.value})}
                      placeholder="WD-EMP-105 (Auto-generated if empty)"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface font-mono uppercase focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-mono uppercase text-purple-300 font-bold flex items-center gap-1">
                        <CreditCard className="w-3 h-3 text-purple-400" /> UPI ID (Mandatory For Payouts) *
                      </label>
                      <span className="text-[10px] font-mono text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20 font-bold">
                        DIRECT TRANSFER READY
                      </span>
                    </div>
                    <input
                      type="text"
                      required
                      value={newEmpData.upiId}
                      onChange={(e) => setNewEmpData({...newEmpData, upiId: e.target.value})}
                      placeholder="e.g. vikram.malhotra@okicici, 9876543210@paytm"
                      className="w-full bg-purple-950/20 border border-purple-500/30 rounded-xl px-4 py-2.5 text-xs text-purple-200 font-mono font-bold focus:border-purple-400 outline-none"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Bank Account Details (Optional Backup)</label>
                    <input
                      type="text"
                      value={newEmpData.bankDetails}
                      onChange={(e) => setNewEmpData({...newEmpData, bankDetails: e.target.value})}
                      placeholder="e.g. HDFC Bank - A/C: 50100982341 - IFSC: HDFC0001234"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface font-mono focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Role</label>
                    <select
                      value={newEmpData.role}
                      onChange={(e) => setNewEmpData({...newEmpData, role: e.target.value as EmployeeRole})}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-purple-500 outline-none cursor-pointer"
                    >
                      <option value="sales" className="bg-[#0b0f19] text-white">Sales & Business Associate</option>
                      <option value="designer" className="bg-[#0b0f19] text-white">UI/UX Designer</option>
                      <option value="developer" className="bg-[#0b0f19] text-white">Lead Developer</option>
                      <option value="admin" className="bg-[#0b0f19] text-white">Agency Admin</option>
                      <option value="super_admin" className="bg-[#0b0f19] text-white">Super Admin</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Commission Rate (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={newEmpData.commissionPercentage}
                      onChange={(e) => setNewEmpData({...newEmpData, commissionPercentage: Number(e.target.value)})}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface font-mono focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Monthly Revenue Target (₹)</label>
                    <input
                      type="number"
                      value={newEmpData.targetMonthlyRevenue}
                      onChange={(e) => setNewEmpData({...newEmpData, targetMonthlyRevenue: Number(e.target.value)})}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface font-mono focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Initial Wallet Balance (₹)</label>
                    <input
                      type="number"
                      value={newEmpData.initialWallet}
                      onChange={(e) => setNewEmpData({...newEmpData, initialWallet: Number(e.target.value)})}
                      placeholder="0"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface font-mono focus:border-purple-500 outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-white/5 mt-6">
                  <button
                    type="button"
                    onClick={() => setShowAddEmployeeModal(false)}
                    className="flex-1 bg-white/5 border border-white/10 text-on-surface font-bold py-3 rounded-xl text-xs hover:bg-white/10 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-purple-600 hover:bg-purple-500 text-white font-bold py-3 rounded-xl text-xs shadow-lg shadow-purple-600/20 transition-all cursor-pointer"
                  >
                    Save & Store Employee
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* EDIT REGISTERED EMPLOYEE MODAL */}
        {showEditEmployeeModal && editingEmployee && (
          <div className="fixed inset-0 z-[100] bg-background/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-2xl bg-[#0a0e1a] rounded-3xl border border-purple-500/20 shadow-2xl p-8 max-h-[90vh] overflow-y-auto custom-scrollbar"
            >
              <button
                type="button"
                onClick={() => {
                  setShowEditEmployeeModal(false);
                  setEditingEmployee(null);
                }}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-white/10 transition-colors text-on-surface"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="space-y-2 mb-6">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-[10px] font-mono font-bold uppercase">
                  <Edit3 className="w-3.5 h-3.5" /> UPDATE EMPLOYEE RECORD
                </div>
                <h3 className="text-xl font-bold font-display text-on-surface">
                  Edit Details for {editingEmployee.name} ({editingEmployee.employeeCode})
                </h3>
              </div>

              <form onSubmit={handleUpdateEmployee} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Full Name</label>
                    <input
                      type="text"
                      required
                      value={editingEmployee.name}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, name: e.target.value })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Email Address</label>
                    <input
                      type="email"
                      required
                      value={editingEmployee.email}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, email: e.target.value })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Phone Number</label>
                    <input
                      type="text"
                      value={editingEmployee.phone || ''}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, phone: e.target.value })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Role</label>
                    <select
                      value={editingEmployee.role}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, role: e.target.value as EmployeeRole })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-purple-500 outline-none cursor-pointer"
                    >
                      <option value="sales" className="bg-[#0b0f19] text-white">Sales & Business Associate</option>
                      <option value="designer" className="bg-[#0b0f19] text-white">UI/UX Designer</option>
                      <option value="developer" className="bg-[#0b0f19] text-white">Lead Developer</option>
                      <option value="admin" className="bg-[#0b0f19] text-white">Agency Admin</option>
                      <option value="super_admin" className="bg-[#0b0f19] text-white">Super Admin</option>
                    </select>
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[10px] font-mono uppercase text-purple-300 font-bold flex items-center gap-1">
                      <CreditCard className="w-3.5 h-3.5 text-purple-400" /> UPI ID For Payouts *
                    </label>
                    <input
                      type="text"
                      required
                      value={editingEmployee.upiId || ''}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, upiId: e.target.value })}
                      className="w-full bg-purple-950/20 border border-purple-500/30 rounded-xl px-4 py-2.5 text-xs text-purple-200 font-mono font-bold focus:border-purple-400 outline-none"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Bank Details</label>
                    <input
                      type="text"
                      value={editingEmployee.bankDetails || ''}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, bankDetails: e.target.value })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface font-mono focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Monthly Target (₹)</label>
                    <input
                      type="number"
                      value={editingEmployee.targetMonthlyRevenue || 0}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, targetMonthlyRevenue: Number(e.target.value) })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface font-mono focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Commission Rate (%)</label>
                    <input
                      type="number"
                      value={editingEmployee.commissionPercentage || 0}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, commissionPercentage: Number(e.target.value) })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface font-mono focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Account Status</label>
                    <select
                      value={editingEmployee.status}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, status: e.target.value as 'active' | 'suspended' })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-purple-500 outline-none cursor-pointer"
                    >
                      <option value="active" className="bg-[#0b0f19] text-white">Active</option>
                      <option value="suspended" className="bg-[#0b0f19] text-white">Suspended</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-white/5 mt-6">
                  <button
                    type="button"
                    onClick={() => {
                      setShowEditEmployeeModal(false);
                      setEditingEmployee(null);
                    }}
                    className="flex-1 bg-white/5 border border-white/10 text-on-surface font-bold py-3 rounded-xl text-xs hover:bg-white/10 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-purple-600 hover:bg-purple-500 text-white font-bold py-3 rounded-xl text-xs shadow-lg shadow-purple-600/20 transition-all cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* ADJUST WALLET MODAL */}
        {showAdjustWalletModal && walletEmployee && (
          <div className="fixed inset-0 z-[100] bg-background/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md bg-[#0a0e1a] rounded-3xl border border-purple-500/20 shadow-2xl p-8"
            >
              <button
                type="button"
                onClick={() => {
                  setShowAdjustWalletModal(false);
                  setWalletEmployee(null);
                }}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-white/10 transition-colors text-on-surface"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="space-y-2 mb-6">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-[10px] font-mono font-bold uppercase">
                  <Wallet className="w-3.5 h-3.5" /> WALLET LEDGER ADJUSTMENT
                </div>
                <h3 className="text-lg font-bold font-display text-on-surface">
                  Adjust Balance for {walletEmployee.name}
                </h3>
                <div className="p-3 bg-white/5 rounded-xl border border-white/10 space-y-1 font-mono text-xs">
                  <div className="flex justify-between text-on-surface-variant">
                    <span>Current Wallet Balance:</span>
                    <span className="font-bold text-secondary">₹{(walletEmployee.walletBalance || 0).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-on-surface-variant">
                    <span>Target UPI ID:</span>
                    <span className="font-bold text-purple-300">{walletEmployee.upiId}</span>
                  </div>
                </div>
              </div>

              <form onSubmit={handleAdjustWalletSubmit} className="space-y-4 text-xs">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Adjustment Action</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setWalletAdjustType('credit')}
                      className={`py-2 rounded-xl font-bold font-mono text-xs border transition-all cursor-pointer ${
                        walletAdjustType === 'credit'
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                          : 'bg-white/5 text-on-surface-variant border-white/10'
                      }`}
                    >
                      + Credit Bonus / Comm.
                    </button>
                    <button
                      type="button"
                      onClick={() => setWalletAdjustType('debit')}
                      className={`py-2 rounded-xl font-bold font-mono text-xs border transition-all cursor-pointer ${
                        walletAdjustType === 'debit'
                          ? 'bg-red-500/20 text-red-400 border-red-500/40'
                          : 'bg-white/5 text-on-surface-variant border-white/10'
                      }`}
                    >
                      - Debit Payout
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Adjustment Amount (₹)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={walletAdjustAmount}
                    onChange={(e) => setWalletAdjustAmount(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="e.g. 5000"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm font-mono font-bold text-on-surface focus:border-purple-500 outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-on-surface-variant font-semibold">Admin Note / Reason</label>
                  <input
                    type="text"
                    value={walletAdjustNote}
                    onChange={(e) => setWalletAdjustNote(e.target.value)}
                    placeholder="e.g. Deal closure commission bonus #WD-889"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-purple-500 outline-none"
                  />
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-white/5 mt-6">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAdjustWalletModal(false);
                      setWalletEmployee(null);
                    }}
                    className="flex-1 bg-white/5 border border-white/10 text-on-surface font-bold py-3 rounded-xl text-xs hover:bg-white/10 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-purple-600 hover:bg-purple-500 text-white font-bold py-3 rounded-xl text-xs shadow-lg shadow-purple-600/20 transition-all cursor-pointer"
                  >
                    Apply Adjustment
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
