export type CommitteeRole =
  | 'Chairman'
  | 'Vice Chairperson'
  | 'Secretary'
  | 'Vice Secretary'
  | 'Treasurer'
  | 'Coordinator/Whip'
  | 'Member';

export type MemberStatus = 'Active' | 'Inactive';

export interface Member {
  id: string;
  membershipNumber: string;
  fullName: string;
  phoneNumber: string;
  role: CommitteeRole;
  status: MemberStatus;
  mustChangePassword: boolean;
  joinedAt: string;
  deactivatedAt?: string;
  deactivatedReason?: string;
}

export type ContributionCategory =
  | 'Emergency Preparedness'
  | 'Welfare Replenishment'
  | 'Burial Transport'
  | 'AGM & Party';

export type FundAccount = 'Welfare Fund' | 'AGM & Party Fund';

export interface ContributionCall {
  id: string;
  title: string;
  category: ContributionCategory;
  fund: FundAccount;
  amountPerMember: number;
  createdAt: string;
  deadlineAt: string;
  relatedCaseId?: string;
  status: 'Open' | 'Completed';
  notes: string;
}

export type PaymentStatus = 'Unpaid' | 'Pending Verification' | 'Paid';
export type PaymentMethod = 'M-Pesa' | 'Cash';

export interface ContributionPayment {
  id: string;
  callId: string;
  memberId: string;
  membershipNumber: string;
  memberName: string;
  amountDue: number;
  amountPaid: number;
  status: PaymentStatus;
  method?: PaymentMethod;
  mpesaCode?: string;
  submittedAt?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  receiptNumber?: string;
  idempotencyKey?: string;
}

export type WelfareCaseType = 'Death' | 'Illness';

export type WelfareCaseStatus =
  | 'Reported'
  | 'Awaiting Hospital Verification'
  | 'Verified - Pending Approvals'
  | 'Approved - Queued'
  | 'Approved - Disbursed'
  | 'Rejected';

export interface HospitalVerificationReport {
  visitedAt: string;
  admittedConfirmed: boolean;
  hospitalName: string;
  remarks: string;
  documentName?: string;
  documentDataUrl?: string;
  submittedById: string;
  submittedByName: string;
  submittedAt: string;
}

export interface OfficialApprovalStamp {
  officialId: string;
  officialName: string;
  approvedAt: string;
}

export interface WelfareCase {
  id: string;
  caseNumber: string;
  type: WelfareCaseType;
  affectedMemberId: string;
  affectedMemberName: string;
  affectedMembershipNumber: string;
  reportedById: string;
  reportedByName: string;
  reportedAt: string;
  eligibilityAtReport: {
    eligible: boolean;
    outstandingAmount: number;
    unpaidCount: number;
  };
  // Death-specific fields
  qualifyingRelative?: 'Parent' | 'Spouse' | 'Child';
  relativeName?: string;
  deathDate?: string;
  confirmingMember1?: string;
  confirmingMember2?: string;
  burialRepresentatives?: string[];
  burialTransportTotal?: number;
  burialLocation?: string;
  // Illness-specific fields
  hospitalName?: string;
  admissionDate?: string;
  illnessSummary?: string;
  assignedVerifierId?: string;
  assignedVerifierName?: string;
  assignedAt?: string;
  verificationReport?: HospitalVerificationReport;
  // Three-official approval workflow
  approvals: {
    chairman?: OfficialApprovalStamp;
    secretary?: OfficialApprovalStamp;
    treasurer?: OfficialApprovalStamp;
  };
  status: WelfareCaseStatus;
  rejectionReason?: string;
  benefitAmount: number;
  approvedAt?: string;
  disbursedAt?: string;
  disbursedBy?: string;
  disbursementRef?: string;
  linkedReplenishmentCallId?: string;
  linkedTransportCallId?: string;
}

export interface ExpenseRecord {
  id: string;
  fund: FundAccount;
  category: string;
  description: string;
  amount: number;
  date: string;
  recordedBy: string;
  receiptRef: string;
}

export interface CorrespondenceItem {
  id: string;
  date: string;
  subject: string;
  summary: string;
  recordedBy: string;
}

export interface AgmRecord {
  id: string;
  year: number;
  title: string;
  eventDate: string;
  venue: string;
  contributionPerMember: number;
  setByOfficialsAt: string;
  minutes: string;
  resolutions: string[];
  correspondence: CorrespondenceItem[];
  attendeeMemberIds: string[];
}

export interface NotificationItem {
  id: string;
  category: 'Incident' | 'Verification' | 'Deadline' | 'Payment' | 'AGM';
  title: string;
  message: string;
  createdAt: string;
  deadlineAt?: string;
  targetMemberId?: string;
  smsRecipientsCount: number;
  smsPreview: string;
}

export interface BylawsArticle {
  number: string;
  title: string;
  content: string;
}

export interface BylawsAmendment {
  id: string;
  articleTitle: string;
  originalProvision: string;
  proposedAmendment: string;
  status: 'Proposed' | 'Approved';
  proposedBy: string;
  proposedAt: string;
  approvedAt?: string;
}

export interface BylawsAcknowledgement {
  memberId: string;
  memberName: string;
  membershipNumber: string;
  acknowledgedAt: string;
}

export interface BylawsState {
  currentVersion: string;
  originalArticles: BylawsArticle[];
  uploadedConstitution?: {
    fileName: string;
    uploadedBy: string;
    uploadedAt: string;
    notes: string;
    fileDataUrl?: string;
    fileUrl?: string;
  };
  amendments: BylawsAmendment[];
  previousVersions: {
    version: string;
    archivedAt: string;
    summary: string;
  }[];
  acknowledgements: BylawsAcknowledgement[];
}

export type ReserveAdjustmentMode = 'Add' | 'Deduct' | 'Set Balance';

export interface ReserveAdjustment {
  id: string;
  mode: ReserveAdjustmentMode;
  amount: number;
  previousBalance: number;
  newBalance: number;
  reason: string;
  date: string;
  recordedBy: string;
  createdAt: string;
  reference: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  details: string;
}

export interface SystemState {
  groupName: string;
  treasurerMpesaNumber: string;
  treasurerName: string;
  emergencyTarget: number;
  welfareBenefitAmount: number;
  emergencyReserveBalance: number;
  burialTransportBalance: number;
  agmPartyFundBalance: number;
  members: Member[];
  calls: ContributionCall[];
  payments: ContributionPayment[];
  cases: WelfareCase[];
  expenses: ExpenseRecord[];
  reserveAdjustments?: ReserveAdjustment[];
  agmRecords: AgmRecord[];
  notifications: NotificationItem[];
  bylaws: BylawsState;
  auditLog: AuditEntry[];
}

export interface OfflineQueueItem {
  id: string;
  idempotencyKey: string;
  type: 'REPORT_CASE' | 'SUBMIT_MPESA' | 'RECORD_PAYMENT';
  label: string;
  createdAt: string;
  payload: Record<string, unknown>;
}
