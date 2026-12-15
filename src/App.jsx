import React, { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard, Building2, ClipboardCheck, Files, Landmark, CalendarClock,
  Bell, Search, Menu, ChevronDown, ChevronRight, ArrowUpRight, Clock3,
  CheckCircle2, CircleAlert, FileText, Plus, Download, ExternalLink, Filter,
  MoreHorizontal, MapPin, Factory, ShieldCheck, Settings, LogOut, X, Upload,
  CircleHelp, Check, ArrowRight, CalendarDays, BriefcaseBusiness, Activity,
  FileCheck2, CircleDot, Languages, PanelLeftClose, Eye, RotateCcw, Info, ListChecks, Sparkles
} from "lucide-react";
import {
  APPROVAL_RULES, ACTIVITY_OPTIONS, INDUSTRY_HINTS, INDUSTRIES, SITE_TYPES, LEVELS, PHASES,
  recommendApprovals, summarizeRoadmap, roadmapRows
} from "./approvalEngine.js";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid
} from "recharts";

const initialApplications = [
  { id:"MIC-2026-0142", name:"Consent to Establish", department:"Maharashtra Pollution Control Board", submitted:"08 Oct 2026", status:"Under review", updated:"12 Oct 2026", category:"Environment" },
  { id:"MIC-2026-0138", name:"Factory Plan Approval", department:"Directorate of Industrial Safety and Health", submitted:"04 Oct 2026", status:"Action required", updated:"13 Oct 2026", category:"Factory" },
  { id:"MIC-2026-0129", name:"Building Plan Permission", department:"Local Planning Authority", submitted:"29 Sep 2026", status:"Approved", updated:"10 Oct 2026", category:"Construction" },
  { id:"MIC-2026-0114", name:"Power Connection Request", department:"Distribution Utility", submitted:"22 Sep 2026", status:"Submitted", updated:"09 Oct 2026", category:"Utilities" },
];
// Single source of truth: the full catalogue is derived from the recommendation rules.
const approvals = APPROVAL_RULES.map(r=>({name:r.name,dept:typeof r.authority==="function"?"Depends on your site":r.authority,category:r.category,docs:r.docs.length,timing:r.timing,description:r.description}));
const schemes = [
  {name:"State industrial incentives", tag:"Industrial development", description:"Explore state incentives and support measures applicable to eligible industrial units.", eligibility:"Eligibility depends on current policy, location, sector and investment.", source:"Official Industries Department", link:"https://industry.maharashtra.gov.in/"},
  {name:"MSME support programmes", tag:"MSME", description:"Find relevant central and state support programmes for micro, small and medium enterprises.", eligibility:"Verify Udyam status and scheme-specific conditions.", source:"Udyam Registration", link:"https://udyamregistration.gov.in/"},
  {name:"Startup support programmes", tag:"Innovation", description:"Explore innovation and entrepreneurship support programmes where your business qualifies.", eligibility:"Depends on recognition status and individual programme rules.", source:"Maharashtra State Innovation Society", link:"https://msins.in/"},
];
const chartData = [
  { month:"May", applications:12 }, { month:"Jun", applications:18 }, { month:"Jul", applications:14 },
  { month:"Aug", applications:25 }, { month:"Sep", applications:21 }, { month:"Oct", applications:29 }
];
const API_BASE_URL = "http://127.0.0.1:8000";

function mapApiApplication(row) {
  const statusMap = {
    "Pending": "Pending",
    "Under Review": "Under review",
    "Approved": "Approved",
    "Rejected": "Rejected",
  };
  return {
    apiId: row.id,
    id: `MIC-${String(row.id).padStart(4, "0")}`,
    name: row.scheme_name,
    department: "Relevant department",
    submitted: "—",
    status: statusMap[row.status] || row.status,
    updated: "—",
    category: "General",
    applicantName: row.applicant_name,
    description: row.description || "",
  };
}

