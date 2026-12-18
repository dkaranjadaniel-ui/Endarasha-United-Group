import fs from 'node:fs';
import path from 'node:path';
import type { Member, SystemState } from '../src/types';
import { createDefaultBylaws, createInitialDatabase, type DatabaseSchema, type StoredMember } from './seed';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'endarasha-db.json');

let cachedDb: DatabaseSchema | null = null;

export function loadDatabase(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if ((parsed.schemaVersion || 1) >= 8) {
        cachedDb = parsed;
        return cachedDb;
      }
    } catch {
      // Fallback to fresh seed if corrupted
    }
  }
  const initial = createInitialDatabase();
  saveDatabase(initial);
  return initial;
}

export function saveDatabase(db: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  cachedDb = db;
  const tmpPath = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_FILE);
}

export function stripMemberSecrets(m: StoredMember): Member {
  const { passwordSalt: _s, passwordHash: _h, ...safe } = m;
  return safe;
}

export function isPrincipalOfficial(role: string): boolean {
  return role === 'Chairman' || role === 'Secretary' || role === 'Treasurer';
}

export function computeBalances(db: DatabaseSchema): {
  emergencyReserveBalance: number;
  burialTransportBalance: number;
  agmPartyFundBalance: number;
} {
  const callMap = new Map(db.calls.map((c) => [c.id, c]));
  let emergencyIn = 0;
  let burialIn = 0;
  let agmIn = 0;

  for (const p of db.payments) {
    if (p.status !== 'Paid') continue;
    const call = callMap.get(p.callId);
    if (!call) continue;
    if (call.category === 'Emergency Preparedness' || call.category === 'Welfare Replenishment') {
      emergencyIn += p.amountPaid;
    } else if (call.category === 'Burial Transport') {
      burialIn += p.amountPaid;
    } else if (call.category === 'AGM & Party') {
      agmIn += p.amountPaid;
    }
  }

  let welfareDisbursed = 0;
  for (const c of db.cases) {
    if (c.status === 'Approved - Disbursed') {
      welfareDisbursed += c.benefitAmount;
    }
  }

  let burialAndWelfareExpenses = 0;
  let agmExpenses = 0;
  for (const e of db.expenses) {
    if (e.fund === 'Welfare Fund') {
      burialAndWelfareExpenses += e.amount;
    } else {
      agmExpenses += e.amount;
    }
  }

  const reserveAdjustmentDelta = (db.reserveAdjustments || []).reduce((sum, r) => sum + r.amount, 0);

  return {
    emergencyReserveBalance: emergencyIn - welfareDisbursed + reserveAdjustmentDelta,
    burialTransportBalance: burialIn - burialAndWelfareExpenses,
    agmPartyFundBalance: agmIn - agmExpenses,
  };
}

export function getMemberOutstanding(db: DatabaseSchema, memberId: string): {
  eligible: boolean;
  outstandingAmount: number;
  unpaidCount: number;
} {
  const member = db.members.find((m) => m.id === memberId);
  if (!member || member.status !== 'Active') {
    return { eligible: false, outstandingAmount: 0, unpaidCount: 0 };
  }
  const unpaid = db.payments.filter(
    (p) => p.memberId === memberId && p.status !== 'Paid'
  );
  const outstandingAmount = unpaid.reduce((sum, p) => sum + p.amountDue, 0);
  return {
    eligible: unpaid.length === 0,
    outstandingAmount,
    unpaidCount: unpaid.length,
  };
}

export function buildClientState(db: DatabaseSchema, viewer: StoredMember): SystemState {
  const official = isPrincipalOfficial(viewer.role);
  const balances = computeBalances(db);

  // Rule 13.C: Deactivated members' records are accessible ONLY to the three principal officials
  const visibleMembers = official
    ? db.members.map(stripMemberSecrets)
    : db.members.filter((m) => m.status === 'Active').map(stripMemberSecrets);

  const visibleMemberIds = new Set(visibleMembers.map((m) => m.id));

  const visiblePayments = official
    ? db.payments
    : db.payments.filter((p) => visibleMemberIds.has(p.memberId));

  // Rule 26: Medical documents (documentDataUrl) only accessible to authorized officials
  const visibleCases = db.cases.map((c) => {
    if (!c.verificationReport || official) return c;
    const { documentDataUrl: _doc, ...safeReport } = c.verificationReport;
    return {
      ...c,
      verificationReport: safeReport,
    };
  });

  // Rule 36: Treasurer's M-Pesa number is stored in state but revealed only when member selects Payment option in UI;
  // we still pass it cleanly in payment modal or via dedicated endpoint, let's include a masked string in general state
  // and return full number in /api/payment-details when user explicitly clicks "Pay Contribution"!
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
