import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { hashPassword, type StoredMember } from './server/seed';
import {
  buildClientState,
  computeBalances,
  getMemberOutstanding,
  isPrincipalOfficial,
  loadDatabase,
  saveDatabase,
  stripMemberSecrets,
} from './server/store';
import type {
  CommitteeRole,
  ContributionCall,
  ReserveAdjustment,
  ReserveAdjustmentMode,
  WelfareCase,
} from './src/types';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const TOKEN_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface AuthedRequest extends Request {
  member?: StoredMember;
}

function signToken(memberId: string): string {
  const payload = Buffer.from(JSON.stringify({ sub: memberId, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { sub?: string };
    return parsed.sub || null;
  } catch {
    return null;
  }
}

function normalizePhone(raw: string): string {
  const digits = String(raw || '').replace(/[\s\-()+]/g, '');
  if (/^254[17]\d{8}$/.test(digits)) return `0${digits.slice(3)}`;
  if (/^[17]\d{8}$/.test(digits)) return `0${digits}`;
  return digits || String(raw || '').trim();
}

function nextReceiptNumber(paymentsCount: number): string {
  return `EUG-RCP-2026-${1100 + paymentsCount + 1}`;
}

function nextMembershipNumber(members: StoredMember[]): string {
  let maxNum = 0;
  for (const m of members) {
    const match = /^EUG(\d+)$/i.exec(m.membershipNumber);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `EUG${String(maxNum + 1).padStart(3, '0')}`;
}

function addAudit(
  db: ReturnType<typeof loadDatabase>,
  actor: StoredMember,
  action: string,
  details: string
): void {
  db.auditLog.unshift({
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    action,
    details,
  });
}

function tryPromoteQueuedCases(db: ReturnType<typeof loadDatabase>, actor: StoredMember): void {
  const queued = db.cases
    .filter((c) => c.status === 'Approved - Queued')
    .sort((a, b) => (a.approvedAt || a.reportedAt).localeCompare(b.approvedAt || b.reportedAt));

  for (const c of queued) {
    const { emergencyReserveBalance } = computeBalances(db);
    if (emergencyReserveBalance >= c.benefitAmount) {
      c.status = 'Approved - Disbursed';
      c.disbursedAt = new Date().toISOString();
      c.disbursedBy = actor.fullName;
      c.disbursementRef = `EUG-DISB-${new Date().getFullYear()}-${String(db.cases.length).padStart(3, '0')}`;
      addAudit(
        db,
        actor,
        'Queued Welfare Claim Disbursed',
        `Disbursed KES ${c.benefitAmount.toLocaleString()} for ${c.caseNumber} (${c.affectedMemberName}) from replenished Emergency Reserve.`
      );
      db.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        category: 'Payment',
        title: `Queued Claim Disbursed — ${c.caseNumber}`,
        message: `Emergency Preparedness Reserve replenished. KES ${c.benefitAmount.toLocaleString()} has been disbursed to ${c.affectedMemberName} (${c.affectedMembershipNumber}).`,
        createdAt: new Date().toISOString(),
        smsRecipientsCount: db.members.filter((m) => m.status === 'Active').length,
        smsPreview: `ENDARASHA UNITED: Queued claim ${c.caseNumber} for ${c.affectedMemberName} paid (KES ${c.benefitAmount.toLocaleString()}).`,
      });
    } else {
      break;
    }
  }
}

function issueWelfareCallsAndDisburse(
  db: ReturnType<typeof loadDatabase>,
  c: WelfareCase,
  actor: StoredMember
): void {
  const activeMembers = db.members.filter((m) => m.status === 'Active');
  const now = new Date();
  const deadline = new Date(now.getTime() + 72 * 60 * 60 * 1000);

  // Create KES 500 replenishment call for all active members
  const repCallId = `call-rep-${c.id}`;
  const repCall: ContributionCall = {
    id: repCallId,
    title: `Welfare Replenishment — ${c.caseNumber} (${c.affectedMemberName})`,
    category: 'Welfare Replenishment',
    fund: 'Welfare Fund',
    amountPerMember: 500,
    createdAt: now.toISOString(),
    deadlineAt: deadline.toISOString(),
    relatedCaseId: c.id,
    status: 'Open',
    notes: `Compulsory KES 500 contribution within 72 hours for ${c.type} assistance (${c.affectedMemberName}).`,
  };
  db.calls.unshift(repCall);
  c.linkedReplenishmentCallId = repCallId;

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

  // If Death case with Burial Transport Fare > 0, create separate shared transport call
  if (c.type === 'Death' && c.burialTransportTotal && c.burialTransportTotal > 0 && activeMembers.length > 0) {
    const perMemberFare = Math.ceil(c.burialTransportTotal / activeMembers.length);
    const trnCallId = `call-trn-${c.id}`;
    const trnCall: ContributionCall = {
      id: trnCallId,
      title: `Burial Representatives Transport — ${c.caseNumber} (KES ${perMemberFare})`,
      category: 'Burial Transport',
      fund: 'Welfare Fund',
      amountPerMember: perMemberFare,
      createdAt: now.toISOString(),
      deadlineAt: deadline.toISOString(),
      relatedCaseId: c.id,
      status: 'Open',
      notes: `KES ${c.burialTransportTotal.toLocaleString()} transport fare for 2 burial representatives (${(c.burialRepresentatives || []).join(', ')}) shared among ${activeMembers.length} active members.`,
    };
    db.calls.unshift(trnCall);
    c.linkedTransportCallId = trnCallId;

    for (const m of activeMembers) {
      db.payments.push({
        id: `pay-${trnCallId}-${m.id}`,
        callId: trnCallId,
        memberId: m.id,
        membershipNumber: m.membershipNumber,
        memberName: m.fullName,
        amountDue: perMemberFare,
        amountPaid: 0,
        status: 'Unpaid',
      });
    }
  }

  // Check Emergency Reserve for immediate payout vs pending-payment queue
  const { emergencyReserveBalance } = computeBalances(db);
  c.approvedAt = now.toISOString();

  if (emergencyReserveBalance >= c.benefitAmount) {
    c.status = 'Approved - Disbursed';
    c.disbursedAt = now.toISOString();
    c.disbursedBy = actor.fullName;
    c.disbursementRef = `EUG-DISB-${now.getFullYear()}-${String(db.cases.length).padStart(3, '0')}`;

    db.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      category: 'Incident',
      title: `Welfare Claim Approved & Paid — ${c.caseNumber}`,
      message: `All 3 officials approved ${c.type} assistance for ${c.affectedMemberName} (${c.affectedMembershipNumber}). KES ${c.benefitAmount.toLocaleString()} disbursed immediately from Emergency Reserve. All members must pay KES 500 replenishment within 72 hours.`,
      createdAt: now.toISOString(),
      deadlineAt: deadline.toISOString(),
      smsRecipientsCount: activeMembers.length,
      smsPreview: `ENDARASHA UNITED: ${c.caseNumber} (${c.affectedMemberName}) approved. KES ${c.benefitAmount.toLocaleString()} paid from reserve. Pay KES 500 within 72 hrs.`,
    });
  } else {
    c.status = 'Approved - Queued';
    db.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      category: 'Incident',
      title: `Claim Approved (Queued for Payout) — ${c.caseNumber}`,
      message: `All 3 officials approved ${c.type} assistance for ${c.affectedMemberName}. Emergency Reserve currently holds KES ${emergencyReserveBalance.toLocaleString()} (< KES ${c.benefitAmount.toLocaleString()}). Claim placed in first-approved, first-paid queue while members contribute KES 500 within 72 hours.`,
      createdAt: now.toISOString(),
      deadlineAt: deadline.toISOString(),
      smsRecipientsCount: activeMembers.length,
      smsPreview: `ENDARASHA UNITED: ${c.caseNumber} approved & queued (Reserve KES ${emergencyReserveBalance.toLocaleString()}). Pay KES 500 within 72 hrs.`,
    });
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  const authenticate = (req: AuthedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    const memberId = token ? verifyToken(token) : null;
    if (!memberId) {
      res.status(401).json({ error: 'Authentication required. Please log in.' });
      return;
    }
    const db = loadDatabase();
    const member = db.members.find((m) => m.id === memberId);
    if (!member) {
      res.status(401).json({ error: 'Member account not found.' });
      return;
    }
    if (member.status !== 'Active') {
      res.status(403).json({ error: 'This membership account has been deactivated and cannot access the system.' });
      return;
    }
    req.member = member;
    next();
  };

  // --- PUBLIC AUTH ROUTES (MOBILE NUMBER ONLY) ---
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { phoneNumber } = req.body as { phoneNumber?: string };
    const cleanPhone = normalizePhone(String(phoneNumber || ''));
    if (!cleanPhone) {
      res.status(400).json({ error: 'Registered mobile number is required.' });
      return;
    }
    const db = loadDatabase();
    const member = db.members.find((m) => normalizePhone(m.phoneNumber) === cleanPhone);
    if (!member) {
      res.status(401).json({ error: 'Mobile number not found in the active register.' });
      return;
    }
    if (member.status !== 'Active') {
      res.status(403).json({ error: 'Your membership is inactive. Please contact the Chairman.' });
      return;
    }
    const token = signToken(member.id);
    res.json({
      token,
      member: stripMemberSecrets(member),
    });
  });

  // --- AUTHENTICATED STATE & PAYMENT DETAILS ---
  app.get('/api/state', authenticate, (req: AuthedRequest, res: Response) => {
    const db = loadDatabase();
    res.json({
      currentUser: stripMemberSecrets(req.member!),
      state: buildClientState(db, req.member!),
    });
  });

  // Rule 36: Treasurer's M-Pesa number is revealed ONLY when a member selects the payment option
  app.get('/api/payment-details', authenticate, (_req: AuthedRequest, res: Response) => {
    const db = loadDatabase();
    res.json({
      treasurerName: db.treasurerName,
      treasurerMpesaNumber: db.treasurerMpesaNumber,
      instructions: `Send exact KES amount via M-Pesa Send Money to ${db.treasurerMpesaNumber} (${db.treasurerName}, Treasurer), then enter your M-Pesa transaction code below.`,
    });
  });

  // --- MEMBER MANAGEMENT (CHAIRMAN ONLY) ---
  app.post('/api/members', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    if (actor.role !== 'Chairman') {
      res.status(403).json({ error: 'Only the Chairman can register new members.' });
      return;
    }
    const { fullName, phoneNumber, role } = req.body as {
      fullName?: string;
      phoneNumber?: string;
      role?: CommitteeRole;
    };
    const name = String(fullName || '').trim();
    const phone = normalizePhone(String(phoneNumber || ''));
    if (!name || !phone) {
      res.status(400).json({ error: 'Full name and phone number are required.' });
      return;
    }
    const db = loadDatabase();
    if (db.members.some((m) => normalizePhone(m.phoneNumber) === phone)) {
      res.status(409).json({ error: `Phone number ${phone} is already registered.` });
      return;
    }
    const membershipNumber = nextMembershipNumber(db.members);
    const { salt, hash } = hashPassword('123456');
    const newMember: StoredMember = {
      id: membershipNumber.toLowerCase(),
      membershipNumber,
      fullName: name,
      phoneNumber: phone,
      role: role || 'Member',
      status: 'Active',
      mustChangePassword: false,
      joinedAt: new Date().toISOString(),
      passwordSalt: salt,
      passwordHash: hash,
    };
    db.members.push(newMember);

    // Assign open contribution calls to new member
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

    addAudit(db, actor, 'Member Registered', `Registered ${newMember.fullName} (${newMember.membershipNumber}, ${newMember.phoneNumber}).`);
    saveDatabase(db);
    res.json({ member: stripMemberSecrets(newMember), state: buildClientState(db, actor) });
  });

  app.post('/api/members/import', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    if (actor.role !== 'Chairman') {
      res.status(403).json({ error: 'Only the Chairman can import the member register.' });
      return;
    }
    const { rows } = req.body as {
      rows?: Array<{ fullName: string; phoneNumber: string; status?: string; role?: CommitteeRole }>;
    };
    if (!Array.isArray(rows) || rows.length === 0) {
      res.status(400).json({ error: 'No valid rows found in spreadsheet.' });
      return;
    }
    const db = loadDatabase();
    let added = 0;
    const skippedDuplicates: string[] = [];

    for (const row of rows) {
      const name = String(row.fullName || '').trim();
      const phone = normalizePhone(String(row.phoneNumber || ''));
      if (!name || !phone) continue;
      if (db.members.some((m) => normalizePhone(m.phoneNumber) === phone)) {
        skippedDuplicates.push(`${name} (${phone})`);
        continue;
      }
      const membershipNumber = nextMembershipNumber(db.members);
      const { salt, hash } = hashPassword('123456');
      const newMember: StoredMember = {
        id: membershipNumber.toLowerCase(),
        membershipNumber,
        fullName: name,
        phoneNumber: phone,
        role: row.role || 'Member',
        status: row.status === 'Inactive' ? 'Inactive' : 'Active',
        mustChangePassword: false,
        joinedAt: new Date().toISOString(),
        passwordSalt: salt,
        passwordHash: hash,
      };
      db.members.push(newMember);
      if (newMember.status === 'Active') {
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
      }
      added += 1;
    }

    addAudit(
      db,
      actor,
      'Bulk Member Import',
      `Imported ${added} new member(s) from CSV/Excel spreadsheet.${skippedDuplicates.length ? ` Skipped ${skippedDuplicates.length} duplicate phone number(s).` : ''}`
    );
    saveDatabase(db);
    res.json({ added, skippedDuplicates, state: buildClientState(db, actor) });
  });

  app.patch('/api/members/:id', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    if (actor.role !== 'Chairman') {
      res.status(403).json({ error: 'Only the Chairman can update member details or status.' });
      return;
    }
    const db = loadDatabase();
    const target = db.members.find((m) => m.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }
    const { fullName, phoneNumber, status, role, deactivatedReason } = req.body as {
      fullName?: string;
      phoneNumber?: string;
      status?: 'Active' | 'Inactive';
      role?: CommitteeRole;
      deactivatedReason?: string;
    };

    const changes: string[] = [];
    if (fullName && fullName.trim() !== target.fullName) {
      changes.push(`Name: "${target.fullName}" -> "${fullName.trim()}"`);
      target.fullName = fullName.trim();
      for (const p of db.payments) {
        if (p.memberId === target.id) p.memberName = target.fullName;
      }
    }
    if (phoneNumber && normalizePhone(phoneNumber) !== target.phoneNumber) {
      const cleanNewPhone = normalizePhone(phoneNumber);
      if (db.members.some((m) => m.id !== target.id && normalizePhone(m.phoneNumber) === cleanNewPhone)) {
        res.status(409).json({ error: 'Another member already uses that phone number.' });
        return;
      }
      changes.push(`Phone: "${target.phoneNumber}" -> "${cleanNewPhone}"`);
      target.phoneNumber = cleanNewPhone;
    }
    if (role && role !== target.role) {
      changes.push(`Role: ${target.role} -> ${role}`);
      target.role = role;
    }
    if (status && status !== target.status) {
      if (target.id === actor.id && status === 'Inactive') {
        res.status(400).json({ error: 'Chairman cannot deactivate their own active account.' });
        return;
      }
      target.status = status;
      if (status === 'Inactive') {
        target.deactivatedAt = new Date().toISOString();
        target.deactivatedReason = deactivatedReason || 'Left group';
        changes.push(`Deactivated (${target.deactivatedReason}); historical records restricted to officials`);
      } else {
        target.deactivatedAt = undefined;
        target.deactivatedReason = undefined;
        changes.push('Reactivated membership');
      }
    }

    if (changes.length > 0) {
      addAudit(db, actor, 'Member Record Updated', `${target.membershipNumber} (${target.fullName}): ${changes.join('; ')}`);
      saveDatabase(db);
    }
    res.json({ member: stripMemberSecrets(target), state: buildClientState(db, actor) });
  });

  // --- WELFARE INCIDENTS & VERIFICATION WORKFLOW ---
  app.post('/api/cases', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    const {
      type,
      affectedMemberId,
      qualifyingRelative,
      relativeName,
      deathDate,
      confirmingMember1,
      confirmingMember2,
      burialLocation,
      hospitalName,
      admissionDate,
      illnessSummary,
      idempotencyKey,
    } = req.body as Record<string, string | undefined>;

    const db = loadDatabase();

    // Idempotency protection for offline sync
    if (idempotencyKey && db.cases.some((c) => c.id === `case-${idempotencyKey}`)) {
      res.json({ state: buildClientState(db, actor), deduplicated: true });
      return;
    }

    const affected = db.members.find((m) => m.id === affectedMemberId && m.status === 'Active');
    if (!affected) {
      res.status(400).json({ error: 'Affected active member is required.' });
      return;
    }

    if (type !== 'Death' && type !== 'Illness') {
      res.status(400).json({ error: 'Incident type must be Death or Illness.' });
      return;
    }

    const eligibility = getMemberOutstanding(db, affected.id);
    const caseNumber = `WEL-${new Date().getFullYear()}-${String(db.cases.length + 1).padStart(3, '0')}`;
    const nowIso = new Date().toISOString();

    const newCase: WelfareCase = {
      id: idempotencyKey ? `case-${idempotencyKey}` : `case-${crypto.randomUUID().slice(0, 8)}`,
      caseNumber,
      type,
      affectedMemberId: affected.id,
      affectedMemberName: affected.fullName,
      affectedMembershipNumber: affected.membershipNumber,
      reportedById: actor.id,
      reportedByName: actor.fullName,
      reportedAt: nowIso,
      eligibilityAtReport: eligibility,
      approvals: {},
      status: type === 'Illness' ? 'Awaiting Hospital Verification' : 'Reported',
      benefitAmount: db.members.filter((m) => m.status === 'Active').length * 500,
      ...(type === 'Death'
        ? {
            qualifyingRelative: (qualifyingRelative as 'Parent' | 'Spouse' | 'Child') || 'Parent',
            relativeName: relativeName || '',
            deathDate: deathDate || nowIso.slice(0, 10),
            confirmingMember1: confirmingMember1 || '',
            confirmingMember2: confirmingMember2 || '',
            burialLocation: burialLocation || '',
          }
        : {
            hospitalName: hospitalName || '',
            admissionDate: admissionDate || nowIso.slice(0, 10),
            illnessSummary: illnessSummary || '',
          }),
    };

    db.cases.unshift(newCase);
    db.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      category: 'Incident',
      title: `New ${type} Incident Reported — ${caseNumber}`,
      message: `${actor.fullName} reported a ${type.toLowerCase()} incident for ${affected.fullName} (${affected.membershipNumber}). ${
        type === 'Illness'
          ? 'Awaiting Chairman to appoint a Hospital Verification Representative.'
          : 'Awaiting three-official review and burial representative assignment.'
      }${!eligibility.eligible ? ` Note: Member currently has KES ${eligibility.outstandingAmount.toLocaleString()} outstanding.` : ''}`,
      createdAt: nowIso,
      smsRecipientsCount: 3,
      smsPreview: `EUG OFFICIALS: New ${type} case ${caseNumber} for ${affected.fullName} reported by ${actor.fullName}.`,
    });

    addAudit(db, actor, `${type} Case Reported`, `Filed ${caseNumber} for ${affected.fullName} (${affected.membershipNumber}).`);
    saveDatabase(db);
    res.json({ welfareCase: newCase, state: buildClientState(db, actor) });
  });

  // Chairman appoints hospital verifier for Illness case
  app.post('/api/cases/:id/assign-verifier', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    if (actor.role !== 'Chairman') {
      res.status(403).json({ error: 'Only the Chairman can select the hospital verification representative.' });
      return;
    }
    const { verifierId } = req.body as { verifierId?: string };
    const db = loadDatabase();
    const targetCase = db.cases.find((c) => c.id === req.params.id);
    if (!targetCase || targetCase.type !== 'Illness') {
      res.status(404).json({ error: 'Illness case not found.' });
      return;
    }
    const verifier = db.members.find((m) => m.id === verifierId && m.status === 'Active');
    if (!verifier) {
      res.status(400).json({ error: 'Valid active member required as hospital representative.' });
      return;
    }
    const nowIso = new Date().toISOString();
    targetCase.assignedVerifierId = verifier.id;
    targetCase.assignedVerifierName = verifier.fullName;
    targetCase.assignedAt = nowIso;

    db.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      category: 'Verification',
      title: `Hospital Verification Assigned to ${verifier.fullName}`,
      message: `Chairman ${actor.fullName} appointed ${verifier.fullName} (${verifier.membershipNumber}) to visit ${targetCase.hospitalName || 'the hospital'} and verify admission of ${targetCase.affectedMemberName} (${targetCase.caseNumber}).`,
      createdAt: nowIso,
      targetMemberId: verifier.id,
      smsRecipientsCount: 1,
      smsPreview: `EUG VERIFY: ${verifier.fullName}, Chairman appointed you to confirm inpatient admission of ${targetCase.affectedMemberName} at ${targetCase.hospitalName}.`,
    });

    addAudit(db, actor, 'Hospital Verifier Assigned', `Appointed ${verifier.fullName} (${verifier.membershipNumber}) for ${targetCase.caseNumber}.`);
    saveDatabase(db);
    res.json({ state: buildClientState(db, actor) });
  });

  // Assigned representative or Secretary submits hospital verification report
  app.post('/api/cases/:id/verification-report', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    const db = loadDatabase();
    const targetCase = db.cases.find((c) => c.id === req.params.id);
    if (!targetCase || targetCase.type !== 'Illness') {
      res.status(404).json({ error: 'Illness case not found.' });
      return;
    }
    const isAssigned = targetCase.assignedVerifierId === actor.id;
    const isSecretaryOrChair = actor.role === 'Secretary' || actor.role === 'Chairman';
    if (!isAssigned && !isSecretaryOrChair) {
      res.status(403).json({ error: 'Only the assigned hospital representative or Secretary/Chairman can submit this verification report.' });
      return;
    }

    const { hospitalName, visitedAt, admittedConfirmed, remarks, documentName, documentDataUrl } = req.body as {
      hospitalName?: string;
      visitedAt?: string;
      admittedConfirmed?: boolean;
      remarks?: string;
      documentName?: string;
      documentDataUrl?: string;
    };

    if (!hospitalName || !visitedAt || !remarks) {
      res.status(400).json({ error: 'Hospital name, date of visit, and verification remarks are required.' });
      return;
    }

    const nowIso = new Date().toISOString();
    targetCase.verificationReport = {
      hospitalName: hospitalName.trim(),
      visitedAt,
      admittedConfirmed: Boolean(admittedConfirmed),
      remarks: remarks.trim(),
      documentName: documentName || undefined,
      documentDataUrl: documentDataUrl || undefined,
      submittedById: actor.id,
      submittedByName: actor.fullName,
      submittedAt: nowIso,
    };

    targetCase.status = admittedConfirmed ? 'Verified - Pending Approvals' : 'Rejected';
    if (!admittedConfirmed) {
      targetCase.rejectionReason = 'Hospital admission was not confirmed during physical verification.';
    }

    db.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      category: 'Verification',
      title: `Hospital Report Submitted — ${targetCase.caseNumber}`,
      message: `${actor.fullName} submitted the hospital verification report for ${targetCase.affectedMemberName} at ${hospitalName.trim()} (${admittedConfirmed ? 'Admission Confirmed' : 'Not Admitted'}). Ready for three-official review.`,
      createdAt: nowIso,
      smsRecipientsCount: 3,
      smsPreview: `EUG REPORT: ${targetCase.caseNumber} verified by ${actor.fullName} (${admittedConfirmed ? 'Confirmed Admitted' : 'Not Admitted'}).`,
    });

    addAudit(db, actor, 'Hospital Verification Report', `Submitted verification for ${targetCase.caseNumber}: ${admittedConfirmed ? 'Admitted' : 'Not Admitted'}.`);
    saveDatabase(db);
    res.json({ state: buildClientState(db, actor) });
  });

  // Three-official approval (Chairman, Secretary, Treasurer) + Burial arrangements
  app.post('/api/cases/:id/approve', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    if (!isPrincipalOfficial(actor.role)) {
      res.status(403).json({ error: 'Only the Chairman, Secretary, and Treasurer can approve welfare claims.' });
      return;
    }
    const db = loadDatabase();
    const targetCase = db.cases.find((c) => c.id === req.params.id);
    if (!targetCase) {
      res.status(404).json({ error: 'Welfare case not found.' });
      return;
    }

    // Strict Eligibility Rule (Q7): Member with outstanding contributions cannot be assisted
    const currentEligibility = getMemberOutstanding(db, targetCase.affectedMemberId);
    if (!currentEligibility.eligible) {
      res.status(400).json({
        error: `Ineligible for assistance: ${targetCase.affectedMemberName} has KES ${currentEligibility.outstandingAmount.toLocaleString()} in unpaid compulsory contributions.`,
      });
      return;
    }

    if (targetCase.type === 'Illness' && !targetCase.verificationReport?.admittedConfirmed) {
      res.status(400).json({ error: 'Illness claim requires a confirmed physical Hospital Verification Report before approval.' });
      return;
    }

    const { decision, rejectionReason, burialRepresentatives, burialTransportTotal, confirmingMember1, confirmingMember2 } =
      req.body as {
        decision?: 'approve' | 'reject';
        rejectionReason?: string;
        burialRepresentatives?: string[];
        burialTransportTotal?: number;
        confirmingMember1?: string;
        confirmingMember2?: string;
      };

    if (decision === 'reject') {
      targetCase.status = 'Rejected';
      targetCase.rejectionReason = rejectionReason || `Rejected by ${actor.role} (${actor.fullName}).`;
      addAudit(db, actor, 'Welfare Claim Rejected', `${targetCase.caseNumber}: ${targetCase.rejectionReason}`);
      saveDatabase(db);
      res.json({ state: buildClientState(db, actor) });
      return;
    }

    if (targetCase.type === 'Death') {
      if (Array.isArray(burialRepresentatives) && burialRepresentatives.length > 0) {
        targetCase.burialRepresentatives = burialRepresentatives.slice(0, 2);
      }
      if (typeof burialTransportTotal === 'number' && burialTransportTotal >= 0) {
        targetCase.burialTransportTotal = burialTransportTotal;
      }
      if (confirmingMember1) targetCase.confirmingMember1 = confirmingMember1;
      if (confirmingMember2) targetCase.confirmingMember2 = confirmingMember2;
    }

    const stamp = {
      officialId: actor.id,
      officialName: actor.fullName,
      approvedAt: new Date().toISOString(),
    };

    if (actor.role === 'Chairman') targetCase.approvals.chairman = stamp;
    if (actor.role === 'Secretary') targetCase.approvals.secretary = stamp;
    if (actor.role === 'Treasurer') targetCase.approvals.treasurer = stamp;

    const allThreeApproved =
      Boolean(targetCase.approvals.chairman) &&
      Boolean(targetCase.approvals.secretary) &&
      Boolean(targetCase.approvals.treasurer);

    addAudit(
      db,
      actor,
      'Official Claim Sign-Off',
      `${actor.role} (${actor.fullName}) approved ${targetCase.caseNumber}.`
    );

    if (allThreeApproved && targetCase.status !== 'Approved - Disbursed' && targetCase.status !== 'Approved - Queued') {
      issueWelfareCallsAndDisburse(db, targetCase, actor);
    }

    saveDatabase(db);
    res.json({ state: buildClientState(db, actor) });
  });

  // Treasurer manually triggers queued disbursement once reserve covers benefit amount
  app.post('/api/cases/:id/disburse-queued', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    if (actor.role !== 'Treasurer') {
      res.status(403).json({ error: 'Only the Treasurer can initiate disbursements.' });
      return;
    }
    const db = loadDatabase();
    const targetCase = db.cases.find((c) => c.id === req.params.id);
    if (!targetCase || targetCase.status !== 'Approved - Queued') {
      res.status(400).json({ error: 'Case is not in the pending-payment queue.' });
      return;
    }
    const { emergencyReserveBalance } = computeBalances(db);
    if (emergencyReserveBalance < targetCase.benefitAmount) {
      res.status(400).json({
        error: `Insufficient Emergency Preparedness Reserve (KES ${emergencyReserveBalance.toLocaleString()} available; KES ${targetCase.benefitAmount.toLocaleString()} required).`,
      });
      return;
    }
    tryPromoteQueuedCases(db, actor);
    saveDatabase(db);
    res.json({ state: buildClientState(db, actor) });
  });

  // --- PAYMENTS & TREASURER VERIFICATION ---
  // Member submits M-Pesa transaction code
  app.post('/api/payments/submit-mpesa', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    const { paymentId, mpesaCode, idempotencyKey } = req.body as {
      paymentId?: string;
      mpesaCode?: string;
      idempotencyKey?: string;
    };
    const code = String(mpesaCode || '').trim().toUpperCase();
    if (!paymentId || code.length < 6) {
      res.status(400).json({ error: 'Valid payment record and M-Pesa transaction code (min 6 characters) are required.' });
      return;
    }
    const db = loadDatabase();
    if (idempotencyKey && db.payments.some((p) => p.idempotencyKey === idempotencyKey)) {
      res.json({ state: buildClientState(db, actor), deduplicated: true });
      return;
    }
    const payment = db.payments.find((p) => p.id === paymentId);
    if (!payment) {
      res.status(404).json({ error: 'Contribution record not found.' });
      return;
    }
    if (payment.memberId !== actor.id && actor.role !== 'Treasurer') {
      res.status(403).json({ error: 'You can only submit M-Pesa codes for your own contributions.' });
      return;
    }
    if (payment.status === 'Paid') {
      res.json({ state: buildClientState(db, actor), deduplicated: true });
      return;
    }
    payment.status = 'Pending Verification';
    payment.method = 'M-Pesa';
    payment.mpesaCode = code;
    payment.submittedAt = new Date().toISOString();
    payment.idempotencyKey = idempotencyKey;

    addAudit(
      db,
      actor,
      'M-Pesa Code Submitted',
      `${payment.memberName} (${payment.membershipNumber}) submitted M-Pesa code ${code} for KES ${payment.amountDue}.`
    );
    saveDatabase(db);
    res.json({ payment, state: buildClientState(db, actor) });
  });

  // Treasurer verifies M-Pesa or records manual Cash payment
  app.post('/api/payments/confirm', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    if (actor.role !== 'Treasurer') {
      res.status(403).json({ error: 'Only the Treasurer (Isaac Chege) can verify M-Pesa or record cash payments.' });
      return;
    }
    const { paymentId, method, mpesaCode, idempotencyKey } = req.body as {
      paymentId?: string;
      method?: 'M-Pesa' | 'Cash';
      mpesaCode?: string;
      idempotencyKey?: string;
    };
    const db = loadDatabase();
    if (idempotencyKey && db.payments.some((p) => p.idempotencyKey === idempotencyKey && p.status === 'Paid')) {
      res.json({ state: buildClientState(db, actor), deduplicated: true });
      return;
    }
    const payment = db.payments.find((p) => p.id === paymentId);
    if (!payment) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }
    if (payment.status === 'Paid') {
      res.json({ payment, state: buildClientState(db, actor), deduplicated: true });
      return;
    }

    const nowIso = new Date().toISOString();
    const paidCount = db.payments.filter((p) => p.status === 'Paid').length;
    payment.status = 'Paid';
    payment.amountPaid = payment.amountDue;
    payment.method = method || payment.method || 'Cash';
    if (payment.method === 'M-Pesa') {
      payment.mpesaCode = (mpesaCode || payment.mpesaCode || 'MPESA-CONF').trim().toUpperCase();
    } else {
      payment.mpesaCode = undefined;
    }
    payment.submittedAt = payment.submittedAt || nowIso;
    payment.verifiedAt = nowIso;
    payment.verifiedBy = actor.fullName;
    payment.receiptNumber = nextReceiptNumber(paidCount);
    if (idempotencyKey) payment.idempotencyKey = idempotencyKey;

    // Mark parent call completed if all members paid
    const callPayments = db.payments.filter((p) => p.callId === payment.callId);
    const parentCall = db.calls.find((c) => c.id === payment.callId);
    if (parentCall && callPayments.every((p) => p.status === 'Paid')) {
      parentCall.status = 'Completed';
    }

    addAudit(
      db,
      actor,
      'Payment Confirmed & Receipt Issued',
      `Confirmed KES ${payment.amountPaid} (${payment.method}${payment.mpesaCode ? ` · ${payment.mpesaCode}` : ''}) from ${payment.memberName} (${payment.membershipNumber}). Receipt ${payment.receiptNumber}.`
    );

    db.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      category: 'Payment',
      title: `Payment Receipt ${payment.receiptNumber} — ${payment.memberName}`,
      message: `Treasurer Isaac Chege confirmed KES ${payment.amountPaid.toLocaleString()} via ${payment.method}${payment.mpesaCode ? ` (${payment.mpesaCode})` : ''} for ${parentCall?.title || 'Contribution'}.`,
      createdAt: nowIso,
      targetMemberId: payment.memberId,
      smsRecipientsCount: 1,
      smsPreview: `ENDARASHA UNITED RECEIPT ${payment.receiptNumber}: Confirmed KES ${payment.amountPaid} from ${payment.memberName} (${payment.membershipNumber}).`,
    });

    // Check if replenished reserve unlocks queued welfare claims
    tryPromoteQueuedCases(db, actor);

    saveDatabase(db);
    res.json({ payment, state: buildClientState(db, actor) });
  });

  // --- EXPENSES (TREASURER) ---
  app.post('/api/expenses', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    if (actor.role !== 'Treasurer') {
      res.status(403).json({ error: 'Only the Treasurer can record group expenditure.' });
      return;
    }
    const { fund, category, description, amount, date } = req.body as {
      fund?: 'Welfare Fund' | 'AGM & Party Fund';
      category?: string;
      description?: string;
      amount?: number;
      date?: string;
    };
    if (!fund || !category || !description || !amount || amount <= 0) {
      res.status(400).json({ error: 'Fund account, category, description, and positive amount are required.' });
      return;
    }
    const db = loadDatabase();
    const expense = {
      id: `exp-${crypto.randomUUID().slice(0, 8)}`,
      fund,
      category: category.trim(),
      description: description.trim(),
      amount: Number(amount),
      date: date || new Date().toISOString().slice(0, 10),
      recordedBy: actor.fullName,
      receiptRef: `EXP-${fund === 'Welfare Fund' ? 'WEL' : 'AGM'}-${new Date().getFullYear()}-${String(db.expenses.length + 1).padStart(2, '0')}`,
    };
    db.expenses.unshift(expense);
    addAudit(db, actor, 'Expenditure Recorded', `Recorded ${fund} expense of KES ${expense.amount.toLocaleString()} (${expense.category}).`);
    saveDatabase(db);
    res.json({ expense, state: buildClientState(db, actor) });
  });

  // --- EMERGENCY PREPAREDNESS RESERVE RECORD / EDIT (TREASURER) ---
  app.post('/api/reserve', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    if (actor.role !== 'Treasurer') {
      res.status(403).json({ error: 'Only the Treasurer (Isaac Chege) can record or edit the Emergency Preparedness Reserve.' });
      return;
    }
    const { mode, amount, reason, date } = req.body as {
      mode?: ReserveAdjustmentMode;
      amount?: number;
      reason?: string;
      date?: string;
    };

    const validModes: ReserveAdjustmentMode[] = ['Add', 'Deduct', 'Set Balance'];
    if (!mode || !validModes.includes(mode)) {
      res.status(400).json({ error: 'Adjustment mode must be Add, Deduct, or Set Balance.' });
      return;
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || (mode === 'Set Balance' ? numericAmount < 0 : numericAmount <= 0)) {
      res.status(400).json({
        error:
          mode === 'Set Balance'
            ? 'New Emergency Reserve balance must be KES 0 or greater.'
            : 'Amount must be greater than KES 0.',
      });
      return;
    }

    const cleanReason = String(reason || '').trim();
    if (!cleanReason) {
      res.status(400).json({ error: 'A clear reason or reference note is required.' });
      return;
    }

    const db = loadDatabase();
    db.reserveAdjustments = db.reserveAdjustments || [];
    const previousBalance = computeBalances(db).emergencyReserveBalance;
    const roundedInput = Math.round(numericAmount);

    let delta = 0;
    if (mode === 'Add') {
      delta = roundedInput;
    } else if (mode === 'Deduct') {
      delta = -roundedInput;
    } else {
      delta = roundedInput - previousBalance;
    }

    const newBalance = previousBalance + delta;
    if (newBalance < 0) {
      res.status(400).json({
        error: `Cannot deduct KES ${roundedInput.toLocaleString()} when current Emergency Reserve is KES ${previousBalance.toLocaleString()}.`,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const adjustment: ReserveAdjustment = {
      id: `res-${crypto.randomUUID().slice(0, 8)}`,
      mode,
      amount: delta,
      previousBalance,
      newBalance,
      reason: cleanReason,
      date: date || nowIso.slice(0, 10),
      recordedBy: actor.fullName,
      createdAt: nowIso,
      reference: `RES-${new Date().getFullYear()}-${String(db.reserveAdjustments.length + 1).padStart(3, '0')}`,
    };

    db.reserveAdjustments.unshift(adjustment);

    const actionLabel = mode === 'Set Balance' ? 'Emergency Reserve Edited' : 'Emergency Reserve Recorded';
    const deltaLabel = delta >= 0 ? `+KES ${delta.toLocaleString()}` : `-KES ${Math.abs(delta).toLocaleString()}`;
    addAudit(
      db,
      actor,
      actionLabel,
      `${mode}: KES ${previousBalance.toLocaleString()} -> KES ${newBalance.toLocaleString()} (${deltaLabel}). Reason: ${cleanReason} (${adjustment.reference}).`
    );

    tryPromoteQueuedCases(db, actor);
    saveDatabase(db);
    res.json({ adjustment, state: buildClientState(db, actor) });
  });

  // --- AGM & END-OF-YEAR PARTY ---
  // Officials determine annual contribution directly (creates call in AGM & Party Fund)
  app.post('/api/agm/create', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    if (!isPrincipalOfficial(actor.role)) {
      res.status(403).json({ error: 'Only the three principal officials can establish the AGM & Party contribution.' });
      return;
    }
    const { year, title, eventDate, venue, contributionPerMember, deadlineAt } = req.body as {
      year?: number;
      title?: string;
      eventDate?: string;
      venue?: string;
      contributionPerMember?: number;
      deadlineAt?: string;
    };
    if (!year || !title || !eventDate || !venue || !contributionPerMember || contributionPerMember <= 0) {
      res.status(400).json({ error: 'Year, title, date, venue, and contribution amount are required.' });
      return;
    }
    const db = loadDatabase();
    const nowIso = new Date().toISOString();
    const activeMembers = db.members.filter((m) => m.status === 'Active');

    const agmId = `agm-${year}-${crypto.randomUUID().slice(0, 4)}`;
    db.agmRecords.unshift({
      id: agmId,
      year: Number(year),
      title: title.trim(),
      eventDate,
      venue: venue.trim(),
      contributionPerMember: Number(contributionPerMember),
      setByOfficialsAt: nowIso,
      minutes: '',
      resolutions: [],
      correspondence: [],
      attendeeMemberIds: [],
    });

    const callId = `call-agm-${agmId}`;
    db.calls.unshift({
      id: callId,
      title: `${title.trim()} (KES ${Number(contributionPerMember).toLocaleString()})`,
      category: 'AGM & Party',
      fund: 'AGM & Party Fund',
      amountPerMember: Number(contributionPerMember),
      createdAt: nowIso,
      deadlineAt: deadlineAt || new Date(`${eventDate}T17:00:00.000Z`).toISOString(),
      status: 'Open',
      notes: `Annual Meeting & End-of-Year Party contribution determined directly by officials (${actor.fullName}).`,
    });

    for (const m of activeMembers) {
      db.payments.push({
        id: `pay-${callId}-${m.id}`,
        callId,
        memberId: m.id,
        membershipNumber: m.membershipNumber,
        memberName: m.fullName,
        amountDue: Number(contributionPerMember),
        amountPaid: 0,
        status: 'Unpaid',
      });
    }

    db.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      category: 'AGM',
      title: `${title.trim()} Announced`,
      message: `Officials set the combined AGM & Party contribution at KES ${Number(contributionPerMember).toLocaleString()} per member for ${eventDate} at ${venue}.`,
      createdAt: nowIso,
      deadlineAt: deadlineAt || undefined,
      smsRecipientsCount: activeMembers.length,
      smsPreview: `ENDARASHA UNITED: ${title.trim()} on ${eventDate} at ${venue}. Contribution KES ${contributionPerMember}.`,
    });

    addAudit(db, actor, 'AGM & Party Fund Configured', `Set ${year} AGM & Party contribution to KES ${contributionPerMember} per member.`);
    saveDatabase(db);
    res.json({ state: buildClientState(db, actor) });
  });

  app.patch('/api/agm/:id', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    if (actor.role !== 'Secretary' && actor.role !== 'Chairman') {
      res.status(403).json({ error: 'Only the Secretary or Chairman can update AGM minutes, attendance, and correspondence.' });
      return;
    }
    const db = loadDatabase();
    const record = db.agmRecords.find((a) => a.id === req.params.id);
    if (!record) {
      res.status(404).json({ error: 'AGM record not found.' });
      return;
    }
    const { minutes, resolutions, attendeeMemberIds, newCorrespondence } = req.body as {
      minutes?: string;
      resolutions?: string[];
      attendeeMemberIds?: string[];
      newCorrespondence?: { subject: string; summary: string; date?: string };
    };
    if (typeof minutes === 'string') record.minutes = minutes;
    if (Array.isArray(resolutions)) record.resolutions = resolutions;
    if (Array.isArray(attendeeMemberIds)) record.attendeeMemberIds = attendeeMemberIds;
    if (newCorrespondence?.subject && newCorrespondence?.summary) {
      record.correspondence.unshift({
        id: `corr-${crypto.randomUUID().slice(0, 8)}`,
        date: newCorrespondence.date || new Date().toISOString().slice(0, 10),
        subject: newCorrespondence.subject.trim(),
        summary: newCorrespondence.summary.trim(),
        recordedBy: actor.fullName,
      });
    }
    addAudit(db, actor, 'AGM Record Updated', `Updated minutes/attendance/correspondence for ${record.title}.`);
    saveDatabase(db);
    res.json({ state: buildClientState(db, actor) });
  });

  // --- CONSTITUTION & BY-LAWS ---
  app.post('/api/bylaws/acknowledge', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    const db = loadDatabase();
    if (!db.bylaws.acknowledgements.some((a) => a.memberId === actor.id)) {
      db.bylaws.acknowledgements.push({
        memberId: actor.id,
        memberName: actor.fullName,
        membershipNumber: actor.membershipNumber,
        acknowledgedAt: new Date().toISOString(),
      });
      addAudit(db, actor, 'By-Laws Acknowledged', `${actor.fullName} (${actor.membershipNumber}) acknowledged reading the Group Constitution & By-Laws.`);
      saveDatabase(db);
    }
    res.json({ state: buildClientState(db, actor) });
  });

  app.post('/api/bylaws/upload', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    if (!isPrincipalOfficial(actor.role)) {
      res.status(403).json({ error: 'Only principal officials can upload the signed group constitution.' });
      return;
    }
    const { fileName, notes, fileDataUrl, fileUrl } = req.body as {
      fileName?: string;
      notes?: string;
      fileDataUrl?: string;
      fileUrl?: string;
    };
    if (!fileName) {
      res.status(400).json({ error: 'Constitution file name is required.' });
      return;
    }
    const db = loadDatabase();
    db.bylaws.uploadedConstitution = {
      fileName,
      uploadedBy: `${actor.fullName} (${actor.role})`,
      uploadedAt: new Date().toISOString(),
      notes: notes || 'Signed group constitution uploaded.',
      fileDataUrl: fileDataUrl || undefined,
      fileUrl: fileDataUrl ? undefined : fileUrl || undefined,
    };
    addAudit(db, actor, 'Signed Constitution Uploaded', `Uploaded "${fileName}".`);
    saveDatabase(db);
    res.json({ state: buildClientState(db, actor) });
  });

  app.post('/api/bylaws/amendment', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    if (!isPrincipalOfficial(actor.role)) {
      res.status(403).json({ error: 'Only principal officials can record constitutional amendments.' });
      return;
    }
    const { articleTitle, originalProvision, proposedAmendment, status } = req.body as {
      articleTitle?: string;
      originalProvision?: string;
      proposedAmendment?: string;
      status?: 'Proposed' | 'Approved';
    };
    if (!articleTitle || !originalProvision || !proposedAmendment) {
      res.status(400).json({ error: 'Article title, original provision, and amendment text are required.' });
      return;
    }
    const db = loadDatabase();
    const nowIso = new Date().toISOString();
    const amendmentStatus = status === 'Approved' ? 'Approved' : 'Proposed';
    db.bylaws.amendments.unshift({
      id: `amd-${crypto.randomUUID().slice(0, 8)}`,
      articleTitle: articleTitle.trim(),
      originalProvision: originalProvision.trim(),
      proposedAmendment: proposedAmendment.trim(),
      status: amendmentStatus,
      proposedBy: `${actor.fullName} (${actor.role})`,
      proposedAt: nowIso,
      approvedAt: amendmentStatus === 'Approved' ? nowIso : undefined,
    });
    if (amendmentStatus === 'Approved') {
      db.bylaws.previousVersions.unshift({
        version: db.bylaws.currentVersion,
        archivedAt: nowIso,
        summary: `Archived before amendment to ${articleTitle.trim()}.`,
      });
      const vNum = db.bylaws.previousVersions.length + 1;
      db.bylaws.currentVersion = `v1.${vNum} (Amended ${nowIso.slice(0, 10)})`;
    }
    addAudit(db, actor, 'By-Laws Amendment Recorded', `${amendmentStatus} amendment for ${articleTitle.trim()}.`);
    saveDatabase(db);
    res.json({ state: buildClientState(db, actor) });
  });

  app.post('/api/bylaws/amendment/:id/approve', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    if (!isPrincipalOfficial(actor.role)) {
      res.status(403).json({ error: 'Only principal officials can approve proposed amendments.' });
      return;
    }
    const db = loadDatabase();
    const amd = db.bylaws.amendments.find((a) => a.id === req.params.id);
    if (!amd) {
      res.status(404).json({ error: 'Amendment not found.' });
      return;
    }
    const nowIso = new Date().toISOString();
    amd.status = 'Approved';
    amd.approvedAt = nowIso;
    db.bylaws.previousVersions.unshift({
      version: db.bylaws.currentVersion,
      archivedAt: nowIso,
      summary: `Archived upon approval of ${amd.articleTitle}.`,
    });
    const vNum = db.bylaws.previousVersions.length + 1;
    db.bylaws.currentVersion = `v1.${vNum} (Amended ${nowIso.slice(0, 10)})`;
    addAudit(db, actor, 'By-Laws Amendment Approved', `Approved amendment to ${amd.articleTitle}.`);
    saveDatabase(db);
    res.json({ state: buildClientState(db, actor) });
  });

  // --- SEND REMINDER SMS/IN-APP BROADCAST (OFFICIALS) ---
  app.post('/api/notifications/remind', authenticate, (req: AuthedRequest, res: Response) => {
    const actor = req.member!;
    if (!isPrincipalOfficial(actor.role)) {
      res.status(403).json({ error: 'Only principal officials can broadcast contribution reminders.' });
      return;
    }
    const { callId } = req.body as { callId?: string };
    const db = loadDatabase();
    const call = db.calls.find((c) => c.id === callId);
    if (!call) {
      res.status(404).json({ error: 'Contribution call not found.' });
      return;
    }
    const unpaid = db.payments.filter((p) => p.callId === call.id && p.status !== 'Paid');
    const nowIso = new Date().toISOString();
    db.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      category: 'Deadline',
      title: `Contribution Reminder — ${call.title}`,
      message: `${unpaid.length} member(s) still have pending/unpaid contributions of KES ${call.amountPerMember.toLocaleString()}. Deadline: ${new Date(call.deadlineAt).toLocaleDateString('en-KE', { dateStyle: 'medium' })}.`,
      createdAt: nowIso,
      deadlineAt: call.deadlineAt,
      smsRecipientsCount: unpaid.length,
      smsPreview: `ENDARASHA UNITED REMINDER: Please remit KES ${call.amountPerMember} for ${call.title} to Treasurer M-Pesa to keep active eligibility.`,
    });
    addAudit(db, actor, 'Contribution Reminder Broadcast', `Sent SMS & in-app reminder to ${unpaid.length} unpaid member(s) for "${call.title}".`);
    saveDatabase(db);
    res.json({ state: buildClientState(db, actor) });
  });

  // --- VITE / STATIC SERVING ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ENDARASHA UNITED GROUP server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