const navGroups = [
  {label:"WORKSPACE", items:[
    {id:"dashboard",label:"Overview",icon:LayoutDashboard},
    {id:"business",label:"Business profile",icon:Building2},
    {id:"approvals",label:"Approval navigator",icon:ClipboardCheck},
    {id:"applications",label:"My applications",icon:Files},
  ]},
  {label:"RESOURCES", items:[
    {id:"documents",label:"Document centre",icon:FileText},
    {id:"schemes",label:"Schemes & incentives",icon:Landmark},
    {id:"compliance",label:"Compliance calendar",icon:CalendarClock},
  ]},
  {label:"MANAGEMENT", items:[
    {id:"admin",label:"Department workspace",icon:ShieldCheck},
  ]}
];
const pageTitles = {
  dashboard:["Overview","Your industrial approvals at a glance."],
  business:["Business profile","Manage the details used to personalize your approval checklist."],
  approvals:["Approval navigator","Permissions recommended for your business, ordered by when you need them."],
  applications:["My applications","Track application progress and follow up on required actions."],
  documents:["Document centre","Keep your supporting documents organized in one place."],
  schemes:["Schemes & incentives","Explore relevant support programmes and verify eligibility."],
  compliance:["Compliance calendar","Keep track of upcoming renewal and compliance tasks."],
  admin:["Department workspace","A demonstration workspace for reviewing application workflows."]
};
function Status({value}) {
  const cls = value.toLowerCase().replaceAll(" ","-");
  return <span className={`status status-${cls}`}><span className="status-dot"/>{value}</span>;
}
function Button({children,variant="primary",onClick,icon:Icon,disabled=false}) {
  return <button disabled={disabled} className={`btn btn-${variant}`} onClick={onClick}>{Icon&&<Icon size={16}/>}{children}</button>;
}
function Metric({label,value,detail,icon:Icon,tone="blue"}) {
  return <div className="metric-card"><div className={`metric-icon ${tone}`}><Icon size={19}/></div><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-detail">{detail}</div></div>;
}
function EmptyState({title,detail}) {
  return <div className="empty-state"><FileText size={28}/><strong>{title}</strong><span>{detail}</span></div>;
}
export default function App() {
  const [page,setPage] = useState("dashboard");
  const [mobileNav,setMobileNav] = useState(false);
  const [search,setSearch] = useState("");
  const [applications,setApplications] = useState(initialApplications);
  const [profile,setProfile] = useState({businessName:"Western Precision Components",ownerName:"",email:"",phone:"",industry:"Automotive components",location:"Pimpri-Chinchwad, Pune",stage:"Planning expansion",investment:"₹5–25 crore",employees:"51–100",siteType:"MIDC plot — already held",activities:["construction","newPower","hazWaste","contractLabour"]});
  const [businessProfileId,setBusinessProfileId] = useState(null);
  const [savedProfile,setSavedProfile] = useState(false);
  const [showNewApplication,setShowNewApplication] = useState(false);
  const [newApproval,setNewApproval] = useState("Consent to Establish");
  const [toast,setToast] = useState("");
  const [filter,setFilter] = useState("All");
  const [documentList,setDocumentList] = useState([
    {name:"Company profile.pdf",size:"248 KB",date:"10 Oct 2026",status:"Available"},
    {name:"Project report.pdf",size:"1.2 MB",date:"08 Oct 2026",status:"Available"},
    {name:"Site layout drawing.pdf",size:"680 KB",date:"06 Oct 2026",status:"Needs review"}
  ]);
  const [notificationsOpen,setNotificationsOpen] = useState(false);
  const [schemeSearch,setSchemeSearch] = useState("");
  const [businessMenuOpen,setBusinessMenuOpen] = useState(false);
  const [storageLoaded,setStorageLoaded] = useState(false);
  const [completed,setCompleted] = useState([]);
  const [approvalView,setApprovalView] = useState("recommended");
  const [dashboardStats,setDashboardStats] = useState({totalApplications:0,pendingApplications:0,approvedApplications:0});

  // Load application records and dashboard totals from the FastAPI backend.
  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      try {
        const [applicationsResponse, dashboardResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/api/applications/`),
          fetch(`${API_BASE_URL}/api/dashboard`),
        ]);
        if (!applicationsResponse.ok) throw new Error(`Applications API returned ${applicationsResponse.status}`);
        if (!dashboardResponse.ok) throw new Error(`Dashboard API returned ${dashboardResponse.status}`);
        const apiApplications = await applicationsResponse.json();
        const stats = await dashboardResponse.json();
        if (!cancelled) {
          setApplications(apiApplications.map(mapApiApplication));
          setDashboardStats(stats);
        }

        // Load the saved business profile separately so a profile error cannot block the dashboard.
        try {
          const businessResponse = await fetch(`${API_BASE_URL}/api/business/`);
          if (businessResponse.ok) {
            const businessRows = await businessResponse.json();
            if (!cancelled && Array.isArray(businessRows) && businessRows.length > 0) {
              const row = businessRows[0];
              setBusinessProfileId(row.id);
              setProfile(current => ({
                ...current,
                businessName: row.business_name ?? current.businessName,
                ownerName: row.owner_name ?? current.ownerName,
                email: row.email ?? current.email,
                phone: row.phone ?? current.phone,
                industry: row.industry ?? current.industry,
                location: row.address ?? current.location,
              }));
            }
          }
        } catch (businessError) {
          console.warn("Business profile could not be loaded:", businessError);
        }
      } catch (error) {
        if (!cancelled) {
          setToast(`Backend connection failed: ${error.message}. Check that FastAPI is running.`);
        }
      } finally {
        if (!cancelled) setStorageLoaded(true);
      }
    };

    // Keep non-application prototype preferences locally; applications come from the API.
    try {
      const saved = localStorage.getItem("mahaindustry-demo-v1");
      if (saved) {
        const data = JSON.parse(saved);
        if (data.profile && typeof data.profile === "object") setProfile(current => ({ ...current, ...data.profile }));
        if (Array.isArray(data.completed)) setCompleted(data.completed);
        if (Array.isArray(data.documentList)) setDocumentList(data.documentList);
      }
    } catch { /* Ignore unavailable or invalid browser storage. */ }

    loadData();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!storageLoaded) return;
    try { localStorage.setItem("mahaindustry-demo-v1", JSON.stringify({ profile, documentList, completed })); }
    catch { /* App remains usable if browser storage is disabled. */ }
  }, [profile, documentList, completed, storageLoaded]);

  const exportApplications = () => {
    const columns = ["id", "name", "department", "submitted", "status", "updated", "category"];
    const csv = [columns.join(","), ...applications.map(row => columns.map(key => `"${String(row[key] ?? "").replaceAll('"', '""')}"`).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a"); link.href = url; link.download = "mahaindustry-demo-applications.csv"; link.click(); URL.revokeObjectURL(url);
    notify("Application register exported as CSV.");
  };

  const notify = (message) => { setToast(message); window.setTimeout(()=>setToast(""),3000); };
  const filteredApps = useMemo(()=>applications.filter(a => {
    const matchesSearch = `${a.id} ${a.name} ${a.department} ${a.status}`.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter==="All" || a.status===filter;
    return matchesSearch && matchesFilter;
  }),[applications,search,filter]);
  const filteredApprovals = useMemo(()=>approvals.filter(a => `${a.name} ${a.dept} ${a.category}`.toLowerCase().includes(search.toLowerCase())),[search]);
  const filteredSchemes = schemes.filter(s=>`${s.name} ${s.tag} ${s.description}`.toLowerCase().includes(schemeSearch.toLowerCase()));
  const go = (id)=>{setPage(id);setMobileNav(false);setSearch("");};
  const recs = useMemo(()=>recommendApprovals(profile),[profile]);
  const roadmap = useMemo(()=>summarizeRoadmap(recs,completed),[recs,completed]);
  const hasDraft = (r) => applications.some(a=>[r.name,...(r.aliases||[])].includes(a.name));
  const toggleDone = (id) => setCompleted(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);
  const toggleActivity = (id) => { setProfile(p=>{const cur=p.activities||[];return {...p,activities:cur.includes(id)?cur.filter(x=>x!==id):[...cur,id]};}); setSavedProfile(false); };
  const applyIndustryHints = () => { setProfile(p=>({...p,activities:Array.from(new Set([...(p.activities||[]).filter(x=>x==="construction"),...(INDUSTRY_HINTS[p.industry]||[])]))})); notify(`Typical activities for ${profile.industry} selected. Adjust them to match your business.`); };
  const exportRoadmap = () => {
    const rows = roadmapRows(recs);
    if (!rows.length) { notify("No recommendations to export yet."); return; }
    const columns = Object.keys(rows[0]);
    const csv = [columns.join(","), ...rows.map(row => columns.map(k => `"${String(row[k] ?? "").replaceAll('"','""')}"`).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"}));
    const link = document.createElement("a"); link.href = url; link.download = "mahaindustry-approval-roadmap.csv"; link.click(); URL.revokeObjectURL(url);
    notify("Approval roadmap exported as CSV.");
  };
  const postApplication = async (name, why) => {
    const response = await fetch(`${API_BASE_URL}/api/applications/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        applicant_name: profile.businessName || "Workspace user",
        scheme_name: name,
        description: `Industry: ${profile.industry || "Not specified"}; Location: ${profile.location || "Not specified"}${why ? `; Recommended because: ${why}` : ""}`.slice(0,480),
      }),
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      throw new Error(detail.detail || `Request failed (${response.status})`);
    }
    const created = await response.json();
    setApplications(prev => [mapApiApplication(created), ...prev]);
    setDashboardStats(prev => ({ ...prev, totalApplications: prev.totalApplications + 1, pendingApplications: prev.pendingApplications + 1 }));
    return created;
  };
  const createApplication = async () => {
    try {
      await postApplication(newApproval);
      setShowNewApplication(false);
      setPage("applications");
      notify("Application saved to the backend database.");
    } catch (error) {
      notify(`Could not create application: ${error.message}`);
    }
  };
  const startDraftFor = async (rec) => {
    try { await postApplication(rec.name, rec.why); notify(`Draft created for ${rec.name}.`); }
    catch (error) { notify(`Could not create draft: ${error.message}`); }
  };
  const createDraftsFor = async (list) => {
    const todo = list.filter(r=>!hasDraft(r));
    if (!todo.length) { notify("Drafts already exist for these permissions."); return; }
    let ok = 0;
    for (const r of todo) {
      try { await postApplication(r.name, r.why); ok += 1; }
      catch (error) { notify(`Stopped at "${r.name}": ${error.message}`); break; }
    }
    if (ok) notify(`${ok} draft application${ok>1?"s":""} created from your recommendations.`);
  };
  const saveBusinessProfile = async () => {
    const payload = {
      business_name: profile.businessName.trim(),
      owner_name: profile.ownerName.trim(),
      email: profile.email.trim(),
      phone: profile.phone.trim(),
      industry: profile.industry,
      address: profile.location.trim(),
    };

    try {
      const response = await fetch(
        businessProfileId
          ? `${API_BASE_URL}/api/business/${businessProfileId}`
          : `${API_BASE_URL}/api/business/`,
        {
          method: businessProfileId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        throw new Error(detail.detail || `Request failed (${response.status})`);
      }
      const saved = await response.json();
      setBusinessProfileId(saved.id);
      setSavedProfile(true);
      notify("Business profile saved to the backend database.");
    } catch (error) {
      notify(`Could not save business profile: ${error.message}`);
    }
  };

  const handleUpload = (event) => {
    const files = Array.from(event.target.files||[]);
    if(!files.length) return;
    setDocumentList(prev=>[...files.map(f=>({name:f.name,size:f.size>1048576?`${(f.size/1048576).toFixed(1)} MB`:`${Math.max(1,Math.round(f.size/1024))} KB`,date:"15 Oct 2026",status:"Pending review (demo)"})),...prev]);
    notify(`${files.length} file${files.length>1?"s":""} added to this demo session.`);
    event.target.value="";
  };
  const updateStatus = async (id,status) => {
    const application = applications.find(item => item.id === id);
    if (!application?.apiId) {
      notify("This record is not linked to a backend application.");
      return;
    }
    const apiStatus = status === "Under review" ? "Under Review" : status === "Pending" ? "Pending" : status;
    if (!["Pending", "Under Review", "Approved", "Rejected"].includes(apiStatus)) {
      notify("Choose Pending, Under review, Approved or Rejected for backend status updates.");
      return;
    }
    try {
      const response = await fetch(`${API_BASE_URL}/api/applications/${application.apiId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: apiStatus }),
      });
      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        throw new Error(detail.detail || `Request failed (${response.status})`);
      }
      const updated = await response.json();
      setApplications(prev => prev.map(item => item.id === id ? mapApiApplication(updated) : item));
      notify("Application status saved to the backend database.");
    } catch (error) {
      notify(`Could not update status: ${error.message}`);
    }
  };

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav?"sidebar-open":""}`}>
      <div className="brand">
        <div className="brand-mark"><Factory size={23}/></div>
        <div><div className="brand-name">MahaIndustry</div><div className="brand-sub">CONNECT · PROTOTYPE</div></div>
        <button className="icon-btn sidebar-close" onClick={()=>setMobileNav(false)} aria-label="Close menu"><X size={18}/></button>
      </div>
      <div className="portal-label"><span className="online-dot"/> INDUSTRIAL SERVICES PORTAL</div>
      <nav className="side-nav">
        {navGroups.map(group=><div className="nav-group" key={group.label}>
          <div className="nav-group-label">{group.label}</div>
          {group.items.map(item=>{const Icon=item.icon;return <button key={item.id} className={`nav-item ${page===item.id?"active":""}`} onClick={()=>go(item.id)}><Icon size={18}/><span>{item.label}</span>{item.id==="applications"&&<span className="nav-count">{applications.length}</span>}</button>;})}
        </div>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card"><div className="help-icon"><CircleHelp size={18}/></div><strong>Need assistance?</strong><p>Find guidance on approvals and compliance.</p><button onClick={()=>notify("Help centre is a demo placeholder. Add an official support link before deployment.")}>Visit help centre <ArrowUpRight size={14}/></button></div>
        <button className="nav-item" onClick={()=>notify("Settings are not connected in this prototype.")}><Settings size={18}/><span>Settings</span></button>
        <div className="sidebar-foot"><span className="emblem">MH</span><div><strong>Maharashtra</strong><small>Industrial services · Demo</small></div></div>
      </div>
    </aside>

    {mobileNav&&<div className="mobile-overlay" onClick={()=>setMobileNav(false)}/>}
    <main className="main-area">
      <header className="topbar">
        <div className="topbar-left">
          <button className="icon-btn mobile-menu" onClick={()=>setMobileNav(true)} aria-label="Open menu"><Menu size={20}/></button>
          <div className="breadcrumb">Home <ChevronRight size={14}/> <strong>{pageTitles[page][0]}</strong></div>
        </div>
        <div className="topbar-actions">
          <div className="search-box"><Search size={16}/><input aria-label="Search" placeholder="Search applications, services..." value={search} onChange={e=>setSearch(e.target.value)}/><kbd>⌘ K</kbd></div>
          <div className="top-action-wrap"><button className={`icon-btn notification-btn ${notificationsOpen?"selected":""}`} onClick={()=>setNotificationsOpen(!notificationsOpen)} aria-label="Notifications"><Bell size={19}/><i/></button>
          {notificationsOpen&&<div className="notification-popover"><strong>Notifications</strong><div className="notice-row"><CircleAlert size={17}/><span><b>Action required</b><small>Factory Plan Approval needs a document review.</small></span></div><div className="notice-row"><Clock3 size={17}/><span><b>Upcoming task</b><small>Review compliance dates for your business.</small></span></div><button onClick={()=>{setNotificationsOpen(false);go("compliance");}}>View compliance calendar <ArrowRight size={14}/></button></div>}</div>
          <div className="top-divider"/>
          <button className="user-menu" onClick={()=>setBusinessMenuOpen(!businessMenuOpen)}><div className="avatar">WP</div><div className="user-meta"><strong>Workspace user</strong><small>Business account</small></div><ChevronDown size={15}/></button>
          {businessMenuOpen&&<div className="user-popover"><strong>Demo workspace</strong><span>Western Precision Components</span><button onClick={()=>{setBusinessMenuOpen(false);go("business");}}>Edit business profile</button><button onClick={()=>{setBusinessMenuOpen(false);notify("Sign-out is disabled in this frontend demo.");}}>Sign out</button></div>}
        </div>
      </header>

      <div className="page-content">
        <div className="page-heading"><div><div className="eyebrow">MAHARASHTRA · INDUSTRIAL SERVICES</div><h1>{pageTitles[page][0]}</h1><p>{pageTitles[page][1]}</p></div><div className="heading-actions"><span className="demo-pill"><span/> DEMO ENVIRONMENT</span>{page==="applications"&&<Button icon={Plus} onClick={()=>setShowNewApplication(true)}>New application</Button>}{page==="documents"&&<label className="btn btn-primary upload-label"><Upload size={16}/> Upload document<input type="file" multiple onChange={handleUpload} hidden/></label>}</div></div>

        {page==="dashboard"&&<div className="page-stack">
          <div className="welcome-banner"><div className="welcome-copy"><span className="welcome-tag"><Activity size={14}/> BUSINESS OVERVIEW</span><h2>Good morning, welcome back.</h2><p>Here is the latest overview of your industrial approval journey.</p><Button variant="light" icon={ClipboardCheck} onClick={()=>go("approvals")}>Explore approvals <ArrowRight size={15}/></Button></div><div className="welcome-graphic"><div className="graphic-circle circle-one"/><div className="graphic-circle circle-two"/><div className="graphic-document"><FileCheck2 size={43}/><span/><span/><span/></div><div className="graphic-check"><Check size={18}/></div></div></div>
          <div className="metrics-grid">
            <Metric label="Total applications" value={dashboardStats.totalApplications} detail="From backend database" icon={Files} tone="blue"/>
            <Metric label="Pending review" value={applications.filter(a=>["Pending","Under review","Submitted"].includes(a.status)).length} detail="Awaiting next update" icon={Clock3} tone="amber"/>
            <Metric label="Approved" value={dashboardStats.approvedApplications} detail="From backend database" icon={CheckCircle2} tone="green"/>
            <Metric label="Action required" value={applications.filter(a=>a.status==="Action required").length} detail="Needs your attention" icon={CircleAlert} tone="red"/>
          </div>
          <section className="roadmap-strip"><div className="roadmap-strip-copy"><span className="welcome-tag dark"><Sparkles size={14}/> PERMISSION ROADMAP</span><h3>{recs.length} permissions identified for {profile.businessName||"your business"}</h3><p>{roadmap.counts.mandatory} mandatory · {roadmap.counts.likely} likely required · {roadmap.counts.check} to check. {roadmap.done} of {recs.length} marked complete.</p></div><div className="roadmap-strip-side"><div className="progress-track" aria-label={`${roadmap.percent}% complete`}><i style={{width:`${roadmap.percent}%`}}/></div><Button icon={ListChecks} onClick={()=>{setApprovalView("recommended");go("approvals");}}>Open my roadmap</Button></div></section>
          <div className="dashboard-grid">
            <section className="panel applications-panel"><div className="panel-header"><div><h3>Recent applications</h3><p>Latest activity across your tracked applications</p></div><button className="text-link" onClick={()=>go("applications")}>View all <ArrowRight size={15}/></button></div><ApplicationTable applications={applications.slice(0,4)} onOpen={(a)=>notify(`${a.id}: ${a.name} — ${a.status} (demo record).`)}/></section>
            <section className="panel action-panel"><div className="panel-header"><div><h3>Action required</h3><p>Items that may need your attention</p></div><span className="small-count">{applications.filter(a=>a.status==="Action required").length}</span></div>
              {applications.filter(a=>a.status==="Action required").map(a=><div className="action-item" key={a.id}><div className="action-symbol"><CircleAlert size={18}/></div><div className="action-copy"><strong>{a.name}</strong><span>{a.id}</span><small>Review requested document list</small></div><button className="icon-btn" onClick={()=>go("applications")}><ChevronRight size={17}/></button></div>)}
              <div className="action-item"><div className="action-symbol neutral"><CalendarDays size={18}/></div><div className="action-copy"><strong>Review compliance dates</strong><span>Business compliance</span><small>Check upcoming tasks and renewals</small></div><button className="icon-btn" onClick={()=>go("compliance")}><ChevronRight size={17}/></button></div>
              <button className="outline-wide" onClick={()=>go("compliance")}>Open compliance calendar <ArrowRight size={15}/></button>
            </section>
          </div>
          <div className="dashboard-grid lower-grid">
            <section className="panel chart-panel"><div className="panel-header"><div><h3>Application activity</h3><p>Illustrative monthly activity · sample data</p></div><span className="chart-legend"><i/> Applications</span></div><div className="chart-area"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} margin={{top:10,right:8,left:-20,bottom:0}}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8edf2"/><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fill:"#738195",fontSize:12}}/><YAxis axisLine={false} tickLine={false} tick={{fill:"#738195",fontSize:12}}/><Tooltip contentStyle={{borderRadius:10,border:"1px solid #e5eaf0",fontSize:12}}/><Bar dataKey="applications" fill="#2865a5" radius={[5,5,0,0]} maxBarSize={32}/></BarChart></ResponsiveContainer></div></section>
            <section className="panel profile-panel"><div className="panel-header"><div><h3>Business profile</h3><p>Used to personalize your checklist</p></div><button className="icon-btn" onClick={()=>go("business")}><ArrowUpRight size={17}/></button></div><div className="profile-summary"><div className="profile-building"><Factory size={23}/></div><div><strong>{profile.businessName}</strong><span>{profile.industry}</span></div></div><div className="profile-details"><div><MapPin size={15}/><span>{profile.location}</span></div><div><BriefcaseBusiness size={15}/><span>{profile.investment} investment</span></div><div><Building2 size={15}/><span>{profile.employees} employees</span></div></div><button className="outline-wide" onClick={()=>go("business")}>View business profile <ArrowRight size={15}/></button></section>
          </div>
          <div className="disclaimer"><Info size={16}/><span><strong>Prototype notice:</strong> This is an independent demonstration using sample records. It is not an official Government of Maharashtra service and does not submit applications to government departments.</span></div>
        </div>}

        {page==="business"&&<div className="form-layout">
          <section className="panel form-panel"><div className="panel-header"><div><h3>Business information</h3><p>Keep your organization details up to date.</p></div><span className="section-step">01 / PROFILE</span></div><form onSubmit={e=>{e.preventDefault();saveBusinessProfile();}} className="business-form">
            <div className="form-section-title"><Building2 size={17}/> Organization details</div>
            <label className="field full"><span>Business / organization name <b>*</b></span><input required value={profile.businessName} onChange={e=>{setProfile({...profile,businessName:e.target.value});setSavedProfile(false);}}/></label>
            <div className="form-row">
              <label className="field"><span>Owner / contact person <b>*</b></span><input required value={profile.ownerName} onChange={e=>{setProfile({...profile,ownerName:e.target.value});setSavedProfile(false);}} placeholder="Full name"/></label>
              <label className="field"><span>Email address <b>*</b></span><input required type="email" value={profile.email} onChange={e=>{setProfile({...profile,email:e.target.value});setSavedProfile(false);}} placeholder="name@example.com"/></label>
            </div>
            <label className="field full"><span>Phone number <b>*</b></span><input required type="tel" value={profile.phone} onChange={e=>{setProfile({...profile,phone:e.target.value});setSavedProfile(false);}} placeholder="10-digit phone number"/></label>
            <div className="form-row"><label className="field"><span>Industry / sector <b>*</b></span><select required value={profile.industry} onChange={e=>setProfile({...profile,industry:e.target.value})}>{INDUSTRIES.map(i=><option key={i}>{i}</option>)}</select></label><label className="field"><span>Business stage</span><select value={profile.stage} onChange={e=>setProfile({...profile,stage:e.target.value})}><option>Planning expansion</option><option>Planning a new unit</option><option>Under construction</option><option>Operational</option></select></label></div>
            <div className="form-section-title"><MapPin size={17}/> Location and scale</div>
            <label className="field full"><span>Business location <b>*</b></span><input required value={profile.location} onChange={e=>setProfile({...profile,location:e.target.value})}/><small>Enter city, district or industrial area. This prototype does not verify addresses.</small></label>
            <div className="form-row"><label className="field"><span>Planned investment</span><select value={profile.investment} onChange={e=>setProfile({...profile,investment:e.target.value})}><option>Below ₹1 crore</option><option>₹1–5 crore</option><option>₹5–25 crore</option><option>₹25–100 crore</option><option>Above ₹100 crore</option></select></label><label className="field"><span>Employee range</span><select value={profile.employees} onChange={e=>setProfile({...profile,employees:e.target.value})}><option>1–10</option><option>11–50</option><option>51–100</option><option>101–500</option><option>500+</option></select></label></div>
            <label className="field full"><span>Site type</span><select value={profile.siteType||"Not decided yet"} onChange={e=>{setProfile({...profile,siteType:e.target.value});setSavedProfile(false);}}>{SITE_TYPES.map(t=><option key={t}>{t}</option>)}</select><small>Where you operate changes the authority and approval path.</small></label>
            <div className="form-section-title activity-title"><ListChecks size={17}/> Activities that trigger approvals</div>
            <div className="activity-head"><small>Tick everything that applies. These answers decide which permissions are recommended.</small><button type="button" className="text-link" onClick={applyIndustryHints}><Sparkles size={14}/> Suggest for {profile.industry}</button></div>
            <div className="activity-grid">{ACTIVITY_OPTIONS.map(o=>{const on=(profile.activities||[]).includes(o.id);return <label key={o.id} className={`activity-chip ${on?"on":""}`}><input type="checkbox" checked={on} onChange={()=>toggleActivity(o.id)}/><span><b>{o.label}</b><small>{o.hint}</small></span></label>;})}</div>
            {savedProfile&&<div className="success-inline"><CheckCircle2 size={16}/> Profile saved to the backend database.</div>}
            <div className="form-footer"><span><Info size={14}/> Changes are saved to the backend database.</span><Button icon={Check} >Save profile</Button></div>
          </form></section>
          <aside className="panel side-info-panel"><div className="info-icon"><ShieldCheck size={23}/></div><h3>Why we ask for this</h3><p>Your business profile can help personalize the list of approvals and schemes to investigate.</p><div className="info-note"><Info size={16}/><span>Recommendations must be checked against current official rules. This demo does not determine legal eligibility.</span></div><div className="live-reco"><Sparkles size={17}/><div><strong>{recs.length} permissions identified</strong><span>{roadmap.counts.mandatory} mandatory · {roadmap.counts.likely} likely · {roadmap.counts.check} to check</span></div><button type="button" className="text-link" onClick={()=>{setApprovalView("recommended");go("approvals");}}>View roadmap <ArrowRight size={14}/></button></div><h4>Profile checklist</h4><div className="checklist-row"><CheckCircle2 size={16}/><span>Organization details</span><b>Added</b></div><div className="checklist-row"><CheckCircle2 size={16}/><span>Industry sector</span><b>Added</b></div><div className="checklist-row"><CircleDot size={16}/><span>Official verification</span><b>Not connected</b></div></aside>
        </div>}

        {page==="approvals"&&<div className="page-stack"><div className="view-tabs" role="tablist"><button role="tab" aria-selected={approvalView==="recommended"} className={approvalView==="recommended"?"on":""} onClick={()=>setApprovalView("recommended")}><Sparkles size={15}/> Recommended for my business <b>{recs.length}</b></button><button role="tab" aria-selected={approvalView==="all"} className={approvalView==="all"?"on":""} onClick={()=>setApprovalView("all")}><ClipboardCheck size={15}/> Full catalogue <b>{approvals.length}</b></button></div>{approvalView==="recommended"?<Roadmap profile={profile} recs={recs} roadmap={roadmap} completed={completed} onToggleDone={toggleDone} hasDraft={hasDraft} onStart={startDraftFor} onCreateAll={createDraftsFor} onExport={exportRoadmap} onEditProfile={()=>go("business")}/>:<div className="page-stack"><div className="info-banner"><Info size={18}/><div><strong>Guidance only — verify before applying</strong><p>This is an illustrative list. Requirements depend on activity, location and current law. Confirm applicability with the responsible authority and official portal.</p></div></div><div className="section-toolbar"><div><strong>Explore approval types</strong><span>{filteredApprovals.length} services in the sample catalogue</span></div><button className="filter-btn" onClick={()=>setSearch("")}><RotateCcw size={15}/> Reset search</button></div><div className="approval-grid">{filteredApprovals.map((a,i)=><article className="approval-card" key={a.name}><div className="approval-card-top"><div className="approval-icon"><ClipboardCheck size={20}/></div><span className="approval-category">{a.category}</span></div><h3>{a.name}</h3><p>{a.description}</p><div className="approval-meta"><div><Landmark size={15}/><span>{a.dept}</span></div><div><Files size={15}/><span>{a.docs} indicative document groups</span></div><div><Clock3 size={15}/><span>{a.timing}</span></div></div><div className="approval-card-footer"><button className="text-link" onClick={()=>notify(`${a.name}: illustrative guidance only. Verify official requirements before relying on it.`)}>View guidance <ArrowRight size={15}/></button><Button variant="outline" onClick={()=>{setNewApproval(a.name);setShowNewApplication(true);}}>Start draft</Button></div></article>)}</div>{filteredApprovals.length===0&&<EmptyState title="No approval types found" detail="Try a different search term."/>}</div>}</div>}

        {page==="applications"&&<div className="page-stack"><div className="metrics-grid compact-metrics"><Metric label="All applications" value={applications.length} detail="Tracked in this demo" icon={Files}/><Metric label="Under review" value={applications.filter(a=>a.status==="Under review").length} detail="Awaiting department update" icon={Clock3} tone="amber"/><Metric label="Approved" value={applications.filter(a=>a.status==="Approved").length} detail="Demo status only" icon={CheckCircle2} tone="green"/><Metric label="Action required" value={applications.filter(a=>a.status==="Action required").length} detail="Review next steps" icon={CircleAlert} tone="red"/></div><section className="panel table-panel"><div className="panel-header table-header"><div><h3>Application register</h3><p>Search, filter and review your tracked applications.</p></div><div className="table-tools"><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filter by status"><option>All</option><option>Pending</option><option>Under review</option><option>Approved</option><option>Rejected</option></select><Button variant="outline" icon={Download} onClick={exportApplications}>Export CSV</Button><Button icon={Plus} onClick={()=>setShowNewApplication(true)}>New application</Button></div></div><ApplicationTable applications={filteredApps} onOpen={(a)=>notify(`${a.id}: ${a.name}. Latest demo status: ${a.status}.`)}/>{filteredApps.length===0&&<EmptyState title="No matching applications" detail="Change your search or status filter."/>}<div className="table-foot"><span>Showing {filteredApps.length} of {applications.length} records</span><span>Sample data · Not connected to government systems</span></div></section></div>}

        {page==="documents"&&<div className="page-stack"><div className="info-banner"><ShieldCheck size={18}/><div><strong>Document privacy</strong><p>Files selected here remain in this browser session and are not uploaded to a server. Do not add real sensitive documents to this prototype.</p></div></div><section className="upload-drop"><div className="upload-round"><Upload size={23}/></div><h3>Add supporting documents</h3><p>Select PDF, image or office files to demonstrate the upload workflow.</p><label className="btn btn-primary upload-label">Choose files<input type="file" multiple onChange={handleUpload} hidden/></label><small>Local demo only · No server upload</small></section><section className="panel table-panel"><div className="panel-header"><div><h3>Your documents</h3><p>{documentList.length} files listed in this session</p></div><Button variant="outline" icon={Download} onClick={()=>notify("A document export can be added when backend storage is implemented.")}>Export list</Button></div><div className="document-list">{documentList.map((d,i)=><div className="document-row" key={`${d.name}-${i}`}><div className="file-type"><FileText size={20}/></div><div className="document-name"><strong>{d.name}</strong><span>{d.size} · Added {d.date}</span></div><Status value={d.status}/><button className="icon-btn" onClick={()=>notify(`${d.name}: file metadata only in this demo.`)} aria-label="Document details"><MoreHorizontal size={18}/></button></div>)}</div></section></div>}

        {page==="schemes"&&<div className="page-stack"><div className="schemes-hero"><div><span className="welcome-tag"><Landmark size={14}/> SUPPORT DISCOVERY</span><h2>Find support for your business</h2><p>Explore programmes and verify current eligibility with official sources.</p></div><div className="schemes-art"><Landmark size={47}/></div></div><div className="scheme-search"><Search size={17}/><input value={schemeSearch} onChange={e=>setSchemeSearch(e.target.value)} placeholder="Search schemes, support or categories..."/></div><div className="scheme-grid">{filteredSchemes.map(s=><article className="scheme-card" key={s.name}><div className="scheme-top"><div className="scheme-icon"><Landmark size={20}/></div><span>{s.tag}</span></div><h3>{s.name}</h3><p>{s.description}</p><div className="eligibility-box"><strong>Eligibility to verify</strong><span>{s.eligibility}</span></div><div className="scheme-source"><span>Source: {s.source}</span><a href={s.link} target="_blank" rel="noreferrer">Official website <ExternalLink size={13}/></a></div></article>)}</div><div className="disclaimer"><Info size={16}/><span>These are discovery starting points, not confirmed scheme matches or a complete list of benefits. Verify current scheme names, dates, conditions and official application channels before making decisions.</span></div></div>}

        {page==="compliance"&&<div className="page-stack"><div className="calendar-summary"><div><div className="eyebrow">OCTOBER 2026</div><h2>Compliance overview</h2><p>Illustrative reminders for your business profile.</p></div><div className="calendar-total"><CalendarDays size={22}/><div><strong>3</strong><span>sample tasks</span></div></div></div><div className="metrics-grid"><Metric label="Upcoming tasks" value="2" detail="Within the next 30 days" icon={CalendarClock} tone="amber"/><Metric label="Completed" value="1" detail="In sample records" icon={CheckCircle2} tone="green"/><Metric label="Overdue" value="0" detail="No overdue demo tasks" icon={CircleAlert} tone="blue"/><Metric label="Tracked licences" value="3" detail="Illustrative only" icon={ShieldCheck}/></div><section className="panel calendar-panel"><div className="panel-header"><div><h3>Upcoming tasks</h3><p>Dates below are examples and must be replaced with verified obligations.</p></div><Button variant="outline" icon={Plus} onClick={()=>notify("Add reminder form can be connected to backend later.")}>Add reminder</Button></div><div className="timeline"><div className="timeline-date"><strong>20</strong><span>OCT</span></div><div className="timeline-content"><div className="timeline-line"/><div><strong>Review factory approval document list</strong><p>Check whether additional information has been requested.</p><span className="task-tag amber-tag">Follow-up · Sample task</span></div></div><button className="icon-btn" onClick={()=>notify("Reminder details are illustrative.")}><ChevronRight size={17}/></button></div><div className="timeline"><div className="timeline-date"><strong>25</strong><span>OCT</span></div><div className="timeline-content"><div className="timeline-line"/><div><strong>Review environmental consent requirements</strong><p>Confirm applicable consent category and timeline with the authority.</p><span className="task-tag blue-tag">Review · Sample task</span></div></div><button className="icon-btn" onClick={()=>notify("Reminder details are illustrative.")}><ChevronRight size={17}/></button></div><div className="timeline"><div className="timeline-date completed-date"><Check size={18}/></div><div className="timeline-content"><div><strong>Update business profile</strong><p>Business information entered in the demo profile.</p><span className="task-tag green-tag">Completed · Demo</span></div></div><button className="icon-btn" onClick={()=>go("business")}><ChevronRight size={17}/></button></div></section></div>}

        {page==="admin"&&<div className="page-stack"><div className="info-banner"><ShieldCheck size={18}/><div><strong>Demonstration admin workspace</strong><p>This is not an official government officer system. Status changes affect only the sample data in this browser session.</p></div></div><div className="metrics-grid"><Metric label="Total records" value={applications.length} detail="Sample application register" icon={Files}/><Metric label="Awaiting review" value={applications.filter(a=>["Pending","Submitted","Under review"].includes(a.status)).length} detail="Demo queue" icon={Clock3} tone="amber"/><Metric label="Action required" value={applications.filter(a=>a.status==="Action required").length} detail="Demo queue" icon={CircleAlert} tone="red"/><Metric label="Approved" value={applications.filter(a=>a.status==="Approved").length} detail="Demo status" icon={CheckCircle2} tone="green"/></div><section className="panel table-panel"><div className="panel-header"><div><h3>Application review queue</h3><p>Use the status selector to simulate a departmental workflow.</p></div><span className="admin-role"><ShieldCheck size={15}/> Demo administrator</span></div><div className="admin-table-wrap"><table className="data-table admin-table"><thead><tr><th>APPLICATION</th><th>DEPARTMENT</th><th>STATUS</th><th>LAST UPDATED</th><th>DEMO ACTION</th></tr></thead><tbody>{applications.map(a=><tr key={a.id}><td><strong>{a.name}</strong><small>{a.id}</small></td><td>{a.department}</td><td><Status value={a.status}/></td><td>{a.updated}</td><td><select value={a.status} onChange={e=>updateStatus(a.id,e.target.value)} aria-label={`Update ${a.id} status`}><option>Pending</option><option>Under review</option><option>Approved</option><option>Rejected</option></select></td></tr>)}</tbody></table></div></section><section className="panel admin-note"><h3>Before production use</h3><p>Official deployment requires an authorized operating department, role-based access, identity verification, audit trails, secure document handling, retention rules and an approved integration or procurement path.</p></section></div>}
      </div>
      <footer className="footer"><span>© 2026 MahaIndustry Connect · Independent prototype</span><span><ShieldCheck size={14}/> Secure design intent <i/> <button onClick={()=>notify("Privacy and terms pages need to be authored before public launch.")}>Privacy & terms</button></span></footer>
    </main>

    {showNewApplication&&<div className="modal-backdrop" onClick={()=>setShowNewApplication(false)}><div className="modal" onClick={e=>e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-header"><div><div className="eyebrow">APPLICATION WORKFLOW</div><h2 id="modal-title">Create a draft application</h2><p>Start a sample record for tracking in this demo.</p></div><button className="icon-btn" onClick={()=>setShowNewApplication(false)} aria-label="Close"><X size={19}/></button></div><div className="modal-body"><label className="field"><span>Approval type <b>*</b></span><select value={newApproval} onChange={e=>setNewApproval(e.target.value)}>{approvals.map(a=><option key={a.name}>{a.name}</option>)}</select></label><div className="modal-info"><Info size={17}/><span>This creates a local draft only. It does not submit an application to any department.</span></div></div><div className="modal-footer"><Button variant="outline" onClick={()=>setShowNewApplication(false)}>Cancel</Button><Button icon={Plus} onClick={createApplication}>Create draft</Button></div></div></div>}
    {toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}<button onClick={()=>setToast("")} aria-label="Dismiss"><X size={15}/></button></div>}
  </div>;
}
function ApplicationTable({applications,onOpen}) {
  return <div className="table-scroll"><table className="data-table"><thead><tr><th>APPLICATION</th><th>DEPARTMENT</th><th>SUBMITTED</th><th>STATUS</th><th></th></tr></thead><tbody>{applications.map(a=><tr key={a.id}><td><button className="app-name" onClick={()=>onOpen(a)}>{a.name}</button><small>{a.id}</small></td><td><span className="dept-name">{a.department}</span></td><td>{a.submitted}</td><td><Status value={a.status}/></td><td><button className="icon-btn" onClick={()=>onOpen(a)} aria-label={`Open ${a.name}`}><ChevronRight size={17}/></button></td></tr>)}</tbody></table></div>;
}

function Roadmap({profile,recs,roadmap,completed,onToggleDone,hasDraft,onStart,onCreateAll,onExport,onEditProfile}) {
  const [levelFilter,setLevelFilter] = useState("all");
  const [openIds,setOpenIds] = useState([]);
  const toggleOpen = (id) => setOpenIds(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);
  const visible = recs.filter(r=>levelFilter==="all"||r.level===levelFilter);
  const mandatoryAndLikely = recs.filter(r=>r.level!=="check");
  return <div className="page-stack">
    <section className="roadmap-hero">
      <div className="roadmap-hero-main">
        <span className="welcome-tag dark"><Sparkles size={14}/> PERSONALISED FOR YOUR PROFILE</span>
        <h2>{recs.length} permissions identified for {profile.businessName||"your business"}</h2>
        <p>{profile.industry} · {profile.stage} · {profile.siteType} · {profile.employees} employees · {profile.investment}</p>
        <div className="roadmap-actions"><Button icon={Plus} onClick={()=>onCreateAll(mandatoryAndLikely)}>Create drafts for all mandatory & likely ({mandatoryAndLikely.length})</Button><Button variant="outline" icon={Download} onClick={onExport}>Export roadmap</Button><Button variant="outline" icon={Building2} onClick={onEditProfile}>Edit profile answers</Button></div>
      </div>
      <div className="roadmap-hero-stats">
        {Object.entries(LEVELS).map(([key,l])=><button key={key} className={`level-stat ${key} ${levelFilter===key?"on":""}`} onClick={()=>setLevelFilter(levelFilter===key?"all":key)} title={l.help}><strong>{roadmap.counts[key]}</strong><span>{l.label}</span></button>)}
        <div className="progress-card"><span>{roadmap.done} of {recs.length} complete</span><div className="progress-track"><i style={{width:`${roadmap.percent}%`}}/></div></div>
      </div>
    </section>
    <div className="info-banner"><Info size={18}/><div><strong>Indicative guidance — verify before applying</strong><p>Recommendations are generated from the profile and activities you entered using illustrative rules. Thresholds, categories and authorities change; confirm each item with the responsible authority. Not legal advice.</p></div></div>
    {levelFilter!=="all"&&<div className="section-toolbar"><div><strong>Showing: {LEVELS[levelFilter].label}</strong><span>{LEVELS[levelFilter].help}</span></div><button className="filter-btn" onClick={()=>setLevelFilter("all")}><RotateCcw size={15}/> Show all</button></div>}
    {PHASES.map(phase=>{
      const items = visible.filter(r=>r.phase===phase.id);
      if(!items.length) return null;
      return <section className="phase-block" key={phase.id}>
        <div className="phase-head"><span className="phase-num">{phase.id}</span><div><h3>{phase.title}</h3><p>{phase.sub}</p></div><span className="phase-count">{items.length}</span></div>
        <div className="reco-list">{items.map(r=>{
          const isDone = completed.includes(r.id); const drafted = hasDraft(r); const isOpen = openIds.includes(r.id);
          return <article key={r.id} className={`reco-card level-${r.level} ${isDone?"is-done":""}`}>
            <button className={`reco-check ${isDone?"on":""}`} onClick={()=>onToggleDone(r.id)} aria-pressed={isDone} aria-label={`Mark ${r.name} as ${isDone?"not done":"done"}`}>{isDone&&<Check size={14}/>}</button>
            <div className="reco-body">
              <div className="reco-title"><h4>{r.name}</h4><span className={`level-badge ${r.level}`}>{LEVELS[r.level].label}</span><span className="approval-category">{r.category}</span></div>
              <div className="reco-why"><Sparkles size={14}/><span><b>Why this applies:</b> {r.why}</span></div>
              <div className="reco-meta"><span><Landmark size={14}/>{r.authority}</span><span><Clock3 size={14}/>{r.timing}</span></div>
              {isOpen&&<div className="reco-detail"><p>{r.description}</p><strong>Indicative documents</strong><ul>{r.docs.map(d=><li key={d}>{d}</li>)}</ul>{r.link&&<a href={r.link} target="_blank" rel="noreferrer">Official website <ExternalLink size={13}/></a>}</div>}
            </div>
            <div className="reco-actions"><button className="text-link" onClick={()=>toggleOpen(r.id)}>{isOpen?"Hide details":"Documents & details"}<ChevronDown size={14} className={isOpen?"flip":""}/></button><Button variant="outline" disabled={drafted} onClick={()=>onStart(r)}>{drafted?"Draft created":"Start draft"}</Button></div>
          </article>;
        })}</div>
      </section>;
    })}
    {visible.length===0&&<EmptyState title="No permissions in this view" detail="Change the filter, or add activities to your business profile."/>}
  </div>;
}
