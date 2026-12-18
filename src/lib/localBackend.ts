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
  ReserveAdjustmentMode,
  SystemState,
  WelfareCase,
} from '../types';

const STATIC_DB_KEY = 'eug_static_portal_db_v8';

interface LocalDatabase {
  schemaVersion: number;
  groupName: string;
  treasurerMpesaNumber: string;
  treasurerName: string;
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

export function normalizePhoneClient(raw: string): string {
  const cleaned = String(raw || '').replace(/[\s\-()+]/g, '');
  if (/^254[17]\d{8}$/.test(cleaned)) {
    return `0${cleaned.slice(3)}`;
  }
  if (/^[17]\d{8}$/.test(cleaned)) {
    return `0${cleaned}`;
  }
  return cleaned;
}

function createSeedDatabase(): LocalDatabase {
  const members: Member[] = INITIAL_ROSTER.map((item) => ({
    id: item.num.toLowerCase(),
    membershipNumber: item.num,
    fullName: item.name,
    phoneNumber: item.phone,
    role: item.role,
    status: 'Active',
    mustChangePassword: false,
    joinedAt: '2026-01-15T08:00:00.000Z',
  }));

  const activeCount = members.length;
  const reserveTarget = activeCount * 500;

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
      amount: 3700,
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
      message: `34 of ${activeCount} members have paid KES 500 for Case WEL-2026-001. 1 M-Pesa code (UBM842KLP9) is awaiting Treasurer verification; 2 members remain outstanding.`,
      createdAt: '2026-12-14T16:00:00.000Z',
      deadlineAt: '2026-12-09T10:00:00.000Z',
      smsRecipientsCount: 3,
      smsPreview: 'ENDARASHA UNITED: Kindly complete your KES 500 welfare replenishment for WEL-2026-001 to maintain assistance eligibility.',
    },
    {
      id: 'notif-003',
      category: 'AGM',
      title: '2026 AGM & End-of-Year Party Contribution Open',
      message: `Officials set the combined 2026 AGM & Party contribution at KES 1,000 per member (Deadline: 20 Dec 2026). 31 of ${activeCount} members have settled.`,
      createdAt: '2026-11-20T09:05:00.000Z',
      deadlineAt: '2026-12-20T17:00:00.000Z',
      smsRecipientsCount: activeCount,
      smsPreview: 'ENDARASHA UNITED: 2026 AGM & Party set for 27 Dec. Contribution KES 1,000 due by 20 Dec 2026.',
    },
  ];

  const bylaws: BylawsState = {
    currentVersion: 'v1.1 (05/05/2019 Bylaws + 2026 Operational Harmonisation)',
    originalArticles: ORIGINAL_ARTICLES,
    uploadedConstitution: {
      fileName: 'Endarasha_United_Group_Bylaws_Amended_05_05_2019.pdf',
      fileUrl: '/assets/aistudio/DOC-20231112-WA0000._3b6d1116.pdf',
      uploadedBy: 'Group Officials (Amended 05/05/2019)',
      uploadedAt: '2019-05-05T09:00:00.000Z',
      notes: 'Official Endarasha United Group Bylaws amended on 05/05/2019 (Clauses 1–8).',
    },
    amendments: [
      {
        id: 'amd-001',
        articleTitle: 'Clause 6 & Operational Rule — Emergency Preparedness Reserve',
        originalProvision: 'Contributions were previously collected only after an incident was reported.',
        proposedAmendment: `Establish a permanent Emergency Preparedness Reserve (KES 500 one-time per active member, currently KES ${reserveTarget.toLocaleString()} across ${activeCount} active members) to disburse immediately upon three-official approval, then replenish within 72 hours.`,
        status: 'Approved',
        proposedBy: 'Benard Kariuki (Chairman)',
        proposedAt: '2026-11-01T08:30:00.000Z',
        approvedAt: '2026-11-05T14:00:00.000Z',
      },
    ],
    previousVersions: [
      {
        version: 'Amended 05/05/2019 (Original PDF)',
        archivedAt: '2019-05-05T09:00:00.000Z',
        summary: 'Original 8-clause Endarasha United Group Bylaws PDF.',
      },
    ],
    acknowledgements: members.slice(0, 19).map((m) => ({
      memberId: m.id,
      memberName: m.fullName,
      membershipNumber: m.membershipNumber,
      acknowledgedAt: '2026-11-10T12:00:00.000Z',
    })),
  };

  const auditLog: AuditEntry[] = [
    {
      id: 'aud-001',
      timestamp: '2026-12-10T09:00:00.000Z',
      actorId: 'eug009',
      actorName: 'Benard Kariuki',
      actorRole: 'Chairman',
      action: 'Updated Member Register Uploaded',
      details: `Loaded ${activeCount} active members (EUG001–EUG037) with verified 07-prefixed phone numbers and established KES ${reserveTarget.toLocaleString()} Emergency Preparedness Reserve.`,
    },
  ];

  return {
    schemaVersion: 8,
    groupName: 'ENDARASHA UNITED GROUP',
    treasurerMpesaNumber: '0720402136',
    treasurerName: 'Isaac Chege',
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

function loadLocalDb(): LocalDatabase {
  try {
    const raw = localStorage.getItem(STATIC_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalDatabase;
      if ((parsed.schemaVersion || 0) >= 8) {
        return parsed;
      }
    }
  } catch {
    // fallback to seed
  }
  const seeded = createSeedDatabase();
  localStorage.setItem(STATIC_DB_KEY, JSON.stringify(seeded));
  return seeded;
}

function saveLocalDb(db: LocalDatabase): void {
  localStorage.setItem(STATIC_DB_KEY, JSON.stringify(db));
}

function isOfficial(role: string): boolean {
  return role === 'Chairman' || role === 'Secretary' || role === 'Treasurer';
}

function computeLocalBalances(db: LocalDatabase) {
  const callMap = new Map(db.calls.map((c) => [c.id, c]));
  let emergencyIn = 0;
  let burialIn = 0;
  let agmIn = 0;
  for (const p of db.payments) {
    if (p.status !== 'Paid') continue;
    const call = callMap.get(p.callId);
    if (!call) continue;
    if (call.category === 'Emergency Preparedness' || call.category === 'Welfare Replenishment') emergencyIn += p.amountPaid;
    else if (call.category === 'Burial Transport') burialIn += p.amountPaid;
    else if (call.category === 'AGM & Party') agmIn += p.amountPaid;
  }
  const disbursed = db.cases
    .filter((c) => c.status === 'Approved - Disbursed')
    .reduce((sum, c) => sum + c.benefitAmount, 0);
  let welExp = 0;
  let agmExp = 0;
  for (const e of db.expenses) {
    if (e.fund === 'Welfare Fund') welExp += e.amount;
    else agmExp += e.amount;
  }
  const reserveAdjustmentDelta = (db.reserveAdjustments || []).reduce((sum, r) => sum + r.amount, 0);
  return {
    emergencyReserveBalance: emergencyIn - disbursed + reserveAdjustmentDelta,
    burialTransportBalance: burialIn - welExp,
    agmPartyFundBalance: agmIn - agmExp,
  };
}

function buildLocalClientState(db: LocalDatabase, viewer: Member): SystemState {
  const official = isOfficial(viewer.role);
  const balances = computeLocalBalances(db);
  const visibleMembers = official ? db.members : db.members.filter((m) => m.status === 'Active');
  const visibleIds = new Set(visibleMembers.map((m) => m.id));
  const visiblePayments = official ? db.payments : db.payments.filter((p) => visibleIds.has(p.memberId));
  const visibleCases = db.cases.map((c) => {
    if (!c.verificationReport || official) return c;
    const { documentDataUrl: _doc, ...safeReport } = c.verificationReport;
    return { ...c, verificationReport: safeReport };
  });
  const activeCount = db.members.filter((m) => m.status === 'Active').length;
  const dynamicTarget = activeCount * 500;
  return {
    groupName: db.groupName,
    treasurerMpesaNumber: '••••••••••',
    treasurerName: db.treasurerName,
    emergencyTarget: dynamicTarget,
    welfareBenefitAmount: dynamicTarget,
    emergencyReserveBalance: balances.emergencyReserveBalance,
    burialTransportBalance: balances.burialTransportBalance,
    agmPartyFundBalance: balances.agmPartyFundBalance,
    members: visibleMembers,
    calls: db.calls,
    payments: visiblePayments,
    cases: visibleCases,
    expenses: db.expenses,
    reserveAdjustments: db.reserveAdjustments || [],
    agmRecords: db.agmRecords,
    notifications: db.notifications,
    bylaws: db.bylaws,
    auditLog: official ? db.auditLog : db.auditLog.slice(0, 30),
  };
}

function getMemberOutstandingLocal(db: LocalDatabase, memberId: string) {
  const member = db.members.find((m) => m.id === memberId);
  if (!member || member.status !== 'Active') {
    return { eligible: false, outstandingAmount: 0, unpaidCount: 0 };
  }
  const unpaid = db.payments.filter((p) => p.memberId === memberId && p.status !== 'Paid');
  return {
    eligible: unpaid.length === 0,
    outstandingAmount: unpaid.reduce((sum, p) => sum + p.amountDue, 0),
    unpaidCount: unpaid.length,
  };
}

function addLocalAudit(db: LocalDatabase, actor: Member, action: string, details: string) {
  db.auditLog.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    action,
    details,
  });
}

