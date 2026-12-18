import crypto from 'node:crypto';
import type {
  AgmRecord,
  AuditEntry,
  BylawsArticle,
  BylawsState,
  CommitteeRole,
  ContributionCall,
  ContributionPayment,
  ExpenseRecord,
  Member,
  NotificationItem,
  ReserveAdjustment,
  WelfareCase,
} from '../src/types';

export interface StoredMember extends Member {
  passwordSalt: string;
  passwordHash: string;
}

export interface DatabaseSchema {
  schemaVersion?: number;
  groupName: string;
  treasurerMpesaNumber: string;
  treasurerName: string;
  emergencyTarget: number;
  welfareBenefitAmount: number;
  members: StoredMember[];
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

export function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(expectedHash, 'hex'));
}

// 37 Active Members from the uploaded register (all phone numbers starting with 0)
const INITIAL_ROSTER: Array<{
  num: string;
  name: string;
  phone: string;
  role: CommitteeRole;
}> = [
  { num: 'EUG001', name: 'Agostine Ndiritu', phone: '0720250189', role: 'Coordinator/Whip' },
  { num: 'EUG002', name: 'Alice Wakagwa', phone: '0706583520', role: 'Member' },
  { num: 'EUG003', name: 'Agnes Ndungu', phone: '0724808303', role: 'Member' },
  { num: 'EUG004', name: 'Ann Gakuo', phone: '0706327828', role: 'Member' },
  { num: 'EUG005', name: 'Ann Joshua', phone: '0722622216', role: 'Vice Secretary' },
  { num: 'EUG006', name: 'Ann Kamaku', phone: '0721163230', role: 'Coordinator/Whip' },
  { num: 'EUG007', name: 'Ann Kihoria', phone: '0715700312', role: 'Member' },
  { num: 'EUG008', name: 'Benard Mbugua', phone: '0722960452', role: 'Member' },
  { num: 'EUG009', name: 'Benard Kariuki', phone: '0725488636', role: 'Chairman' },
  { num: 'EUG010', name: 'Charles Mureithi', phone: '0713296183', role: 'Member' },
  { num: 'EUG011', name: 'Daniel Mathenge', phone: '0723296780', role: 'Secretary' },
  { num: 'EUG012', name: 'Daniel Muigai', phone: '0723880651', role: 'Member' },
  { num: 'EUG013', name: 'Daniel Njenga', phone: '0723880651', role: 'Member' },
  { num: 'EUG014', name: 'David Karanja', phone: '0723462846', role: 'Member' },
  { num: 'EUG015', name: 'Elizabeth Waithera', phone: '0726890817', role: 'Member' },
  { num: 'EUG016', name: 'Fredrick Wagura', phone: '0720278058', role: 'Member' },
  { num: 'EUG017', name: 'Irene Gitahi', phone: '0725785782', role: 'Member' },
  { num: 'EUG018', name: 'Isaac Chege', phone: '0720402136', role: 'Treasurer' },
  { num: 'EUG019', name: 'James Kiragu', phone: '0711833468', role: 'Member' },
  { num: 'EUG020', name: 'James Ndiritu', phone: '0721610321', role: 'Member' },
  { num: 'EUG021', name: 'Joel Gikera', phone: '0724013242', role: 'Member' },
  { num: 'EUG022', name: 'Joseph Kamunya', phone: '0721303849', role: 'Member' },
  { num: 'EUG023', name: 'Joyce Wanjugu', phone: '0720904198', role: 'Member' },
  { num: 'EUG024', name: 'Margaret Wambui', phone: '0721476134', role: 'Member' },
  { num: 'EUG025', name: 'Mary Gitahi', phone: '0715675235', role: 'Member' },
  { num: 'EUG026', name: 'Mary Mwago', phone: '0714490084', role: 'Member' },
  { num: 'EUG027', name: 'Monica Kinini', phone: '0723402990', role: 'Member' },
  { num: 'EUG028', name: 'Patrick Wanjohi', phone: '0721823728', role: 'Member' },
  { num: 'EUG029', name: 'Paul Njoroge', phone: '0711822067', role: 'Member' },
  { num: 'EUG030', name: 'Pauline Wanjiku', phone: '0704033947', role: 'Member' },
  { num: 'EUG031', name: 'Peter Gitahi', phone: '0721225604', role: 'Member' },
  { num: 'EUG032', name: 'Peter Wachira', phone: '0721819355', role: 'Member' },
  { num: 'EUG033', name: 'Regina Kibe', phone: '0724042749', role: 'Vice Chairperson' },
  { num: 'EUG034', name: 'Regina Njeri', phone: '0728532855', role: 'Member' },
  { num: 'EUG035', name: 'Stephen Mburu', phone: '0728530692', role: 'Member' },
  { num: 'EUG036', name: 'Timothy Kabatha', phone: '0721677638', role: 'Member' },
  { num: 'EUG037', name: 'Titus Wanjigi', phone: '0722801813', role: 'Member' },
];

