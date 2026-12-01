import { useState, useEffect, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  BriefcaseBusiness,
  MessageSquareText,
  Eye,
  ShieldAlert,
  History,
  Users,
  LogOut,
  RefreshCw,
  ExternalLink,
  Menu,
  X,
  ChevronRight,
  TrendingUp,
  Globe,
  Activity,
  Star,
  CheckCircle2,
  Shield,
  Clock,
  MapPin,
  Languages,
  Smartphone,
  Monitor,
  Tablet,
  Compass,
  Download,
  Search,
  Trash2,
  FileText,
  Check,
  Save,
  Plus,
  Lock,
  Filter,
  Laptop,
} from 'lucide-react'
import {
  getCurrentAdminSession,
  logoutAdmin,
  getAllInquiriesFromDB,
  updateInquiryStatus,
  updateInquiryNotes,
  toggleStarInquiry,
  deleteInquiry,
  getTelemetryRecordsFromDB,
  getVisitorsFromDB,
  getTelemetryTotalsFromDB,
  getAdminsFromDB,
  createAdmin,
  deleteAdmin,
  getSessionsFromDB,
  revokeSession,
  getIpBlocksFromDB,
  clearIpBlock,
  manualBlockIp,
  getAuditLogsFromDB,
  purgeMockLocalStorageData,
  updateSessionActivity,
  INACTIVITY_TIMEOUT_MS,
  ROUTE_AUTH,
  type AdminInquiry,
  type TelemetryRecord,
  type VisitorRecord,
  type TelemetryTotals,
  type AdminUser,
  type AdminSession,
  type AuditLog,
  type IpBlockRecord,
} from '../../utils/adminAuth'
import CareerRolesPanel from './CareerRolesPanel'
import './admin.css'

