import type { CSSProperties } from 'react';
import { formatKes } from '../lib/api';
import type { ContributionPayment, Member, SystemState } from '../types';
import type { NavTab } from './OverviewTab';

interface OrbitalHubProps {
  state: SystemState;
  currentUser: Member;
  onSelectTab: (tab: NavTab) => void;
  onOpenPayModal: (payment: ContributionPayment) => void;
  onOpenReportCase: () => void;
}

interface OrbitalNode {
  id: NavTab;
  label: string;
  sublabel: string;
  angleDeg: number;
}

export function OrbitalHub({
  state,
  currentUser,
  onSelectTab,
  onOpenPayModal,
  onOpenReportCase,
}: OrbitalHubProps) {
  const activeMembersCount = state.members.filter((m) => m.status === 'Active').length;
  const myUnpaid = state.payments.filter((p) => p.memberId === currentUser.id && p.status === 'Unpaid');
  const myPending = state.payments.filter(
    (p) => p.memberId === currentUser.id && p.status === 'Pending Verification'
  );
  const openCasesCount = state.cases.filter((c) => c.status !== 'Approved - Disbursed').length;
  const pendingVerifications = state.payments.filter((p) => p.status === 'Pending Verification').length;

  const myOutstandingTotal =
    myUnpaid.reduce((sum, p) => sum + p.amountDue, 0) +
    myPending.reduce((sum, p) => sum + p.amountDue, 0);

  // 7 orbital rings arranged evenly around the central golden-amber hub
  const nodes: OrbitalNode[] = [
    {
      id: 'overview',
      label: 'Overview',
      sublabel: `${formatKes(state.emergencyReserveBalance)} Reserve`,
      angleDeg: -90,
    },
    {
      id: 'contributions',
      label: 'Contributions',
      sublabel:
        myUnpaid.length > 0
          ? `${myUnpaid.length} Due (${formatKes(myUnpaid.reduce((s, p) => s + p.amountDue, 0))})`
          : pendingVerifications > 0 && currentUser.role === 'Treasurer'
            ? `${pendingVerifications} To Verify`
            : 'All Settled',
      angleDeg: -38.57,
    },
    {
      id: 'welfare',
      label: 'Welfare Cases',
      sublabel: `${openCasesCount} Open · ${state.cases.length} Total`,
      angleDeg: 12.86,
    },
    {
      id: 'members',
      label: 'Members',
      sublabel: `${activeMembersCount} Active`,
      angleDeg: 64.29,
    },
    {
      id: 'reports',
      label: 'Reports',
      sublabel: '5 Statements',
      angleDeg: 115.71,
    },
    {
      id: 'agm',
      label: 'AGM & Party',
      sublabel: formatKes(state.agmPartyFundBalance),
      angleDeg: 167.14,
    },
    {
      id: 'bylaws',
      label: 'By-Laws',
      sublabel: `${state.bylaws.originalArticles.length} Clauses`,
      angleDeg: 218.57,
    },
  ];

  // Orbit radius in percentage of the square orbital stage (0..100)
  const orbitRadiusPct = 37;

  return (
    <div className="relative flex flex-col items-center justify-center py-4 sm:py-6 select-none">
      {/* Subtle Blueprint Chart Backdrop matching the deep-blue analytical style */}
      <svg
        aria-hidden="true"
        viewBox="0 0 900 620"
        className="pointer-events-none fixed inset-0 w-full h-full object-cover opacity-[0.07] text-white"
      >
        <g stroke="currentColor" strokeWidth="1.5" fill="none">
          <rect x="260" y="130" width="380" height="390" rx="8" />
          <circle cx="345" cy="220" r="46" />
          <path d="M345 220 L345 174 A46 46 0 0 1 387 240 Z" fill="currentColor" opacity="0.25" />
          <line x1="295" y1="340" x2="605" y2="340" />
          <line x1="295" y1="455" x2="605" y2="455" />
        </g>
        <g fill="currentColor" opacity="0.3">
          <rect x="310" y="395" width="24" height="60" rx="2" />
          <rect x="348" y="365" width="24" height="90" rx="2" />
          <rect x="386" y="382" width="24" height="73" rx="2" />
          <rect x="435" y="350" width="24" height="105" rx="2" />
          <rect x="473" y="375" width="24" height="80" rx="2" />
          <rect x="511" y="342" width="24" height="113" rx="2" />
          <rect x="549" y="388" width="24" height="67" rx="2" />
          <rect x="430" y="180" width="160" height="10" rx="2" />
          <rect x="430" y="204" width="125" height="10" rx="2" />
          <rect x="430" y="228" width="142" height="10" rx="2" />
          <rect x="430" y="252" width="108" height="10" rx="2" />
        </g>
      </svg>

      {/* Desktop / Tablet Circular Orbital Canvas */}
      <div className="hidden sm:block relative w-full max-w-[660px] aspect-square mx-auto">
        {/* Large Faint Outer Connecting Ring */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-blue-200/25 pointer-events-none"
          style={{ width: '74%', height: '74%' }}
        />

        {/* Subtle Inner Radial Guide Ring */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-blue-200/15 pointer-events-none"
          style={{ width: '44%', height: '44%' }}
        />

        {/* Center Golden-Amber Hub Circle */}
        <button
          type="button"
          onClick={() => onSelectTab('overview')}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[156px] h-[156px] md:w-[172px] md:h-[172px] rounded-full bg-[#F59E0B] hover:bg-[#F5A623] border-[10px] border-[#FDE68A]/90 shadow-[0_14px_45px_rgba(2,24,68,0.45)] flex flex-col items-center justify-center text-center px-3 transition-transform duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white cursor-pointer z-20"
        >
          <span className="text-sm md:text-base font-bold tracking-wide text-white underline decoration-white/85 underline-offset-4">
            ENDARASHA
          </span>
          <span className="mt-1.5 text-[11px] font-medium text-amber-50">
            Welfare Hub
          </span>
          <span className="mt-1 text-[11px] font-mono tabular-nums text-white/95 font-semibold">
            {activeMembersCount} Members
          </span>
        </button>

        {/* 7 Surrounding Orbital Ring Nodes */}
        {nodes.map((node) => {
          const rad = (node.angleDeg * Math.PI) / 180;
          const leftPct = 50 + orbitRadiusPct * Math.cos(rad);
          const topPct = 50 + orbitRadiusPct * Math.sin(rad);
          const style: CSSProperties = {
            left: `${leftPct}%`,
            top: `${topPct}%`,
          };

          const hasAlert =
            (node.id === 'contributions' && myUnpaid.length > 0) ||
            (node.id === 'welfare' && openCasesCount > 0);

          return (
            <button
              key={node.id}
              type="button"
              style={style}
              onClick={() => onSelectTab(node.id)}
              className="group absolute -translate-x-1/2 -translate-y-1/2 w-[124px] h-[124px] md:w-[140px] md:h-[140px] rounded-full border-[7px] border-[#DBEAFE]/90 hover:border-white bg-[#0046A8]/75 hover:bg-[#003484]/95 backdrop-blur-xs shadow-[0_10px_28px_rgba(2,24,68,0.35)] flex flex-col items-center justify-center text-center px-2.5 transition-transform duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 cursor-pointer z-10"
            >
              <span className="text-xs md:text-sm font-semibold text-white group-hover:underline decoration-white/85 underline-offset-4 leading-tight">
                {node.label}
              </span>
              <span
                className={`mt-1 text-[10px] md:text-[11px] font-mono tabular-nums leading-tight ${
                  hasAlert ? 'text-amber-200 font-semibold' : 'text-blue-100/85'
                }`}
              >
                {node.sublabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* Mobile Clean Orbital Grid (< 640px) */}
      <div className="sm:hidden w-full max-w-sm mx-auto space-y-6 py-2">
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => onSelectTab('overview')}
            className="w-40 h-40 rounded-full bg-[#F59E0B] border-[9px] border-[#FDE68A]/90 shadow-[0_12px_36px_rgba(2,24,68,0.45)] flex flex-col items-center justify-center text-center px-3 cursor-pointer"
          >
            <span className="text-base font-bold tracking-wide text-white underline decoration-white/85 underline-offset-4">
              ENDARASHA
            </span>
            <span className="mt-1 text-xs font-medium text-amber-50">Welfare Hub</span>
            <span className="mt-1 text-[11px] font-mono tabular-nums text-white font-semibold">
              {activeMembersCount} Members
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 place-items-center">
          {nodes.map((node, idx) => (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelectTab(node.id)}
              className={`w-[126px] h-[126px] rounded-full border-[6px] border-[#DBEAFE]/90 bg-[#0046A8]/80 active:scale-95 flex flex-col items-center justify-center text-center px-2.5 shadow-lg cursor-pointer ${
                idx === nodes.length - 1 ? 'col-span-2' : ''
              }`}
            >
              <span className="text-xs font-semibold text-white leading-tight">{node.label}</span>
              <span className="mt-1 text-[10px] font-mono tabular-nums text-blue-100/90 leading-tight">
                {node.sublabel}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Concise Translucent Standing Strip & Direct Actions */}
      <div className="w-full max-w-4xl mx-auto mt-4 sm:mt-2 bg-[#022C70]/55 backdrop-blur-md border border-blue-200/20 rounded-2xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-white">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 flex-1">
          <div>
            <p className="text-[11px] text-blue-200/80">Emergency Reserve</p>
            <p className="text-sm font-semibold font-mono tabular-nums">
              {formatKes(state.emergencyReserveBalance)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-blue-200/80">AGM & Party Fund</p>
            <p className="text-sm font-semibold font-mono tabular-nums">
              {formatKes(state.agmPartyFundBalance)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-blue-200/80">My Standing</p>
            <p
              className={`text-sm font-semibold ${
                myOutstandingTotal === 0 ? 'text-blue-100' : 'text-amber-300'
              }`}
            >
              {myOutstandingTotal === 0 ? 'Eligible (Clear)' : `${formatKes(myOutstandingTotal)} Due`}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-blue-200/80">Member</p>
            <p className="text-sm font-semibold truncate">{currentUser.fullName}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {myUnpaid.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenPayModal(myUnpaid[0])}
              className="px-4 py-2 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              Pay KES 500
            </button>
          )}
          <button
            type="button"
            onClick={onOpenReportCase}
            className="px-4 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            Report Incident
          </button>
        </div>
      </div>
    </div>
  );
}
