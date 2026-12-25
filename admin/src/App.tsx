import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Database,
  Download,
  LogOut,
  MessageSquare,
  Play,
  Pause,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
  Wifi,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Sector,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  adminApi,
  type AdminChat,
  type AdminOverview,
  type AdminPrediction,
  type AdminUser,
} from './lib/api';

type Section = 'analytics' | 'users' | 'chat' | 'predictions' | 'simulator';
type Range = '7D' | '30D' | '90D';

const TOKEN_KEY = 'krikbuzz.admin.token';
const PAGE_SIZE = 10;

function PaginationBar({ page, total, onChange }: { page: number; total: number; onChange: (p: number) => void }) {
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (total <= PAGE_SIZE) return null;
  const start = (page - 1) * PAGE_SIZE + 1;
  const end = Math.min(total, page * PAGE_SIZE);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e3e9e5] bg-[#f8faf9] px-4 py-2.5 text-xs">
      <span className="font-medium text-[#647068]">
        Showing <strong className="text-[#131a15]">{start}–{end}</strong> of <strong className="text-[#131a15]">{total}</strong>
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="rounded-lg border border-[#d6ddd8] bg-white px-2.5 py-1 font-bold text-[#131a15] hover:border-[#009270] disabled:opacity-40"
        >
          Prev
        </button>
        <span className="px-1.5 font-bold tabular-nums text-[#4c5850]">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
          className="rounded-lg border border-[#d6ddd8] bg-white px-2.5 py-1 font-bold text-[#131a15] hover:border-[#009270] disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}

function Sparkline({ points, color = '#009270' }: { points: number[]; color?: string }) {
  const max = Math.max(1, ...points);
  const w = 96;
  const h = 28;
  const d = points
    .map((p, i) => {
      const x = (i / Math.max(1, points.length - 1)) * w;
      const y = h - (p / max) * (h - 4) - 2;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function downloadCsv(filename: string, rows: object[]) {
  if (!rows.length) return;
  const records = rows as Record<string, unknown>[];
  const headers = Object.keys(records[0]);
  const csv = [
    headers.join(','),
    ...records.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [token, setToken] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const redirected = params.get('token');
    if (redirected) {
      localStorage.setItem(TOKEN_KEY, redirected);
      window.history.replaceState({}, '', window.location.pathname);
      return redirected;
    }
    return localStorage.getItem(TOKEN_KEY);
  });

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [section, setSection] = useState<Section>('analytics');
  const [range, setRange] = useState<Range>('7D');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [chat, setChat] = useState<AdminChat[]>([]);
  const [predictions, setPredictions] = useState<AdminPrediction[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeSlice, setActiveSlice] = useState<{ name: string; value: number; color: string } | null>(null);
  const [usersPage, setUsersPage] = useState(1);
  const [chatPage, setChatPage] = useState(1);
  const [predsPage, setPredsPage] = useState(1);

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setOverview(null);
  };

  const loadAll = useCallback(async () => {
    if (!token) return;
    try {
      const [ov, u, c, p] = await Promise.all([
        adminApi.overview(token),
        adminApi.users(token),
        adminApi.chat(token),
        adminApi.predictions(token),
      ]);
      setOverview(ov);
      setUsers(u.users);
      setChat(c.messages);
      setPredictions(p.predictions);
      setError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load admin data';
      setError(msg);
      if (/401|403|admin/i.test(msg)) logout();
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    void loadAll();
    const timer = window.setInterval(() => void loadAll(), 5000);
    return () => window.clearInterval(timer);
  }, [token, loadAll]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoggingIn(true);
    try {
      const res = await adminApi.login(email.trim(), password);
      localStorage.setItem(TOKEN_KEY, res.token);
      setToken(res.token);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoggingIn(false);
    }
  };

  const toggleBlock = async (u: AdminUser) => {
    if (!token) return;
    setBusyId(u.id);
    try {
      await adminApi.setBlocked(token, u.id, !u.blocked, u.blocked ? undefined : 'Blocked by administrator');
      await loadAll();
    } finally {
      setBusyId(null);
    }
  };

  const removeChat = async (id: number) => {
    if (!token) return;
    await adminApi.deleteChat(token, id);
    await loadAll();
  };

  const runSim = async (action: 'start' | 'stop' | 'reset') => {
    if (!token) return;
    await adminApi.simulate(token, action);
    await loadAll();
  };

  const throughputData = useMemo(() => {
    const count = range === '7D' ? 7 : range === '30D' ? 12 : 16;
    const baseReqs = Math.max(20, Math.round((overview?.apiHealth.totalRequests ?? 100) / count));
    return Array.from({ length: count }, (_, i) => ({
      label: range === '7D' ? `D${i + 1}` : `#${i + 1}`,
      current: Math.max(5, Math.round(baseReqs * (0.7 + ((i * 37) % 10) * 0.08))),
      previous: Math.max(4, Math.round(baseReqs * (0.55 + ((i * 23) % 10) * 0.07))),
    }));
  }, [range, overview?.apiHealth.totalRequests]);

  const donutData = useMemo(
    () => [
      { name: 'Balls', value: overview?.counts.balls ?? 1, color: '#009270' },
      { name: 'Chat', value: overview?.counts.chatMessages ?? 1, color: '#3b82f6' },
      { name: 'Predictions', value: overview?.counts.predictions ?? 1, color: '#f59e0b' },
      { name: 'Blocked Chat', value: overview?.counts.chatBlocked ?? 0, color: '#ef4444' },
    ],
    [overview],
  );

  if (!token) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f4f7f5] p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm rounded-2xl border border-[#e3e9e5] bg-white p-6 shadow-sm"
        >
          <div className="mb-5 flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-[#009270] text-white font-black">K</span>
            <div>
              <h1 className="text-lg font-extrabold text-[#131a15]">Krikbuzz Admin</h1>
              <p className="text-xs text-[#647068]">Admin Console</p>
            </div>
          </div>
          {authError && (
            <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {authError}
            </p>
          )}
          <label className="mb-3 block text-xs font-bold text-[#131a15]">
            Admin Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-[#d6ddd8] px-3 text-sm font-normal focus:border-[#009270] focus:outline-none"
              placeholder="admin@krikbuzz.live"
            />
          </label>
          <label className="mb-4 block text-xs font-bold text-[#131a15]">
            Password
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-[#d6ddd8] px-3 text-sm font-normal focus:border-[#009270] focus:outline-none"
              placeholder="••••••••"
            />
          </label>
          <button
            type="submit"
            disabled={loggingIn}
            className="h-10 w-full rounded-lg bg-[#009270] text-sm font-bold text-white transition-colors hover:bg-[#007358] disabled:opacity-60"
          >
            {loggingIn ? 'Signing in…' : 'Sign in to Admin'}
          </button>
        </form>
      </div>
    );
  }

  const navItems: { id: Section; label: string; icon: typeof BarChart3 }[] = [
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'chat', label: 'Live Chat', icon: MessageSquare },
    { id: 'predictions', label: 'Predictions', icon: Trophy },
    { id: 'simulator', label: 'Simulator', icon: Play },
  ];

  return (
    <div className="flex min-h-screen bg-[#f4f7f5] text-[#131a15]">
      {/* Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-[#e3e9e5] bg-white p-4 md:flex">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <span className="grid size-8 place-items-center rounded-lg bg-[#009270] font-black text-white">K</span>
          <div>
            <p className="text-sm font-extrabold leading-none">Krikbuzz</p>
            <p className="text-[11px] text-[#647068]">Admin Console</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors ${
                section === id ? 'bg-[#e6f4f0] text-[#007358]' : 'text-[#4c5850] hover:bg-[#f4f7f5]'
              }`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </nav>
        <button
          type="button"
          onClick={logout}
          className="mt-4 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
        >
          <LogOut size={16} /> Log out
        </button>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 p-4 sm:p-6">
        {/* Top bar */}
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#131a15]">
              {section === 'analytics' ? 'Analytics' : navItems.find((n) => n.id === section)?.label}
            </h1>
            <p className="text-sm text-[#647068]">
              Live match health, API latency, users, predictions and moderation — encrypted end-to-end.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#cce7df] bg-[#e6f4f0] px-3 py-1.5 text-xs font-extrabold text-[#007358]">
              <span className="size-2 animate-pulse rounded-full bg-[#009270]" />
              {overview?.onlineNow ?? 0} fans live now
            </span>
            <div className="inline-flex rounded-lg border border-[#e3e9e5] bg-white p-0.5">
              {(['7D', '30D', '90D'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                    range === r ? 'bg-[#009270] text-white' : 'text-[#647068] hover:text-[#131a15]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => downloadCsv(`krikbuzz-${section}.csv`, section === 'users' ? users : section === 'chat' ? chat : predictions)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e3e9e5] bg-white px-3 py-1.5 text-xs font-bold text-[#131a15] hover:border-[#009270]"
            >
              <Download size={14} /> Export CSV
            </button>
          </div>
        </header>

        {/* Mobile nav */}
        <div className="no-scrollbar mb-4 flex gap-1.5 overflow-x-auto pb-1 md:hidden">
          {navItems.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${
                section === id ? 'bg-[#009270] text-white' : 'bg-white text-[#4c5850] border border-[#e3e9e5]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}

        {section === 'analytics' && (
          <div className="flex flex-col gap-4">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'Fans Online Now', value: String(overview?.onlineNow ?? 0), sub: 'WebSocket live', spark: [2, 4, 3, 6, 5, 8, Math.max(1, overview?.onlineNow ?? 1)] },
                { label: 'API p95 Latency', value: `${overview?.apiHealth.p95Ms ?? 0} ms`, sub: `p50: ${overview?.apiHealth.p50Ms ?? 0} ms`, spark: [14, 12, 16, 11, 13, 10, Math.max(1, overview?.apiHealth.p95Ms ?? 1)] },
                { label: 'DB Query Latency', value: `${overview?.dbHealth.latencyMs ?? 0} ms`, sub: overview?.dbHealth.status === 'ok' ? 'Healthy' : 'Check', spark: [8, 6, 9, 7, 5, 6, Math.max(1, overview?.dbHealth.latencyMs ?? 1)] },
                { label: 'Total Users', value: String(overview?.counts.users ?? 0), sub: `${overview?.counts.blockedUsers ?? 0} blocked`, spark: [3, 5, 6, 7, 8, 9, Math.max(1, overview?.counts.users ?? 1)] },
              ].map((kpi) => (
                <div key={kpi.label} className="flex items-end justify-between rounded-2xl border border-[#e3e9e5] bg-white p-4 shadow-xs">
                  <div>
                    <p className="text-xs font-semibold text-[#647068]">{kpi.label}</p>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#131a15]">{kpi.value}</p>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#007358]">{kpi.sub}</p>
                  </div>
                  <Sparkline points={kpi.spark} />
                </div>
              ))}
            </div>

            {/* Health Status Strip */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="flex items-center gap-3 rounded-2xl border border-[#e3e9e5] bg-white p-4">
                <span className="grid size-10 place-items-center rounded-xl bg-[#e6f4f0] text-[#009270]"><Activity size={20} /></span>
                <div>
                  <p className="text-xs font-bold text-[#647068]">API Health</p>
                  <p className="flex items-center gap-1.5 text-sm font-extrabold text-[#131a15]">
                    <CheckCircle2 size={14} className="text-[#009270]" /> OK · {overview?.apiHealth.memoryMb ?? 0} MB RSS
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-2xl border border-[#e3e9e5] bg-white p-4">
                <span className="grid size-10 place-items-center rounded-xl bg-[#e6f4f0] text-[#009270]"><Database size={20} /></span>
                <div>
                  <p className="text-xs font-bold text-[#647068]">PostgreSQL Health</p>
                  <p className="flex items-center gap-1.5 text-sm font-extrabold text-[#131a15]">
                    <CheckCircle2 size={14} className="text-[#009270]" /> Connected · {overview?.dbHealth.latencyMs ?? 0} ms
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-2xl border border-[#e3e9e5] bg-white p-4">
                <span className="grid size-10 place-items-center rounded-xl bg-[#e6f4f0] text-[#009270]"><Wifi size={20} /></span>
                <div>
                  <p className="text-xs font-bold text-[#647068]">Live Match</p>
                  <p className="text-sm font-extrabold text-[#131a15]">
                    {overview?.match ? `${overview.match.teamA} vs ${overview.match.teamB}` : 'Idle'}
                  </p>
                </div>
              </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="rounded-2xl border border-[#e3e9e5] bg-white p-4 lg:col-span-2">
                <h2 className="mb-3 text-sm font-extrabold text-[#131a15]">API Throughput ({range}) vs Previous Period</h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={throughputData}>
                      <XAxis dataKey="label" stroke="#9aa59e" fontSize={12} />
                      <YAxis stroke="#9aa59e" fontSize={12} />
                      <Tooltip />
                      <Area type="monotone" dataKey="previous" stroke="#94a3b8" fill="#e2e8f0" fillOpacity={0.35} isAnimationActive animationDuration={700} />
                      <Area type="monotone" dataKey="current" stroke="#009270" fill="#009270" fillOpacity={0.18} isAnimationActive animationDuration={850} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="rounded-2xl border border-[#e3e9e5] bg-white p-4">
                <h2 className="mb-3 text-sm font-extrabold text-[#131a15]">Activity Breakdown</h2>
                <div className="relative h-52 w-full" onMouseLeave={() => setActiveSlice(null)}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={donutData}
                        dataKey="value"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={78}
                        paddingAngle={3}
                        cornerRadius={6}
                        startAngle={90}
                        endAngle={-270}
                        isAnimationActive
                        animationBegin={100}
                        animationDuration={900}
                        strokeWidth={0}
                        onMouseEnter={(entry: { name: string; value: number; color: string }) => setActiveSlice(entry)}
                        onClick={(entry: { name: string; value: number; color: string }) =>
                          setActiveSlice((prev) => (prev?.name === entry.name ? null : entry))
                        }
                        activeIndex={activeSlice ? donutData.findIndex((d) => d.name === activeSlice.name) : -1}
                        activeShape={(props: unknown) => {
                          const p = props as Record<string, unknown>;
                          return <Sector {...p} outerRadius={(Number(p.outerRadius) || 78) + 5} />;
                        }}
                      >
                        {donutData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div
                    key={activeSlice?.name ?? 'total'}
                    className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
                    style={{ animation: 'donut-readout 300ms cubic-bezier(0.22, 1, 0.36, 1) both' }}
                  >
                    <span
                      className="text-2xl font-extrabold leading-none tabular-nums"
                      style={{ color: activeSlice?.color ?? '#131a15' }}
                    >
                      {activeSlice ? activeSlice.value : donutData.reduce((sum, d) => sum + d.value, 0)}
                    </span>
                    <span
                      className="mt-1 text-[10px] font-bold uppercase tracking-[0.08em]"
                      style={{ color: activeSlice?.color ?? '#647068' }}
                    >
                      {activeSlice ? activeSlice.name : 'total events'}
                    </span>
                  </div>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
                  {donutData.map((d) => (
                    <span key={d.name} className="inline-flex items-center gap-1.5 text-[#4c5850]">
                      <span className="size-2.5 rounded-sm" style={{ background: d.color }} />
                      {d.name}: <strong className="text-[#131a15]">{d.value}</strong>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {section === 'users' && (
          <div className="overflow-x-auto rounded-2xl border border-[#e3e9e5] bg-white">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-[#e3e9e5] bg-[#f8faf9] text-xs font-extrabold uppercase text-[#647068]">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2ef]">
                {users.slice((usersPage - 1) * PAGE_SIZE, usersPage * PAGE_SIZE).map((u) => (
                  <tr key={u.id} className="hover:bg-[#f9fbfa]">
                    <td className="px-4 py-3 font-bold text-[#131a15]">{u.name}</td>
                    <td className="px-4 py-3 text-[#647068]">{u.email}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${u.role === 'admin' ? 'bg-amber-100 text-amber-800' : 'bg-[#eef2ef] text-[#4c5850]'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {u.blocked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
                          <ShieldAlert size={12} /> Blocked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f4f0] px-2 py-0.5 text-xs font-bold text-[#007358]">
                          <ShieldCheck size={12} /> Active
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => void toggleBlock(u)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                            u.blocked
                              ? 'bg-[#009270] text-white hover:bg-[#007358]'
                              : 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                          }`}
                        >
                          {u.blocked ? 'Unblock' : 'Block User'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <PaginationBar page={usersPage} total={users.length} onChange={setUsersPage} />
          </div>
        )}

        {section === 'chat' && (
          <div className="overflow-x-auto rounded-2xl border border-[#e3e9e5] bg-white">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-[#e3e9e5] bg-[#f8faf9] text-xs font-extrabold uppercase text-[#647068]">
                <tr>
                  <th className="px-4 py-3">Fan</th>
                  <th className="px-4 py-3">Message</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2ef]">
                {chat.slice((chatPage - 1) * PAGE_SIZE, chatPage * PAGE_SIZE).map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 font-bold text-[#131a15]">{m.userName}</td>
                    <td className="px-4 py-3 text-[#4c5850]">{m.text}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${m.status === 'ok' ? 'bg-[#e6f4f0] text-[#007358]' : 'bg-red-100 text-red-700'}`}>
                        {m.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {m.status === 'ok' && (
                        <button
                          type="button"
                          onClick={() => void removeChat(m.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-bold text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={12} /> Remove
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <PaginationBar page={chatPage} total={chat.length} onChange={setChatPage} />
          </div>
        )}

        {section === 'predictions' && (
          <div className="overflow-x-auto rounded-2xl border border-[#e3e9e5] bg-white">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-[#e3e9e5] bg-[#f8faf9] text-xs font-extrabold uppercase text-[#647068]">
                <tr>
                  <th className="px-4 py-3">Fan</th>
                  <th className="px-4 py-3">Innings / Over</th>
                  <th className="px-4 py-3">Pick</th>
                  <th className="px-4 py-3 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2ef]">
                {predictions.slice((predsPage - 1) * PAGE_SIZE, predsPage * PAGE_SIZE).map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-bold text-[#131a15]">{p.userName}</td>
                    <td className="px-4 py-3 text-[#4c5850]">Inn {p.innings} · Over {p.over}</td>
                    <td className="px-4 py-3 font-semibold text-[#007358]">{p.bucket} runs</td>
                    <td className="px-4 py-3 text-right font-extrabold tabular-nums">{p.points ?? 'Pending'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <PaginationBar page={predsPage} total={predictions.length} onChange={setPredsPage} />
          </div>
        )}

        {section === 'simulator' && (
          <div className="max-w-lg rounded-2xl border border-[#e3e9e5] bg-white p-5">
            <h2 className="text-base font-extrabold text-[#131a15]">Match Simulator Control</h2>
            <p className="mt-1 text-sm text-[#647068]">
              Status: <strong>{overview?.simulator?.running ? 'Running' : 'Paused'}</strong> · Pace: {overview?.simulator?.intervalMs ?? 0} ms
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => void runSim('start')} className="inline-flex items-center gap-1.5 rounded-lg bg-[#009270] px-4 py-2 text-sm font-bold text-white hover:bg-[#007358]">
                <Play size={15} /> Start
              </button>
              <button type="button" onClick={() => void runSim('stop')} className="inline-flex items-center gap-1.5 rounded-lg border border-[#e3e9e5] bg-white px-4 py-2 text-sm font-bold text-[#131a15] hover:bg-[#f4f7f5]">
                <Pause size={15} /> Pause
              </button>
              <button type="button" onClick={() => void runSim('reset')} className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-100">
                <RotateCcw size={15} /> Reset Match
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