const ORIGINAL_ARTICLES: BylawsArticle[] = [
  {
    number: 'Clause 1',
    title: 'Membership Qualification',
    content:
      'A person is qualified to register as a member if he/she is 18 years and above and hails from Endarasha Location, Mwiyogo Ward.',
  },
  {
    number: 'Clause 2',
    title: 'Registration Fee & Enrolment',
    content:
      'Registration fee is KShs. 5,000/= and one shall register with the Chairperson (recorded in the 2019 bylaws as Anne Kamaku, 0721 163 230; currently administered under the 2026 active register of 37 members, EUG001–EUG037).',
  },
  {
    number: 'Clause 3',
    title: 'Nuclear Family Scope & Contributions Threshold',
    content:
      'The group shall only help a nuclear family — i.e., father, mother, and children below 18 years (schooling or not) — plus the biological parents only since we all know them well. The member must have met the bylaws threshold, meaning his/her welfare contributions must be up-to-date. If a member ceases to contribute once, he/she shall not be entitled to benefit from the welfare at any given circumstance.',
  },
  {
    number: 'Clause 4',
    title: 'Hospital Bill Assistance & Inpatient Visits',
    content:
      'The group shall help pay the hospital bill when it amounts to KShs. 50,000/= and above after any discounts, NHIF, or insurance deductions. The member concerned must notify any group official as early as possible so officials take necessary actions on time. Paying a visit to the admitted patient by a welfare member or group official shall be after three (3) days from the day of admission, and the concerned member shall provide the transport fee to and fro for that person. A discharge summary sheet must be submitted to any official once the patient is discharged. N/B: Each member shall benefit from this once in a year.',
  },
  {
    number: 'Clause 5',
    title: 'Dowry Occasions & Priority Rule',
    content:
      'For dowry cases, the concerned member must report/inform the officials three (3) months before the scheduled date. Only three (3) occasions are to be held/attended by members yearly, and an individual member shall benefit once in a year. Each welfare member shall contribute KShs. 500/= towards the success of the occasion (the normal contribution) plus cost-sharing for the transport fee of the three (3) members selected to accompany the concerned member to the venue. In case death or sickness arises in between while making dowry contributions, we shall withhold the dowry contribution for a while and shift contributions to the affected person (sickness and death are given first priority), then revisit dowry contributions later. Members shall remit their contributions to the Treasurer within two weeks from the date of official announcement.',
  },
  {
    number: 'Clause 6',
    title: 'Death & Bereavement Assistance',
    content:
      'In case of death of a nuclear family member or biological parent, each welfare member shall contribute KShs. 500/= towards the affected member. In case of death of a member of Endarasha United Group, each welfare member shall contribute KShs. 1,000/= towards the deceased. Members shall also cost-share the transport fee of the members selected to attend the burial. Members shall remit their contributions to the Treasurer within 5 days (72 hours under the 2026 emergency replenishment rule) from the date of official announcement so the money collected serves the intended purpose.',
  },
  {
    number: 'Clause 7',
    title: 'Treasurer Custody & Non-Refundability',
    content:
      'All welfare contributions and registration fees shall always be sent to Treasurer Isaac Chege Mubuu (0720 402 136), who shall remit the collected welfare amount to the member concerned/affected and hold the registration fee until further notice. N/B: Once a welfare contribution is made to the Treasurer by a member/members, it is non-refundable whatsoever.',
  },
  {
    number: 'Clause 8',
    title: 'Discipline in the Group',
    content:
      'Every member shall respect the purpose and objective of Endarasha United Group. If a member hurts you directly or indirectly, air your views to a trusted member one-on-one or strategically to the group admins who will talk to him/her rather than reflecting it coldly in the group. Vulgar language amongst members is strictly prohibited and shall cause the member to forfeit membership with immediate effect. Never make anyone feel inferior under any circumstance; treating people with respect, encouragement, and empowerment is key.',
  },
];

