'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { useRAGKnowledgeBase, uploadAndTrainDocument, getDocuments, deleteDocuments, SUPPORTED_FILE_TYPES } from '@/lib/ragKnowledgeBase'
import { Loader2, X, RefreshCw, Check, Send, ChevronDown, ChevronUp, AlertCircle, Info, Search, Settings, Menu, ArrowLeft, ArrowRight, ExternalLink, Download, FileText, Phone, Mic, Upload, Trash2, Plus, Minus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

// ============================================================
// Constants
// ============================================================

const AGENT_ID = '6989c9b62de7a36ab5cfc55a'
const RAG_ID = '6989c9aa60cd1fd2d988de58'
const AGENT_NAME = 'Voice Customer Service Agent'

type NavSection = 'dashboard' | 'calls' | 'knowledge' | 'settings'

interface CallRecord {
  id: string
  timestamp: string
  callerId: string
  duration: string
  durationSec: number
  status: 'resolved' | 'escalated' | 'in_progress'
  summary: string
  topic: string
  transcript: TranscriptEntry[]
}

interface TranscriptEntry {
  speaker: 'customer' | 'agent'
  time: string
  text: string
}

// Mock call data
const SAMPLE_CALLS: CallRecord[] = [
  {
    id: 'c001',
    timestamp: '2026-02-09 09:12 AM',
    callerId: '+1 (555) 234-8901',
    duration: '4m 12s',
    durationSec: 252,
    status: 'resolved',
    summary: 'Customer inquired about return policy for a damaged item. Provided instructions for filing a claim.',
    topic: 'Returns',
    transcript: [
      { speaker: 'agent', time: '0:00', text: 'Hello, thank you for calling VoiceServe support. How can I help you today?' },
      { speaker: 'customer', time: '0:05', text: 'Hi, I received a damaged item and I would like to return it.' },
      { speaker: 'agent', time: '0:12', text: 'I am sorry to hear that. I can definitely help you with a return for the damaged item. Could you provide me with your order number?' },
      { speaker: 'customer', time: '0:20', text: 'Sure, it is order number 78432.' },
      { speaker: 'agent', time: '0:28', text: 'Thank you. I have located your order. I will initiate a return and send you a prepaid shipping label via email. You should receive it within the next few minutes.' },
      { speaker: 'customer', time: '0:38', text: 'That was fast, thank you so much!' },
    ],
  },
  {
    id: 'c002',
    timestamp: '2026-02-09 09:34 AM',
    callerId: '+1 (555) 876-5432',
    duration: '2m 45s',
    durationSec: 165,
    status: 'resolved',
    summary: 'Billing inquiry regarding subscription renewal date and charges.',
    topic: 'Billing',
    transcript: [
      { speaker: 'agent', time: '0:00', text: 'Welcome to VoiceServe support. How may I assist you?' },
      { speaker: 'customer', time: '0:04', text: 'I need to know when my subscription renews and how much it will be.' },
      { speaker: 'agent', time: '0:10', text: 'Let me look that up for you. Your subscription renews on March 1st at $29.99 per month.' },
      { speaker: 'customer', time: '0:18', text: 'Perfect, thank you for confirming.' },
    ],
  },
  {
    id: 'c003',
    timestamp: '2026-02-09 10:05 AM',
    callerId: '+1 (555) 123-4567',
    duration: '6m 30s',
    durationSec: 390,
    status: 'escalated',
    summary: 'Customer requested account cancellation. Escalated to retention team per protocol.',
    topic: 'Account',
    transcript: [
      { speaker: 'agent', time: '0:00', text: 'Hello, VoiceServe support. What can I do for you today?' },
      { speaker: 'customer', time: '0:06', text: 'I want to cancel my account entirely.' },
      { speaker: 'agent', time: '0:12', text: 'I understand. Before I proceed, may I ask if there is anything we could do to improve your experience?' },
      { speaker: 'customer', time: '0:22', text: 'No, I have made up my mind. Please proceed with the cancellation.' },
      { speaker: 'agent', time: '0:30', text: 'I respect your decision. For account cancellations, I need to connect you with our specialist team who can process this immediately. Let me transfer you now.' },
    ],
  },
  {
    id: 'c004',
    timestamp: '2026-02-09 10:22 AM',
    callerId: '+1 (555) 345-6789',
    duration: '1m 58s',
    durationSec: 118,
    status: 'resolved',
    summary: 'Password reset assistance. Successfully guided the customer through the reset flow.',
    topic: 'Account',
    transcript: [
      { speaker: 'agent', time: '0:00', text: 'Thank you for calling VoiceServe. How can I help?' },
      { speaker: 'customer', time: '0:04', text: 'I cannot log in. I think I forgot my password.' },
      { speaker: 'agent', time: '0:10', text: 'No problem. I will send a password reset link to the email on file. Please check your inbox in the next minute or two.' },
      { speaker: 'customer', time: '0:18', text: 'Got it, I see the email. Thanks!' },
    ],
  },
  {
    id: 'c005',
    timestamp: '2026-02-09 10:47 AM',
    callerId: '+1 (555) 567-8901',
    duration: '3m 15s',
    durationSec: 195,
    status: 'in_progress',
    summary: 'Customer asking about product availability and shipping timelines.',
    topic: 'Products',
    transcript: [
      { speaker: 'agent', time: '0:00', text: 'Hello, how may I assist you today?' },
      { speaker: 'customer', time: '0:04', text: 'Is the Pro Plus plan still available? And when would it ship?' },
      { speaker: 'agent', time: '0:12', text: 'Let me check our current inventory for you. The Pro Plus plan is available and typically ships within 2-3 business days.' },
    ],
  },
  {
    id: 'c006',
    timestamp: '2026-02-09 11:03 AM',
    callerId: '+1 (555) 901-2345',
    duration: '5m 02s',
    durationSec: 302,
    status: 'resolved',
    summary: 'Technical support call about API integration. Provided documentation links and troubleshooting steps.',
    topic: 'Technical',
    transcript: [
      { speaker: 'agent', time: '0:00', text: 'VoiceServe support, how can I help?' },
      { speaker: 'customer', time: '0:05', text: 'I am having trouble integrating your API. The webhook is not firing.' },
      { speaker: 'agent', time: '0:14', text: 'I can help with that. First, let us verify your webhook endpoint URL and ensure it is publicly accessible. Can you share the URL you have configured?' },
      { speaker: 'customer', time: '0:25', text: 'Sure, let me pull that up.' },
    ],
  },
  {
    id: 'c007',
    timestamp: '2026-02-09 11:30 AM',
    callerId: '+1 (555) 432-1098',
    duration: '2m 10s',
    durationSec: 130,
    status: 'resolved',
    summary: 'Shipping status inquiry for order #91204. Provided tracking details.',
    topic: 'Shipping',
    transcript: [
      { speaker: 'agent', time: '0:00', text: 'Hello, VoiceServe support. How may I help you?' },
      { speaker: 'customer', time: '0:04', text: 'I placed an order last week and have not received any tracking info.' },
      { speaker: 'agent', time: '0:12', text: 'Let me look that up. I found your order. It shipped yesterday and the tracking number has been emailed to you.' },
    ],
  },
  {
    id: 'c008',
    timestamp: '2026-02-09 11:55 AM',
    callerId: '+1 (555) 654-3210',
    duration: '4m 48s',
    durationSec: 288,
    status: 'escalated',
    summary: 'Customer reported being charged twice. Escalated to billing department for refund processing.',
    topic: 'Billing',
    transcript: [
      { speaker: 'agent', time: '0:00', text: 'Thank you for calling. How can I assist you today?' },
      { speaker: 'customer', time: '0:05', text: 'I was charged twice for the same order and I need a refund.' },
      { speaker: 'agent', time: '0:13', text: 'I apologize for the inconvenience. I can see the duplicate charge on your account. Let me connect you with our billing team who can process the refund immediately.' },
    ],
  },
  {
    id: 'c009',
    timestamp: '2026-02-09 12:15 PM',
    callerId: '+1 (555) 789-0123',
    duration: '1m 32s',
    durationSec: 92,
    status: 'resolved',
    summary: 'Customer wanted to update their shipping address for an upcoming order.',
    topic: 'Account',
    transcript: [
      { speaker: 'agent', time: '0:00', text: 'VoiceServe support, how can I help you?' },
      { speaker: 'customer', time: '0:04', text: 'I need to change my shipping address before my order ships.' },
      { speaker: 'agent', time: '0:10', text: 'I have updated your shipping address. The change will apply to your pending order.' },
    ],
  },
  {
    id: 'c010',
    timestamp: '2026-02-09 12:40 PM',
    callerId: '+1 (555) 210-9876',
    duration: '3m 55s',
    durationSec: 235,
    status: 'in_progress',
    summary: 'Feature request discussion regarding mobile app notification preferences.',
    topic: 'Products',
    transcript: [
      { speaker: 'agent', time: '0:00', text: 'Hello, how may I assist you today?' },
      { speaker: 'customer', time: '0:05', text: 'I would like to suggest a feature for your mobile app.' },
      { speaker: 'agent', time: '0:12', text: 'We appreciate your feedback. I would be happy to document your suggestion and forward it to our product team.' },
    ],
  },
]

// ============================================================
// Helper Components (defined BEFORE the default export)
// ============================================================

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { label: string; className: string }> = {
    resolved: { label: 'Resolved', className: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    escalated: { label: 'Escalated', className: 'bg-amber-100 text-amber-700 border-amber-200' },
    in_progress: { label: 'In Progress', className: 'bg-blue-100 text-blue-700 border-blue-200' },
  }
  const c = config[status] || { label: status, className: 'bg-gray-100 text-gray-700 border-gray-200' }
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${c.className}`}>{c.label}</span>
}

function TopicBadge({ topic }: { topic: string }) {
  const colors: Record<string, string> = {
    Returns: 'bg-purple-100 text-purple-700',
    Billing: 'bg-orange-100 text-orange-700',
    Account: 'bg-sky-100 text-sky-700',
    Products: 'bg-teal-100 text-teal-700',
    Technical: 'bg-rose-100 text-rose-700',
    Shipping: 'bg-indigo-100 text-indigo-700',
  }
  return <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${colors[topic] || 'bg-gray-100 text-gray-700'}`}>{topic}</span>
}