function nextMembershipNumber(members: Member[]): string {
  const maxNum = members.reduce((max, m) => {
    const n = Number(m.membershipNumber.replace(/\D/g, '')) || 0;
    return Math.max(max, n);
  }, 0);
  return `EUG${String(maxNum + 1).padStart(3, '0')}`;
}

function issueWelfareCallsLocal(db: LocalDatabase, targetCase: WelfareCase, actor: Member) {
  const balances = computeLocalBalances(db);
  const nowIso = new Date().toISOString();
  const activeMembers = db.members.filter((m) => m.status === 'Active');

  if (balances.emergencyReserveBalance < targetCase.benefitAmount) {
    targetCase.status = 'Approved - Queued';
    targetCase.approvedAt = nowIso;
    addLocalAudit(db, actor, 'Welfare Claim Queued', `${targetCase.caseNumber} queued awaiting Emergency Reserve.`);
    return;
  }

  targetCase.status = 'Approved - Disbursed';
  targetCase.approvedAt = nowIso;
  targetCase.disbursedAt = nowIso;
  targetCase.disbursedBy = actor.fullName;
  targetCase.disbursementRef = `EUG-DISB-${new Date().getFullYear()}-${String(db.cases.length).padStart(3, '0')}`;

  const deadlineIso = new Date(Date.now() + 72 * 3600 * 1000).toISOString();
  const repCallId = `call-wel-${targetCase.id}`;
  db.calls.unshift({
    id: repCallId,
    title: `Welfare Replenishment — ${targetCase.caseNumber} (${targetCase.affectedMemberName})`,
    category: 'Welfare Replenishment',
    fund: 'Welfare Fund',
    amountPerMember: 500,
    createdAt: nowIso,
    deadlineAt: deadlineIso,
    relatedCaseId: targetCase.id,
    status: 'Open',
    notes: `KES 500 replenishment due within 72 hours following KES ${targetCase.benefitAmount.toLocaleString()} payout.`,
  });
  targetCase.linkedReplenishmentCallId = repCallId;

  for (const m of activeMembers) {
    db.payments.push({
      id: `pay-${repCallId}-${m.id}`,
      callId: repCallId,
      memberId: m.id,
      membershipNumber: m.membershipNumber,
      memberName: m.fullName,
      amountDue: 500,
      amountPaid: 0,
      status: 'Unpaid',
    });
  }

  if (targetCase.type === 'Death' && (targetCase.burialTransportTotal || 0) > 0 && activeMembers.length > 0) {
    const sharePerMember = Math.ceil((targetCase.burialTransportTotal || 0) / activeMembers.length);
    const trnCallId = `call-trn-${targetCase.id}`;
    db.calls.unshift({
      id: trnCallId,
      title: `Burial Representatives Transport — ${targetCase.caseNumber} (KES ${sharePerMember})`,
      category: 'Burial Transport',
      fund: 'Welfare Fund',
      amountPerMember: sharePerMember,
      createdAt: nowIso,
      deadlineAt: deadlineIso,
      relatedCaseId: targetCase.id,
      status: 'Open',
      notes: `KES ${(targetCase.burialTransportTotal || 0).toLocaleString()} transport fare shared across ${activeMembers.length} active members.`,
    });
    targetCase.linkedTransportCallId = trnCallId;
    for (const m of activeMembers) {
      db.payments.push({
        id: `pay-${trnCallId}-${m.id}`,
        callId: trnCallId,
        memberId: m.id,
        membershipNumber: m.membershipNumber,
        memberName: m.fullName,
        amountDue: sharePerMember,
        amountPaid: 0,
        status: 'Unpaid',
      });
    }
  }
}