export function createDefaultBylaws(
  members: Array<Pick<Member, 'id' | 'fullName' | 'membershipNumber'>>
): BylawsState {
  return {
    currentVersion: 'v1.1 (05/05/2019 Bylaws + 2026 Operational Harmonisation)',
    originalArticles: ORIGINAL_ARTICLES,
    uploadedConstitution: {
      fileName: 'Endarasha_United_Group_Bylaws_Amended_05_05_2019.pdf',
      fileUrl: '/assets/aistudio/DOC-20231112-WA0000._3b6d1116.pdf',
      uploadedBy: 'Group Officials (Amended 05/05/2019)',
      uploadedAt: '2019-05-05T09:00:00.000Z',
      notes:
        'Official Endarasha United Group Bylaws amended on 05/05/2019 (Clauses 1–8). Preserved intact alongside 2026 Emergency Preparedness & operational resolutions.',
    },
    amendments: [
      {
        id: 'amd-001',
        articleTitle: 'Clause 6 & Operational Rule — Emergency Preparedness Reserve',
        originalProvision: 'Contributions were previously collected only after an incident was reported.',
        proposedAmendment:
          'Establish a permanent Emergency Preparedness Reserve (KES 500 one-time per active member, currently KES 18,500 across 37 active members) to disburse the full reserve target immediately upon three-official approval (Chairman, Secretary, Treasurer), then replenish within 72 hours.',
        status: 'Approved',
        proposedBy: 'Benard Kariuki (Chairman)',
        proposedAt: '2026-11-01T08:30:00.000Z',
        approvedAt: '2026-11-05T14:00:00.000Z',
      },
      {
        id: 'amd-002',
        articleTitle: 'Clause 4 & Operational Rule — Hospital Verification & Combined AGM/Party Fund',
        originalProvision:
          'Member notifies officials; visit after 3 days with discharge summary submitted on discharge.',
        proposedAmendment:
          'Chairman appoints a verifying member to confirm inpatient admission and submit a verification report before 3-official sign-off. Annual General Meeting & End-of-Year Party operate under a separate isolated account.',
        status: 'Approved',
        proposedBy: 'Daniel Mathenge (Secretary)',
        proposedAt: '2026-11-10T09:00:00.000Z',
        approvedAt: '2026-11-20T09:00:00.000Z',
      },
    ],
    previousVersions: [
      {
        version: 'Amended 05/05/2019 (Original PDF)',
        archivedAt: '2019-05-05T09:00:00.000Z',
        summary: 'Original 8-clause Endarasha United Group Bylaws PDF (membership, family scope, hospital, dowry, death, treasury, and discipline).',
      },
    ],
    acknowledgements: members.slice(0, 19).map((m) => ({
      memberId: m.id,
      memberName: m.fullName,
      membershipNumber: m.membershipNumber,
      acknowledgedAt: '2026-11-10T12:00:00.000Z',
    })),
  };
}