function StatCard({ title, value, subtitle, icon, accent }: { title: string; value: string; subtitle?: string; icon: React.ReactNode; accent?: boolean }) {
  return (
    <Card className={`bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-md ${accent ? 'ring-2 ring-emerald-400/40' : ''}`}>
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-3xl font-bold tracking-tight">{value}</p>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className={`p-3 rounded-xl ${accent ? 'bg-emerald-100 text-emerald-600' : 'bg-primary/10 text-primary'}`}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function PulseIndicator({ active }: { active: boolean }) {
  return (
    <span className="relative flex h-3 w-3">
      {active && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />}
      <span className={`relative inline-flex rounded-full h-3 w-3 ${active ? 'bg-emerald-500' : 'bg-gray-400'}`} />
    </span>
  )
}

function SidebarNavItem({ label, icon, active, onClick }: { label: string; icon: React.ReactNode; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${active ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground hover:bg-white/60 hover:text-foreground'}`}>
      {icon}
      {label}
    </button>
  )
}

// ============================================================
// Main Page Component
// ============================================================

export default function Home() {
  // Navigation
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(true)

  // Sample data toggle
  const [showSampleData, setShowSampleData] = useState(false)

  // Call logs state
  const [expandedCallId, setExpandedCallId] = useState<string | null>(null)
  const [callStatusFilter, setCallStatusFilter] = useState<string>('all')
  const [callSearchQuery, setCallSearchQuery] = useState('')

  // Knowledge base state
  const { documents, loading: kbLoading, error: kbError, fetchDocuments, uploadDocument, removeDocuments } = useRAGKnowledgeBase()
  const [uploadStatus, setUploadStatus] = useState<string | null>(null)
  const [deleteStatus, setDeleteStatus] = useState<string | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Agent settings state
  const [settingsState, setSettingsState] = useState({
    welcomeMessage: 'Hello, thank you for calling VoiceServe support. How can I help you today?',
    escalationHuman: true,
    escalationConfidence: true,
    escalationSensitive: false,
    businessHoursStart: '09:00',
    businessHoursEnd: '17:00',
    businessDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as string[],
    voice: 'sage',
    language: 'English',
    speed: 1.0,
    agentEnabled: true,
  })
  const [settingsSaved, setSettingsSaved] = useState(false)

  // Agent status
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Text test feature state
  const [testMessage, setTestMessage] = useState('')
  const [testResponse, setTestResponse] = useState<string | null>(null)
  const [testLoading, setTestLoading] = useState(false)

  // Load KB documents on mount and when navigating to knowledge section
  useEffect(() => {
    if (activeSection === 'knowledge') {
      fetchDocuments(RAG_ID)
    }
  }, [activeSection])

  // Filter calls
  const filteredCalls = SAMPLE_CALLS.filter((c) => {
    if (!showSampleData) return false
    if (callStatusFilter !== 'all' && c.status !== callStatusFilter) return false
    if (callSearchQuery.trim()) {
      const q = callSearchQuery.toLowerCase()
      return c.callerId.toLowerCase().includes(q) || c.summary.toLowerCase().includes(q) || c.topic.toLowerCase().includes(q)
    }
    return true
  })

  // Handle file upload
  const handleFileUpload = useCallback(async (files: FileList | File[]) => {
    const fileArr = Array.from(files)
    if (fileArr.length === 0) return

    for (const file of fileArr) {
      setUploadStatus(`Uploading ${file.name}...`)
      const result = await uploadDocument(RAG_ID, file)
      if (result.success) {
        setUploadStatus(`Successfully uploaded ${file.name}`)
      } else {
        setUploadStatus(`Failed to upload ${file.name}: ${result.error || 'Unknown error'}`)
      }
    }
    setTimeout(() => setUploadStatus(null), 4000)
  }, [uploadDocument])

  // Handle file delete
  const handleDeleteDocument = useCallback(async (fileName: string) => {
    setDeleteStatus(`Removing ${fileName}...`)
    const result = await removeDocuments(RAG_ID, [fileName])
    if (result.success) {
      setDeleteStatus(`Removed ${fileName}`)
    } else {
      setDeleteStatus(`Failed to remove ${fileName}: ${result.error || 'Unknown error'}`)
    }
    setTimeout(() => setDeleteStatus(null), 4000)
  }, [removeDocuments])

  // Handle drag events
  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileUpload(e.dataTransfer.files)
    }
  }, [handleFileUpload])

  // Test agent with text message
  const handleTestAgent = useCallback(async () => {
    if (!testMessage.trim()) return
    setTestLoading(true)
    setActiveAgentId(AGENT_ID)
    setTestResponse(null)
    const result = await callAIAgent(testMessage, AGENT_ID)
    if (result.success) {
      const text = result?.response?.message || result?.response?.result?.text || result?.response?.result?.message || result?.raw_response || 'Response received'
      setTestResponse(typeof text === 'string' ? text : JSON.stringify(text))
    } else {
      setTestResponse(`Error: ${result?.error || 'Request failed'}`)
    }
    setTestLoading(false)
    setActiveAgentId(null)
  }, [testMessage])

  // Save settings handler
  const handleSaveSettings = () => {
    setSettingsSaved(true)
    setTimeout(() => setSettingsSaved(false), 3000)
  }

  // Toggle business day
  const toggleDay = (day: string) => {
    setSettingsState(prev => ({
      ...prev,
      businessDays: prev.businessDays.includes(day)
        ? prev.businessDays.filter(d => d !== day)
        : [...prev.businessDays, day],
    }))
  }

  // Dashboard stats
  const dashboardCalls = showSampleData ? SAMPLE_CALLS.slice(0, 6) : []
  const totalCallsToday = showSampleData ? 47 : 0
  const avgDuration = showSampleData ? '3m 24s' : '--'
  const resolutionRate = showSampleData ? '94.2%' : '--%'
  const activeCalls = showSampleData ? 3 : 0

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <div className="flex h-screen overflow-hidden font-sans" style={{ background: 'linear-gradient(135deg, hsl(230 50% 95%) 0%, hsl(260 45% 94%) 40%, hsl(220 50% 95%) 70%, hsl(200 45% 94%) 100%)' }}>
      {/* ==================== SIDEBAR ==================== */}
      <aside className={`${sidebarOpen ? 'w-64' : 'w-0 overflow-hidden'} flex-shrink-0 transition-all duration-300 bg-white/60 backdrop-blur-[16px] border-r border-white/[0.18] flex flex-col`}>
        {/* Brand */}
        <div className="p-6 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shadow-md">
              <Phone className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">VoiceServe AI</h1>
              <p className="text-xs text-muted-foreground">Customer Service</p>
            </div>
          </div>
        </div>

        <Separator className="mx-4" />

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1.5">
          <SidebarNavItem label="Dashboard" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>} active={activeSection === 'dashboard'} onClick={() => setActiveSection('dashboard')} />
          <SidebarNavItem label="Call Logs" icon={<Phone className="w-5 h-5" />} active={activeSection === 'calls'} onClick={() => setActiveSection('calls')} />
          <SidebarNavItem label="Knowledge Base" icon={<FileText className="w-5 h-5" />} active={activeSection === 'knowledge'} onClick={() => setActiveSection('knowledge')} />
          <SidebarNavItem label="Agent Settings" icon={<Settings className="w-5 h-5" />} active={activeSection === 'settings'} onClick={() => setActiveSection('settings')} />
        </nav>

        {/* Bottom status */}
        <div className="p-4 border-t border-white/[0.18]">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/50">
            <PulseIndicator active={settingsState.agentEnabled} />
            <span className="text-xs font-medium">{settingsState.agentEnabled ? 'Agent Online' : 'Agent Offline'}</span>
          </div>
        </div>
      </aside>

      {/* ==================== MAIN CONTENT ==================== */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex items-center justify-between px-6 py-4 bg-white/40 backdrop-blur-[16px] border-b border-white/[0.18]">
          <div className="flex items-center gap-4">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 rounded-lg hover:bg-white/60 transition-colors">
              <Menu className="w-5 h-5 text-muted-foreground" />
            </button>
            <div>
              <h2 className="text-xl font-semibold tracking-tight">
                {activeSection === 'dashboard' && 'Dashboard'}
                {activeSection === 'calls' && 'Call Logs'}
                {activeSection === 'knowledge' && 'Knowledge Base'}
                {activeSection === 'settings' && 'Agent Settings'}
              </h2>
              <p className="text-xs text-muted-foreground">
                {activeSection === 'dashboard' && 'Overview of voice agent performance and recent activity'}
                {activeSection === 'calls' && 'Detailed call history with transcripts'}
                {activeSection === 'knowledge' && 'Manage company FAQs and documents'}
                {activeSection === 'settings' && 'Configure voice agent behavior'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-sm text-muted-foreground">Sample Data</Label>
              <Switch id="sample-toggle" checked={showSampleData} onCheckedChange={setShowSampleData} />
            </div>
          </div>
        </header>

        {/* Scrollable content area */}
        <ScrollArea className="flex-1">
          <div className="p-6 space-y-6">

            {/* ==================== DASHBOARD ==================== */}
            {activeSection === 'dashboard' && (
              <>
                {/* Stats row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard title="Total Calls Today" value={String(totalCallsToday)} subtitle="+12% from yesterday" icon={<Phone className="w-5 h-5" />} />
                  <StatCard title="Avg Call Duration" value={avgDuration} subtitle="Target: under 5m" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>} />
                  <StatCard title="Resolution Rate" value={resolutionRate} subtitle="Above 90% goal" icon={<Check className="w-5 h-5" />} />
                  <StatCard title="Active Calls" value={String(activeCalls)} subtitle="Currently in progress" icon={<Mic className="w-5 h-5" />} accent />
                </div>

                {/* Voice agent status card */}
                <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-md">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="relative">
                          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-blue-600 flex items-center justify-center shadow-lg">
                            <Phone className="w-7 h-7 text-white" />
                          </div>
                          <div className="absolute -bottom-1 -right-1">
                            <PulseIndicator active={settingsState.agentEnabled} />
                          </div>
                        </div>
                        <div>
                          <h3 className="font-semibold text-lg">Voice Agent Ready</h3>
                          <p className="text-sm text-muted-foreground">Inbound calls are being handled automatically. The agent is configured to answer in {settingsState.language} using the {settingsState.voice} voice.</p>
                        </div>
                      </div>
                      <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 px-3 py-1">{settingsState.agentEnabled ? 'Active' : 'Paused'}</Badge>
                    </div>
                  </CardContent>
                </Card>

                {/* Text test + Recent calls side by side */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Test Agent card */}
                  <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-md lg:col-span-1">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base">Test Agent (Text)</CardTitle>
                      <CardDescription>Send a text message to test the agent responses.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <Textarea placeholder="Type a test message, e.g. 'What is your return policy?'" value={testMessage} onChange={(e) => setTestMessage(e.target.value)} className="min-h-[80px] bg-white/60 resize-none" />
                      <Button onClick={handleTestAgent} disabled={testLoading || !testMessage.trim()} className="w-full">
                        {testLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                        {testLoading ? 'Sending...' : 'Send Test'}
                      </Button>
                      {testResponse && (
                        <div className="mt-3 p-3 bg-muted/50 rounded-xl text-sm">
                          <p className="text-xs font-medium text-muted-foreground mb-1">Agent Response:</p>
                          <p className="text-foreground leading-relaxed">{testResponse}</p>
                        </div>
                      )}
                      {!testResponse && !testLoading && (
                        <p className="text-xs text-muted-foreground text-center py-2">Send a message to see how the agent responds</p>
                      )}
                    </CardContent>
                  </Card>

                  {/* Recent calls table */}
                  <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-md lg:col-span-2">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="text-base">Recent Calls</CardTitle>
                          <CardDescription>Latest inbound calls handled by the agent.</CardDescription>
                        </div>
                        <Button variant="outline" size="sm" onClick={() => setActiveSection('calls')} className="bg-white/60">
                          View All <ArrowRight className="w-4 h-4 ml-1" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {!showSampleData ? (
                        <div className="text-center py-12 text-muted-foreground">
                          <Phone className="w-10 h-10 mx-auto mb-3 opacity-40" />
                          <p className="text-sm font-medium">No call data to display</p>
                          <p className="text-xs mt-1">Enable Sample Data to see example calls, or wait for live calls.</p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="text-left text-xs text-muted-foreground border-b">
                                <th className="pb-2 pr-4 font-medium">Time</th>
                                <th className="pb-2 pr-4 font-medium">Caller</th>
                                <th className="pb-2 pr-4 font-medium">Duration</th>
                                <th className="pb-2 pr-4 font-medium">Status</th>
                                <th className="pb-2 font-medium">Summary</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                              {Array.isArray(dashboardCalls) && dashboardCalls.map((call) => (
                                <tr key={call.id} className="hover:bg-white/40 transition-colors">
                                  <td className="py-3 pr-4 whitespace-nowrap text-xs text-muted-foreground">{call.timestamp}</td>
                                  <td className="py-3 pr-4 whitespace-nowrap font-mono text-xs">{call.callerId}</td>
                                  <td className="py-3 pr-4 whitespace-nowrap text-xs">{call.duration}</td>
                                  <td className="py-3 pr-4"><StatusBadge status={call.status} /></td>
                                  <td className="py-3 text-xs text-muted-foreground truncate max-w-[260px]">{call.summary}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </>
            )}

            {/* ==================== CALL LOGS ==================== */}
            {activeSection === 'calls' && (
              <>
                {/* Filters */}
                <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-md">
                  <CardContent className="p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="relative flex-1 min-w-[200px]">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input placeholder="Search by caller, topic, or summary..." value={callSearchQuery} onChange={(e) => setCallSearchQuery(e.target.value)} className="pl-10 bg-white/60" />
                      </div>
                      <Select value={callStatusFilter} onValueChange={setCallStatusFilter}>
                        <SelectTrigger className="w-[160px] bg-white/60">
                          <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Statuses</SelectItem>
                          <SelectItem value="resolved">Resolved</SelectItem>
                          <SelectItem value="escalated">Escalated</SelectItem>
                          <SelectItem value="in_progress">In Progress</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button variant="outline" size="sm" className="bg-white/60">
                        <Download className="w-4 h-4 mr-2" /> Export CSV
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Call log table */}
                <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-md">
                  <CardContent className="p-0">
                    {!showSampleData ? (
                      <div className="text-center py-16 text-muted-foreground">
                        <Phone className="w-12 h-12 mx-auto mb-4 opacity-30" />
                        <p className="font-medium">No call logs available</p>
                        <p className="text-sm mt-1">Enable Sample Data to view example call logs, or calls will appear here as they come in.</p>
                      </div>
                    ) : filteredCalls.length === 0 ? (
                      <div className="text-center py-16 text-muted-foreground">
                        <Search className="w-12 h-12 mx-auto mb-4 opacity-30" />
                        <p className="font-medium">No matching calls</p>
                        <p className="text-sm mt-1">Try adjusting your search or filter criteria.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-left text-xs text-muted-foreground bg-muted/30 border-b">
                              <th className="px-4 py-3 font-medium">Date / Time</th>
                              <th className="px-4 py-3 font-medium">Caller</th>
                              <th className="px-4 py-3 font-medium">Duration</th>
                              <th className="px-4 py-3 font-medium">Status</th>
                              <th className="px-4 py-3 font-medium">Topic</th>
                              <th className="px-4 py-3 font-medium">Summary</th>
                              <th className="px-4 py-3 font-medium w-10"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/50">
                            {Array.isArray(filteredCalls) && filteredCalls.map((call) => (
                              <tr key={call.id} className="group">
                                <td colSpan={7} className="p-0">
                                  <div>
                                    <button onClick={() => setExpandedCallId(expandedCallId === call.id ? null : call.id)} className="w-full flex items-center text-left hover:bg-white/40 transition-colors px-4 py-3">
                                      <span className="flex-shrink-0 w-[160px] text-xs text-muted-foreground whitespace-nowrap">{call.timestamp}</span>
                                      <span className="flex-shrink-0 w-[150px] font-mono text-xs">{call.callerId}</span>
                                      <span className="flex-shrink-0 w-[80px] text-xs">{call.duration}</span>
                                      <span className="flex-shrink-0 w-[100px]"><StatusBadge status={call.status} /></span>
                                      <span className="flex-shrink-0 w-[90px]"><TopicBadge topic={call.topic} /></span>
                                      <span className="flex-1 text-xs text-muted-foreground truncate pr-4">{call.summary}</span>
                                      <span className="flex-shrink-0 w-6">
                                        {expandedCallId === call.id ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                                      </span>
                                    </button>

                                    {/* Expanded transcript */}
                                    {expandedCallId === call.id && (
                                      <div className="px-6 pb-5 pt-2 bg-muted/20 border-t border-border/30">
                                        <div className="max-w-2xl mx-auto space-y-3">
                                          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Call Transcript</h4>
                                          {Array.isArray(call?.transcript) && call.transcript.map((entry, idx) => (
                                            <div key={idx} className={`flex gap-3 ${entry.speaker === 'customer' ? 'justify-start' : 'justify-end'}`}>
                                              <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${entry.speaker === 'customer' ? 'bg-white/80 text-foreground rounded-bl-md' : 'bg-primary/10 text-foreground rounded-br-md'}`}>
                                                <div className="flex items-center gap-2 mb-1">
                                                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{entry.speaker === 'customer' ? 'Customer' : 'Agent'}</span>
                                                  <span className="text-[10px] text-muted-foreground">{entry.time}</span>
                                                </div>
                                                <p className="leading-relaxed">{entry.text}</p>
                                              </div>
                                            </div>
                                          ))}
                                          <Separator className="my-3" />
                                          <div className="bg-white/60 rounded-xl p-3">
                                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Call Summary</p>
                                            <p className="text-sm text-foreground">{call.summary}</p>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}

            {/* ==================== KNOWLEDGE BASE ==================== */}
            {activeSection === 'knowledge' && (
              <>
                {/* Upload zone */}
                <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-md">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Upload Documents</CardTitle>
                    <CardDescription>Upload PDF, DOCX, or TXT files to train the voice agent with your company knowledge.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={handleDrop} className={`border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${dragActive ? 'border-primary bg-primary/5' : 'border-border/60 hover:border-primary/40 hover:bg-white/40'}`} onClick={() => fileInputRef.current?.click()}>
                      <Upload className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
                      <p className="text-sm font-medium">Drag and drop files here, or click to browse</p>
                      <p className="text-xs text-muted-foreground mt-1">Supported formats: PDF, DOCX, TXT</p>
                      <input ref={fileInputRef} type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" multiple onChange={(e) => { if (e.target.files) handleFileUpload(e.target.files); e.target.value = '' }} className="hidden" />
                    </div>
                    {uploadStatus && (
                      <div className={`mt-3 flex items-center gap-2 text-sm px-3 py-2 rounded-lg ${uploadStatus.includes('Failed') ? 'bg-red-50 text-red-700' : uploadStatus.includes('Successfully') ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700'}`}>
                        {uploadStatus.includes('Uploading') ? <Loader2 className="w-4 h-4 animate-spin" /> : uploadStatus.includes('Successfully') ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                        {uploadStatus}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Documents list */}
                <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-md">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-base">Documents</CardTitle>
                        <CardDescription>Files indexed in the knowledge base. Connected to agent via RAG.</CardDescription>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                          <PulseIndicator active /> <span className="ml-2">Connected</span>
                        </Badge>
                        <Button variant="outline" size="sm" onClick={() => fetchDocuments(RAG_ID)} disabled={kbLoading} className="bg-white/60">
                          <RefreshCw className={`w-4 h-4 mr-1 ${kbLoading ? 'animate-spin' : ''}`} /> Refresh
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {deleteStatus && (
                      <div className={`mb-3 flex items-center gap-2 text-sm px-3 py-2 rounded-lg ${deleteStatus.includes('Failed') ? 'bg-red-50 text-red-700' : deleteStatus.includes('Removed') ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700'}`}>
                        {deleteStatus.includes('Removing') ? <Loader2 className="w-4 h-4 animate-spin" /> : deleteStatus.includes('Removed') ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                        {deleteStatus}
                      </div>
                    )}
                    {kbError && (
                      <div className="mb-3 flex items-center gap-2 text-sm px-3 py-2 rounded-lg bg-red-50 text-red-700">
                        <AlertCircle className="w-4 h-4" />
                        {kbError}
                      </div>
                    )}
                    {kbLoading && !documents ? (
                      <div className="text-center py-12">
                        <Loader2 className="w-8 h-8 mx-auto mb-3 animate-spin text-primary" />
                        <p className="text-sm text-muted-foreground">Loading documents...</p>
                      </div>
                    ) : !Array.isArray(documents) || documents.length === 0 ? (
                      <div className="text-center py-12 text-muted-foreground">
                        <FileText className="w-12 h-12 mx-auto mb-4 opacity-30" />
                        <p className="font-medium">No documents uploaded yet</p>
                        <p className="text-sm mt-1">Upload PDF, DOCX, or TXT files to train the agent with your company knowledge.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-left text-xs text-muted-foreground border-b">
                              <th className="pb-2 pr-4 font-medium">File Name</th>
                              <th className="pb-2 pr-4 font-medium">Type</th>
                              <th className="pb-2 pr-4 font-medium">Status</th>
                              <th className="pb-2 pr-4 font-medium">Uploaded</th>
                              <th className="pb-2 font-medium text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/50">
                            {Array.isArray(documents) && documents.map((doc, idx) => (
                              <tr key={doc?.id || idx} className="hover:bg-white/40 transition-colors">
                                <td className="py-3 pr-4">
                                  <div className="flex items-center gap-2">
                                    <FileText className="w-4 h-4 text-muted-foreground" />
                                    <span className="font-medium">{doc?.fileName ?? 'Unknown'}</span>
                                  </div>
                                </td>
                                <td className="py-3 pr-4">
                                  <Badge variant="secondary" className="text-xs uppercase">{doc?.fileType ?? '--'}</Badge>
                                </td>
                                <td className="py-3 pr-4">
                                  <StatusDocBadge status={doc?.status} />
                                </td>
                                <td className="py-3 pr-4 text-xs text-muted-foreground">{doc?.uploadedAt ? new Date(doc.uploadedAt).toLocaleDateString() : '--'}</td>
                                <td className="py-3 text-right">
                                  <Button variant="ghost" size="sm" onClick={() => handleDeleteDocument(doc?.fileName ?? '')} disabled={kbLoading} className="text-destructive hover:text-destructive hover:bg-destructive/10">
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}

            {/* ==================== AGENT SETTINGS ==================== */}
            {activeSection === 'settings' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Welcome Message */}
                <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-md lg:col-span-2">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Welcome Message</CardTitle>
                    <CardDescription>The greeting the agent uses when answering calls.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Textarea value={settingsState.welcomeMessage} onChange={(e) => setSettingsState(prev => ({ ...prev, welcomeMessage: e.target.value }))} className="min-h-[80px] bg-white/60 resize-none" />
                  </CardContent>
                </Card>

                {/* Escalation Rules */}
                <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-md">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Escalation Rules</CardTitle>
                    <CardDescription>When should the agent transfer to a human?</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input type="checkbox" checked={settingsState.escalationHuman} onChange={(e) => setSettingsState(prev => ({ ...prev, escalationHuman: e.target.checked }))} className="mt-0.5 w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary" />
                      <div>
                        <p className="text-sm font-medium">Customer explicitly requests human agent</p>
                        <p className="text-xs text-muted-foreground">Transfer when caller asks to speak with a real person</p>
                      </div>
                    </label>
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input type="checkbox" checked={settingsState.escalationConfidence} onChange={(e) => setSettingsState(prev => ({ ...prev, escalationConfidence: e.target.checked }))} className="mt-0.5 w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary" />
                      <div>
                        <p className="text-sm font-medium">Agent confidence below threshold</p>
                        <p className="text-xs text-muted-foreground">Escalate when the agent is unsure about the answer</p>
                      </div>
                    </label>
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input type="checkbox" checked={settingsState.escalationSensitive} onChange={(e) => setSettingsState(prev => ({ ...prev, escalationSensitive: e.target.checked }))} className="mt-0.5 w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary" />
                      <div>
                        <p className="text-sm font-medium">Sensitive topics detected</p>
                        <p className="text-xs text-muted-foreground">Transfer calls about legal, privacy, or complaints</p>
                      </div>
                    </label>
                  </CardContent>
                </Card>

                {/* Business Hours */}
                <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-md">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Business Hours</CardTitle>
                    <CardDescription>Set when the agent is available to take calls.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-xs text-muted-foreground mb-1 block">Start Time</Label>
                        <Input type="time" value={settingsState.businessHoursStart} onChange={(e) => setSettingsState(prev => ({ ...prev, businessHoursStart: e.target.value }))} className="bg-white/60" />
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground mb-1 block">End Time</Label>
                        <Input type="time" value={settingsState.businessHoursEnd} onChange={(e) => setSettingsState(prev => ({ ...prev, businessHoursEnd: e.target.value }))} className="bg-white/60" />
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground mb-2 block">Active Days</Label>
                      <div className="flex flex-wrap gap-2">
                        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                          <button key={day} onClick={() => toggleDay(day)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${settingsState.businessDays.includes(day) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}>
                            {day}
                          </button>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Voice Settings */}
                <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-md">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Voice Settings</CardTitle>
                    <CardDescription>Configure the agent voice and language.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label className="text-xs text-muted-foreground mb-1 block">Voice</Label>
                      <Select value={settingsState.voice} onValueChange={(val) => setSettingsState(prev => ({ ...prev, voice: val }))}>
                        <SelectTrigger className="bg-white/60">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="sage">Sage</SelectItem>
                          <SelectItem value="alloy">Alloy</SelectItem>
                          <SelectItem value="echo">Echo</SelectItem>
                          <SelectItem value="fable">Fable</SelectItem>
                          <SelectItem value="onyx">Onyx</SelectItem>
                          <SelectItem value="nova">Nova</SelectItem>
                          <SelectItem value="shimmer">Shimmer</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground mb-1 block">Language</Label>
                      <Select value={settingsState.language} onValueChange={(val) => setSettingsState(prev => ({ ...prev, language: val }))}>
                        <SelectTrigger className="bg-white/60">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="English">English</SelectItem>
                          <SelectItem value="Spanish">Spanish</SelectItem>
                          <SelectItem value="French">French</SelectItem>
                          <SelectItem value="German">German</SelectItem>
                          <SelectItem value="Portuguese">Portuguese</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground mb-1 block">Speed: {settingsState.speed.toFixed(1)}x</Label>
                      <input type="range" min="0.5" max="2.0" step="0.1" value={settingsState.speed} onChange={(e) => setSettingsState(prev => ({ ...prev, speed: parseFloat(e.target.value) }))} className="w-full h-2 bg-muted rounded-lg appearance-none cursor-pointer accent-primary" />
                      <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                        <span>0.5x</span>
                        <span>1.0x</span>
                        <span>2.0x</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Agent Status & Save */}
                <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-md">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Agent Status</CardTitle>
                    <CardDescription>Enable or disable the voice agent.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between p-4 rounded-xl bg-white/50">
                      <div className="flex items-center gap-3">
                        <PulseIndicator active={settingsState.agentEnabled} />
                        <div>
                          <p className="text-sm font-medium">{settingsState.agentEnabled ? 'Agent is Online' : 'Agent is Offline'}</p>
                          <p className="text-xs text-muted-foreground">{settingsState.agentEnabled ? 'Accepting inbound calls' : 'Not accepting calls'}</p>
                        </div>
                      </div>
                      <Switch checked={settingsState.agentEnabled} onCheckedChange={(val) => setSettingsState(prev => ({ ...prev, agentEnabled: val }))} />
                    </div>
                    <Button onClick={handleSaveSettings} className="w-full">
                      {settingsSaved ? <Check className="w-4 h-4 mr-2" /> : <Settings className="w-4 h-4 mr-2" />}
                      {settingsSaved ? 'Settings Saved' : 'Save Settings'}
                    </Button>
                    {settingsSaved && (
                      <p className="text-xs text-emerald-600 text-center">Settings have been saved successfully.</p>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ==================== AGENT INFO PANEL ==================== */}
            <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-sm">
              <CardContent className="px-5 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span className="text-xs font-medium text-muted-foreground">Voice Agent</span>
                    </div>
                    <Separator orientation="vertical" className="h-4" />
                    <span className="text-xs text-muted-foreground font-mono">{AGENT_ID}</span>
                    <Separator orientation="vertical" className="h-4" />
                    <span className="text-xs text-muted-foreground">{AGENT_NAME}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeAgentId && (
                      <div className="flex items-center gap-1.5 text-xs text-primary">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Processing...</span>
                      </div>
                    )}
                    <Badge variant="outline" className="text-[10px] font-mono">GPT-4.1 / OpenAI</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

          </div>
        </ScrollArea>
      </main>
    </div>
  )
}

// ============================================================
// Document Status Badge (helper - outside default export but in same file)
// ============================================================

function StatusDocBadge({ status }: { status?: string }) {
  const config: Record<string, { label: string; className: string }> = {
    active: { label: 'Active', className: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    processing: { label: 'Processing', className: 'bg-blue-100 text-blue-700 border-blue-200' },
    failed: { label: 'Failed', className: 'bg-red-100 text-red-700 border-red-200' },
  }
  const s = status || 'active'
  const c = config[s] || config['active']
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${c?.className}`}>{c?.label}</span>
}
