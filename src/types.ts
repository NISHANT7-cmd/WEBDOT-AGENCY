export interface ProjectDetails {
  challenge: string;
  solution: string;
  technologyStack: { name: string; icon: string }[];
  screenshots: { title: string; image: string }[];
  testimonial: {
    quote: string;
    author: string;
    role: string;
  };
}

export interface Project {
  id: string;
  name: string;
  client: string;
  description: string;
  industry: string;
  role: string;
  timeline: string;
  tags: string[];
  liveUrl: string;
  image: string;
  imageSource?: 'screenshot' | 'custom';
  status: 'published' | 'draft' | 'pending';
  lastUpdated: string;
  results: {
    value: string;
    label: string;
    colorClass: string; // e.g. text-primary, text-secondary
  }[];
  details?: ProjectDetails;
}

export interface Testimonial {
  id: string;
  name: string;
  company: string;
  text: string;
  initials: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface Inquiry {
  id: string;
  fullName: string;
  email: string;
  service: string;
  message: string;
  date: string;
}

export interface StatItem {
  id: string;
  label: string;
  value: string;
  change: string;
  status: string;
  icon: string;
  sparkline: number[];
}

export interface QuotationItem {
  description: string;
  amount: number;
}

export interface PaymentMilestone {
  label: string;
  percentage: number;
  amount: number;
  description: string;
}

export interface Quotation {
  id: string;
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  projectName: string;
  date: string;
  validUntil: string;
  currency?: 'USD' | 'INR';
  items: QuotationItem[];
  paymentMilestones: PaymentMilestone[];
  terms: string[];
  subtotalAmount?: number;
  discount?: number;
  totalAmount: number;
  yearlyHostingFee?: number;
  yearlyHostingLabel?: string;
  yearlyHostingNotes?: string;
  notes?: string;
  status: 'draft' | 'sent' | 'accepted' | 'expired';
  createdByEmployeeId?: string;
  createdByEmployeeName?: string;
  createdByEmployeeCode?: string;
  linkedDealId?: string;
}

export type EmployeeRole = 'super_admin' | 'admin' | 'sales' | 'designer' | 'developer' | 'client';

export interface EmployeeProfile {
  id: string;
  uid: string;
  name: string;
  email: string;
  phone: string;
  employeeCode: string;
  role: EmployeeRole;
  upiId: string;
  bankDetails?: string;
  joiningDate: string;
  targetMonthlyRevenue: number;
  currentRank: string;
  commissionPercentage: number; // default 10%
  walletBalance: number;
  thisMonthEarnings: number;
  lifetimeEarnings: number;
  todayCallsCount: number;
  interestedClientsCount: number;
  photoUrl?: string;
  status: 'active' | 'suspended';
}

export type ProjectServiceType = 
  | 'Business Website' 
  | 'E-Commerce' 
  | 'Healthcare' 
  | 'Hotel' 
  | 'Restaurant' 
  | 'Portfolio' 
  | 'AI Automation' 
  | 'AI Chatbot' 
  | 'Voice Agent' 
  | 'CRM' 
  | 'Custom';

export interface SalesDeal {
  id: string;
  srNumber: string; // Mandatory SR Number
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  
  // Client Details
  clientName: string;
  companyName: string;
  businessType: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  country: string;
  website?: string;
  
  // Project Details
  projectType: ProjectServiceType;
  quotationId?: string;
  
  // Pricing
  totalProjectValue: number;
  discount: number;
  finalAmount: number;
  yearlyHostingFee?: number;
  
  // Payment
  advanceReceived: number; // 40% advance minimum
  paymentMethod: 'UPI' | 'Bank Transfer' | 'Stripe' | 'Cash';
  transactionId: string; // UTR
  paymentScreenshot: string; // Base64 or Image URL
  paymentNotes?: string;
  
  // Files
  signedAgreementNote?: string;
  requirementPdfNote?: string;
  referenceImagesCount?: number;
  logoProvided?: boolean;
  
  // Client Approval Workflow
  clientApprovalToken?: string;
  clientApproved?: boolean;
  clientApprovedAt?: string;
  clientApprovedBy?: string;
  clientApprovalNotes?: string;
  clientDeclinedAt?: string;
  clientDeclineReason?: string;

  status: 'Pending Client Approval' | 'Waiting For Admin Approval' | 'Approved' | 'Rejected' | 'Client Declined';
  createdAt: string;
  approvedAt?: string;
  rejectionReason?: string;
}

export type ProjectLifecyclePhase = 
  | 'Waiting'
  | 'UI/UX Phase'
  | 'Development Phase'
  | 'Launch Phase'
  | 'Completed';

export interface TimelineEvent {
  timestamp: string;
  title: string;
  note?: string;
  author: string;
}

export interface EmployeeProject {
  id: string; // PRJ-XXXX
  dealId: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  clientName: string;
  companyName: string;
  projectTitle: string;
  projectType: ProjectServiceType;
  projectValue: number;
  advancePaid: number;
  remainingBalance: number;
  phase: ProjectLifecyclePhase;
  progressPercentage: number;
  expectedDeliveryDays: number;
  assignedTeam: { role: string; name: string }[];
  finalPaymentStatus: 'Pending' | 'Received';
  commissionStatus: 'Pending Approval' | 'Approved' | 'Paid';
  commissionAmount: number; // Calculated 10%
  createdAt: string;
  lastUpdated: string;
  activityTimeline: TimelineEvent[];
  internalNotes?: string;
  clientNotes?: string;
}

export interface EmployeeWithdrawal {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  amount: number;
  paymentMethod: 'UPI' | 'Bank Transfer';
  upiId: string;
  bankDetails?: string;
  status: 'Pending' | 'Approved' | 'Paid' | 'Rejected';
  requestedAt: string;
  processedAt?: string;
  adminNote?: string;
}

export interface AgentProfile {
  id: string;
  uid: string;
  name: string;
  email: string;
  phone: string;
  agentCode: string;
  upiId: string;
  registeredAt: string;
  status: 'active' | 'suspended';
}

export interface AgentProject {
  id: string;
  agentId: string;
  agentName: string;
  agentCode: string;
  agentUpiId: string;
  clientName: string;
  clientContact: string;
  projectTitle: string;
  category: string;
  dealBudget: number;
  advancePaid: number;
  projectNotes: string;
  targetDate: string;
  submissionDate: string;
  status: 'approved' | 'in_progress' | 'completed' | 'cancelled';
}

export interface EmployeeNotification {
  id: string;
  employeeId: string;
  title: string;
  message: string;
  type: 'deal' | 'project' | 'commission' | 'withdrawal' | 'system';
  read: boolean;
  timestamp: string;
}