export function createInitialDatabase(): DatabaseSchema {
  const now = new Date('2026-12-10T09:00:00.000Z');
  const members: StoredMember[] = INITIAL_ROSTER.map((item) => {
    const { salt, hash } = hashPassword('123456');
    return {
      id: item.num.toLowerCase(),
      membershipNumber: item.num,
      fullName: item.name,
      phoneNumber: item.phone,
      role: item.role,
      status: 'Active',
      mustChangePassword: false,
      joinedAt: '2026-01-15T08:00:00.000Z',
      passwordSalt: salt,
      passwordHash: hash,
    };
  });

  const activeCount = members.length; // 37
  const reserveTarget = activeCount * 500; // 18,500

  // Call 1: Initial Emergency Preparedness Fund (KES 500 x 37 = KES 18,500 — all 37 paid)
  const call1: ContributionCall = {
    id: 'call-epf-init',
    title: 'Initial Emergency Preparedness Reserve (KES 500)',
    category: 'Emergency Preparedness',
    fund: 'Welfare Fund',
    amountPerMember: 500,
    createdAt: '2026-11-01T08:00:00.000Z',
    deadlineAt: '2026-12-01T08:00:00.000Z',
    status: 'Completed',
    notes: `One-time KES 500 startup contribution by all ${activeCount} active members within 30 days to establish the KES ${reserveTarget.toLocaleString()} reserve.`,
  };

  // Call 2: Welfare Replenishment for Case WEL-2026-001 (EUG029 Paul Njoroge)
  // 34 paid, 1 pending M-Pesa verification (EUG035), 2 unpaid (EUG036, EUG037)
  const call2: ContributionCall = {
    id: 'call-wel-001',
    title: 'Welfare Replenishment — Case WEL-2026-001 (Paul Njoroge)',
    category: 'Welfare Replenishment',
    fund: 'Welfare Fund',
    amountPerMember: 500,
    createdAt: '2026-12-06T10:00:00.000Z',
    deadlineAt: '2026-12-09T10:00:00.000Z',
    relatedCaseId: 'case-001',
    status: 'Open',
    notes: `KES 500 per member to replenish Emergency Reserve following KES ${reserveTarget.toLocaleString()} bereavement payout for parent of EUG029.`,
  };

  // Call 3: Burial Transport Fare for Case WEL-2026-001 (KES 3,700 / 37 = KES 100 each)
  const call3: ContributionCall = {
    id: 'call-trn-001',
    title: 'Burial Representatives Transport — Case WEL-2026-001 (KES 100)',
    category: 'Burial Transport',
    fund: 'Welfare Fund',
    amountPerMember: 100,
    createdAt: '2026-12-06T10:05:00.000Z',
    deadlineAt: '2026-12-09T10:05:00.000Z',
    relatedCaseId: 'case-001',
    status: 'Open',
    notes: `KES ${(activeCount * 100).toLocaleString()} total transport fare for 2 burial representatives shared equally among ${activeCount} active members (KES 100 each).`,
  };

  // Call 4: 2026 AGM & End-of-Year Party Fund (KES 1,000 per member)
  const call4: ContributionCall = {
    id: 'call-agm-2026',
    title: '2026 Annual General Meeting & End-of-Year Party Contribution',
    category: 'AGM & Party',
    fund: 'AGM & Party Fund',
    amountPerMember: 1000,
    createdAt: '2026-11-20T09:00:00.000Z',
    deadlineAt: '2026-12-20T17:00:00.000Z',
    status: 'Open',
    notes: 'Combined AGM & End-of-Year Party contribution determined directly by the three officials (Benard Kariuki, Daniel Mathenge, Isaac Chege).',
  };

  const payments: ContributionPayment[] = [];
  let receiptSeq = 1001;

  // Call 1: All 37 Paid
  members.forEach((m, idx) => {
    receiptSeq += 1;
    payments.push({
      id: `pay-epf-${m.id}`,
      callId: call1.id,
      memberId: m.id,
      membershipNumber: m.membershipNumber,
      memberName: m.fullName,
      amountDue: 500,
      amountPaid: 500,
      status: 'Paid',
      method: idx % 4 === 0 ? 'Cash' : 'M-Pesa',
      mpesaCode: idx % 4 === 0 ? undefined : `UBK${100 + idx}EPF`,
      submittedAt: '2026-11-12T10:00:00.000Z',
      verifiedAt: '2026-11-12T14:00:00.000Z',
      verifiedBy: 'Isaac Chege',
      receiptNumber: `EUG-RCP-2026-${receiptSeq}`,
    });
  });

  // Call 2: 34 Paid, 1 Pending Verification (EUG035), 2 Unpaid (EUG036, EUG037)
  members.forEach((m, idx) => {
    if (idx < 34) {
      receiptSeq += 1;
      payments.push({
        id: `pay-wel1-${m.id}`,
        callId: call2.id,
        memberId: m.id,
        membershipNumber: m.membershipNumber,
        memberName: m.fullName,
        amountDue: 500,
        amountPaid: 500,
        status: 'Paid',
        method: idx % 5 === 0 ? 'Cash' : 'M-Pesa',
        mpesaCode: idx % 5 === 0 ? undefined : `UBL${200 + idx}WEL`,
        submittedAt: '2026-12-07T11:20:00.000Z',
        verifiedAt: '2026-12-07T16:10:00.000Z',
        verifiedBy: 'Isaac Chege',
        receiptNumber: `EUG-RCP-2026-${receiptSeq}`,
      });
    } else if (idx === 34) {
      payments.push({
        id: `pay-wel1-${m.id}`,
        callId: call2.id,
        memberId: m.id,
        membershipNumber: m.membershipNumber,
        memberName: m.fullName,
        amountDue: 500,
        amountPaid: 0,
        status: 'Pending Verification',
        method: 'M-Pesa',
        mpesaCode: 'UBM842KLP9',
        submittedAt: '2026-12-14T15:30:00.000Z',
      });
    } else {
      payments.push({
        id: `pay-wel1-${m.id}`,
        callId: call2.id,
        memberId: m.id,
        membershipNumber: m.membershipNumber,
        memberName: m.fullName,
        amountDue: 500,
        amountPaid: 0,
        status: 'Unpaid',
      });
    }
  });

  // Call 3: Burial Transport KES 100 — 35 Paid, 2 Unpaid (EUG036, EUG037)
  members.forEach((m, idx) => {
    if (idx < 35) {
      receiptSeq += 1;
      payments.push({
        id: `pay-trn1-${m.id}`,
        callId: call3.id,
        memberId: m.id,
        membershipNumber: m.membershipNumber,
        memberName: m.fullName,
        amountDue: 100,
        amountPaid: 100,
        status: 'Paid',
        method: idx % 3 === 0 ? 'Cash' : 'M-Pesa',
        mpesaCode: idx % 3 === 0 ? undefined : `UBM${300 + idx}TRN`,
        submittedAt: '2026-12-08T09:00:00.000Z',
        verifiedAt: '2026-12-08T12:00:00.000Z',
        verifiedBy: 'Isaac Chege',
        receiptNumber: `EUG-RCP-2026-${receiptSeq}`,
      });
    } else {
      payments.push({
        id: `pay-trn1-${m.id}`,
        callId: call3.id,
        memberId: m.id,
        membershipNumber: m.membershipNumber,
        memberName: m.fullName,
        amountDue: 100,
        amountPaid: 0,
        status: 'Unpaid',
      });
    }
  });

  // Call 4: 2026 AGM & Party Fund KES 1,000 — 31 Paid, 6 Unpaid (EUG032-EUG037)
  members.forEach((m, idx) => {
    if (idx < 31) {
      receiptSeq += 1;
      payments.push({
        id: `pay-agm-${m.id}`,
        callId: call4.id,
        memberId: m.id,
        membershipNumber: m.membershipNumber,
        memberName: m.fullName,
        amountDue: 1000,
        amountPaid: 1000,
        status: 'Paid',
        method: idx % 4 === 0 ? 'Cash' : 'M-Pesa',
        mpesaCode: idx % 4 === 0 ? undefined : `UBK${400 + idx}AGM`,
        submittedAt: '2026-12-02T14:00:00.000Z',
        verifiedAt: '2026-12-03T10:00:00.000Z',
        verifiedBy: 'Isaac Chege',
        receiptNumber: `EUG-RCP-2026-${receiptSeq}`,
      });
    } else {
      payments.push({
        id: `pay-agm-${m.id}`,
        callId: call4.id,
        memberId: m.id,
        membershipNumber: m.membershipNumber,
        memberName: m.fullName,
        amountDue: 1000,
        amountPaid: 0,
        status: 'Unpaid',
      });
    }
  });

  const cases: WelfareCase[] = [
    {
      id: 'case-001',
      caseNumber: 'WEL-2026-001',
      type: 'Death',
      affectedMemberId: 'eug029',
      affectedMemberName: 'Paul Njoroge',
      affectedMembershipNumber: 'EUG029',
      reportedById: 'eug029',
      reportedByName: 'Paul Njoroge',
      reportedAt: '2026-12-05T14:15:00.000Z',
      eligibilityAtReport: { eligible: true, outstandingAmount: 0, unpaidCount: 0 },
      qualifyingRelative: 'Parent',
      relativeName: 'Mzee Joseph Njoroge',
      deathDate: '2026-12-05',
      confirmingMember1: 'Ann Kamaku (EUG006)',
      confirmingMember2: 'Mary Gitahi (EUG025)',
      burialRepresentatives: ['Regina Kibe (EUG033)', 'Agostine Ndiritu (EUG001)'],
      burialTransportTotal: 3700,
      burialLocation: 'Endarasha, Nyeri County',
      approvals: {
        chairman: { officialId: 'eug009', officialName: 'Benard Kariuki', approvedAt: '2026-12-06T08:30:00.000Z' },
        secretary: { officialId: 'eug011', officialName: 'Daniel Mathenge', approvedAt: '2026-12-06T09:05:00.000Z' },
        treasurer: { officialId: 'eug018', officialName: 'Isaac Chege', approvedAt: '2026-12-06T09:40:00.000Z' },
      },
      status: 'Approved - Disbursed',
      benefitAmount: reserveTarget,
      approvedAt: '2026-12-06T09:40:00.000Z',
      disbursedAt: '2026-12-06T10:00:00.000Z',
      disbursedBy: 'Isaac Chege',
      disbursementRef: 'EUG-DISB-2026-001',
      linkedReplenishmentCallId: 'call-wel-001',
      linkedTransportCallId: 'call-trn-001',
    },
    {
      id: 'case-002',
      caseNumber: 'WEL-2026-002',
      type: 'Illness',
      affectedMemberId: 'eug030',
      affectedMemberName: 'Pauline Wanjiku',
      affectedMembershipNumber: 'EUG030',
      reportedById: 'eug005',
      reportedByName: 'Ann Joshua',
      reportedAt: '2026-12-13T11:20:00.000Z',
      eligibilityAtReport: { eligible: true, outstandingAmount: 0, unpaidCount: 0 },
      hospitalName: 'Nyeri County Referral Hospital',
      admissionDate: '2026-12-12',
      illnessSummary: 'Admitted to Ward 4 (Inpatient Surgical Unit) following acute appendicitis.',
      assignedVerifierId: 'eug001',
      assignedVerifierName: 'Agostine Ndiritu',
      assignedAt: '2026-12-13T12:00:00.000Z',
      verificationReport: {
        visitedAt: '2026-12-13',
        admittedConfirmed: true,
        hospitalName: 'Nyeri County Referral Hospital — Ward 4',
        remarks: 'Visited Pauline Wanjiku at 3:15 PM. Confirmed active inpatient admission with attending nurse and reviewed admission card.',
        documentName: 'admission_slip_eug030.pdf',
        submittedById: 'eug001',
        submittedByName: 'Agostine Ndiritu',
        submittedAt: '2026-12-13T15:45:00.000Z',
      },
      approvals: {
        chairman: { officialId: 'eug009', officialName: 'Benard Kariuki', approvedAt: '2026-12-14T08:15:00.000Z' },
        secretary: { officialId: 'eug011', officialName: 'Daniel Mathenge', approvedAt: '2026-12-14T09:10:00.000Z' },
      },
      status: 'Verified - Pending Approvals',
      benefitAmount: reserveTarget,
    },
  ];

  const expenses: ExpenseRecord[] = [
    {
      id: 'exp-001',
      fund: 'Welfare Fund',
      category: 'Burial Representation Transport',
      description: 'Return transport facilitation for Regina Kibe & Agostine Ndiritu to Endarasha burial (WEL-2026-001)',
      amount: 3800,
      date: '2026-12-07',
      recordedBy: 'Isaac Chege',
      receiptRef: 'EXP-WEL-2026-01',
    },
    {
      id: 'exp-002',
      fund: 'AGM & Party Fund',
      category: 'Venue Deposit',
      description: 'Endarasha Social Hall booking deposit for 2026 AGM & End-of-Year Party',
      amount: 8500,
      date: '2026-12-04',
      recordedBy: 'Isaac Chege',
      receiptRef: 'EXP-AGM-2026-01',
    },
    {
      id: 'exp-003',
      fund: 'AGM & Party Fund',
      category: 'Stationery & Printing',
      description: 'AGM financial statements, member registers, and ballot cards',
      amount: 2400,
      date: '2026-12-10',
      recordedBy: 'Isaac Chege',
      receiptRef: 'EXP-AGM-2026-02',
    },
  ];

  const agmRecords: AgmRecord[] = [
    {
      id: 'agm-2026',
      year: 2026,
      title: '2026 Annual General Meeting & End-of-Year Party',
      eventDate: '2026-12-27',
      venue: 'Endarasha Community Social Hall',
      contributionPerMember: 1000,
      setByOfficialsAt: '2026-11-20T09:00:00.000Z',
      minutes:
        `1. Opening Prayer led by Vice Chairperson Regina Kibe.\n2. Chairman Benard Kariuki confirmed the ${activeCount}-member active register and Emergency Preparedness Reserve target of KES ${reserveTarget.toLocaleString()}.\n3. Treasurer Isaac Chege presented the separation of Welfare Fund and AGM & Party Fund accounts.\n4. Members reviewed the 72-hour replenishment deadline and burial transport sharing protocol.`,
      resolutions: [
        'Approve KES 1,000 per member for the combined 2026 AGM and End-of-Year Party.',
        'Maintain strict separation between the Welfare Fund and the AGM & Party Fund.',
        'Enforce the 72-hour welfare replenishment deadline and active-standing eligibility rule.',
      ],
      correspondence: [
        {
          id: 'corr-001',
          date: '2026-11-21',
          subject: 'Notice of 2026 AGM & End-of-Year Party Contribution',
          summary: `Official circular sent to all ${activeCount} active members confirming KES 1,000 contribution deadline of 20 Dec 2026.`,
          recordedBy: 'Daniel Mathenge',
        },
      ],
      attendeeMemberIds: members.slice(0, 30).map((m) => m.id),
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'notif-001',
      category: 'Verification',
      title: 'Hospital Verification Submitted — Case WEL-2026-002',
      message:
        'Agostine Ndiritu (EUG001) confirmed inpatient admission of Pauline Wanjiku (EUG030) at Nyeri County Referral Hospital. Chairman & Secretary have approved; awaiting Treasurer final approval.',
      createdAt: '2026-12-14T09:15:00.000Z',
      targetMemberId: 'eug018',
      smsRecipientsCount: activeCount,
      smsPreview: `EUG ALERT: WEL-2026-002 hospital visit verified by A. Ndiritu. Awaiting Treasurer sign-off before KES ${reserveTarget.toLocaleString()} payout.`,
    },
    {
      id: 'notif-002',
      category: 'Deadline',
      title: 'Outstanding Replenishment Reminder — WEL-2026-001',
      message:
        `34 of ${activeCount} members have paid KES 500 for Case WEL-2026-001. 1 M-Pesa code (UBM842KLP9) is awaiting Treasurer verification; 2 members remain outstanding.`,
      createdAt: '2026-12-14T16:00:00.000Z',
      deadlineAt: '2026-12-09T10:00:00.000Z',
      smsRecipientsCount: 3,
      smsPreview: 'ENDARASHA UNITED: Kindly complete your KES 500 welfare replenishment for WEL-2026-001 to maintain assistance eligibility.',
    },
    {
      id: 'notif-003',
      category: 'AGM',
      title: '2026 AGM & End-of-Year Party Contribution Open',
      message:
        `Officials set the combined 2026 AGM & Party contribution at KES 1,000 per member (Deadline: 20 Dec 2026). 31 of ${activeCount} members have settled.`,
      createdAt: '2026-11-20T09:05:00.000Z',
      deadlineAt: '2026-12-20T17:00:00.000Z',
      smsRecipientsCount: activeCount,
      smsPreview: 'ENDARASHA UNITED: 2026 AGM & Party set for 27 Dec. Contribution KES 1,000 due by 20 Dec 2026.',
    },
  ];

  const bylaws = createDefaultBylaws(members);

  const auditLog: AuditEntry[] = [
    {
      id: 'aud-001',
      timestamp: now.toISOString(),
      actorId: 'eug009',
      actorName: 'Benard Kariuki',
      actorRole: 'Chairman',
      action: 'Updated Member Register Uploaded',
      details: `Loaded ${activeCount} active members (EUG001–EUG037) with verified 07-prefixed phone numbers and established KES ${reserveTarget.toLocaleString()} Emergency Preparedness Reserve.`,
    },
    {
      id: 'aud-002',
      timestamp: '2026-12-06T10:00:00.000Z',
      actorId: 'eug018',
      actorName: 'Isaac Chege',
      actorRole: 'Treasurer',
      action: 'Welfare Disbursement Recorded',
      details: `Disbursed KES ${reserveTarget.toLocaleString()} from Emergency Preparedness Reserve for Case WEL-2026-001 (Paul Njoroge) after 3-official approval.`,
    },
    {
      id: 'aud-003',
      timestamp: '2026-12-13T12:00:00.000Z',
      actorId: 'eug009',
      actorName: 'Benard Kariuki',
      actorRole: 'Chairman',
      action: 'Hospital Verifier Appointed',
      details: 'Selected Agostine Ndiritu (EUG001) to physically verify hospitalisation for Case WEL-2026-002.',
    },
  ];

  return {
    schemaVersion: 8,
    groupName: 'ENDARASHA UNITED GROUP',
    treasurerMpesaNumber: '0720402136',
    treasurerName: 'Isaac Chege',
    emergencyTarget: reserveTarget,
    welfareBenefitAmount: reserveTarget,
    members,
    calls: [call1, call2, call3, call4],
    payments,
    cases,
    expenses,
    reserveAdjustments: [],
    agmRecords,
    notifications,
    bylaws,
    auditLog,
  };
}
