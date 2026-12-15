import { useState, type FormEvent } from 'react';
import { Download, Edit3, FileSpreadsheet, Search, UserPlus, UserX, X } from 'lucide-react';
import { apiRequest, downloadCsv, formatDateShort, formatDateTime, formatKes } from '../lib/api';
import type { CommitteeRole, Member, SystemState } from '../types';

interface MembersTabProps {
  state: SystemState;
  currentUser: Member;
  onStateUpdate: (next: SystemState) => void;
}

const COMMITTEE_ORDER: CommitteeRole[] = [
  'Chairman',
  'Vice Chairperson',
  'Secretary',
  'Vice Secretary',
  'Treasurer',
  'Coordinator/Whip',
];

export function MembersTab({ state, currentUser, onStateUpdate }: MembersTabProps) {
  const isChairman = currentUser.role === 'Chairman';
  const isPrincipal =
    currentUser.role === 'Chairman' ||
    currentUser.role === 'Secretary' ||
    currentUser.role === 'Treasurer';

  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'active' | 'inactive' | 'audit'>('active');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Add Member modal
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRole, setNewRole] = useState<CommitteeRole>('Member');

  // Edit Member modal
  const [editTarget, setEditTarget] = useState<Member | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<CommitteeRole>('Member');

  // Import CSV modal
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');

  const committee = COMMITTEE_ORDER.flatMap((role) => state.members.filter((m) => m.role === role));

  const activeMembers = state.members.filter((m) => m.status === 'Active');
  const inactiveMembers = state.members.filter((m) => m.status === 'Inactive');

  const getOutstanding = (memberId: string) =>
    state.payments
      .filter((p) => p.memberId === memberId && p.status !== 'Paid')
      .reduce((sum, p) => sum + p.amountDue, 0);

  const displayedList = (viewMode === 'inactive' ? inactiveMembers : activeMembers).filter(
    (m) =>
      m.fullName.toLowerCase().includes(search.toLowerCase()) ||
      m.membershipNumber.toLowerCase().includes(search.toLowerCase()) ||
      m.phoneNumber.includes(search)
  );

  const handleDownloadTemplate = () => {
    // Q32: Residential address and Next of Kin omitted
    downloadCsv(
      'Endarasha_United_Group_Member_Template.csv',
      ['Membership Number (Auto)', 'Full Name', 'Phone Number', 'Membership Status'],
      [
        ['AUTO', 'Sample Member Name', '0712345678', 'Active'],
      ]
    );
  };

  const handleRegisterMember = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ state: SystemState }>('/api/members', {
        method: 'POST',
        body: JSON.stringify({
          fullName: newName,
          phoneNumber: newPhone,
          role: newRole,
        }),
      });
      onStateUpdate(res.state);
      setAddOpen(false);
      setNewName('');
      setNewPhone('');
      setNotice('New member registered and assigned automatic membership number.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register member');
    }
  };

  const handleEditMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setError('');
    try {
      const res = await apiRequest<{ state: SystemState }>(`/api/members/${editTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: editName,
          phoneNumber: editPhone,
          role: editRole,
        }),
      });
      onStateUpdate(res.state);
      setEditTarget(null);
      setNotice('Member details updated and logged to audit trail.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update member');
    }
  };

  const handleToggleDeactivate = async (m: Member) => {
    setError('');
    try {
      const nextStatus = m.status === 'Active' ? 'Inactive' : 'Active';
      const res = await apiRequest<{ state: SystemState }>(`/api/members/${m.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          deactivatedReason: nextStatus === 'Inactive' ? 'Left group (deactivated by Chairman)' : undefined,
        }),
      });
      onStateUpdate(res.state);
      setNotice(
        nextStatus === 'Inactive'
          ? `${m.fullName} deactivated. Login blocked; historical records restricted to principal officials.`
          : `${m.fullName} reactivated.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change membership status');
    }
  };

  const handleImportCsv = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setError('Paste CSV lines or upload a CSV file first.');
      return;
    }
    const rows: Array<{ fullName: string; phoneNumber: string; status: string }> = [];
    for (let i = 0; i < lines.length; i += 1) {
      const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      if (i === 0 && /full name/i.test(cols.join(' '))) continue;
      // Support 3-col (Full Name, Phone, Status) or 4-col (MembershipNo, Full Name, Phone, Status)
      if (cols.length >= 4) {
        rows.push({
          fullName: cols[1],
          phoneNumber: cols[2],
          status: cols[3] || 'Active',
        });
      } else if (cols.length >= 2) {
        rows.push({
          fullName: cols[0],
          phoneNumber: cols[1],
          status: cols[2] || 'Active',
        });
      }
    }
    try {
      const res = await apiRequest<{ added: number; skippedDuplicates: string[]; state: SystemState }>(
        '/api/members/import',
        {
          method: 'POST',
          body: JSON.stringify({ rows }),
        }
      );
      onStateUpdate(res.state);
      setImportOpen(false);
      setCsvText('');
      setNotice(
        `Imported ${res.added} member(s).${
          res.skippedDuplicates.length
            ? ` Skipped duplicate phone(s): ${res.skippedDuplicates.join(', ')}`
            : ''
        }`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk import failed');
    }
  };

  return (
    <div className="space-y-6">
      {/* Management Committee Directory */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Management Committee</h2>
            <p className="text-xs text-slate-500">
              Committee leadership · Chairman, Secretary & Treasurer jointly approve welfare claims
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">{activeMembers.length} Active Members</span>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {committee.map((officer) => (
            <div key={officer.id} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50">
              <p className="text-[11px] font-medium text-blue-900">{officer.role}</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">{officer.fullName}</p>
              <p className="mt-1 text-xs font-mono text-slate-500">
                {officer.membershipNumber} · {officer.phoneNumber}
              </p>
            </div>
          ))}
        </div>
      </section>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError('')} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Member Register Controls */}
      <div className="bg-white border border-slate-200 rounded-xl">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('active')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  viewMode === 'active' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Active Register ({activeMembers.length})
              </button>
              {isPrincipal && (
                <button
                  type="button"
                  onClick={() => setViewMode('inactive')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    viewMode === 'inactive' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Former Members ({inactiveMembers.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewMode('audit')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  viewMode === 'audit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Audit Trail
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode !== 'audit' && (
              <div className="relative w-full sm:w-60">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, phone, EUG ID..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            )}

            {isChairman && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Excel/CSV Template
                </button>
                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Import Members
                </button>
                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="px-3.5 py-1.5 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Register Member
                </button>
              </>
            )}
          </div>
        </div>

        {viewMode === 'audit' ? (
          <div className="divide-y divide-slate-100">
            {state.auditLog.map((entry) => (
              <div key={entry.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-slate-900">{entry.action}</span>
                  <span className="text-slate-500"> · {entry.actorName} ({entry.actorRole})</span>
                  <p className="text-slate-600 mt-0.5">{entry.details}</p>
                </div>
                <span className="font-mono text-slate-500 whitespace-nowrap shrink-0">
                  {formatDateTime(entry.timestamp)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Phone (Username)</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4 text-right">Outstanding</th>
                  <th className="py-3 px-4">Eligibility</th>
                  {isChairman && <th className="py-3 px-4 text-right">Chairman Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {displayedList.length === 0 ? (
                  <tr>
                    <td colSpan={isChairman ? 7 : 6} className="py-8 text-center text-slate-500">
                      {viewMode === 'inactive'
                        ? 'No deactivated former members recorded.'
                        : 'No matching members found.'}
                    </td>
                  </tr>
                ) : (
                  displayedList.map((m) => {
                    const out = getOutstanding(m.id);
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-medium text-slate-700">{m.membershipNumber}</td>
                        <td className="py-3 px-4 font-medium text-slate-900">{m.fullName}</td>
                        <td className="py-3 px-4 font-mono text-slate-700">{m.phoneNumber}</td>
                        <td className="py-3 px-4 text-slate-700">{m.role}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                          {formatKes(out)}
                        </td>
                        <td className="py-3 px-4">
                          {m.status === 'Inactive' ? (
                            <span className="text-slate-500">
                              Deactivated {formatDateShort(m.deactivatedAt)}
                            </span>
                          ) : out === 0 ? (
                            <span className="text-blue-800 font-medium">Eligible</span>
                          ) : (
                            <span className="text-red-700 font-medium">Ineligible (Arrears)</span>
                          )}
                        </td>
                        {isChairman && (
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditTarget(m);
                                  setEditName(m.fullName);
                                  setEditPhone(m.phoneNumber);
                                  setEditRole(m.role);
                                }}
                                className="px-2 py-1 border border-slate-200 hover:bg-slate-100 rounded text-slate-700 flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" /> Edit
                              </button>
                              {m.id !== currentUser.id && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleDeactivate(m)}
                                  className="px-2 py-1 border border-slate-200 hover:bg-red-50 hover:text-red-700 rounded text-slate-600 flex items-center gap-1 cursor-pointer"
                                >
                                  <UserX className="w-3 h-3" />
                                  {m.status === 'Active' ? 'Deactivate' : 'Restore'}
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Register New Member Modal (Chairman) */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Register New Member</h2>
              <button onClick={() => setAddOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRegisterMember} className="mt-4 space-y-4">
              <p className="text-xs text-slate-500">
                Membership number (next sequential EUG ID) and default group password (123456) are assigned
                automatically. Residential address is omitted per group policy.
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="07XXXXXXXX"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Committee Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as CommitteeRole)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Member">Member</option>
                  <option value="Vice Chairperson">Vice Chairperson</option>
                  <option value="Vice Secretary">Vice Secretary</option>
                  <option value="Coordinator/Whip">Coordinator/Whip</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-xs font-medium rounded-lg text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  Save Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Member Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Edit Member · {editTarget.membershipNumber}
              </h2>
              <button onClick={() => setEditTarget(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditMember} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as CommitteeRole)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Member">Member</option>
                  <option value="Chairman">Chairman</option>
                  <option value="Vice Chairperson">Vice Chairperson</option>
                  <option value="Secretary">Secretary</option>
                  <option value="Vice Secretary">Vice Secretary</option>
                  <option value="Treasurer">Treasurer</option>
                  <option value="Coordinator/Whip">Coordinator/Whip</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 border border-slate-300 text-xs font-medium rounded-lg text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk CSV/Spreadsheet Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Import Member Register (Excel / CSV)</h2>
              <button onClick={() => setImportOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleImportCsv} className="mt-4 space-y-4">
              <p className="text-xs text-slate-600">
                Upload a CSV exported from Excel or paste rows using columns:{' '}
                <span className="font-mono">Full Name, Phone Number, Status</span>. Duplicate phone numbers are
                automatically skipped.
              </p>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const r = new FileReader();
                  r.onload = () => setCsvText(String(r.result || ''));
                  r.readAsText(f);
                }}
                className="w-full text-xs text-slate-600"
              />
              <textarea
                rows={6}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={'Grace Njeri, 0711998877, Active'}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-xs font-medium rounded-lg text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  Import & Assign IDs
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
