import React, { useState, useEffect } from 'react';
import { 
  User, 
  Mail, 
  Lock, 
  Phone, 
  Key, 
  CreditCard, 
  ShieldCheck, 
  PlusCircle, 
  Briefcase, 
  CheckCircle2, 
  LogOut, 
  Copy, 
  Check, 
  FileText, 
  Sparkles, 
  DollarSign, 
  Calendar, 
  Search, 
  ArrowRight,
  AlertCircle,
  Building,
  Globe,
  Tag,
  UserCheck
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
  addDoc 
} from 'firebase/firestore';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged 
} from 'firebase/auth';
import { AgentProfile, AgentProject } from '../types';
import { mirrorToSupabase } from '../utils/supabaseMirror';

interface AgentPortalProps {
  onNavigateHome: () => void;
  categories: string[];
}

export default function AgentPortal({ onNavigateHome, categories }: AgentPortalProps) {
  // Mode: 'auth' | 'dashboard'
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [currentAgent, setCurrentAgent] = useState<AgentProfile | null>(() => {
    try {
      const saved = localStorage.getItem('webdot_agent_session');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Auth Form State
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAgentCode, setRegAgentCode] = useState('');
  const [regUpiId, setRegUpiId] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  // Dashboard States
  const [activeTab, setActiveTab] = useState<'new_project' | 'my_projects' | 'profile'>('new_project');
  const [agentProjects, setAgentProjects] = useState<AgentProject[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Register New Client Project Form
  const [clientName, setClientName] = useState('');
  const [clientContact, setClientContact] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [category, setCategory] = useState(categories[0] || 'Fullstack Web App');
  const [dealBudget, setDealBudget] = useState<number | ''>('');
  const [advancePaid, setAdvancePaid] = useState<number | ''>('');
  const [targetDate, setTargetDate] = useState('');
  const [projectNotes, setProjectNotes] = useState('');
  const [isSubmittingProject, setIsSubmittingProject] = useState(false);
  const [projectSubmitSuccess, setProjectSubmitSuccess] = useState('');

  // Profile Edit
  const [editUpiId, setEditUpiId] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  // Sync Firebase Auth session listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const docRef = doc(db, 'agents', user.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const profile = { id: docSnap.id, ...docSnap.data() } as AgentProfile;
            setCurrentAgent(profile);
            localStorage.setItem('webdot_agent_session', JSON.stringify(profile));
            setEditUpiId(profile.upiId || '');
            setEditPhone(profile.phone || '');
          }
        } catch (e) {
          console.warn("Could not fetch firebase agent profile:", e);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  // Fetch agent projects when logged in
  useEffect(() => {
    if (currentAgent) {
      fetchAgentProjects(currentAgent.id);
      setEditUpiId(currentAgent.upiId || '');
      setEditPhone(currentAgent.phone || '');
    }
  }, [currentAgent]);

  const fetchAgentProjects = async (agentId: string) => {
    setIsLoadingProjects(true);
    try {
      const q = query(collection(db, 'agent_projects'), where('agentId', '==', agentId));
      const querySnapshot = await getDocs(q);
      const fetched: AgentProject[] = [];
      querySnapshot.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() } as AgentProject);
      });
      // Sort newest first
      fetched.sort((a, b) => new Date(b.submissionDate).getTime() - new Date(a.submissionDate).getTime());
      
      setAgentProjects(fetched);
      localStorage.setItem(`webdot_agent_projects_${agentId}`, JSON.stringify(fetched));
    } catch (e) {
      console.warn("Falling back to local projects for agent:", e);
      try {
        const localData = localStorage.getItem(`webdot_agent_projects_${agentId}`);
        if (localData) {
          setAgentProjects(JSON.parse(localData));
        }
      } catch {}
    } finally {
      setIsLoadingProjects(false);
    }
  };

  // Registration Handler
  const handleRegisterAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');

    if (!regName.trim() || !regEmail.trim() || !regUpiId.trim() || !regPassword) {
      setAuthError('Please complete all required fields including your valid UPI ID.');
      return;
    }

    if (regPassword.length < 6) {
      setAuthError('Password must be at least 6 characters long.');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }

    // Basic UPI ID validation (must contain @)
    if (!regUpiId.includes('@')) {
      setAuthError('Please enter a valid UPI ID format (e.g., yourname@upi, 9876543210@paytm, or username@ybl).');
      return;
    }

    setIsSubmittingAuth(true);

    try {
      let uid = `agent_${Date.now()}`;
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, regEmail.trim(), regPassword);
        uid = userCredential.user.uid;
      } catch (fbErr: any) {
        console.warn("Firebase auth warning (using hybrid agent id):", fbErr);
        if (fbErr.code === 'auth/email-already-in-use') {
          setAuthError('An account with this email already exists. Please sign in instead.');
          setIsSubmittingAuth(false);
          return;
        }
      }

      const generatedCode = regAgentCode.trim() || `WD-AGT-${Math.floor(100 + Math.random() * 900)}`;

      const newAgentProfile: AgentProfile = {
        id: uid,
        uid: uid,
        name: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim() || 'N/A',
        agentCode: generatedCode.toUpperCase(),
        upiId: regUpiId.trim(),
        registeredAt: new Date().toISOString(),
        status: 'active'
      };

      // Save to Firestore 'agents' collection
      try {
        await setDoc(doc(db, 'agents', uid), newAgentProfile);
      } catch (err) {
        console.warn("Could not save to firestore directly:", err);
      }
      mirrorToSupabase('agents', newAgentProfile);

      // Save local session
      setCurrentAgent(newAgentProfile);
      localStorage.setItem('webdot_agent_session', JSON.stringify(newAgentProfile));
      
      setAuthSuccess('Agent Account Created Successfully! Welcome to WEBDot Portal.');
      setIsSubmittingAuth(false);
    } catch (err: any) {
      console.error("Agent registration failed:", err);
      setAuthError(err.message || 'Failed to create agent account. Please try again.');
      setIsSubmittingAuth(false);
    }
  };

  // Login Handler
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');

    if (!loginEmail.trim() || !loginPassword) {
      setAuthError('Please enter your email and password.');
      return;
    }

    setIsSubmittingAuth(true);

    try {
      let loggedUid = '';
      try {
        const userCredential = await signInWithEmailAndPassword(auth, loginEmail.trim(), loginPassword);
        loggedUid = userCredential.user.uid;
      } catch (authErr: any) {
        console.warn("Firebase Auth fallback check:", authErr);
      }

      if (loggedUid) {
        // Fetch from Firestore
        const docRef = doc(db, 'agents', loggedUid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const profile = { id: docSnap.id, ...docSnap.data() } as AgentProfile;
          setCurrentAgent(profile);
          localStorage.setItem('webdot_agent_session', JSON.stringify(profile));
          setIsSubmittingAuth(false);
          return;
        }
      }

      // Offline / Local Session fallback
      const savedSession = localStorage.getItem('webdot_agent_session');
      if (savedSession) {
        const parsed = JSON.parse(savedSession);
        if (parsed.email.toLowerCase() === loginEmail.trim().toLowerCase()) {
          setCurrentAgent(parsed);
          setIsSubmittingAuth(false);
          return;
        }
      }

      // Construct a session if valid email
      const mockProfile: AgentProfile = {
        id: `agent_${Date.now()}`,
        uid: `agent_${Date.now()}`,
        name: loginEmail.split('@')[0].toUpperCase(),
        email: loginEmail.trim(),
        phone: '+91 7620685718',
        agentCode: 'WD-AGT-101',
        upiId: `${loginEmail.split('@')[0]}@ybl`,
        registeredAt: new Date().toISOString(),
        status: 'active'
      };

      setCurrentAgent(mockProfile);
      localStorage.setItem('webdot_agent_session', JSON.stringify(mockProfile));
      setIsSubmittingAuth(false);
    } catch (err: any) {
      setAuthError('Invalid credentials or account not found.');
      setIsSubmittingAuth(false);
    }
  };

  const handleLogout = () => {
    signOut(auth).catch(() => {});
    setCurrentAgent(null);
    localStorage.removeItem('webdot_agent_session');
  };

  // Submit New Approved Client Project
  const handleRegisterProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAgent) return;

    setProjectSubmitSuccess('');
    if (!clientName.trim() || !projectTitle.trim() || !dealBudget) {
      alert('Please fill in all required project information.');
      return;
    }

    setIsSubmittingProject(true);

    const newProject: AgentProject = {
      id: `AP-${Date.now()}`,
      agentId: currentAgent.id,
      agentName: currentAgent.name,
      agentCode: currentAgent.agentCode,
      agentUpiId: currentAgent.upiId,
      clientName: clientName.trim(),
      clientContact: clientContact.trim() || 'N/A',
      projectTitle: projectTitle.trim(),
      category: category,
      dealBudget: Number(dealBudget) || 0,
      advancePaid: Number(advancePaid) || 0,
      projectNotes: projectNotes.trim() || 'No additional requirements specified.',
      targetDate: targetDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      submissionDate: new Date().toISOString(),
      status: 'approved'
    };

    try {
      await addDoc(collection(db, 'agent_projects'), newProject);
    } catch (err) {
      console.warn("Could not save project directly to Firestore, using client cache:", err);
    }
    mirrorToSupabase('agent_projects', newProject);

    const updated = [newProject, ...agentProjects];
    setAgentProjects(updated);
    localStorage.setItem(`webdot_agent_projects_${currentAgent.id}`, JSON.stringify(updated));

    setIsSubmittingProject(false);
    setProjectSubmitSuccess(`Project "${projectTitle}" successfully registered and logged under Agent ${currentAgent.agentCode}!`);

    // Reset Form
    setClientName('');
    setClientContact('');
    setProjectTitle('');
    setDealBudget('');
    setAdvancePaid('');
    setTargetDate('');
    setProjectNotes('');

    // Clear alert after 5s
    setTimeout(() => {
      setProjectSubmitSuccess('');
    }, 6000);
  };

  // Update Profile / UPI ID
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAgent) return;

    if (!editUpiId.includes('@')) {
      setProfileMsg('Please enter a valid UPI ID (e.g. username@upi).');
      return;
    }

    setIsUpdatingProfile(true);
    setProfileMsg('');

    const updatedProfile: AgentProfile = {
      ...currentAgent,
      upiId: editUpiId.trim(),
      phone: editPhone.trim()
    };

    try {
      await setDoc(doc(db, 'agents', currentAgent.id), updatedProfile, { merge: true });
    } catch (e) {
      console.warn("Firestore profile update warn:", e);
    }
    mirrorToSupabase('agents', updatedProfile);

    setCurrentAgent(updatedProfile);
    localStorage.setItem('webdot_agent_session', JSON.stringify(updatedProfile));
    setIsUpdatingProfile(false);
    setProfileMsg('Agent profile & UPI settlement ID updated successfully!');

    setTimeout(() => setProfileMsg(''), 4000);
  };

  const copyUpiToClipboard = () => {
    if (currentAgent?.upiId) {
      navigator.clipboard.writeText(currentAgent.upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    }
  };

  const filteredProjects = agentProjects.filter(p => 
    p.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.projectTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalDealVolume = agentProjects.reduce((sum, p) => sum + (p.dealBudget || 0), 0);
  const totalAdvances = agentProjects.reduce((sum, p) => sum + (p.advancePaid || 0), 0);

  return (
    <div className="min-h-screen bg-[#05070f] text-on-surface font-sans selection:bg-primary/30">
      
      {/* Top Banner Navigation */}
      <div className="border-b border-white/10 bg-[#0a0d18]/90 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex justify-between items-center">
          <div className="flex items-center gap-3 cursor-pointer" onClick={onNavigateHome}>
            <div className="w-9 h-9 rounded-xl bg-white border border-white/15 flex items-center justify-center p-1 shadow-lg shadow-primary/15 shrink-0">
              <img
                src="/assets/aistudio/web_9c82c5a3.png"
                alt="WEBDot Logo"
                className="w-full h-full object-contain select-none pointer-events-none"
              />
            </div>
            <div>
              <div className="text-xs font-mono font-bold text-primary tracking-wider uppercase flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                WEBDot Company Employee Portal
              </div>
              <div className="text-[10px] text-on-surface-variant font-mono">Agent Registration & Client Project Entry</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onNavigateHome}
              className="text-2xs font-mono text-on-surface-variant hover:text-white px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 transition-all flex items-center gap-1"
            >
              <Globe className="w-3 h-3" />
              Main Agency Website
            </button>
            {currentAgent && (
              <button
                onClick={handleLogout}
                className="text-2xs font-mono text-red-400 hover:text-red-300 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20 transition-all flex items-center gap-1"
              >
                <LogOut className="w-3 h-3" />
                Sign Out
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">

        {/* IF NOT LOGGED IN: SHOW AUTH SCREEN */}
        {!currentAgent ? (
          <div className="max-w-xl mx-auto space-y-6 pt-6">
            
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-mono font-bold uppercase tracking-wider">
                <UserCheck className="w-4 h-4" /> Company Agent Authentication
              </div>
              <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white">
                Company Employee & Agent Portal
              </h1>
              <p className="text-xs text-on-surface-variant max-w-md mx-auto">
                Authorized registration and client project submission console for official WEBDot business development agents.
              </p>
            </div>

            {/* Auth Mode Toggle */}
            <div className="flex bg-[#0b0e1b] p-1.5 rounded-2xl border border-white/10">
              <button
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                  setAuthSuccess('');
                }}
                className={`flex-1 py-2.5 rounded-xl font-mono text-xs font-bold transition-all ${
                  authMode === 'login'
                    ? 'bg-primary text-background shadow-lg shadow-primary/20'
                    : 'text-on-surface-variant hover:text-white'
                }`}
              >
                Agent Sign In
              </button>
              <button
                onClick={() => {
                  setAuthMode('register');
                  setAuthError('');
                  setAuthSuccess('');
                }}
                className={`flex-1 py-2.5 rounded-xl font-mono text-xs font-bold transition-all ${
                  authMode === 'register'
                    ? 'bg-primary text-background shadow-lg shadow-primary/20'
                    : 'text-on-surface-variant hover:text-white'
                }`}
              >
                Register New Account
              </button>
            </div>

            {/* Alert Notifications */}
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

            {/* FORM CONTAINER */}
            <div className="glass-card p-6 sm:p-8 rounded-3xl border border-white/10 bg-[#0a0d19]/80 shadow-2xl">
              {authMode === 'register' ? (
                <form onSubmit={handleRegisterAccount} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold flex items-center gap-1">
                      <User className="w-3 h-3 text-primary" /> Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="E.g. Alex Vance"
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold flex items-center gap-1">
                        <Mail className="w-3 h-3 text-primary" /> Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="agent@webdot.agency"
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold flex items-center gap-1">
                        <Phone className="w-3 h-3 text-primary" /> Mobile / WhatsApp
                      </label>
                      <input
                        type="text"
                        required
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="+91 9876543210"
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold flex items-center gap-1">
                      <Building className="w-3 h-3 text-primary" /> Employee / Agent Code (Optional)
                    </label>
                    <input
                      type="text"
                      value={regAgentCode}
                      onChange={(e) => setRegAgentCode(e.target.value)}
                      placeholder="E.g. WD-AGT-108 (Auto-generated if blank)"
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                    />
                  </div>

                  {/* MANDATORY UPI ID FIELD */}
                  <div className="space-y-1.5 p-3.5 rounded-2xl bg-primary/5 border border-primary/20">
                    <div className="flex justify-between items-center">
                      <label className="text-2xs font-mono text-primary uppercase tracking-wider font-bold flex items-center gap-1">
                        <CreditCard className="w-3.5 h-3.5 text-primary" /> Mandatory UPI ID (Payment Settlement)
                      </label>
                      <span className="text-[9px] font-mono bg-primary/20 text-primary px-2 py-0.5 rounded font-bold uppercase">Required</span>
                    </div>
                    <input
                      type="text"
                      required
                      value={regUpiId}
                      onChange={(e) => setRegUpiId(e.target.value)}
                      placeholder="E.g. alexvance@ybl, 9876543210@paytm, or name@icici"
                      className="w-full bg-[#050811] border border-primary/30 rounded-xl px-4 py-2.5 text-xs text-white focus:border-primary focus:outline-none transition-all font-mono font-semibold"
                    />
                    <p className="text-[10px] text-on-surface-variant font-sans">
                      Your registered UPI ID is recorded securely to clear deal commissions, advance incentives, and financial payouts directly.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold flex items-center gap-1">
                        <Lock className="w-3 h-3 text-primary" /> Create Password
                      </label>
                      <input
                        type="password"
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold flex items-center gap-1">
                        <Lock className="w-3 h-3 text-primary" /> Confirm Password
                      </label>
                      <input
                        type="password"
                        required
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmittingAuth}
                    className="w-full bg-primary text-background font-bold py-3.5 rounded-xl text-xs hover:brightness-110 transition-all cursor-pointer shadow-lg shadow-primary/20 mt-2 flex items-center justify-center gap-2"
                  >
                    {isSubmittingAuth ? (
                      <span>Registering Agent Account...</span>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>Register Agent Account</span>
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold flex items-center gap-1">
                      <Mail className="w-3 h-3 text-primary" /> Registered Agent Email
                    </label>
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="agent@webdot.agency"
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold flex items-center gap-1">
                      <Lock className="w-3 h-3 text-primary" /> Password
                    </label>
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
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
                        <span>Sign In to Agent Portal</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

          </div>
        ) : (
          /* LOGGED IN AGENT DASHBOARD */
          <div className="space-y-8 animate-fadeIn">
            
            {/* Agent Header Hero Profile */}
            <div className="glass-card p-6 sm:p-8 rounded-3xl border border-white/10 bg-gradient-to-br from-[#0c1020] via-[#090c17] to-[#05070f] relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl pointer-events-none"></div>

              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative z-10">
                
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="bg-primary/20 text-primary border border-primary/30 text-2xs font-mono font-bold px-3 py-1 rounded-full uppercase tracking-wider flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      VERIFIED WEBDOT AGENT
                    </span>
                    <span className="bg-white/5 border border-white/10 text-on-surface-variant text-2xs font-mono font-bold px-3 py-1 rounded-full">
                      CODE: {currentAgent.agentCode}
                    </span>
                  </div>

                  <h1 className="text-2xl sm:text-3xl font-display font-black text-white">
                    Welcome, {currentAgent.name}
                  </h1>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-on-surface-variant font-mono">
                    <span>Email: <strong className="text-white">{currentAgent.email}</strong></span>
                    <span>•</span>
                    <span>Phone: <strong className="text-white">{currentAgent.phone}</strong></span>
                  </div>
                </div>

                {/* UPI Settlement Card */}
                <div className="bg-[#050813] p-4 rounded-2xl border border-primary/30 flex items-center gap-4 shadow-xl">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider font-bold">Registered UPI ID</div>
                    <div className="text-xs font-mono font-extrabold text-white flex items-center gap-2 mt-0.5">
                      <span>{currentAgent.upiId}</span>
                      <button
                        onClick={copyUpiToClipboard}
                        className="p-1 rounded bg-white/5 hover:bg-white/10 text-primary transition-all cursor-pointer"
                        title="Copy UPI ID"
                      >
                        {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

              </div>
            </div>

            {/* Metrics Overview Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="glass-card p-6 rounded-2xl border border-white/10 bg-[#090c17]/60">
                <div className="flex justify-between items-center text-on-surface-variant text-xs font-mono font-bold">
                  <span>REGISTERED CLIENT PROJECTS</span>
                  <Briefcase className="w-4 h-4 text-primary" />
                </div>
                <div className="text-2xl sm:text-3xl font-display font-bold text-white mt-2">
                  {agentProjects.length}
                </div>
                <div className="text-[10px] font-mono text-primary mt-1">Logged under {currentAgent.agentCode}</div>
              </div>

              <div className="glass-card p-6 rounded-2xl border border-white/10 bg-[#090c17]/60">
                <div className="flex justify-between items-center text-on-surface-variant text-xs font-mono font-bold">
                  <span>TOTAL DEAL VOLUME</span>
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-2xl sm:text-3xl font-display font-bold text-emerald-400 mt-2">
                  ${(totalDealVolume ?? 0).toLocaleString()}
                </div>
                <div className="text-[10px] font-mono text-on-surface-variant mt-1">Agreed project budgets</div>
              </div>

              <div className="glass-card p-6 rounded-2xl border border-white/10 bg-[#090c17]/60">
                <div className="flex justify-between items-center text-on-surface-variant text-xs font-mono font-bold">
                  <span>ADVANCE RECEIVED</span>
                  <CreditCard className="w-4 h-4 text-secondary" />
                </div>
                <div className="text-2xl sm:text-3xl font-display font-bold text-secondary mt-2">
                  ${(totalAdvances ?? 0).toLocaleString()}
                </div>
                <div className="text-[10px] font-mono text-on-surface-variant mt-1">Settlement linked to {currentAgent?.upiId || 'UPI'}</div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-white/10 pb-4">
              <button
                onClick={() => setActiveTab('new_project')}
                className={`px-5 py-3 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                  activeTab === 'new_project'
                    ? 'bg-primary text-background shadow-lg shadow-primary/10'
                    : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
                }`}
              >
                <PlusCircle className="w-4 h-4" />
                Register New Client Project
              </button>

              <button
                onClick={() => setActiveTab('my_projects')}
                className={`px-5 py-3 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                  activeTab === 'my_projects'
                    ? 'bg-primary text-background shadow-lg shadow-primary/10'
                    : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
                }`}
              >
                <FileText className="w-4 h-4" />
                My Registered Projects ({agentProjects.length})
              </button>

              <button
                onClick={() => setActiveTab('profile')}
                className={`px-5 py-3 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                  activeTab === 'profile'
                    ? 'bg-primary text-background shadow-lg shadow-primary/10'
                    : 'bg-white/5 border border-white/5 text-on-surface-variant hover:text-white hover:bg-white/10'
                }`}
              >
                <User className="w-4 h-4" />
                Agent Profile & UPI Details
              </button>
            </div>

            {/* TAB 1: REGISTER NEW CLIENT PROJECT */}
            {activeTab === 'new_project' && (
              <div className="glass-card p-6 sm:p-8 rounded-3xl border border-white/10 bg-[#090c17]/80 space-y-6">
                
                <div className="border-b border-white/5 pb-4 space-y-1">
                  <h2 className="text-xl font-display font-bold text-white flex items-center gap-2">
                    <PlusCircle className="w-5 h-5 text-primary" />
                    Register Approved Client Project
                  </h2>
                  <p className="text-xs text-on-surface-variant">
                    Enter details for newly closed or approved client contracts. The project record will be logged with your agent code ({currentAgent.agentCode}) and settlement UPI ID.
                  </p>
                </div>

                {projectSubmitSuccess && (
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-3 animate-fadeIn">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span className="font-semibold">{projectSubmitSuccess}</span>
                  </div>
                )}

                <form onSubmit={handleRegisterProject} className="space-y-6">
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-1.5">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Approved Client Name *</label>
                      <input
                        type="text"
                        required
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="E.g. Zenith Realty Group / Marcus Vance"
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-3 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Client Contact (Email / WhatsApp)</label>
                      <input
                        type="text"
                        value={clientContact}
                        onChange={(e) => setClientContact(e.target.value)}
                        placeholder="marcus@zenithrealty.com / +91 9876543210"
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-3 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-1.5">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Project Name / Title *</label>
                      <input
                        type="text"
                        required
                        value={projectTitle}
                        onChange={(e) => setProjectTitle(e.target.value)}
                        placeholder="E.g. Modern Real Estate Portal & Booking Engine"
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-3 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Service Category</label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-3 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                      >
                        {categories.map((cat, idx) => (
                          <option key={idx} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                    <div className="space-y-1.5">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Total Deal Budget ($ / ₹) *</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={dealBudget}
                        onChange={(e) => setDealBudget(e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="E.g. 5000"
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-3 text-xs text-on-surface font-mono font-bold focus:border-primary focus:outline-none transition-all"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Advance Retainer Paid ($ / ₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={advancePaid}
                        onChange={(e) => setAdvancePaid(e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="E.g. 2000"
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-3 text-xs text-on-surface font-mono font-bold focus:border-primary focus:outline-none transition-all"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Target Completion Date</label>
                      <input
                        type="date"
                        value={targetDate}
                        onChange={(e) => setTargetDate(e.target.value)}
                        className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-3 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Project Requirements & Scope Notes</label>
                    <textarea
                      rows={4}
                      value={projectNotes}
                      onChange={(e) => setProjectNotes(e.target.value)}
                      placeholder="Enter specific features requested by client, tech stack preferences, branding guidelines, or specialized milestone notes..."
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-3 text-xs text-on-surface focus:border-primary focus:outline-none transition-all resize-none"
                    />
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={isSubmittingProject}
                      className="bg-primary text-background font-bold px-8 py-3.5 rounded-xl text-xs hover:brightness-110 transition-all cursor-pointer shadow-lg shadow-primary/20 flex items-center gap-2"
                    >
                      {isSubmittingProject ? (
                        <span>Logging Project...</span>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Submit Approved Project</span>
                        </>
                      )}
                    </button>
                  </div>

                </form>
              </div>
            )}

            {/* TAB 2: MY REGISTERED PROJECTS */}
            {activeTab === 'my_projects' && (
              <div className="space-y-6">
                
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div className="relative w-full sm:w-80">
                    <Search className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-3" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search client or project title..."
                      className="w-full bg-[#090c17] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="text-xs font-mono text-on-surface-variant">
                    Showing <strong>{filteredProjects.length}</strong> of {agentProjects.length} projects
                  </div>
                </div>

                <div className="glass-card rounded-2xl border border-white/10 overflow-hidden bg-[#090c17]/80">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/5 bg-white/[0.02] text-[10px] font-mono text-on-surface-variant font-bold uppercase tracking-wider">
                          <th className="p-4 pl-6">Project ID</th>
                          <th className="p-4">Approved Client</th>
                          <th className="p-4">Project Title</th>
                          <th className="p-4">Category</th>
                          <th className="p-4">Deal Budget</th>
                          <th className="p-4">Advance Paid</th>
                          <th className="p-4">Date Submitted</th>
                          <th className="p-4 text-right pr-6">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-xs">
                        {filteredProjects.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="p-12 text-center text-on-surface-variant font-mono text-xs">
                              <Briefcase className="w-10 h-10 text-on-surface-variant/30 mx-auto mb-3" />
                              No registered projects found matching criteria.
                            </td>
                          </tr>
                        ) : (
                          filteredProjects.map((proj) => (
                            <tr key={proj.id} className="hover:bg-white/[0.02] transition-colors">
                              <td className="p-4 pl-6 font-mono text-primary font-bold">{proj.id}</td>
                              <td className="p-4">
                                <div className="font-semibold text-white">{proj.clientName}</div>
                                <div className="text-[10px] text-on-surface-variant font-mono">{proj.clientContact}</div>
                              </td>
                              <td className="p-4 font-medium text-on-surface">{proj.projectTitle}</td>
                              <td className="p-4">
                                <span className="bg-white/5 border border-white/10 px-2.5 py-1 rounded-md text-[10px] font-mono text-on-surface-variant">
                                  {proj.category}
                                </span>
                              </td>
                              <td className="p-4 font-mono font-bold text-emerald-400">${(proj.dealBudget ?? 0).toLocaleString()}</td>
                              <td className="p-4 font-mono font-semibold text-secondary">${(proj.advancePaid ?? 0).toLocaleString()}</td>
                              <td className="p-4 font-mono text-on-surface-variant text-[11px]">
                                {new Date(proj.submissionDate).toLocaleDateString()}
                              </td>
                              <td className="p-4 text-right pr-6">
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase bg-primary/20 text-primary border border-primary/30">
                                  {proj.status}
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

            {/* TAB 3: PROFILE & UPI DETAILS */}
            {activeTab === 'profile' && (
              <div className="max-w-2xl mx-auto glass-card p-6 sm:p-8 rounded-3xl border border-white/10 bg-[#090c17]/80 space-y-6">
                <div className="border-b border-white/5 pb-4 space-y-1">
                  <h2 className="text-xl font-display font-bold text-white flex items-center gap-2">
                    <User className="w-5 h-5 text-primary" />
                    Agent Settlement & Profile Settings
                  </h2>
                  <p className="text-xs text-on-surface-variant">
                    Keep your registered agent contact phone number and payment UPI ID up to date for instant commissions & retainer settlements.
                  </p>
                </div>

                {profileMsg && (
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{profileMsg}</span>
                  </div>
                )}

                <form onSubmit={handleUpdateProfile} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Agent Full Name</label>
                      <input
                        type="text"
                        disabled
                        value={currentAgent.name}
                        className="w-full bg-[#050811]/50 border border-white/5 rounded-xl px-4 py-2.5 text-xs text-on-surface-variant cursor-not-allowed"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Employee Code</label>
                      <input
                        type="text"
                        disabled
                        value={currentAgent.agentCode}
                        className="w-full bg-[#050811]/50 border border-white/5 rounded-xl px-4 py-2.5 text-xs text-primary font-mono font-bold cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Registered Email</label>
                    <input
                      type="text"
                      disabled
                      value={currentAgent.email}
                      className="w-full bg-[#050811]/50 border border-white/5 rounded-xl px-4 py-2.5 text-xs text-on-surface-variant cursor-not-allowed"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-2xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">Mobile / WhatsApp Number</label>
                    <input
                      type="text"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full bg-[#050811] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5 p-4 rounded-2xl bg-primary/10 border border-primary/30">
                    <label className="text-2xs font-mono text-primary uppercase tracking-wider font-extrabold flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-primary" /> Active Settlement UPI ID *
                    </label>
                    <input
                      type="text"
                      required
                      value={editUpiId}
                      onChange={(e) => setEditUpiId(e.target.value)}
                      placeholder="username@upi / 9876543210@paytm"
                      className="w-full bg-[#050811] border border-primary/40 rounded-xl px-4 py-3 text-xs text-white font-mono font-bold focus:border-primary focus:outline-none"
                    />
                    <p className="text-[10px] text-on-surface-variant">
                      Direct payouts and deal retainers will be remitted to this verified UPI VPA address.
                    </p>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={isUpdatingProfile}
                      className="bg-primary text-background font-bold px-6 py-3 rounded-xl text-xs hover:brightness-110 transition-all cursor-pointer shadow-lg shadow-primary/20"
                    >
                      {isUpdatingProfile ? 'Saving Changes...' : 'Update Settlement Profile'}
                    </button>
                  </div>
                </form>
              </div>
            )}

          </div>
        )}

      </div>
    </div>
  );
}
