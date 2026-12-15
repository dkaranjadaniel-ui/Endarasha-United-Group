import { useState, type FormEvent } from 'react';
import { CalendarDays, CheckSquare, Mail, Plus, Square, X } from 'lucide-react';
import { apiRequest, formatDateShort, formatKes } from '../lib/api';
import type { Member, SystemState } from '../types';

interface AgmPartyTabProps {
  state: SystemState;
  currentUser: Member;
  onStateUpdate: (next: SystemState) => void;
}

export function AgmPartyTab({ state, currentUser, onStateUpdate }: AgmPartyTabProps) {
  const isPrincipal =
    currentUser.role === 'Chairman' ||
    currentUser.role === 'Secretary' ||
    currentUser.role === 'Treasurer';
  const canEditRecords = currentUser.role === 'Secretary' || currentUser.role === 'Chairman';

  const activeAgm = state.agmRecords[0];
  const activeMembers = state.members.filter((m) => m.status === 'Active');

  const [minutesDraft, setMinutesDraft] = useState(activeAgm?.minutes || '');
  const [resolutionsDraft, setResolutionsDraft] = useState(
    (activeAgm?.resolutions || []).join('\n')
  );
  const [corrSubject, setCorrSubject] = useState('');
  const [corrSummary, setCorrSummary] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Create new AGM & Party Call modal
  const [newOpen, setNewOpen] = useState(false);
  const [year, setYear] = useState('2027');
  const [title, setTitle] = useState('2027 Annual General Meeting & End-of-Year Party');
  const [eventDate, setEventDate] = useState('2027-12-20');
  const [venue, setVenue] = useState('Endarasha Community Social Hall');
  const [contributionPerMember, setContributionPerMember] = useState('1200');

  const agmExpenses = state.expenses.filter((e) => e.fund === 'AGM & Party Fund');

  const handleSaveAgmContent = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeAgm) return;
    setSaving(true);
    setError('');
    try {
      const res = await apiRequest<{ state: SystemState }>(`/api/agm/${activeAgm.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          minutes: minutesDraft,
          resolutions: resolutionsDraft
            .split('\n')
            .map((r) => r.trim())
            .filter(Boolean),
        }),
      });
      onStateUpdate(res.state);
      setNotice('Minutes and resolutions saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save minutes');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAttendance = async (memberId: string) => {
    if (!activeAgm || !canEditRecords) return;
    const exists = activeAgm.attendeeMemberIds.includes(memberId);
    const updated = exists
      ? activeAgm.attendeeMemberIds.filter((id) => id !== memberId)
      : [...activeAgm.attendeeMemberIds, memberId];
    try {
      const res = await apiRequest<{ state: SystemState }>(`/api/agm/${activeAgm.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ attendeeMemberIds: updated }),
      });
      onStateUpdate(res.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update attendance');
    }
  };

  const handleAddCorrespondence = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeAgm || !corrSubject.trim() || !corrSummary.trim()) return;
    try {
      const res = await apiRequest<{ state: SystemState }>(`/api/agm/${activeAgm.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          newCorrespondence: { subject: corrSubject, summary: corrSummary },
        }),
      });
      onStateUpdate(res.state);
      setCorrSubject('');
      setCorrSummary('');
      setNotice('Correspondence recorded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add correspondence');
    }
  };

  const handleCreateAgm = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ state: SystemState }>('/api/agm/create', {
        method: 'POST',
        body: JSON.stringify({
          year: Number(year),
          title,
          eventDate,
          venue,
          contributionPerMember: Number(contributionPerMember),
        }),
      });
      onStateUpdate(res.state);
      setNewOpen(false);
      setNotice('New AGM & End-of-Year Party contribution issued to all active members.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create AGM event');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Annual General Meeting & End-of-Year Party Fund
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Combined single-day event fund · Strictly isolated from Welfare & Emergency Reserve · Net Fund
            Balance:{' '}
            <span className="font-mono font-semibold text-blue-900">
              {formatKes(state.agmPartyFundBalance)}
            </span>
          </p>
        </div>
        {isPrincipal && (
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Set Annual Contribution
          </button>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}
      {notice && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {activeAgm && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 7 cols: Event Summary, Minutes & Resolutions */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <span className="text-xs font-medium text-blue-900 flex items-center gap-1.5">
                    <CalendarDays className="w-3.5 h-3.5" />
                    {formatDateShort(activeAgm.eventDate)} · {activeAgm.venue}
                  </span>
                  <h2 className="mt-1 text-base font-semibold text-slate-900">{activeAgm.title}</h2>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-slate-500">Agreed Contribution</p>
                  <p className="text-base font-semibold font-mono tabular-nums text-slate-900">
                    {formatKes(activeAgm.contributionPerMember)}/member
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveAgmContent} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Meeting Minutes {canEditRecords ? '(Secretary / Chairman Editable)' : '(Read Only)'}
                  </label>
                  <textarea
                    rows={6}
                    readOnly={!canEditRecords}
                    value={minutesDraft}
                    onChange={(e) => setMinutesDraft(e.target.value)}
                    className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-300 rounded-lg bg-slate-50/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Resolutions (One per line)
                  </label>
                  <textarea
                    rows={4}
                    readOnly={!canEditRecords}
                    value={resolutionsDraft}
                    onChange={(e) => setResolutionsDraft(e.target.value)}
                    className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-300 rounded-lg bg-slate-50/40"
                  />
                </div>
                {canEditRecords && (
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                    >
                      {saving ? 'Saving...' : 'Save Minutes & Resolutions'}
                    </button>
                  </div>
                )}
              </form>
            </div>

            {/* Group Correspondence */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-blue-800" />
                <h3 className="text-sm font-semibold text-slate-900">Official Correspondence Log</h3>
              </div>
              <div className="divide-y divide-slate-100">
                {activeAgm.correspondence.map((c) => (
                  <div key={c.id} className="py-3 text-xs">
                    <div className="flex justify-between text-slate-500">
                      <span className="font-semibold text-slate-900">{c.subject}</span>
                      <span className="font-mono">{formatDateShort(c.date)}</span>
                    </div>
                    <p className="mt-1 text-slate-600">{c.summary}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">Recorded by {c.recordedBy}</p>
                  </div>
                ))}
              </div>
              {canEditRecords && (
                <form onSubmit={handleAddCorrespondence} className="pt-3 border-t border-slate-100 space-y-2.5">
                  <input
                    type="text"
                    placeholder="Correspondence subject"
                    value={corrSubject}
                    onChange={(e) => setCorrSubject(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Summary of circular or communication..."
                      value={corrSummary}
                      onChange={(e) => setCorrSummary(e.target.value)}
                      className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      Log Circular
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Right 5 cols: Attendance Register & Party Expenses */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">AGM Attendance Register</h3>
                <span className="text-xs font-mono text-slate-600">
                  {activeAgm.attendeeMemberIds.length}/{activeMembers.length} Present
                </span>
              </div>
              <div className="mt-3 max-h-72 overflow-y-auto divide-y divide-slate-100">
                {activeMembers.map((m) => {
                  const present = activeAgm.attendeeMemberIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={!canEditRecords}
                      onClick={() => handleToggleAttendance(m.id)}
                      className="w-full py-2 px-2 flex items-center justify-between text-xs hover:bg-slate-50 text-left cursor-pointer disabled:cursor-default"
                    >
                      <span>
                        <span className="font-mono text-slate-500 mr-2">{m.membershipNumber}</span>
                        <span className="font-medium text-slate-900">{m.fullName}</span>
                      </span>
                      {present ? (
                        <CheckSquare className="w-4 h-4 text-blue-800 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-300 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-200">
                AGM & Party Expenditure
              </h3>
              <div className="divide-y divide-slate-100 text-xs">
                {agmExpenses.map((e) => (
                  <div key={e.id} className="py-3 flex justify-between gap-3">
                    <div>
                      <p className="font-medium text-slate-900">{e.category}</p>
                      <p className="text-slate-500">{e.description}</p>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <p className="font-semibold text-slate-900">{formatKes(e.amount)}</p>
                      <p className="text-[11px] text-slate-500">{formatDateShort(e.date)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Set New Annual Contribution Modal */}
      {newOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Set AGM & Party Contribution</h2>
              <button onClick={() => setNewOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAgm} className="mt-4 space-y-4">
              <p className="text-xs text-slate-600">
                The three principal officials determine the combined AGM & End-of-Year Party contribution directly
                and communicate it to all active members.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Year</label>
                  <input
                    type="number"
                    required
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Amount / Member (KES)</label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={contributionPerMember}
                    onChange={(e) => setContributionPerMember(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Event Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Event Date</label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Venue</label>
                  <input
                    type="text"
                    required
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-xs font-medium rounded-lg text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  Publish & Notify Members
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