type TabType = 'careers' | 'overview' | 'inquiries' | 'telemetry' | 'admins' | 'audit' | 'security'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [session] = useState<AdminSession | null>(() => getCurrentAdminSession())
  const [activeTab, setActiveTab] = useState<TabType>('overview')
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)

  // Live Database States (Supabase dev_ tables)
  const [inquiries, setInquiries] = useState<AdminInquiry[]>([])
  const [telemetry, setTelemetry] = useState<TelemetryRecord[]>([])
  const [visitors, setVisitors] = useState<VisitorRecord[]>([])
  const [dbTotals, setDbTotals] = useState<TelemetryTotals>({
    totalVisitors: null,
    totalPageviews: null,
    totalEvents: null,
  })
  const [admins, setAdmins] = useState<AdminUser[]>([])
  const [sessionsList, setSessionsList] = useState<AdminSession[]>([])
  const [ipBlocks, setIpBlocks] = useState<IpBlockRecord[]>([])
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([])
  const [isLoadingData, setIsLoadingData] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)
  const [hoveredChartIndex, setHoveredChartIndex] = useState<number | null>(null)

  // Inactivity tracking state
  const [, setLastActiveTime] = useState<number>(() => Date.now())
  const [idleSecondsRemaining, setIdleSecondsRemaining] = useState<number>(
    Math.floor(INACTIVITY_TIMEOUT_MS / 1000)
  )

  const nowMs = useMemo(() => Date.now(), [refreshKey, idleSecondsRemaining])

  // Filters for Inquiries CRM
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [solutionFilter, setSolutionFilter] = useState<string>('all')
  const [selectedInquiry, setSelectedInquiry] = useState<AdminInquiry | null>(null)
  const [inquiryNotesInput, setInquiryNotesInput] = useState('')
  const [isSavingNotes, setIsSavingNotes] = useState(false)
  const [saveNotesSuccess, setSaveNotesSuccess] = useState(false)

  const handleSelectInquiry = useCallback((inq: AdminInquiry) => {
    setSelectedInquiry(inq)
    setInquiryNotesInput(inq.admin_notes || '')
    setSaveNotesSuccess(false)
  }, [])

  // Telemetry Sub-tabs
  const [telemetrySubTab, setTelemetrySubTab] = useState<'visitors' | 'events' | 'sections'>('visitors')
  const [telemetryFilter, setTelemetryFilter] = useState<string>('all')
  const [selectedEventPayload, setSelectedEventPayload] = useState<TelemetryRecord | null>(null)

  // Filters for Audit Logs Table
  const [auditSearch, setAuditSearch] = useState('')
  const [auditAdminFilter, setAuditAdminFilter] = useState('all')
  const [selectedAuditLog, setSelectedAuditLog] = useState<AuditLog | null>(null)

  // Form state for creating new admin
  const [showNewAdminModal, setShowNewAdminModal] = useState(false)
  const [newAdminUsername, setNewAdminUsername] = useState('')
  const [newAdminPassword, setNewAdminPassword] = useState('')
  const [newAdminFullName, setNewAdminFullName] = useState('')
  const [newAdminEmail, setNewAdminEmail] = useState('')
  const [newAdminRole, setNewAdminRole] = useState<'super_admin' | 'operations' | 'analyst' | 'editor'>('operations')
  const [newAdminError, setNewAdminError] = useState<string | null>(null)
  const [newAdminSuccess, setNewAdminSuccess] = useState(false)
  const [newAdminLoading, setNewAdminLoading] = useState(false)

  // Form state for manual IP ban
  const [showManualBlockModal, setShowManualBlockModal] = useState(false)
  const [manualBlockIpInput, setManualBlockIpInput] = useState('')
  const [manualBlockReasonInput, setManualBlockReasonInput] = useState('Suspicious administrative probing')
  const [manualBlockLoading, setManualBlockLoading] = useState(false)

  // Load all live state directly from Supabase tables
  const loadAllData = useCallback(async () => {
    setIsLoadingData(true)
    purgeMockLocalStorageData()
    try {
      const [inqs, tels, vists, totals, adms, sess, ips, logs] = await Promise.all([
        getAllInquiriesFromDB(),
        getTelemetryRecordsFromDB(),
        getVisitorsFromDB(),
        getTelemetryTotalsFromDB(),
        getAdminsFromDB(),
        getSessionsFromDB(),
        getIpBlocksFromDB(),
        getAuditLogsFromDB(),
      ])
      setInquiries(inqs)
      setTelemetry(tels)
      setVisitors(vists)
      setDbTotals(totals)
      setAdmins(adms)
      setSessionsList(sess)
      setIpBlocks(ips)
      setAuditLogs(logs)
    } catch (err) {
      console.error('Failed to load dashboard data from Supabase:', err)
    } finally {
      setIsLoadingData(false)
    }
  }, [])

  // Auto-logout trigger
  const handleAutoLogout = useCallback((reason: string = 'inactivity_timeout') => {
    logoutAdmin(reason)
    navigate(`${ROUTE_AUTH}?timeout=1`, { replace: true })
  }, [navigate])

  // Authentication check & initial load
  useEffect(() => {
    const currentSession = getCurrentAdminSession()
    if (!currentSession) {
      navigate(ROUTE_AUTH, { replace: true })
      return
    }
    loadAllData()
  }, [navigate, refreshKey, loadAllData])

  // Periodic session verification & inactivity monitor
  useEffect(() => {
    const onUserInteraction = () => {
      updateSessionActivity()
      setLastActiveTime(Date.now())
      setIdleSecondsRemaining(Math.floor(INACTIVITY_TIMEOUT_MS / 1000))
    }

    window.addEventListener('mousemove', onUserInteraction, { passive: true })
    window.addEventListener('keydown', onUserInteraction, { passive: true })

    const interval = setInterval(() => {
      const active = getCurrentAdminSession()
      if (!active) {
        handleAutoLogout('session_expired')
        return
      }

      setIdleSecondsRemaining((prev) => {
        if (prev <= 1) {
          handleAutoLogout('inactivity_timeout')
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => {
      window.removeEventListener('mousemove', onUserInteraction)
      window.removeEventListener('keydown', onUserInteraction)
      clearInterval(interval)
    }
  }, [handleAutoLogout])

  // Dynamic Statistics computed from live DB records
  const stats = useMemo(() => {
    const totalInquiries = inquiries.length
    const newCount = inquiries.filter((i) => i.status === 'new').length
    const wonCount = inquiries.filter((i) => i.status === 'won').length
    const starredCount = inquiries.filter((i) => i.is_starred).length
    const conversionRate = totalInquiries > 0 ? Math.round((wonCount / totalInquiries) * 100) : 0

    const fallbackVisitorCount =
      visitors.length > 0 ? visitors.length : new Set(telemetry.map((t) => t.visitor_id).filter(Boolean)).size
    const uniqueVisitorCount = dbTotals.totalVisitors ?? fallbackVisitorCount

    const fallbackPageviews = telemetry.filter((t) => t.event_name === 'page_view').length
    const totalPageviews = dbTotals.totalPageviews ?? fallbackPageviews

    const activeSessionsCount = sessionsList.filter((s) => !s.is_revoked && new Date(s.expires_at).getTime() > nowMs).length
    const activeBlocksCount = ipBlocks.filter((b) => b.is_blocked && b.blocked_until > nowMs).length

    // Device breakdown
    let desktop = 0
    let mobile = 0
    let tablet = 0

    if (visitors.length > 0) {
      visitors.forEach((v) => {
        if (v.device_type === 'mobile') mobile++
        else if (v.device_type === 'tablet') tablet++
        else desktop++
      })
    } else {
      telemetry.forEach((t) => {
        if (t.client_meta?.device_type === 'mobile') mobile++
        else if (t.client_meta?.device_type === 'tablet') tablet++
        else desktop++
      })
    }

    const totalDev = desktop + mobile + tablet || 1
    const deviceBreakdown = {
      desktop: Math.round((desktop / totalDev) * 100),
      mobile: Math.round((mobile / totalDev) * 100),
      tablet: Math.round((tablet / totalDev) * 100),
    }

    // Top explored sections
    const sectionCounts: Record<string, { count: number; totalDwell: number; name: string }> = {}
    telemetry.forEach((t) => {
      if (t.section_id) {
        if (!sectionCounts[t.section_id]) {
          sectionCounts[t.section_id] = {
            count: 0,
            totalDwell: 0,
            name: t.section_name || t.section_id,
          }
        }
        sectionCounts[t.section_id].count++
        sectionCounts[t.section_id].totalDwell += t.dwell_time_seconds || 0
      }
    })

    const topSections = Object.entries(sectionCounts)
      .map(([id, data]) => ({
        id,
        name: data.name,
        views: data.count,
        avgDwell: data.count > 0 ? Math.round(data.totalDwell / data.count) : 0,
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 5)

    return {
      totalInquiries,
      newCount,
      wonCount,
      starredCount,
      conversionRate,
      uniqueVisitorCount,
      totalPageviews,
      activeSessionsCount,
      activeBlocksCount,
      deviceBreakdown,
      topSections,
    }
  }, [inquiries, telemetry, visitors, dbTotals, sessionsList, ipBlocks, nowMs])

  const visitorInsights = useMemo(() => {
    const countries = new Map<string, number>()
    const cities = new Map<string, number>()
    const browsers = new Map<string, number>()
    const languages = new Map<string, number>()

    visitors.forEach((visitor) => {
      const country = visitor.country || 'Location unavailable'
      const city = visitor.city || 'City unavailable'
      const browser = visitor.browser || 'Unknown browser'
      const language = visitor.language || 'Unknown language'
      countries.set(country, (countries.get(country) || 0) + 1)
      cities.set(city, (cities.get(city) || 0) + 1)
      browsers.set(browser, (browsers.get(browser) || 0) + 1)
      languages.set(language, (languages.get(language) || 0) + 1)
    })

    const top = (values: Map<string, number>) =>
      [...values.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)

    return {
      countries: top(countries),
      cities: top(cities),
      browsers: top(browsers),
      languages: top(languages),
    }
  }, [visitors])

  // 7-day activity timeline computation (local-date normalized)
  const sevenDayChartData = useMemo(() => {
    const toLocalDayKey = (isoOrDate: string | Date) => {
      const dt = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate
      if (Number.isNaN(dt.getTime())) return ''
      const y = dt.getFullYear()
      const m = String(dt.getMonth() + 1).padStart(2, '0')
      const day = String(dt.getDate()).padStart(2, '0')
      return `${y}-${m}-${day}`
    }

    const days: { dateStr: string; label: string; inquiries: number; pageviews: number }[] = []
    const now = new Date(nowMs)

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(d.getDate() - i)
      const dateStr = toLocalDayKey(d)
      const label = d.toLocaleDateString(undefined, { weekday: 'short', month: 'numeric', day: 'numeric' })

      const inqCount = inquiries.filter((inq) => inq.submittedAt && toLocalDayKey(inq.submittedAt) === dateStr).length
      const pvCount = telemetry.filter(
        (t) =>
          t.created_at &&
          toLocalDayKey(t.created_at) === dateStr &&
          (t.event_name === 'page_view' || t.event_name === 'pageview')
      ).length

      days.push({
        dateStr,
        label,
        inquiries: inqCount,
        pageviews: pvCount,
      })
    }
    return days
  }, [inquiries, telemetry, nowMs])

  // Inquiries Filtered List
  const filteredInquiries = useMemo(() => {
    return inquiries.filter((item) => {
      if (statusFilter === 'starred' && !item.is_starred) return false
      if (statusFilter !== 'all' && statusFilter !== 'starred' && item.status !== statusFilter) return false
      if (solutionFilter !== 'all' && item.solution !== solutionFilter) return false

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchName = item.name.toLowerCase().includes(q)
        const matchEmail = item.email.toLowerCase().includes(q)
        const matchPhone = item.phone.toLowerCase().includes(q)
        const matchCity = item.city?.toLowerCase().includes(q)
        const matchReq = item.requirements.toLowerCase().includes(q)
        if (!matchName && !matchEmail && !matchPhone && !matchCity && !matchReq) return false
      }

      return true
    })
  }, [inquiries, statusFilter, solutionFilter, searchQuery])

  // Telemetry Filtered List
  const filteredTelemetry = useMemo(() => {
    return telemetry.filter((item) => {
      if (telemetryFilter !== 'all' && item.event_name !== telemetryFilter) return false
      return true
    })
  }, [telemetry, telemetryFilter])

  // Audit Logs Filtered List
  const filteredAuditLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      if (auditAdminFilter !== 'all' && log.admin_username !== auditAdminFilter) return false
      if (auditSearch.trim()) {
        const q = auditSearch.toLowerCase()
        const matchUser = log.admin_username.toLowerCase().includes(q)
        const matchAction = log.action.toLowerCase().includes(q)
        const matchTarget = log.target_type.toLowerCase().includes(q)
        const matchIp = log.ip_address.toLowerCase().includes(q)
        if (!matchUser && !matchAction && !matchTarget && !matchIp) return false
      }
      return true
    })
  }, [auditLogs, auditAdminFilter, auditSearch])

  // Handlers for Inquiries CRM
  const handleStatusChange = async (inquiryId: string | number, newStatus: AdminInquiry['status']) => {
    setInquiries((prev) =>
      prev.map((item) => (String(item.id) === String(inquiryId) ? { ...item, status: newStatus } : item))
    )
    if (selectedInquiry && String(selectedInquiry.id) === String(inquiryId)) {
      setSelectedInquiry((prev) => (prev ? { ...prev, status: newStatus } : null))
    }
    await updateInquiryStatus(inquiryId, newStatus)
  }

  const handleToggleStar = async (inquiryId: string | number) => {
    setInquiries((prev) =>
      prev.map((item) => (String(item.id) === String(inquiryId) ? { ...item, is_starred: !item.is_starred } : item))
    )
    if (selectedInquiry && String(selectedInquiry.id) === String(inquiryId)) {
      setSelectedInquiry((prev) => (prev ? { ...prev, is_starred: !prev.is_starred } : null))
    }
    await toggleStarInquiry(inquiryId)
  }

  const handleDeleteInquiry = async (inquiryId: string | number) => {
    if (!window.confirm('Are you sure you want to delete this contact inquiry permanently from the database?')) {
      return
    }
    setInquiries((prev) => prev.filter((item) => String(item.id) !== String(inquiryId)))
    if (selectedInquiry && String(selectedInquiry.id) === String(inquiryId)) {
      setSelectedInquiry(null)
    }
    await deleteInquiry(inquiryId)
  }

  const handleSaveNotes = async () => {
    if (!selectedInquiry) return
    setIsSavingNotes(true)
    setSaveNotesSuccess(false)
    try {
      await updateInquiryNotes(selectedInquiry.id, inquiryNotesInput)
      setInquiries((prev) =>
        prev.map((item) =>
          String(item.id) === String(selectedInquiry.id) ? { ...item, admin_notes: inquiryNotesInput } : item
        )
      )
      setSelectedInquiry((prev) => (prev ? { ...prev, admin_notes: inquiryNotesInput } : null))
      setSaveNotesSuccess(true)
      setTimeout(() => setSaveNotesSuccess(false), 2500)
    } catch (err) {
      console.error('Failed to save notes:', err)
    } finally {
      setIsSavingNotes(false)
    }
  }

  // Export filtered inquiries to CSV
  const handleExportCSV = () => {
    if (filteredInquiries.length === 0) return
    const headers = ['ID', 'Name', 'Email', 'Phone', 'City', 'Solution', 'Status', 'Submitted At', 'Requirements']
    const rows = filteredInquiries.map((i) => [
      `"${String(i.id).replace(/"/g, '""')}"`,
      `"${i.name.replace(/"/g, '""')}"`,
      `"${i.email.replace(/"/g, '""')}"`,
      `"${(i.phone || '').replace(/"/g, '""')}"`,
      `"${(i.city || '').replace(/"/g, '""')}"`,
      `"${i.solution.replace(/"/g, '""')}"`,
      `"${i.status.replace(/"/g, '""')}"`,
      `"${new Date(i.submittedAt).toISOString()}"`,
      `"${(i.requirements || '').replace(/"/g, '""').replace(/\n/g, ' ')}"`,
    ])
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `marvel-inquiries-${new Date().toISOString().split('T')[0]}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Handlers for Security: Revoke Session & Unlock IP
  const handleRevokeSession = async (sessionId: string) => {
    if (!window.confirm('Revoke this session token immediately? The user will be logged out on next request.')) return
    setSessionsList((prev) =>
      prev.map((s) => (s.session_id === sessionId ? { ...s, is_revoked: true, revoked_reason: 'admin_revoked' } : s))
    )
    await revokeSession(sessionId)
  }

  const handleClearIpBlock = async (ip: string) => {
    setIpBlocks((prev) =>
      prev.map((b) => (b.ip_address === ip ? { ...b, is_blocked: false, blocked_until: 0, failed_attempts: 0 } : b))
    )
    await clearIpBlock(ip)
  }

  const handleManualBlockIp = async (e: React.FormEvent) => {
    e.preventDefault()
    const ip = manualBlockIpInput.trim()
    if (!ip) return
    setManualBlockLoading(true)
    try {
      await manualBlockIp(ip, manualBlockReasonInput.trim() || 'Manual Admin Block')
      setShowManualBlockModal(false)
      setManualBlockIpInput('')
      setRefreshKey((k) => k + 1)
    } catch (err) {
      console.error('Failed to block IP:', err)
    } finally {
      setManualBlockLoading(false)
    }
  }

  // Handlers for Team / Admins
  const handleCreateAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setNewAdminError(null)
    setNewAdminLoading(true)
    try {
      const res = await createAdmin({
        username: newAdminUsername,
        password: newAdminPassword,
        full_name: newAdminFullName,
        email: newAdminEmail,
        role: newAdminRole,
      })
      if (!res.success) {
        setNewAdminError(res.error || 'Failed to create administrator account.')
        return
      }
      setNewAdminSuccess(true)
      setTimeout(() => {
        setShowNewAdminModal(false)
        setNewAdminSuccess(false)
        setNewAdminUsername('')
        setNewAdminPassword('')
        setNewAdminFullName('')
        setNewAdminEmail('')
        setRefreshKey((k) => k + 1)
      }, 1200)
    } catch {
      setNewAdminError('Unexpected error creating admin account.')
    } finally {
      setNewAdminLoading(false)
    }
  }

  const handleDeleteAdmin = async (adminId: string) => {
    if (!window.confirm('Permanently delete this administrator account from Supabase dev_admins?')) return
    const res = await deleteAdmin(adminId)
    if (!res.success) {
      alert(res.error)
      return
    }
    setAdmins((prev) => prev.filter((a) => a.admin_id !== adminId))
  }

  if (!session) return null

  const idleMins = Math.floor(idleSecondsRemaining / 60)
  const idleSecs = idleSecondsRemaining % 60

  return (
    <div className="admin-dashboard-page min-h-screen bg-[#F4F9FC] text-[#3c4b81] flex font-sans selection:bg-[#b3fdff] selection:text-[#3c4b81]">
      {/* Mobile Sidebar Backdrop */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-[#3c4b81]/50 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* ========================================================================= */}
      {/* SIDEBAR NAVIGATION (Indigo-Navy & Cyan Console) */}
      {/* ========================================================================= */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 bg-[#3c4b81] border-r border-[#b3fdff]/15 flex flex-col justify-between transition-transform duration-300 lg:translate-x-0 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Brand Header */}
          <div className="px-5 py-5 border-b border-white/15 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00dfff] to-[#566dab] flex items-center justify-center shadow-lg shadow-[#00dfff]/25 text-white">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <span className="font-bold text-sm tracking-tight text-white block">
                  MARVEL CONSOLE
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-[#00dfff] animate-pulse" />
                  <span className="text-[10px] font-mono text-[#b3fdff] tracking-wider uppercase font-semibold">
                    Supabase Live (dev_)
                  </span>
                </div>
              </div>
            </div>
            <button
              onClick={() => setIsSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-[#b3fdff]/80 hover:text-white hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links Group */}
          <div className="p-3.5 space-y-1">
            <div className="px-3 pt-2 pb-2 text-[10px] font-mono uppercase tracking-widest text-[#b3fdff]/70 font-semibold">
              Platform Modules
            </div>

            {/* Tab: Overview */}
            <button
              onClick={() => {
                setActiveTab('overview')
                setIsSidebarOpen(false)
              }}
              className={`admin-nav-btn ${activeTab === 'overview' ? 'admin-nav-btn--active' : ''}`}
            >
              <div className="flex items-center gap-3">
                <LayoutDashboard className="w-4 h-4" />
                <span>Executive Overview</span>
              </div>
              <ChevronRight
                className={`w-3.5 h-3.5 transition-transform ${
                  activeTab === 'overview' ? 'rotate-90 text-[#3c4b81]' : 'text-[#b3fdff]/60'
                }`}
              />
            </button>

            {/* Tab: Inquiries CRM */}
            <button
              onClick={() => {
                setActiveTab('inquiries')
                setIsSidebarOpen(false)
              }}
              className={`admin-nav-btn ${activeTab === 'inquiries' ? 'admin-nav-btn--active' : ''}`}
            >
              <div className="flex items-center gap-3">
                <MessageSquareText className="w-4 h-4" />
                <span>Inquiries & Leads CRM</span>
              </div>
              {stats.newCount > 0 && (
                <span
                  className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded-full shadow-sm ${
                    activeTab === 'inquiries'
                      ? 'bg-[#3c4b81] text-[#b3fdff]'
                      : 'bg-[#00dfff] text-[#3c4b81]'
                  }`}
                >
                  {stats.newCount} NEW
                </span>
              )}
            </button>

            <button
              onClick={() => { setActiveTab('careers'); setIsSidebarOpen(false) }}
              className={`admin-nav-btn ${activeTab === 'careers' ? 'admin-nav-btn--active' : ''}`}
            >
              <span className="flex items-center gap-3"><BriefcaseBusiness className="w-4 h-4" /> Career openings</span>
            </button>

            {/* Tab: Telemetry Stream */}
            <button
              onClick={() => {
                setActiveTab('telemetry')
                setIsSidebarOpen(false)
              }}
              className={`admin-nav-btn ${activeTab === 'telemetry' ? 'admin-nav-btn--active' : ''}`}
            >
              <div className="flex items-center gap-3">
                <Eye className="w-4 h-4" />
                <span>Website Viewers Stream</span>
              </div>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded-md border ${
                  activeTab === 'telemetry'
                    ? 'bg-[#3c4b81]/15 text-[#3c4b81] border-[#3c4b81]/25'
                    : 'bg-[#566dab]/50 text-[#b3fdff] border-[#b3fdff]/25'
                }`}
              >
                {stats.uniqueVisitorCount}
              </span>
            </button>

            <div className="px-3 pt-5 pb-2 text-[10px] font-mono uppercase tracking-widest text-[#b3fdff]/70 font-semibold">
              Security & Administration
            </div>

            {/* Tab: Security */}
            <button
              onClick={() => {
                setActiveTab('security')
                setIsSidebarOpen(false)
              }}
              className={`admin-nav-btn ${activeTab === 'security' ? 'admin-nav-btn--active' : ''}`}
            >
              <div className="flex items-center gap-3">
                <ShieldAlert className="w-4 h-4" />
                <span>Security & IP Lockouts</span>
              </div>
              {stats.activeBlocksCount > 0 ? (
                <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-full bg-orange-500 text-white shadow-sm">
                  {stats.activeBlocksCount} BLOCKED
                </span>
              ) : (
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-md border ${
                    activeTab === 'security'
                      ? 'bg-[#3c4b81]/15 text-[#3c4b81] border-[#3c4b81]/25'
                      : 'bg-[#b3fdff]/15 text-[#b3fdff] border-[#b3fdff]/30'
                  }`}
                >
                  SAFE
                </span>
              )}
            </button>

            {/* Tab: Audit Logs */}
            <button
              onClick={() => {
                setActiveTab('audit')
                setIsSidebarOpen(false)
              }}
              className={`admin-nav-btn ${activeTab === 'audit' ? 'admin-nav-btn--active' : ''}`}
            >
              <div className="flex items-center gap-3">
                <History className="w-4 h-4" />
                <span>Audit Trail Logs</span>
              </div>
              <span
                className={`text-[10px] font-mono ${
                  activeTab === 'audit' ? 'text-[#3c4b81]' : 'text-[#b3fdff]/75'
                }`}
              >
                {auditLogs.length}
              </span>
            </button>

            {/* Tab: Admins */}
            <button
              onClick={() => {
                setActiveTab('admins')
                setIsSidebarOpen(false)
              }}
              className={`admin-nav-btn ${activeTab === 'admins' ? 'admin-nav-btn--active' : ''}`}
            >
              <div className="flex items-center gap-3">
                <Users className="w-4 h-4" />
                <span>Admin Accounts</span>
              </div>
              <span
                className={`text-[10px] font-mono ${
                  activeTab === 'admins' ? 'text-[#3c4b81]' : 'text-[#b3fdff]/75'
                }`}
              >
                {admins.length}
              </span>
            </button>
          </div>
        </div>

        {/* Footer: User Profile & Logout */}
        <div className="p-4 border-t border-white/15 bg-[#2c3863]/70">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#00dfff]/20 border border-[#b3fdff]/35 text-[#b3fdff] flex items-center justify-center font-bold text-xs shrink-0">
                {session.username.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {session.full_name || session.username}
                </div>
                <div className="text-[10px] font-mono text-[#b3fdff]/80 truncate capitalize">
                  {session.role.replace('_', ' ')}
                </div>
              </div>
            </div>
            <button
              onClick={() => handleAutoLogout('user_logout')}
              className="p-2 rounded-lg text-[#b3fdff]/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* MAIN CONTENT AREA */}
      {/* ========================================================================= */}
      <div className="flex-1 lg:pl-72 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 border-b border-[#566dab]/20 px-4 sm:px-8 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl text-[#566dab] hover:text-[#3c4b81] hover:bg-[#b3fdff]/25 transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Breadcrumb Navigation */}
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-mono uppercase tracking-wider text-[#566dab] text-[11px]">
                  Marvel Softwares
                </span>
                <span className="text-[#566dab]/40">/</span>
                <span className="font-bold text-[#3c4b81] capitalize truncate">
                  {activeTab === 'telemetry' ? 'Website Viewers Stream' : activeTab.replace('_', ' ')}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="w-2 h-2 rounded-full bg-[#00dfff]" />
                <span className="text-xs text-[#566dab] font-medium hidden sm:inline">
                  Supabase Production DB
                </span>
                <span className="text-[10px] font-mono text-[#3c4b81] bg-[#b3fdff]/45 px-1.5 py-0.2 rounded border border-[#00dfff]/40">
                  dev_*
                </span>
              </div>
            </div>
          </div>

          {/* Right Header Action Items */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Auto Logout Countdown Badge */}
            <div
              className={`hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono transition-colors ${
                idleMins < 2
                  ? 'bg-rose-50 border-rose-200 text-rose-700 animate-pulse'
                  : 'bg-[#b3fdff]/25 border-[#566dab]/20 text-[#566dab]'
              }`}
              title="Zero-persistence auto logout triggers after 15m of inactivity"
            >
              <Clock className="w-3.5 h-3.5 text-[#3c4b81]" />
              <span>
                Session: <strong className="text-[#3c4b81]">{idleMins}:{idleSecs < 10 ? `0${idleSecs}` : idleSecs}</strong>
              </span>
            </div>

            {/* Refresh DB Button */}
            <button
              onClick={() => {
                setRefreshKey((k) => k + 1)
              }}
              disabled={isLoadingData}
              className="admin-btn-outline shadow-xs disabled:opacity-50"
              title="Refresh all data from Supabase"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#566dab] ${isLoadingData ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {/* Visit Live Website Link */}
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="admin-btn-navy"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#b3fdff]" />
              <span className="hidden sm:inline">Live Site</span>
            </a>
          </div>
        </header>

        {/* Content Container */}
        <main className="p-4 sm:p-8 space-y-8 flex-1">
          {/* ========================================================================= */}
          {activeTab === 'careers' && (
            <CareerRolesPanel token={session.token} refreshKey={refreshKey} />
          )}
          {/* TAB 1: EXECUTIVE OVERVIEW */}
          {/* ========================================================================= */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* Welcome Section */}
              <div className="bg-gradient-to-br from-[#3c4b81] via-[#3c4b81] to-[#566dab] border border-[#566dab]/40 rounded-2xl p-6 sm:p-7 shadow-lg shadow-[#3c4b81]/15 flex flex-col md:flex-row md:items-center justify-between gap-5 relative overflow-hidden">
                <div
                  className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-[#00dfff]/20 blur-3xl pointer-events-none"
                  aria-hidden="true"
                />
                <div className="relative z-10">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#b3fdff]/85 mb-1.5">
                    <span className="uppercase tracking-wider text-[#00dfff] font-semibold">Executive Overview</span>
                    <span className="text-white/35">•</span>
                    <span className="text-[#b3fdff]">
                      {new Date(nowMs).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                    </span>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                    Welcome back, {session.full_name || session.username}
                  </h1>
                  <p className="text-xs text-[#b3fdff]/85 mt-1.5 max-w-2xl leading-relaxed">
                    Here is what's happening across Marvel Softwares today. All metrics and CRM inquiries are synchronized live with PostgreSQL dev_ tables.
                  </p>
                </div>

                <div className="relative z-10 flex items-center gap-2.5 shrink-0">
                  <button
                    onClick={() => setActiveTab('inquiries')}
                    className="admin-btn-cyan"
                  >
                    <MessageSquareText className="w-4 h-4" />
                    <span>View Inquiries</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('telemetry')}
                    className="admin-btn-glass"
                  >
                    <Eye className="w-4 h-4 text-[#00dfff]" />
                    <span>View Stream</span>
                  </button>
                </div>
              </div>

              {/* Top 4 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {/* Total Leads / Inquiries */}
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs hover:shadow-md transition-shadow relative overflow-hidden group">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono uppercase tracking-wider text-[#64748B] font-semibold">
                      Total Inquiries
                    </span>
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center border border-blue-100">
                      <MessageSquareText className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-3xl font-bold font-mono text-[#111827] tracking-tight">
                      {stats.totalInquiries}
                    </span>
                    {stats.newCount > 0 && (
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-orange-50 text-[#F97316] border border-orange-200">
                        +{stats.newCount} New
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 text-xs text-[#64748B] flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Conversion Rate: <strong className="text-[#111827] font-mono">{stats.conversionRate}%</strong> won</span>
                  </div>
                </div>

                {/* Unique Viewers */}
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs hover:shadow-md transition-shadow relative overflow-hidden group">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono uppercase tracking-wider text-[#64748B] font-semibold">
                      Website Viewers
                    </span>
                    <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0284C7] flex items-center justify-center border border-sky-100">
                      <Globe className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-3xl font-bold font-mono text-[#111827] tracking-tight">
                      {stats.uniqueVisitorCount}
                    </span>
                    <span className="text-xs font-mono text-[#64748B]">
                      {stats.totalPageviews} Views
                    </span>
                  </div>
                  <div className="mt-2.5 text-xs text-[#64748B] flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-sky-600" />
                    <span>First-Party Live Telemetry</span>
                  </div>
                </div>

                {/* Starred / Priority Leads */}
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs hover:shadow-md transition-shadow relative overflow-hidden group">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono uppercase tracking-wider text-[#64748B] font-semibold">
                      Starred Inquiries
                    </span>
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100">
                      <Star className="w-5 h-5 fill-amber-500/20" />
                    </div>
                  </div>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-3xl font-bold font-mono text-[#111827] tracking-tight">
                      {stats.starredCount}
                    </span>
                    <span className="text-xs font-mono text-[#64748B]">Priority Leads</span>
                  </div>
                  <div className="mt-2.5 text-xs text-[#64748B] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" />
                    <span>High Priority Follow-ups</span>
                  </div>
                </div>

                {/* Security Threat Status */}
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs hover:shadow-md transition-shadow relative overflow-hidden group">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono uppercase tracking-wider text-[#64748B] font-semibold">
                      Security Status
                    </span>
                    <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#F97316] flex items-center justify-center border border-orange-100">
                      <ShieldAlert className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-3xl font-bold font-mono text-[#111827] tracking-tight">
                      {stats.activeBlocksCount}
                    </span>
                    <span className="text-xs font-mono text-[#F97316] font-semibold">
                      {stats.activeBlocksCount === 1 ? 'Blocked IP' : 'Blocked IPs'}
                    </span>
                  </div>
                  <div className="mt-2.5 text-xs text-[#64748B] flex items-center gap-1.5">
                    {stats.activeBlocksCount > 0 ? (
                      <span className="text-[#F97316] font-semibold">Brute-Force Lockout Active</span>
                    ) : (
                      <span className="text-emerald-700 font-medium">Zero Hostile Lockouts</span>
                    )}
                  </div>
                </div>
              </div>

              {/* 7-Day Performance & Traffic Curve */}
              <div className="bg-white border border-[#566dab]/20 rounded-2xl p-6 sm:p-7 shadow-xs overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                  <div>
                    <h2 className="text-base font-bold text-[#3c4b81] tracking-tight flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#00dfff]" />
                      7-Day Activity & Lead Generation Trend
                    </h2>
                    <p className="text-xs text-[#566dab] mt-0.5">
                      Daily incoming inquiries and pageviews from Supabase dev_contact_inquiries & dev_telemetry_events
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono">
                    <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#b3fdff]/30 border border-[#00dfff]/40">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#00dfff]" />
                      <span className="text-[#3c4b81] font-semibold">Pageviews</span>
                    </div>
                    <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#3c4b81]/10 border border-[#566dab]/25">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#3c4b81]" />
                      <span className="text-[#3c4b81] font-semibold">Inquiries</span>
                    </div>
                  </div>
                </div>

                {/* Redesigned Interactive SVG Area Chart */}
                {(() => {
                  const maxVal = Math.max(
                    ...sevenDayChartData.map((d) => Math.max(d.pageviews, d.inquiries)),
                    5
                  )
                  const chartLeft = 34
                  const chartRight = 684
                  const chartTop = 18
                  const chartBottom = 188
                  const plotWidth = chartRight - chartLeft
                  const plotHeight = chartBottom - chartTop

                  const pvCoords = sevenDayChartData.map((d, i) => ({
                    x: chartLeft + (i / 6) * plotWidth,
                    y: chartBottom - (d.pageviews / maxVal) * plotHeight,
                    value: d.pageviews,
                    label: d.label,
                  }))
                  const inqCoords = sevenDayChartData.map((d, i) => ({
                    x: chartLeft + (i / 6) * plotWidth,
                    y: chartBottom - (d.inquiries / maxVal) * plotHeight,
                    value: d.inquiries,
                    label: d.label,
                  }))

                  const buildSmoothPath = (pts: { x: number; y: number }[]) => {
                    if (pts.length === 0) return ''
                    let d = `M ${pts[0].x},${pts[0].y}`
                    for (let i = 0; i < pts.length - 1; i++) {
                      const p0 = pts[i]
                      const p1 = pts[i + 1]
                      const cx = (p0.x + p1.x) / 2
                      d += ` C ${cx},${p0.y} ${cx},${p1.y} ${p1.x},${p1.y}`
                    }
                    return d
                  }

                  const pvPath = buildSmoothPath(pvCoords)
                  const pvArea = `${pvPath} L ${chartRight},${chartBottom} L ${chartLeft},${chartBottom} Z`
                  const inqPath = buildSmoothPath(inqCoords)
                  const inqArea = `${inqPath} L ${chartRight},${chartBottom} L ${chartLeft},${chartBottom} Z`
                  const activeDay = hoveredChartIndex !== null ? sevenDayChartData[hoveredChartIndex] : null

                  return (
                    <div className="w-full relative">
                      {activeDay && hoveredChartIndex !== null && (
                        <div
                          className="absolute top-1 z-10 pointer-events-none px-3 py-2 rounded-xl bg-[#3c4b81] text-white text-[11px] font-mono shadow-lg shadow-[#3c4b81]/25 border border-[#b3fdff]/30"
                          style={{
                            left: `${Math.min(Math.max((hoveredChartIndex / 6) * 100, 10), 82)}%`,
                            transform: 'translateX(-50%)',
                          }}
                        >
                          <div className="text-[#b3fdff] font-semibold mb-0.5">{activeDay.label}</div>
                          <div className="flex items-center gap-3">
                            <span className="text-[#00dfff]">Views: <strong>{activeDay.pageviews}</strong></span>
                            <span className="text-white">Leads: <strong>{activeDay.inquiries}</strong></span>
                          </div>
                        </div>
                      )}

                      <svg
                        className="admin-chart-svg"
                        viewBox="0 0 700 205"
                        preserveAspectRatio="none"
                        onMouseLeave={() => setHoveredChartIndex(null)}
                      >
                        <defs>
                          <linearGradient id="pvGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#00dfff" stopOpacity="0.32" />
                            <stop offset="100%" stopColor="#b3fdff" stopOpacity="0.02" />
                          </linearGradient>
                          <linearGradient id="inqGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#3c4b81" stopOpacity="0.24" />
                            <stop offset="100%" stopColor="#566dab" stopOpacity="0.02" />
                          </linearGradient>
                        </defs>

                        {/* Horizontal Grid lines & Y-axis ticks */}
                        {[
                          { y: chartTop, val: maxVal },
                          { y: chartTop + plotHeight / 2, val: Math.round(maxVal / 2) },
                          { y: chartBottom, val: 0 },
                        ].map((tick, idx) => (
                          <g key={idx}>
                            <line
                              x1={chartLeft}
                              y1={tick.y}
                              x2={chartRight}
                              y2={tick.y}
                              stroke="rgba(86, 109, 171, 0.16)"
                              strokeDasharray={idx === 2 ? undefined : '4 4'}
                              strokeWidth="1"
                            />
                            <text
                              x={chartLeft - 8}
                              y={tick.y + 3}
                              textAnchor="end"
                              fill="#566dab"
                              fontSize="10"
                              fontFamily="monospace"
                            >
                              {tick.val}
                            </text>
                          </g>
                        ))}

                        {/* Hover vertical guide */}
                        {hoveredChartIndex !== null && (
                          <line
                            x1={pvCoords[hoveredChartIndex].x}
                            y1={chartTop}
                            x2={pvCoords[hoveredChartIndex].x}
                            y2={chartBottom}
                            stroke="#00dfff"
                            strokeWidth="1.5"
                            strokeDasharray="3 3"
                          />
                        )}

                        <path d={pvArea} fill="url(#pvGrad)" />
                        <path d={pvPath} fill="none" stroke="#00dfff" strokeWidth="2.75" strokeLinecap="round" />

                        <path d={inqArea} fill="url(#inqGrad)" />
                        <path d={inqPath} fill="none" stroke="#3c4b81" strokeWidth="2.5" strokeLinecap="round" />

                        {sevenDayChartData.map((_, i) => {
                          const x = pvCoords[i].x
                          const isHovered = hoveredChartIndex === i
                          return (
                            <g key={i}>
                              <circle
                                cx={x}
                                cy={pvCoords[i].y}
                                r={isHovered ? 6 : 4}
                                fill="#00dfff"
                                stroke="#ffffff"
                                strokeWidth="2"
                              />
                              <circle
                                cx={x}
                                cy={inqCoords[i].y}
                                r={isHovered ? 6 : 4}
                                fill="#3c4b81"
                                stroke="#ffffff"
                                strokeWidth="2"
                              />
                              <rect
                                x={x - 35}
                                y={chartTop}
                                width={70}
                                height={plotHeight}
                                fill="transparent"
                                className="cursor-pointer"
                                onMouseEnter={() => setHoveredChartIndex(i)}
                              />
                            </g>
                          )
                        })}
                      </svg>

                      {/* Date labels neatly inside the card */}
                      <div className="grid grid-cols-7 gap-1 pt-2.5 border-t border-[#566dab]/15 text-[11px] font-mono text-[#566dab]">
                        {sevenDayChartData.map((d, idx) => (
                          <span
                            key={idx}
                            className={`text-center truncate ${
                              hoveredChartIndex === idx ? 'text-[#3c4b81] font-bold' : ''
                            }`}
                          >
                            {d.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  )
                })()}
              </div>

              {/* Bottom Row: Recent Inquiries + Device & Section Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Recent Inquiries Quick Table */}
                <div className="lg:col-span-2 bg-white border border-[#E5E7EB] rounded-2xl p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-bold text-[#172554] flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#2563EB]" />
                      Recent Inquiries
                    </h3>
                    <button
                      onClick={() => setActiveTab('inquiries')}
                      className="text-xs text-[#2563EB] hover:text-blue-800 font-semibold cursor-pointer"
                    >
                      View All Leads &rarr;
                    </button>
                  </div>

                  {inquiries.length === 0 ? (
                    <div className="text-center py-12 text-[#64748B] text-xs">
                      No customer inquiries recorded in Supabase yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E5E7EB] overflow-x-auto">
                      {inquiries.slice(0, 5).map((inq) => (
                        <div
                          key={inq.id}
                          onClick={() => {
                            handleSelectInquiry(inq)
                            setActiveTab('inquiries')
                          }}
                          className="py-3 px-2 flex items-center justify-between hover:bg-slate-50 rounded-xl cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#2563EB] border border-blue-100 flex items-center justify-center font-bold text-xs shrink-0">
                              {inq.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#111827] truncate flex items-center gap-2">
                                <span>{inq.name}</span>
                                {inq.is_starred && <Star className="w-3 h-3 text-amber-500 fill-amber-500" />}
                              </div>
                              <div className="text-[11px] text-[#64748B] truncate">
                                {inq.solution} • {inq.email}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider font-semibold border ${
                                inq.status === 'won'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : inq.status === 'new'
                                  ? 'bg-orange-50 text-orange-700 border-orange-200'
                                  : inq.status === 'in_discussion'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : inq.status === 'contacted'
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {inq.status.replace('_', ' ')}
                            </span>
                            <span className="text-[11px] font-mono text-[#64748B] hidden sm:inline">
                              {new Date(inq.submittedAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Device & Section Engagement Breakdown */}
                <div className="bg-white border border-[#566dab]/20 rounded-2xl p-6 shadow-xs space-y-6">
                  {/* Device breakdown with Donut Ring */}
                  <div>
                    <h3 className="text-sm font-bold text-[#3c4b81] mb-4 flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-[#00dfff]" />
                      Audience Device Split
                    </h3>

                    {(() => {
                      const desk = stats.deviceBreakdown.desktop
                      const mob = stats.deviceBreakdown.mobile
                      const tab = stats.deviceBreakdown.tablet
                      const total = Math.max(desk + mob + tab, 1)
                      const r = 42
                      const circ = 2 * Math.PI * r
                      const deskLen = (desk / total) * circ
                      const mobLen = (mob / total) * circ
                      const tabLen = (tab / total) * circ

                      return (
                        <div className="flex items-center gap-5">
                          <div className="relative shrink-0">
                            <svg className="admin-donut-svg -rotate-90" viewBox="0 0 112 112">
                              <circle cx="56" cy="56" r={r} fill="none" stroke="rgba(86, 109, 171, 0.14)" strokeWidth="14" />
                              <circle
                                cx="56"
                                cy="56"
                                r={r}
                                fill="none"
                                stroke="#3c4b81"
                                strokeWidth="14"
                                strokeDasharray={`${deskLen} ${circ}`}
                                strokeDashoffset="0"
                              />
                              <circle
                                cx="56"
                                cy="56"
                                r={r}
                                fill="none"
                                stroke="#00dfff"
                                strokeWidth="14"
                                strokeDasharray={`${mobLen} ${circ}`}
                                strokeDashoffset={-deskLen}
                              />
                              <circle
                                cx="56"
                                cy="56"
                                r={r}
                                fill="none"
                                stroke="#566dab"
                                strokeWidth="14"
                                strokeDasharray={`${tabLen} ${circ}`}
                                strokeDashoffset={-(deskLen + mobLen)}
                              />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                              <span className="text-sm font-bold font-mono text-[#3c4b81]">{desk}%</span>
                              <span className="text-[9px] font-mono uppercase text-[#566dab]">Desktop</span>
                            </div>
                          </div>

                          <div className="flex-1 min-w-0 space-y-2.5">
                            <div>
                              <div className="flex justify-between text-xs text-[#3c4b81] mb-1 font-medium">
                                <span className="flex items-center gap-1.5">
                                  <Monitor className="w-3.5 h-3.5 text-[#3c4b81]" /> Desktop
                                </span>
                                <span className="font-mono font-bold">{desk}%</span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[#b3fdff]/35 overflow-hidden">
                                <div className="h-full bg-[#3c4b81] rounded-full" style={{ width: `${desk}%` }} />
                              </div>
                            </div>

                            <div>
                              <div className="flex justify-between text-xs text-[#3c4b81] mb-1 font-medium">
                                <span className="flex items-center gap-1.5">
                                  <Smartphone className="w-3.5 h-3.5 text-[#00dfff]" /> Mobile
                                </span>
                                <span className="font-mono font-bold">{mob}%</span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[#b3fdff]/35 overflow-hidden">
                                <div className="h-full bg-[#00dfff] rounded-full" style={{ width: `${mob}%` }} />
                              </div>
                            </div>

                            <div>
                              <div className="flex justify-between text-xs text-[#3c4b81] mb-1 font-medium">
                                <span className="flex items-center gap-1.5">
                                  <Tablet className="w-3.5 h-3.5 text-[#566dab]" /> Tablet
                                </span>
                                <span className="font-mono font-bold">{tab}%</span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[#b3fdff]/35 overflow-hidden">
                                <div className="h-full bg-[#566dab] rounded-full" style={{ width: `${tab}%` }} />
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    })()}
                  </div>

                  {/* Top Sections with visual bar */}
                  <div className="pt-4 border-t border-[#566dab]/15">
                    <h3 className="text-sm font-bold text-[#3c4b81] mb-3 flex items-center gap-2">
                      <Compass className="w-4 h-4 text-[#00dfff]" />
                      Top Engaged Sections
                    </h3>
                    {stats.topSections.length === 0 ? (
                      <div className="text-xs text-[#566dab] py-2">Waiting for first telemetry events...</div>
                    ) : (
                      <div className="space-y-3">
                        {(() => {
                          const maxViews = Math.max(...stats.topSections.map((s) => s.views), 1)
                          return stats.topSections.map((sec) => (
                            <div key={sec.id} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-[#3c4b81] font-medium truncate max-w-[160px]">{sec.name}</span>
                                <div className="flex items-center gap-2.5 font-mono text-[11px]">
                                  <span className="text-[#3c4b81] font-bold">{sec.views} views</span>
                                  <span className="text-[#566dab]">{sec.avgDwell}s</span>
                                </div>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[#b3fdff]/35 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#3c4b81] to-[#00dfff]"
                                  style={{ width: `${Math.round((sec.views / maxViews) * 100)}%` }}
                                />
                              </div>
                            </div>
                          ))
                        })()}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 2: INQUIRIES & LEADS CRM */}
          {/* ========================================================================= */}
          {activeTab === 'inquiries' && (
            <div className="space-y-6">
              {/* Header Action Bar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h1 className="text-lg font-bold text-[#172554] tracking-tight">Project Inquiries & Leads CRM</h1>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Live customer requests synced with Supabase table <code className="text-[#2563EB] font-mono font-semibold">dev_contact_inquiries</code>
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    onClick={handleExportCSV}
                    disabled={filteredInquiries.length === 0}
                    className="admin-btn-outline shadow-xs disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5 text-[#566dab]" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              {/* Search & Filters */}
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 shadow-xs flex flex-col md:flex-row items-center gap-3">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search client by name, email, phone, city, or requirements..."
                    className="w-full pl-9 pr-8 py-2 bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl text-xs text-[#111827] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100 transition-colors"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Status filter pills */}
                <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
                  {(['all', 'new', 'contacted', 'in_discussion', 'won', 'starred'] as const).map((s) => (
                    <button
                      key={s}
                      onClick={() => setStatusFilter(s)}
                      className={`admin-filter-pill ${statusFilter === s ? 'admin-filter-pill--active' : ''}`}
                    >
                      {s === 'starred' ? '⭐ Starred' : s.replace('_', ' ').toUpperCase()}
                    </button>
                  ))}
                </div>

                {/* Solution filter dropdown */}
                <div className="w-full md:w-52">
                  <select
                    value={solutionFilter}
                    onChange={(e) => setSolutionFilter(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#566dab]/25 rounded-xl text-xs text-[#3c4b81] font-medium focus:outline-none transition-colors"
                  >
                    <option value="all">All Solutions</option>
                    <option value="Website">Website</option>
                    <option value="Web Application">Web Application</option>
                    <option value="Mobile Application">Mobile Application</option>
                    <option value="E-commerce">E-commerce</option>
                    <option value="ERP or Business Software">ERP or Business Software</option>
                    <option value="Custom Software">Custom Software</option>
                    <option value="AI or Automation">AI or Automation</option>
                    <option value="LMS">LMS</option>
                    <option value="Digital Marketing & SEO">Digital Marketing & SEO</option>
                    <option value="API or Integration">API or Integration</option>
                    <option value="Cloud or DevOps">Cloud or DevOps</option>
                    <option value="Other">Other Solutions</option>
                  </select>
                </div>
              </div>

              {/* Inquiries Table */}
              <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[#64748B] font-mono uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3.5 px-4 w-12 text-center">⭐</th>
                        <th className="py-3.5 px-4">Client / Prospect</th>
                        <th className="py-3.5 px-4">Requested Solution</th>
                        <th className="py-3.5 px-4">Requirements Preview</th>
                        <th className="py-3.5 px-4">Submitted</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {filteredInquiries.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-12 text-center text-[#64748B]">
                            No inquiries match the current search or filters.
                          </td>
                        </tr>
                      ) : (
                        filteredInquiries.map((inq) => (
                          <tr
                            key={inq.id}
                            className="hover:bg-slate-50 transition-colors group cursor-pointer"
                            onClick={() => handleSelectInquiry(inq)}
                          >
                            {/* Star Toggle */}
                            <td
                              className="py-3.5 px-4 text-center"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleToggleStar(inq.id)
                              }}
                            >
                              <button className="text-slate-300 hover:text-amber-500 transition-colors cursor-pointer">
                                <Star
                                  className={`w-4 h-4 ${
                                    inq.is_starred ? 'text-amber-500 fill-amber-500' : ''
                                  }`}
                                />
                              </button>
                            </td>

                            {/* Client / Prospect */}
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#2563EB] border border-blue-100 flex items-center justify-center font-bold text-xs shrink-0">
                                  {inq.name.slice(0, 2).toUpperCase()}
                                </div>
                                <div>
                                  <div className="font-semibold text-[#111827]">{inq.name}</div>
                                  <div className="text-[11px] font-mono text-[#64748B]">{inq.email}</div>
                                  {inq.phone && (
                                    <div className="text-[10px] font-mono text-[#64748B]">{inq.phone}</div>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* Requested Solution */}
                            <td className="py-3.5 px-4">
                              <span className="inline-block px-2.5 py-1 rounded-lg text-[11px] font-medium bg-blue-50 text-[#2563EB] border border-blue-100">
                                {inq.solution}
                              </span>
                              {inq.city && (
                                <div className="text-[10px] text-[#64748B] mt-0.5">{inq.city}</div>
                              )}
                            </td>

                            {/* Requirements Preview */}
                            <td className="py-3.5 px-4 max-w-xs truncate text-[#334155]">
                              {inq.requirements}
                            </td>

                            {/* Submitted Date */}
                            <td className="py-3.5 px-4 font-mono text-[11px] text-[#64748B] whitespace-nowrap">
                              {new Date(inq.submittedAt).toLocaleDateString()}
                              <span className="block text-[10px] text-[#94A3B8]">
                                {new Date(inq.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </td>

                            {/* CRM Status Dropdown */}
                            <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
                              <select
                                value={inq.status}
                                onChange={(e) => handleStatusChange(inq.id, e.target.value as AdminInquiry['status'])}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold uppercase tracking-wider border focus:outline-none cursor-pointer ${
                                  inq.status === 'won'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : inq.status === 'new'
                                    ? 'bg-orange-50 text-orange-700 border-orange-200'
                                    : inq.status === 'in_discussion'
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : inq.status === 'contacted'
                                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                                    : inq.status === 'proposal_sent'
                                    ? 'bg-purple-50 text-purple-700 border-purple-200'
                                    : inq.status === 'lost'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-slate-100 text-slate-700 border-slate-200'
                                }`}
                              >
                                <option value="new">New</option>
                                <option value="contacted">Contacted</option>
                                <option value="in_discussion">In Discussion</option>
                                <option value="proposal_sent">Proposal Sent</option>
                                <option value="won">Won (Closed)</option>
                                <option value="lost">Lost</option>
                                <option value="spam">Spam</option>
                              </select>
                            </td>

                            {/* Actions */}
                            <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleSelectInquiry(inq)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563EB] hover:bg-blue-50 transition-colors cursor-pointer"
                                  title="View full details"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteInquiry(inq.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                  title="Delete inquiry"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Inquiry Detail Slide-Over / Modal */}
              {selectedInquiry && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                  <div className="bg-white border border-[#E5E7EB] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 space-y-6 shadow-2xl text-[#111827]">
                    {/* Header */}
                    <div className="flex items-start justify-between border-b border-[#E5E7EB] pb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-100 text-[#2563EB] flex items-center justify-center font-bold text-sm">
                          {selectedInquiry.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <h2 className="text-base font-bold text-[#172554] flex items-center gap-2">
                            <span>{selectedInquiry.name}</span>
                            {selectedInquiry.is_starred && <Star className="w-4 h-4 text-amber-500 fill-amber-500" />}
                          </h2>
                          <div className="text-xs text-[#64748B]">{selectedInquiry.email}</div>
                        </div>
                      </div>
                      <button
                        onClick={() => setSelectedInquiry(null)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Metadata Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="bg-[#F8FAFC] p-3 rounded-xl border border-[#E5E7EB]">
                        <span className="text-[10px] font-mono uppercase text-[#64748B] block font-semibold">Phone</span>
                        <a href={`tel:${selectedInquiry.phone}`} className="text-[#2563EB] font-bold font-mono mt-0.5 block truncate hover:underline">
                          {selectedInquiry.phone || '—'}
                        </a>
                      </div>

                      <div className="bg-[#F8FAFC] p-3 rounded-xl border border-[#E5E7EB]">
                        <span className="text-[10px] font-mono uppercase text-[#64748B] block font-semibold">City / Address</span>
                        <span className="text-[#111827] mt-0.5 block truncate font-medium">
                          {selectedInquiry.address || selectedInquiry.city || '—'}
                        </span>
                      </div>

                      <div className="bg-[#F8FAFC] p-3 rounded-xl border border-[#E5E7EB]">
                        <span className="text-[10px] font-mono uppercase text-[#64748B] block font-semibold">Submitted At</span>
                        <span className="text-[#111827] font-mono mt-0.5 block">
                          {new Date(selectedInquiry.submittedAt).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Solution Tag */}
                    <div className="bg-[#F8FAFC] p-4 rounded-xl border border-[#E5E7EB]">
                      <span className="text-[10px] font-mono uppercase text-[#64748B] block mb-1 font-semibold">
                        Requested Solution & Domain
                      </span>
                      <span className="inline-block px-3 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-[#2563EB] border border-blue-200">
                        {selectedInquiry.solution}
                      </span>
                    </div>

                    {/* Project Requirements Full Text */}
                    <div className="bg-[#F8FAFC] p-4 rounded-xl border border-[#E5E7EB] space-y-2">
                      <span className="text-[10px] font-mono uppercase text-[#64748B] block font-semibold">
                        Full Project Requirements & Message
                      </span>
                      <p className="text-xs text-[#334155] whitespace-pre-wrap leading-relaxed">
                        {selectedInquiry.requirements}
                      </p>
                    </div>

                    {/* Attribution & Viewer Linkage */}
                    {(selectedInquiry.visitor_id || selectedInquiry.session_id) && (
                      <div className="bg-[#F8FAFC] p-4 rounded-xl border border-[#E5E7EB] space-y-2 text-xs font-mono">
                        <span className="text-[10px] text-[#2563EB] uppercase tracking-wider block font-semibold">
                          First-Party Visitor Attribution Link
                        </span>
                        {selectedInquiry.visitor_id && (
                          <div className="text-[#64748B] truncate">
                            Visitor UUID: <span className="text-[#111827] font-semibold">{selectedInquiry.visitor_id}</span>
                          </div>
                        )}
                        {selectedInquiry.session_id && (
                          <div className="text-[#64748B] truncate">
                            Session UUID: <span className="text-[#111827] font-semibold">{selectedInquiry.session_id}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Admin Consultation Notes Editor */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-[#172554] flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
                          Internal Admin Consultation Notes
                        </label>
                        {saveNotesSuccess && (
                          <span className="text-[11px] font-mono text-emerald-700 flex items-center gap-1 font-semibold">
                            <Check className="w-3.5 h-3.5 text-emerald-600" /> Saved to Supabase
                          </span>
                        )}
                      </div>
                      <textarea
                        value={inquiryNotesInput}
                        onChange={(e) => setInquiryNotesInput(e.target.value)}
                        placeholder="Add internal notes about client meeting, pricing quotes, or tech stack requirements..."
                        rows={3}
                        className="w-full p-3 bg-white border border-[#E5E7EB] rounded-xl text-xs text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                      />
                      <div className="flex justify-end">
                        <button
                          onClick={handleSaveNotes}
                          disabled={isSavingNotes}
                          className="px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{isSavingNotes ? 'Saving...' : 'Save Notes'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Modal Footer */}
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-[#E5E7EB]">
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <span className="text-xs text-[#64748B] font-medium">Status:</span>
                        <select
                          value={selectedInquiry.status}
                          onChange={(e) => handleStatusChange(selectedInquiry.id, e.target.value as AdminInquiry['status'])}
                          className="px-2.5 py-1 bg-white border border-[#E5E7EB] rounded-lg text-xs font-semibold text-[#111827] focus:border-[#2563EB]"
                        >
                          <option value="new">New</option>
                          <option value="contacted">Contacted</option>
                          <option value="in_discussion">In Discussion</option>
                          <option value="proposal_sent">Proposal Sent</option>
                          <option value="won">Won (Closed)</option>
                          <option value="lost">Lost</option>
                          <option value="spam">Spam</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                        <button
                          onClick={() => handleToggleStar(selectedInquiry.id)}
                          className="px-3.5 py-1.5 rounded-xl bg-white border border-[#E5E7EB] hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                        >
                          {selectedInquiry.is_starred ? 'Unstar Lead' : 'Star Lead'}
                        </button>
                        <button
                          onClick={() => setSelectedInquiry(null)}
                          className="px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
                        >
                          Close
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 3: WEBSITE VIEWERS DATA COLLECTION STREAM */}
          {/* ========================================================================= */}
          {activeTab === 'telemetry' && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-lg font-bold text-[#172554] tracking-tight flex items-center gap-2">
                    <Eye className="w-5 h-5 text-[#2563EB]" />
                    Website Viewers & Telemetry Stream
                  </h1>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Real-time audience data collection populated in Supabase tables <code className="text-[#2563EB] font-mono font-semibold">dev_visitors</code>, <code className="text-[#2563EB] font-mono font-semibold">dev_sessions</code> & <code className="text-[#2563EB] font-mono font-semibold">dev_telemetry_events</code>
                  </p>
                </div>

                {/* Sub-tab switcher */}
                <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#566dab]/20 self-start sm:self-auto shadow-xs">
                  <button
                    onClick={() => setTelemetrySubTab('visitors')}
                    className={`admin-tab-pill ${telemetrySubTab === 'visitors' ? 'admin-tab-pill--active' : ''}`}
                  >
                    Unique Visitors ({stats.uniqueVisitorCount})
                  </button>
                  <button
                    onClick={() => setTelemetrySubTab('events')}
                    className={`admin-tab-pill ${telemetrySubTab === 'events' ? 'admin-tab-pill--active' : ''}`}
                  >
                    Raw Events ({dbTotals.totalEvents ?? telemetry.length})
                  </button>
                </div>
              </div>

              {/* Sub-tab 1: Unique Visitors Table (dev_visitors) */}
              {telemetrySubTab === 'visitors' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                    {[
                      { title: 'Top Countries', icon: Globe, values: visitorInsights.countries },
                      { title: 'Top Cities', icon: MapPin, values: visitorInsights.cities },
                      { title: 'Browsers', icon: Monitor, values: visitorInsights.browsers },
                      { title: 'Languages', icon: Languages, values: visitorInsights.languages },
                    ].map(({ title, icon: Icon, values }) => {
                      const maxCount = values.length > 0 ? Math.max(...values.map(([, c]) => c), 1) : 1
                      return (
                        <div key={title} className="bg-white border border-[#566dab]/20 rounded-2xl p-4 shadow-xs">
                          <div className="flex items-center gap-2 text-xs font-bold text-[#3c4b81]">
                            <Icon className="w-4 h-4 text-[#00dfff]" />
                            {title}
                          </div>
                          <div className="mt-3 space-y-2.5">
                            {values.length === 0 ? (
                              <p className="text-[11px] text-[#566dab]">Location data will appear after backend GeoIP is enabled.</p>
                            ) : (
                              values.map(([label, count]) => (
                                <div key={label} className="space-y-1">
                                  <div className="flex items-center justify-between gap-3 text-[11px]">
                                    <span className="truncate text-[#3c4b81] font-medium" title={label}>{label}</span>
                                    <span className="font-mono font-bold text-[#3c4b81]">{count}</span>
                                  </div>
                                  <div className="w-full h-1.5 rounded-full bg-[#b3fdff]/35 overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-gradient-to-r from-[#3c4b81] to-[#00dfff]"
                                      style={{ width: `${Math.round((count / maxCount) * 100)}%` }}
                                    />
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {/* 7-Day Traffic Bar Chart on Telemetry Tab */}
                  <div className="bg-white border border-[#566dab]/20 rounded-2xl p-5 shadow-xs overflow-hidden">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                      <div>
                        <h3 className="text-sm font-bold text-[#3c4b81] flex items-center gap-2">
                          <TrendingUp className="w-4 h-4 text-[#00dfff]" />
                          7-Day Pageviews & Lead Activity
                        </h3>
                        <p className="text-[11px] text-[#566dab] mt-0.5">
                          Daily distribution from dev_telemetry_events & dev_contact_inquiries
                        </p>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] font-mono">
                        <span className="inline-flex items-center gap-1.5 text-[#3c4b81] font-semibold">
                          <span className="w-2.5 h-2.5 rounded-xs bg-[#00dfff]" /> Pageviews
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[#3c4b81] font-semibold">
                          <span className="w-2.5 h-2.5 rounded-xs bg-[#3c4b81]" /> Inquiries
                        </span>
                      </div>
                    </div>
                    {(() => {
                      const maxBar = Math.max(...sevenDayChartData.map((d) => Math.max(d.pageviews, d.inquiries)), 5)
                      return (
                        <div>
                          <svg className="admin-chart-svg" viewBox="0 0 700 200" preserveAspectRatio="none">
                            {[0, 0.5, 1].map((ratio, idx) => {
                              const y = 180 - ratio * 155
                              return (
                                <line
                                  key={idx}
                                  x1="28"
                                  y1={y}
                                  x2="688"
                                  y2={y}
                                  stroke="rgba(86, 109, 171, 0.16)"
                                  strokeDasharray={idx === 0 ? undefined : '4 4'}
                                />
                              )
                            })}
                            {sevenDayChartData.map((d, i) => {
                              const groupX = 56 + i * 94
                              const pvH = Math.max((d.pageviews / maxBar) * 155, d.pageviews > 0 ? 4 : 0)
                              const inqH = Math.max((d.inquiries / maxBar) * 155, d.inquiries > 0 ? 4 : 0)
                              return (
                                <g key={d.dateStr}>
                                  <rect x={groupX} y={180 - pvH} width="22" height={pvH} rx="5" fill="#00dfff" />
                                  <rect x={groupX + 26} y={180 - inqH} width="22" height={inqH} rx="5" fill="#3c4b81" />
                                </g>
                              )
                            })}
                          </svg>
                          <div className="grid grid-cols-7 gap-1 pt-2 border-t border-[#566dab]/15 text-[11px] font-mono text-[#566dab]">
                            {sevenDayChartData.map((d) => (
                              <span key={d.dateStr} className="text-center truncate">
                                {d.label}
                              </span>
                            ))}
                          </div>
                        </div>
                      )
                    })()}
                  </div>

                  <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden shadow-xs">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[#64748B] font-mono uppercase tracking-wider text-[11px]">
                          <tr>
                            <th className="py-3.5 px-4">Visitor Profile (UUID)</th>
                            <th className="py-3.5 px-4">IP & Location</th>
                            <th className="py-3.5 px-4">Device & OS</th>
                            <th className="py-3.5 px-4">Browser & Screen</th>
                            <th className="py-3.5 px-4">Language & Referrer</th>
                            <th className="py-3.5 px-4">First Seen</th>
                            <th className="py-3.5 px-4">Last Active</th>
                            <th className="py-3.5 px-4">Converted Lead</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB]">
                          {visitors.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-12 text-center text-[#64748B]">
                                No visitor records in dev_visitors table yet.
                              </td>
                            </tr>
                          ) : (
                            visitors.map((v) => (
                              <tr key={v.visitor_id} className="hover:bg-slate-50 transition-colors">
                                <td className="py-3.5 px-4 font-mono">
                                  <div className="flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-full bg-[#0284C7]" />
                                    <span className="text-[#111827] font-semibold truncate max-w-[140px] sm:max-w-[200px]" title={v.visitor_id}>
                                      {v.visitor_id}
                                    </span>
                                  </div>
                                </td>

                                <td className="py-3.5 px-4 text-[#334155]">
                                  <div className="font-mono font-semibold">{v.ip_address || 'Unavailable'}</div>
                                  <div className="text-[10px] text-[#64748B] mt-0.5">
                                    {[v.city, v.region, v.country].filter(Boolean).join(', ') || 'GeoIP unavailable'}
                                  </div>
                                  {(v.latitude !== undefined && v.longitude !== undefined) && (
                                    <div className="text-[10px] font-mono text-[#94A3B8]">
                                      {v.latitude}, {v.longitude}
                                    </div>
                                  )}
                                </td>

                                <td className="py-3.5 px-4">
                                  <div className="flex items-center gap-1.5 text-slate-700 font-medium capitalize">
                                    {v.device_type === 'mobile' ? (
                                      <Smartphone className="w-3.5 h-3.5 text-sky-600" />
                                    ) : v.device_type === 'tablet' ? (
                                      <Tablet className="w-3.5 h-3.5 text-amber-600" />
                                    ) : (
                                      <Monitor className="w-3.5 h-3.5 text-[#2563EB]" />
                                    )}
                                    <span>{v.device_type || 'desktop'}</span>
                                  </div>
                                  <span className="text-[10px] text-[#64748B] block mt-0.5">{v.os || 'Unknown OS'}</span>
                                </td>

                                <td className="py-3.5 px-4 text-[#334155]">
                                  <div className="font-medium">{v.browser || '—'}</div>
                                  <div className="text-[10px] font-mono text-[#64748B]">{v.screen_resolution || '—'}</div>
                                </td>

                                <td className="py-3.5 px-4 text-[#334155]">
                                  <div className="font-medium">{v.language || '—'}</div>
                                  <div className="text-[10px] text-[#64748B] max-w-[180px] truncate" title={v.referrer || ''}>
                                    {v.referrer || 'Direct visit'}
                                  </div>
                                </td>

                                <td className="py-3.5 px-4 font-mono text-[11px] text-[#64748B] whitespace-nowrap">
                                  {new Date(v.first_seen).toLocaleDateString()}
                                  <span className="block text-[10px] text-[#94A3B8]">
                                    {new Date(v.first_seen).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </td>

                                <td className="py-3.5 px-4 font-mono text-[11px] text-[#64748B] whitespace-nowrap">
                                  {new Date(v.last_seen).toLocaleDateString()}
                                  <span className="block text-[10px] text-[#94A3B8]">
                                    {new Date(v.last_seen).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </td>

                                <td className="py-3.5 px-4">
                                  {v.converted_at ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      <Check className="w-3 h-3" /> Converted
                                    </span>
                                  ) : (
                                    <span className="text-[11px] text-[#94A3B8] font-mono">Exploring</span>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* Sub-tab 2: Raw Telemetry Events Table (dev_telemetry_events) */}
              {telemetrySubTab === 'events' && (
                <div className="space-y-4">
                  {/* Event Filter */}
                  <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 shadow-xs flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <Filter className="w-4 h-4 text-[#64748B]" />
                      <span className="text-xs font-bold text-[#172554]">Filter Event Type:</span>
                    </div>
                    <select
                      value={telemetryFilter}
                      onChange={(e) => setTelemetryFilter(e.target.value)}
                      className="px-3 py-1.5 bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl text-xs text-[#111827] focus:outline-none focus:border-[#2563EB]"
                    >
                      <option value="all">All Events ({telemetry.length})</option>
                      <option value="page_view">page_view</option>
                      <option value="section_dwell">section_dwell</option>
                      <option value="cta_click">cta_click</option>
                      <option value="form_submit">form_submit</option>
                    </select>
                  </div>

                  <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden shadow-xs">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[#64748B] font-mono uppercase tracking-wider text-[11px]">
                          <tr>
                            <th className="py-3.5 px-4">Event Name</th>
                            <th className="py-3.5 px-4">Page Path</th>
                            <th className="py-3.5 px-4">Section / Target</th>
                            <th className="py-3.5 px-4">Dwell Time</th>
                            <th className="py-3.5 px-4">Timestamp</th>
                            <th className="py-3.5 px-4 text-right">Payload</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB]">
                          {filteredTelemetry.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-12 text-center text-[#64748B]">
                                No telemetry events match the selected filter.
                              </td>
                            </tr>
                          ) : (
                            filteredTelemetry.slice(0, 100).map((t) => (
                              <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                                <td className="py-3.5 px-4">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border ${
                                      t.event_name === 'form_submit'
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : t.event_name === 'page_view'
                                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                                        : t.event_name === 'section_dwell'
                                        ? 'bg-purple-50 text-purple-700 border-purple-200'
                                        : 'bg-slate-100 text-slate-700 border-slate-200'
                                    }`}
                                  >
                                    {t.event_name}
                                  </span>
                                </td>

                                <td className="py-3.5 px-4 font-mono text-[#111827] font-medium">
                                  {t.page_path}
                                </td>

                                <td className="py-3.5 px-4 text-slate-700">
                                  <div className="font-medium text-[#111827]">{t.section_name || t.section_id || '—'}</div>
                                  {t.element_label && (
                                    <div className="text-[10px] text-[#64748B]">{t.element_label}</div>
                                  )}
                                </td>

                                <td className="py-3.5 px-4 font-mono text-[#111827]">
                                  {t.dwell_time_seconds ? `${t.dwell_time_seconds}s` : '—'}
                                </td>

                                <td className="py-3.5 px-4 font-mono text-[11px] text-[#64748B] whitespace-nowrap">
                                  {new Date(t.created_at).toLocaleDateString()}
                                  <span className="block text-[10px] text-[#94A3B8]">
                                    {new Date(t.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </td>

                                <td className="py-3.5 px-4 text-right">
                                  {t.client_meta ? (
                                    <button
                                      onClick={() => setSelectedEventPayload(t)}
                                      className="text-xs font-mono text-[#2563EB] hover:underline cursor-pointer"
                                    >
                                      Inspect Client Meta
                                    </button>
                                  ) : (
                                    <span className="text-[#94A3B8]">—</span>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* JSON Payload Inspector Modal */}
              {selectedEventPayload && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                  <div className="bg-white border border-[#E5E7EB] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-[#111827]">
                    <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                      <h3 className="text-sm font-bold text-[#172554] font-mono">
                        Event Metadata ({selectedEventPayload.event_name})
                      </h3>
                      <button
                        onClick={() => setSelectedEventPayload(null)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E5E7EB] font-mono text-xs overflow-x-auto max-h-80 leading-relaxed text-[#334155]">
                      <pre>{JSON.stringify(selectedEventPayload.client_meta, null, 2)}</pre>
                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        onClick={() => setSelectedEventPayload(null)}
                        className="px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 4: SECURITY & IP LOCKOUTS */}
          {/* ========================================================================= */}
          {activeTab === 'security' && (
            <div className="space-y-8">
              {/* Top Banner */}
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-orange-50 text-[#F97316] border border-orange-100 flex items-center justify-center shrink-0">
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <div>
                    <h1 className="text-base font-bold text-[#172554] tracking-tight">
                      Security Gateway & IP Lockout Registry
                    </h1>
                    <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed max-w-3xl">
                      Zero persistent session policy with brute-force IP rate limiting: 3 failed password attempts blocks client IP for 15 minutes (Tier 1), escalating to 30 minutes (Tier 2+).
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setShowManualBlockModal(true)}
                    className="px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 flex items-center gap-2 text-xs font-semibold transition-all cursor-pointer"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    <span>Manual IP Block</span>
                  </button>
                </div>
              </div>

              {/* IP Lockout Table (dev_admin_ip_blocks) */}
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-[#172554] flex items-center gap-2">
                      <Lock className="w-4 h-4 text-[#F97316]" />
                      IP Block & Lockout Registry (dev_admin_ip_blocks)
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      IP addresses currently restricted or tracked for failed administrative authorization
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[#64748B] font-mono uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3.5 px-4">Client IP Address</th>
                        <th className="py-3.5 px-4">Failed Attempts</th>
                        <th className="py-3.5 px-4">Lockout Status</th>
                        <th className="py-3.5 px-4">Lockout Tier</th>
                        <th className="py-3.5 px-4">Last Attempted</th>
                        <th className="py-3.5 px-4 text-right">Admin Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {ipBlocks.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-[#64748B]">
                            No failed attempts or IP lockouts registered. System operating normally.
                          </td>
                        </tr>
                      ) : (
                        ipBlocks.map((blk) => {
                          const isBlockedNow = blk.is_blocked && blk.blocked_until > nowMs
                          const remainingMin = isBlockedNow ? Math.ceil((blk.blocked_until - nowMs) / (60 * 1000)) : 0

                          return (
                            <tr key={blk.id} className="hover:bg-slate-50 transition-colors">
                              <td className="py-3.5 px-4 font-mono font-bold text-[#111827]">
                                {blk.ip_address}
                              </td>

                              <td className="py-3.5 px-4 font-mono text-slate-700">
                                {blk.failed_attempts} strikes
                              </td>

                              <td className="py-3.5 px-4">
                                {isBlockedNow ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold bg-orange-50 text-[#F97316] border border-orange-200">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] animate-ping" />
                                    Blocked ({remainingMin}m left)
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    <Check className="w-3 h-3" /> Clean
                                  </span>
                                )}
                              </td>

                              <td className="py-3.5 px-4 font-mono text-[#64748B]">
                                Tier {blk.block_tier} ({blk.block_tier === 1 ? '15m' : '30m'})
                              </td>

                              <td className="py-3.5 px-4 font-mono text-[11px] text-[#64748B]">
                                {blk.last_attempt_at ? new Date(blk.last_attempt_at).toLocaleString() : '—'}
                              </td>

                              <td className="py-3.5 px-4 text-right">
                                {isBlockedNow && (
                                  <button
                                    onClick={() => handleClearIpBlock(blk.ip_address)}
                                    className="px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 text-xs font-semibold cursor-pointer"
                                  >
                                    Unblock IP
                                  </button>
                                )}
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Active Admin Sessions Table (dev_admin_sessions) */}
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 shadow-xs space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-[#172554] flex items-center gap-2">
                    <Laptop className="w-4 h-4 text-[#2563EB]" />
                    Active Admin Sessions (dev_admin_sessions)
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Currently authorized tokens in PostgreSQL database with auto-revocation on logout
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[#64748B] font-mono uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3.5 px-4">Admin User</th>
                        <th className="py-3.5 px-4">IP Address</th>
                        <th className="py-3.5 px-4">Device / User Agent</th>
                        <th className="py-3.5 px-4">Logged In</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {sessionsList.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-[#64748B]">
                            No active administrative sessions registered.
                          </td>
                        </tr>
                      ) : (
                        sessionsList.map((s) => {
                          const isExpired = new Date(s.expires_at).getTime() <= nowMs
                          const isActive = !s.is_revoked && !isExpired

                          return (
                            <tr key={s.session_id} className="hover:bg-slate-50 transition-colors">
                              <td className="py-3.5 px-4 font-semibold text-[#111827]">
                                <div className="flex items-center gap-2">
                                  <div className="w-6 h-6 rounded-md bg-blue-100 text-[#2563EB] flex items-center justify-center font-bold text-[10px]">
                                    {s.username.slice(0, 2).toUpperCase()}
                                  </div>
                                  <span>{s.username}</span>
                                </div>
                              </td>

                              <td className="py-3.5 px-4 font-mono text-[#2563EB] font-bold">
                                {s.ip_address}
                              </td>

                              <td className="py-3.5 px-4 max-w-xs truncate text-[#64748B]" title={s.user_agent}>
                                {s.user_agent}
                              </td>

                              <td className="py-3.5 px-4 font-mono text-[11px] text-[#64748B]">
                                {new Date(s.created_at).toLocaleString()}
                              </td>

                              <td className="py-3.5 px-4">
                                {isActive ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    Active
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                    {s.revoked_reason || 'Expired'}
                                  </span>
                                )}
                              </td>

                              <td className="py-3.5 px-4 text-right">
                                {isActive && (
                                  <button
                                    onClick={() => handleRevokeSession(s.session_id)}
                                    className="px-3 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-xs font-semibold cursor-pointer"
                                  >
                                    Revoke
                                  </button>
                                )}
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Manual IP Ban Modal */}
              {showManualBlockModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                  <div className="bg-white border border-[#E5E7EB] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-[#111827]">
                    <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                      <h3 className="text-sm font-bold text-[#172554] flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 text-[#F97316]" />
                        Manual IP Lockout Enforcement
                      </h3>
                      <button
                        onClick={() => setShowManualBlockModal(false)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <form onSubmit={handleManualBlockIp} className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#172554] mb-1">
                          IP Address to Lockout
                        </label>
                        <input
                          type="text"
                          required
                          value={manualBlockIpInput}
                          onChange={(e) => setManualBlockIpInput(e.target.value)}
                          placeholder="e.g. 192.168.1.100"
                          className="w-full px-3.5 py-2 bg-white border border-[#E5E7EB] rounded-xl text-xs font-mono text-[#111827] focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#172554] mb-1">
                          Reason / Threat Vector
                        </label>
                        <input
                          type="text"
                          required
                          value={manualBlockReasonInput}
                          onChange={(e) => setManualBlockReasonInput(e.target.value)}
                          className="w-full px-3.5 py-2 bg-white border border-[#E5E7EB] rounded-xl text-xs text-[#111827] focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                        />
                      </div>

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setShowManualBlockModal(false)}
                          className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={manualBlockLoading}
                          className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {manualBlockLoading ? 'Enforcing...' : 'Enforce Lockout'}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 5: AUDIT TRAIL LOGS */}
          {/* ========================================================================= */}
          {activeTab === 'audit' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-lg font-bold text-[#172554] tracking-tight flex items-center gap-2">
                    <History className="w-5 h-5 text-[#2563EB]" />
                    Immutable Audit Trail Logs
                  </h1>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Full historical log of administrative actions recorded in Supabase table <code className="text-[#2563EB] font-mono font-semibold">dev_admin_audit_logs</code>
                  </p>
                </div>
              </div>

              {/* Search & Filter */}
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row items-center gap-3">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Search audit trail by user, action, target, or IP..."
                    className="w-full pl-9 pr-4 py-2 bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl text-xs text-[#111827] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="w-full sm:w-52">
                  <select
                    value={auditAdminFilter}
                    onChange={(e) => setAuditAdminFilter(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#E5E7EB] rounded-xl text-xs text-[#111827] focus:outline-none focus:border-[#2563EB]"
                  >
                    <option value="all">All Administrators</option>
                    {admins.map((a) => (
                      <option key={a.admin_id} value={a.username}>
                        {a.username}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Audit Table */}
              <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[#64748B] font-mono uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3.5 px-4">Timestamp</th>
                        <th className="py-3.5 px-4">Admin Operator</th>
                        <th className="py-3.5 px-4">Action</th>
                        <th className="py-3.5 px-4">Target Entity</th>
                        <th className="py-3.5 px-4">Client IP</th>
                        <th className="py-3.5 px-4 text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {filteredAuditLogs.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-12 text-center text-[#64748B]">
                            No audit trail entries recorded yet.
                          </td>
                        </tr>
                      ) : (
                        filteredAuditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                            <td className="py-3.5 px-4 font-mono text-[11px] text-[#64748B] whitespace-nowrap">
                              {new Date(log.created_at).toLocaleDateString()}
                              <span className="block text-[10px] text-[#94A3B8]">
                                {new Date(log.created_at).toLocaleTimeString()}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 font-semibold text-[#111827]">
                              {log.admin_username}
                            </td>

                            <td className="py-3.5 px-4">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold border ${
                                  log.action.includes('delete') || log.action.includes('block')
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : log.action.includes('create')
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-blue-50 text-blue-700 border-blue-200'
                                }`}
                              >
                                {log.action}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 font-mono text-[#334155]">
                              {log.target_type}
                              {log.target_id && (
                                <span className="block text-[10px] text-[#94A3B8]">ID: {log.target_id}</span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 font-mono text-[#2563EB]">
                              {log.ip_address || '—'}
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              {log.details ? (
                                <button
                                  onClick={() => setSelectedAuditLog(log)}
                                  className="text-xs font-mono text-[#2563EB] hover:underline cursor-pointer"
                                >
                                  Inspect State
                                </button>
                              ) : (
                                <span className="text-[#94A3B8]">—</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Audit Log Details Modal */}
              {selectedAuditLog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                  <div className="bg-white border border-[#E5E7EB] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-[#111827]">
                    <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                      <h3 className="text-sm font-bold text-[#172554] font-mono">
                        Audit Log Details ({selectedAuditLog.action})
                      </h3>
                      <button
                        onClick={() => setSelectedAuditLog(null)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E5E7EB] font-mono text-xs overflow-x-auto max-h-80 leading-relaxed text-[#334155]">
                      <pre>{JSON.stringify(selectedAuditLog.details, null, 2)}</pre>
                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        onClick={() => setSelectedAuditLog(null)}
                        className="px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 6: ADMIN ACCOUNTS */}
          {/* ========================================================================= */}
          {activeTab === 'admins' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-lg font-bold text-[#172554] tracking-tight flex items-center gap-2">
                    <Users className="w-5 h-5 text-[#2563EB]" />
                    Administrative Accounts
                  </h1>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Platform operators managed in Supabase table <code className="text-[#2563EB] font-mono font-semibold">dev_admins</code>
                  </p>
                </div>

                <button
                  onClick={() => setShowNewAdminModal(true)}
                  className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white flex items-center gap-2 text-xs font-semibold transition-all shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Administrator</span>
                </button>
              </div>

              {/* Admins Table */}
              <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[#64748B] font-mono uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3.5 px-4">Username</th>
                        <th className="py-3.5 px-4">Full Name & Email</th>
                        <th className="py-3.5 px-4">Role</th>
                        <th className="py-3.5 px-4">Account Status</th>
                        <th className="py-3.5 px-4">Created At</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {admins.map((adm) => (
                        <tr key={adm.admin_id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-[#111827]">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-lg bg-blue-100 text-[#2563EB] flex items-center justify-center font-bold text-xs">
                                {adm.username.slice(0, 2).toUpperCase()}
                              </div>
                              <span>{adm.username}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-[#111827]">{adm.full_name || '—'}</div>
                            <div className="text-[11px] font-mono text-[#64748B]">{adm.email || '—'}</div>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold bg-blue-50 text-[#2563EB] border border-blue-200">
                              {adm.role.replace('_', ' ')}
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            {adm.is_active ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                Suspended
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 font-mono text-[11px] text-[#64748B]">
                            {new Date(adm.created_at).toLocaleDateString()}
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            {session.role === 'super_admin' && adm.admin_id !== session.admin_id && (
                              <button
                                onClick={() => handleDeleteAdmin(adm.admin_id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                title="Delete Administrator"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Create Admin Modal */}
              {showNewAdminModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                  <div className="bg-white border border-[#E5E7EB] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-[#111827]">
                    <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                      <h3 className="text-sm font-bold text-[#172554] flex items-center gap-2">
                        <Users className="w-4 h-4 text-[#2563EB]" />
                        Create New Administrator
                      </h3>
                      <button
                        onClick={() => setShowNewAdminModal(false)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {newAdminError && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                        {newAdminError}
                      </div>
                    )}

                    {newAdminSuccess && (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-semibold">
                        <Check className="w-4 h-4 text-emerald-600" />
                        Administrator created successfully in Supabase!
                      </div>
                    )}

                    <form onSubmit={handleCreateAdminSubmit} className="space-y-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-[#172554] mb-1">Username</label>
                        <input
                          type="text"
                          required
                          value={newAdminUsername}
                          onChange={(e) => setNewAdminUsername(e.target.value)}
                          placeholder="e.g. dev_analyst"
                          className="w-full px-3.5 py-2 bg-white border border-[#E5E7EB] rounded-xl text-xs font-mono text-[#111827] focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#172554] mb-1">Full Name</label>
                        <input
                          type="text"
                          required
                          value={newAdminFullName}
                          onChange={(e) => setNewAdminFullName(e.target.value)}
                          placeholder="e.g. Alex Henderson"
                          className="w-full px-3.5 py-2 bg-white border border-[#E5E7EB] rounded-xl text-xs text-[#111827] focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#172554] mb-1">Email</label>
                        <input
                          type="email"
                          required
                          value={newAdminEmail}
                          onChange={(e) => setNewAdminEmail(e.target.value)}
                          placeholder="alex@marvelsoftwares.in"
                          className="w-full px-3.5 py-2 bg-white border border-[#E5E7EB] rounded-xl text-xs text-[#111827] focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#172554] mb-1">Initial Password</label>
                        <input
                          type="password"
                          required
                          value={newAdminPassword}
                          onChange={(e) => setNewAdminPassword(e.target.value)}
                          placeholder="••••••••••••"
                          className="w-full px-3.5 py-2 bg-white border border-[#E5E7EB] rounded-xl text-xs font-mono text-[#111827] focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#172554] mb-1">Role & Permissions</label>
                        <select
                          value={newAdminRole}
                          onChange={(e) => setNewAdminRole(e.target.value as any)}
                          className="w-full px-3.5 py-2 bg-white border border-[#E5E7EB] rounded-xl text-xs text-[#111827] focus:border-[#2563EB]"
                        >
                          <option value="super_admin">Super Admin (Full Access)</option>
                          <option value="operations">Operations (CRM & Leads)</option>
                          <option value="analyst">Analyst (Telemetry & Reports)</option>
                          <option value="editor">Editor (Read & Notes)</option>
                        </select>
                      </div>

                      <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
                        <button
                          type="button"
                          onClick={() => setShowNewAdminModal(false)}
                          className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={newAdminLoading}
                          className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {newAdminLoading ? 'Creating...' : 'Create Account'}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

        </main>
      </div>
    </div>
  )
}