export async function handleLocalApiRequest<T>(
  path: string,
  options: RequestInit = {},
  token: string | null
): Promise<T> {
  const db = loadLocalDb();
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? (JSON.parse(String(options.body)) as Record<string, unknown>) : {};

  if (path === '/api/auth/login' && method === 'POST') {
    const cleanPhone = normalizePhoneClient(String(body.phoneNumber || ''));
    if (!cleanPhone) {
      throw new Error('Registered mobile number is required.');
    }
    const member = db.members.find((m) => normalizePhoneClient(m.phoneNumber) === cleanPhone);
    if (!member) {
      throw new Error('Mobile number not found in the active register.');
    }
    if (member.status !== 'Active') {
      throw new Error('Your membership is inactive. Please contact the Chairman.');
    }
    return { token: `local:${member.id}`, member } as T;
  }

  // Resolve viewer from token
  const memberId = token?.startsWith('local:') ? token.slice(6) : '';
  const actor = db.members.find((m) => m.id === memberId && m.status === 'Active');
  if (!actor) {
    throw new Error('Authentication required. Please sign in again.');
  }

  if (path === '/api/state' && method === 'GET') {
    return { currentUser: actor, state: buildLocalClientState(db, actor) } as T;
  }

  if (path === '/api/payment-details' && method === 'GET') {
    return {
      treasurerName: db.treasurerName,
      treasurerMpesaNumber: db.treasurerMpesaNumber,
      instructions: `Send exact KES amount via M-Pesa Send Money to ${db.treasurerMpesaNumber} (${db.treasurerName}, Treasurer), then enter your M-Pesa transaction code below.`,
    } as T;
  }

  if (path === '/api/members' && method === 'POST') {
    if (actor.role !== 'Chairman') throw new Error('Only the Chairman can register new members.');
    const fullName = String(body.fullName || '').trim();
    const phone = normalizePhoneClient(String(body.phoneNumber || ''));
    const role = (body.role as CommitteeRole) || 'Member';
    if (!fullName || !phone) throw new Error('Full name and phone number are required.');
    if (db.members.some((m) => normalizePhoneClient(m.phoneNumber) === phone)) {
      throw new Error('A member with this phone number already exists.');
    }
    const num = nextMembershipNumber(db.members);
    const newMember: Member = {
      id: num.toLowerCase(),
      membershipNumber: num,
      fullName,
      phoneNumber: phone,
      role,
      status: 'Active',
      mustChangePassword: false,
      joinedAt: new Date().toISOString(),
    };
    db.members.push(newMember);
    for (const call of db.calls.filter((c) => c.status === 'Open' || c.category === 'Emergency Preparedness')) {
      db.payments.push({
        id: `pay-${call.id}-${newMember.id}`,
        callId: call.id,
        memberId: newMember.id,
        membershipNumber: newMember.membershipNumber,
        memberName: newMember.fullName,
        amountDue: call.amountPerMember,
        amountPaid: 0,
        status: 'Unpaid',
      });
    }
    addLocalAudit(db, actor, 'Member Registered', `Registered ${newMember.fullName} (${newMember.membershipNumber}).`);
    saveLocalDb(db);
    return { member: newMember, state: buildLocalClientState(db, actor) } as T;
  }

  if (path === '/api/members/import' && method === 'POST') {
    if (actor.role !== 'Chairman') throw new Error('Only the Chairman can import the member register.');
    const rows = (body.rows as Array<{ fullName: string; phoneNumber: string; status?: string; role?: CommitteeRole }>) || [];
    let added = 0;
    const skippedDuplicates: string[] = [];
    for (const row of rows) {
      const name = String(row.fullName || '').trim();
      const phone = normalizePhoneClient(String(row.phoneNumber || ''));
      if (!name || !phone) continue;
      if (db.members.some((m) => normalizePhoneClient(m.phoneNumber) === phone)) {
        skippedDuplicates.push(`${name} (${phone})`);
        continue;
      }
      const num = nextMembershipNumber(db.members);
      const newMember: Member = {
        id: num.toLowerCase(),
        membershipNumber: num,
        fullName: name,
        phoneNumber: phone,
        role: row.role || 'Member',
        status: row.status === 'Inactive' ? 'Inactive' : 'Active',
        mustChangePassword: false,
        joinedAt: new Date().toISOString(),
      };
      db.members.push(newMember);
      added += 1;
    }
    saveLocalDb(db);
    return { added, skippedDuplicates, state: buildLocalClientState(db, actor) } as T;
  }

  const memberPatchMatch = path.match(/^\/api\/members\/([^/]+)$/);
  if (memberPatchMatch && method === 'PATCH') {
    if (actor.role !== 'Chairman') throw new Error('Only the Chairman can update member details.');
    const target = db.members.find((m) => m.id === memberPatchMatch[1]);
    if (!target) throw new Error('Member not found.');
    if (typeof body.fullName === 'string' && body.fullName.trim()) {
      target.fullName = body.fullName.trim();
      db.payments.forEach((p) => {
        if (p.memberId === target.id) p.memberName = target.fullName;
      });
    }
    if (typeof body.phoneNumber === 'string' && body.phoneNumber.trim()) {
      target.phoneNumber = normalizePhoneClient(body.phoneNumber);
    }
    if (typeof body.role === 'string') target.role = body.role as CommitteeRole;
    if (body.status === 'Active' || body.status === 'Inactive') target.status = body.status;
    saveLocalDb(db);
    return { member: target, state: buildLocalClientState(db, actor) } as T;
  }

  if (path === '/api/cases' && method === 'POST') {
    const type = body.type === 'Death' ? 'Death' : 'Illness';
    const affected = db.members.find((m) => m.id === body.affectedMemberId && m.status === 'Active');
    if (!affected) throw new Error('Affected active member is required.');
    const nowIso = new Date().toISOString();
    const caseNumber = `WEL-${new Date().getFullYear()}-${String(db.cases.length + 1).padStart(3, '0')}`;
    const newCase: WelfareCase = {
      id: `case-${Date.now()}`,
      caseNumber,
      type,
      affectedMemberId: affected.id,
      affectedMemberName: affected.fullName,
      affectedMembershipNumber: affected.membershipNumber,
      reportedById: actor.id,
      reportedByName: actor.fullName,
      reportedAt: nowIso,
      eligibilityAtReport: getMemberOutstandingLocal(db, affected.id),
      approvals: {},
      status: type === 'Illness' ? 'Awaiting Hospital Verification' : 'Reported',
      benefitAmount: db.members.filter((m) => m.status === 'Active').length * 500,
      qualifyingRelative: body.qualifyingRelative as 'Parent' | 'Spouse' | 'Child' | undefined,
      relativeName: body.relativeName as string | undefined,
      deathDate: body.deathDate as string | undefined,
      confirmingMember1: body.confirmingMember1 as string | undefined,
      confirmingMember2: body.confirmingMember2 as string | undefined,
      burialLocation: body.burialLocation as string | undefined,
      hospitalName: body.hospitalName as string | undefined,
      admissionDate: body.admissionDate as string | undefined,
      illnessSummary: body.illnessSummary as string | undefined,
    };
    db.cases.unshift(newCase);
    saveLocalDb(db);
    return { welfareCase: newCase, state: buildLocalClientState(db, actor) } as T;
  }

  const assignVerifierMatch = path.match(/^\/api\/cases\/([^/]+)\/assign-verifier$/);
  if (assignVerifierMatch && method === 'POST') {
    if (actor.role !== 'Chairman') throw new Error('Only the Chairman can assign a hospital verifier.');
    const targetCase = db.cases.find((c) => c.id === assignVerifierMatch[1]);
    const verifier = db.members.find((m) => m.id === body.verifierId);
    if (!targetCase || !verifier) throw new Error('Case or verifier not found.');
    targetCase.assignedVerifierId = verifier.id;
    targetCase.assignedVerifierName = verifier.fullName;
    targetCase.assignedAt = new Date().toISOString();
    saveLocalDb(db);
    return { state: buildLocalClientState(db, actor) } as T;
  }

  const verifyReportMatch = path.match(/^\/api\/cases\/([^/]+)\/verification-report$/);
  if (verifyReportMatch && method === 'POST') {
    const targetCase = db.cases.find((c) => c.id === verifyReportMatch[1]);
    if (!targetCase) throw new Error('Case not found.');
    const admitted = Boolean(body.admittedConfirmed);
    targetCase.verificationReport = {
      hospitalName: String(body.hospitalName || ''),
      visitedAt: String(body.visitedAt || new Date().toISOString().slice(0, 10)),
      admittedConfirmed: admitted,
      remarks: String(body.remarks || ''),
      documentName: body.documentName as string | undefined,
      documentDataUrl: body.documentDataUrl as string | undefined,
      submittedById: actor.id,
      submittedByName: actor.fullName,
      submittedAt: new Date().toISOString(),
    };
    targetCase.status = admitted ? 'Verified - Pending Approvals' : 'Rejected';
    saveLocalDb(db);
    return { state: buildLocalClientState(db, actor) } as T;
  }

  const approveMatch = path.match(/^\/api\/cases\/([^/]+)\/approve$/);
  if (approveMatch && method === 'POST') {
    if (!isOfficial(actor.role)) throw new Error('Only Chairman, Secretary, or Treasurer can approve claims.');
    const targetCase = db.cases.find((c) => c.id === approveMatch[1]);
    if (!targetCase) throw new Error('Welfare case not found.');
    if (body.decision === 'reject') {
      targetCase.status = 'Rejected';
      targetCase.rejectionReason = String(body.rejectionReason || `Rejected by ${actor.role}`);
      saveLocalDb(db);
      return { state: buildLocalClientState(db, actor) } as T;
    }
    if (targetCase.type === 'Death') {
      if (Array.isArray(body.burialRepresentatives)) targetCase.burialRepresentatives = body.burialRepresentatives as string[];
      if (typeof body.burialTransportTotal === 'number') targetCase.burialTransportTotal = body.burialTransportTotal;
    }
    const stamp = { officialId: actor.id, officialName: actor.fullName, approvedAt: new Date().toISOString() };
    if (actor.role === 'Chairman') targetCase.approvals.chairman = stamp;
    if (actor.role === 'Secretary') targetCase.approvals.secretary = stamp;
    if (actor.role === 'Treasurer') targetCase.approvals.treasurer = stamp;
    if (targetCase.approvals.chairman && targetCase.approvals.secretary && targetCase.approvals.treasurer) {
      issueWelfareCallsLocal(db, targetCase, actor);
    }
    saveLocalDb(db);
    return { state: buildLocalClientState(db, actor) } as T;
  }

  const disburseMatch = path.match(/^\/api\/cases\/([^/]+)\/disburse-queued$/);
  if (disburseMatch && method === 'POST') {
    if (actor.role !== 'Treasurer') throw new Error('Only the Treasurer can disburse queued claims.');
    const targetCase = db.cases.find((c) => c.id === disburseMatch[1]);
    if (!targetCase) throw new Error('Queued case not found.');
    issueWelfareCallsLocal(db, targetCase, actor);
    saveLocalDb(db);
    return { state: buildLocalClientState(db, actor) } as T;
  }

  if (path === '/api/payments/submit-mpesa' && method === 'POST') {
    const payment = db.payments.find((p) => p.id === body.paymentId);
    if (!payment) throw new Error('Contribution record not found.');
    payment.status = 'Pending Verification';
    payment.method = 'M-Pesa';
    payment.mpesaCode = String(body.mpesaCode || '').trim().toUpperCase();
    payment.submittedAt = new Date().toISOString();
    saveLocalDb(db);
    return { payment, state: buildLocalClientState(db, actor) } as T;
  }

  if (path === '/api/payments/confirm' && method === 'POST') {
    if (actor.role !== 'Treasurer') throw new Error('Only the Treasurer can confirm payments.');
    const payment = db.payments.find((p) => p.id === body.paymentId);
    if (!payment) throw new Error('Payment record not found.');
    if (payment.status === 'Paid') {
      return { payment, state: buildLocalClientState(db, actor), deduplicated: true } as T;
    }
    const nowIso = new Date().toISOString();
    const paidCount = db.payments.filter((p) => p.status === 'Paid').length;
    payment.status = 'Paid';
    payment.amountPaid = payment.amountDue;
    payment.method = (body.method as 'M-Pesa' | 'Cash') || payment.method || 'Cash';
    if (payment.method === 'M-Pesa') {
      payment.mpesaCode = String(body.mpesaCode || payment.mpesaCode || 'MPESA-CONF')
        .trim()
        .toUpperCase();
    } else {
      payment.mpesaCode = undefined;
    }
    payment.submittedAt = payment.submittedAt || nowIso;
    payment.verifiedAt = nowIso;
    payment.verifiedBy = actor.fullName;
    payment.receiptNumber = `EUG-RCP-${new Date().getFullYear()}-${String(1000 + paidCount + 1)}`;

    const callPayments = db.payments.filter((p) => p.callId === payment.callId);
    const parentCall = db.calls.find((c) => c.id === payment.callId);
    if (parentCall && callPayments.every((p) => p.status === 'Paid')) {
      parentCall.status = 'Completed';
    }

    addLocalAudit(
      db,
      actor,
      'Payment Confirmed & Receipt Issued',
      `Confirmed KES ${payment.amountPaid} (${payment.method}${payment.mpesaCode ? ` · ${payment.mpesaCode}` : ''}) from ${payment.memberName} (${payment.membershipNumber}). Receipt ${payment.receiptNumber}.`
    );

    db.notifications.unshift({
      id: `notif-${Date.now()}`,
      category: 'Payment',
      title: `Payment Receipt ${payment.receiptNumber} — ${payment.memberName}`,
      message: `Treasurer ${actor.fullName} confirmed KES ${payment.amountPaid.toLocaleString()} via ${payment.method}${payment.mpesaCode ? ` (${payment.mpesaCode})` : ''} for ${parentCall?.title || 'Contribution'}.`,
      createdAt: nowIso,
      targetMemberId: payment.memberId,
      smsRecipientsCount: 1,
      smsPreview: `ENDARASHA UNITED RECEIPT ${payment.receiptNumber}: Confirmed KES ${payment.amountPaid} from ${payment.memberName} (${payment.membershipNumber}).`,
    });

    saveLocalDb(db);
    return { payment, state: buildLocalClientState(db, actor) } as T;
  }

  if (path === '/api/expenses' && method === 'POST') {
    if (actor.role !== 'Treasurer') throw new Error('Only the Treasurer can record expenditure.');
    const expense: ExpenseRecord = {
      id: `exp-${Date.now()}`,
      fund: body.fund as 'Welfare Fund' | 'AGM & Party Fund',
      category: String(body.category || ''),
      description: String(body.description || ''),
      amount: Number(body.amount || 0),
      date: String(body.date || new Date().toISOString().slice(0, 10)),
      recordedBy: actor.fullName,
      receiptRef: `EXP-${new Date().getFullYear()}-${String(db.expenses.length + 1).padStart(2, '0')}`,
    };
    db.expenses.unshift(expense);
    saveLocalDb(db);
    return { expense, state: buildLocalClientState(db, actor) } as T;
  }

  if (path === '/api/reserve' && method === 'POST') {
    if (actor.role !== 'Treasurer') {
      throw new Error('Only the Treasurer (Isaac Chege) can record or edit the Emergency Preparedness Reserve.');
    }
    const mode = body.mode as ReserveAdjustmentMode;
    const validModes: ReserveAdjustmentMode[] = ['Add', 'Deduct', 'Set Balance'];
    if (!validModes.includes(mode)) {
      throw new Error('Adjustment mode must be Add, Deduct, or Set Balance.');
    }
    const numericAmount = Number(body.amount);
    if (!Number.isFinite(numericAmount) || (mode === 'Set Balance' ? numericAmount < 0 : numericAmount <= 0)) {
      throw new Error(
        mode === 'Set Balance'
          ? 'New Emergency Reserve balance must be KES 0 or greater.'
          : 'Amount must be greater than KES 0.'
      );
    }
    const reason = String(body.reason || '').trim();
    if (!reason) {
      throw new Error('A clear reason or reference note is required.');
    }
    db.reserveAdjustments = db.reserveAdjustments || [];
    const previousBalance = computeLocalBalances(db).emergencyReserveBalance;
    const roundedInput = Math.round(numericAmount);
    let delta = 0;
    if (mode === 'Add') delta = roundedInput;
    else if (mode === 'Deduct') delta = -roundedInput;
    else delta = roundedInput - previousBalance;

    const newBalance = previousBalance + delta;
    if (newBalance < 0) {
      throw new Error(
        `Cannot deduct KES ${roundedInput.toLocaleString()} when current Emergency Reserve is KES ${previousBalance.toLocaleString()}.`
      );
    }

    const nowIso = new Date().toISOString();
    const adjustment: ReserveAdjustment = {
      id: `res-${Date.now()}`,
      mode,
      amount: delta,
      previousBalance,
      newBalance,
      reason,
      date: String(body.date || nowIso.slice(0, 10)),
      recordedBy: actor.fullName,
      createdAt: nowIso,
      reference: `RES-${new Date().getFullYear()}-${String(db.reserveAdjustments.length + 1).padStart(3, '0')}`,
    };
    db.reserveAdjustments.unshift(adjustment);
    const deltaLabel = delta >= 0 ? `+KES ${delta.toLocaleString()}` : `-KES ${Math.abs(delta).toLocaleString()}`;
    addLocalAudit(
      db,
      actor,
      mode === 'Set Balance' ? 'Emergency Reserve Edited' : 'Emergency Reserve Recorded',
      `${mode}: KES ${previousBalance.toLocaleString()} -> KES ${newBalance.toLocaleString()} (${deltaLabel}). Reason: ${reason} (${adjustment.reference}).`
    );

    const queued = db.cases
      .filter((c) => c.status === 'Approved - Queued')
      .sort((a, b) => (a.approvedAt || a.reportedAt).localeCompare(b.approvedAt || b.reportedAt));
    for (const qCase of queued) {
      if (computeLocalBalances(db).emergencyReserveBalance >= qCase.benefitAmount) {
        qCase.status = 'Approved - Disbursed';
        qCase.disbursedAt = nowIso;
        qCase.disbursedBy = actor.fullName;
        qCase.disbursementRef = `EUG-DISB-${new Date().getFullYear()}-${String(db.cases.length).padStart(3, '0')}`;
      } else {
        break;
      }
    }

    saveLocalDb(db);
    return { adjustment, state: buildLocalClientState(db, actor) } as T;
  }

  if (path === '/api/agm/create' && method === 'POST') {
    if (!isOfficial(actor.role)) throw new Error('Only principal officials can create AGM events.');
    const nowIso = new Date().toISOString();
    const agmId = `agm-${body.year}-${Date.now().toString().slice(-4)}`;
    const amount = Number(body.contributionPerMember || 1000);
    db.agmRecords.unshift({
      id: agmId,
      year: Number(body.year),
      title: String(body.title || ''),
      eventDate: String(body.eventDate || ''),
      venue: String(body.venue || ''),
      contributionPerMember: amount,
      setByOfficialsAt: nowIso,
      minutes: '',
      resolutions: [],
      correspondence: [],
      attendeeMemberIds: [],
    });
    const callId = `call-agm-${agmId}`;
    db.calls.unshift({
      id: callId,
      title: `${String(body.title || '')} (KES ${amount.toLocaleString()})`,
      category: 'AGM & Party',
      fund: 'AGM & Party Fund',
      amountPerMember: amount,
      createdAt: nowIso,
      deadlineAt: String(body.deadlineAt || nowIso),
      status: 'Open',
      notes: `AGM contribution set by ${actor.fullName}.`,
    });
    db.members
      .filter((m) => m.status === 'Active')
      .forEach((m) => {
        db.payments.push({
          id: `pay-${callId}-${m.id}`,
          callId,
          memberId: m.id,
          membershipNumber: m.membershipNumber,
          memberName: m.fullName,
          amountDue: amount,
          amountPaid: 0,
          status: 'Unpaid',
        });
      });
    saveLocalDb(db);
    return { state: buildLocalClientState(db, actor) } as T;
  }

  const agmPatchMatch = path.match(/^\/api\/agm\/([^/]+)$/);
  if (agmPatchMatch && method === 'PATCH') {
    const rec = db.agmRecords.find((a) => a.id === agmPatchMatch[1]);
    if (!rec) throw new Error('AGM record not found.');
    if (typeof body.minutes === 'string') rec.minutes = body.minutes;
    if (Array.isArray(body.resolutions)) rec.resolutions = body.resolutions as string[];
    if (Array.isArray(body.attendeeMemberIds)) rec.attendeeMemberIds = body.attendeeMemberIds as string[];
    const corr = body.newCorrespondence as { subject?: string; summary?: string; date?: string } | undefined;
    if (corr?.subject && corr?.summary) {
      rec.correspondence.unshift({
        id: `corr-${Date.now()}`,
        date: corr.date || new Date().toISOString().slice(0, 10),
        subject: corr.subject,
        summary: corr.summary,
        recordedBy: actor.fullName,
      });
    }
    saveLocalDb(db);
    return { state: buildLocalClientState(db, actor) } as T;
  }

  if (path === '/api/bylaws/acknowledge' && method === 'POST') {
    if (!db.bylaws.acknowledgements.some((a) => a.memberId === actor.id)) {
      db.bylaws.acknowledgements.push({
        memberId: actor.id,
        memberName: actor.fullName,
        membershipNumber: actor.membershipNumber,
        acknowledgedAt: new Date().toISOString(),
      });
      saveLocalDb(db);
    }
    return { state: buildLocalClientState(db, actor) } as T;
  }

  if (path === '/api/bylaws/upload' && method === 'POST') {
    db.bylaws.uploadedConstitution = {
      fileName: String(body.fileName || 'bylaws.pdf'),
      uploadedBy: `${actor.fullName} (${actor.role})`,
      uploadedAt: new Date().toISOString(),
      notes: String(body.notes || ''),
      fileDataUrl: body.fileDataUrl as string | undefined,
      fileUrl: body.fileUrl as string | undefined,
    };
    saveLocalDb(db);
    return { state: buildLocalClientState(db, actor) } as T;
  }

  if (path === '/api/bylaws/amendment' && method === 'POST') {
    const nowIso = new Date().toISOString();
    const st = body.status === 'Approved' ? 'Approved' : 'Proposed';
    db.bylaws.amendments.unshift({
      id: `amd-${Date.now()}`,
      articleTitle: String(body.articleTitle || ''),
      originalProvision: String(body.originalProvision || ''),
      proposedAmendment: String(body.proposedAmendment || ''),
      status: st,
      proposedBy: `${actor.fullName} (${actor.role})`,
      proposedAt: nowIso,
      approvedAt: st === 'Approved' ? nowIso : undefined,
    });
    saveLocalDb(db);
    return { state: buildLocalClientState(db, actor) } as T;
  }

  const amdApproveMatch = path.match(/^\/api\/bylaws\/amendment\/([^/]+)\/approve$/);
  if (amdApproveMatch && method === 'POST') {
    const amd = db.bylaws.amendments.find((a) => a.id === amdApproveMatch[1]);
    if (amd) {
      amd.status = 'Approved';
      amd.approvedAt = new Date().toISOString();
      saveLocalDb(db);
    }
    return { state: buildLocalClientState(db, actor) } as T;
  }

  if (path === '/api/notifications/remind' && method === 'POST') {
    const call = db.calls.find((c) => c.id === body.callId);
    if (call) {
      const unpaid = db.payments.filter((p) => p.callId === call.id && p.status !== 'Paid');
      db.notifications.unshift({
        id: `notif-${Date.now()}`,
        category: 'Deadline',
        title: `Contribution Reminder — ${call.title}`,
        message: `${unpaid.length} member(s) still have pending/unpaid contributions of KES ${call.amountPerMember.toLocaleString()}.`,
        createdAt: new Date().toISOString(),
        deadlineAt: call.deadlineAt,
        smsRecipientsCount: unpaid.length,
        smsPreview: `ENDARASHA UNITED REMINDER: Please remit KES ${call.amountPerMember} for ${call.title}.`,
      });
      saveLocalDb(db);
    }
    return { state: buildLocalClientState(db, actor) } as T;
  }

  throw new Error(`Unsupported local API route: ${method} ${path}`);
}
