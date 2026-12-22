import { useState, useEffect, useRef } from 'react';
import { HelpCircle, LogOut } from 'lucide-react';
import { EsgRecord, ModuleId, SubModuleTag } from './shared/types/esg';
import { MODULE_CONFIGS } from './shared/config/modulesRegistry';
import { useEsgStorage } from './shared/hooks/useEsgStorage';
import { useAuth } from './shared/hooks/useAuth';
import { exportEntireEsgCsv } from './shared/utils/csvExport';
import { exportEntireEsgPdf } from './shared/utils/pdfExport';
import { Sidebar } from './shared/components/layout/Sidebar';
import { SubModuleBar } from './shared/components/dashboard/SubModuleBar';
import { KpiSummary } from './shared/components/dashboard/KpiSummary';
import { DataTable } from './shared/components/dashboard/DataTable';
import { DotLoader } from './shared/components/common/DotLoader';
import { OverallDashboard } from './shared/components/dashboard/OverallDashboard';
import { AddDataModal } from './shared/components/modals/AddDataModal';
import { RecordDetailModal } from './shared/components/modals/RecordDetailModal';
import { Toast } from './shared/components/common/Toast';
import { AuthModal, AuthMode } from './shared/components/auth/AuthModal';
import { AuthLoadingScreen } from './shared/components/auth/AuthLoadingScreen';
import { LoginPage } from './shared/components/auth/LoginPage';
import { EsgMainPortal } from './shared/components/landing/EsgMainPortal';
import { GrievanceManagementPage } from './components/posh-management/GrievanceManagementPage';
import { EmployeeDetailsPage } from './components/employee-welfare/EmployeeDetailsPage';
import { EmployeeWelfarePage } from './components/employee-welfare/EmployeeWelfarePage';
import { BboPage } from './components/safety/BboPage';
import { BboFormModal } from './components/safety/BboFormModal';
import { MobileBboForm } from './components/safety/MobileBboForm';
import { NearMissPage } from './components/safety/NearMissPage';
import { NearMissFormModal } from './components/safety/NearMissFormModal';
import { IncidentReportPage } from './components/safety/IncidentReportPage';
import { IncidentReportFormModal } from './components/safety/IncidentReportFormModal';
import { CSRActivitiesPage } from './components/sustainability/CSRActivitiesPage';
import { EqualPayPage } from './components/sustainability/EqualPayPage';
import { CommunityImpactAssessmentPage } from './components/sustainability/CommunityImpactAssessmentPage';
import { PublicBboPage } from './components/public/PublicBboPage';
import { PublicBboQRPage } from './components/public/PublicBboQRPage';
import { PublicGrievancePage } from './components/public/PublicGrievancePage';
import { PublicGrievanceQRPage } from './components/public/PublicGrievanceQRPage';

export function App() {
  const { user, signIn, signUp, signOut } = useAuth();
  const { recordsByModule, upsertRecord, bulkUpsertRecords, deleteRecord } = useEsgStorage();

  // Main Portal (before login) -> redirects to Overall ESG Dashboard / Modules after login
  const [, setSurface] = useState<'portal' | 'modules'>('modules');
  const [activeView, setActiveView] = useState<'overview' | ModuleId>('overview');

  // Popup Sign-In & Sign-Up Modal state
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [authContext, setAuthContext] = useState<string | null>(null);
  const [pendingModule, setPendingModule] = useState<ModuleId | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedSubModule, setSelectedSubModule] = useState<SubModuleTag | null>(null);
  const [editingRecord, setEditingRecord] = useState<EsgRecord | null>(null);
  const [bboModalOpen, setBboModalOpen] = useState(false);
  const [bboEditingRecord, setBboEditingRecord] = useState<EsgRecord | null>(null);
  const [nearMissModalOpen, setNearMissModalOpen] = useState(false);
  const [nearMissEditingRecord, setNearMissEditingRecord] = useState<EsgRecord | null>(null);
  const [incidentModalOpen, setIncidentModalOpen] = useState(false);
  const [incidentEditingRecord, setIncidentEditingRecord] = useState<EsgRecord | null>(null);

  const [selectedRecord, setSelectedRecord] = useState<EsgRecord | null>(null);
  const [latestAddedId, setLatestAddedId] = useState<string | null>(null);
  const [activeSubFilter, setActiveSubFilter] = useState<string | null>(null);
  const [tableStatusFilter, setTableStatusFilter] = useState<string>('ALL');
  const [tableScopeFilter, setTableScopeFilter] = useState<string>('ALL');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isModuleLoading, setIsModuleLoading] = useState(false);
  const [authTransitionMode, setAuthTransitionMode] = useState<'signin' | 'signup' | null>(null);
  const authTransitionTimerRef = useRef<number | null>(null);
  const prevNavRef = useRef<{ module: ModuleId; sub: string | null }>({
    module: 'employeeWelfare',
    sub: null,
  });

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const isOverview = activeView === 'overview';
  const activeModule: ModuleId = isOverview ? 'employeeWelfare' : activeView;
  const activeConfig = MODULE_CONFIGS[activeModule];
  const activeRecords = recordsByModule[activeModule];
  // Employee Welfare generic page shows benefit records only (masters live on the Employee Details page)
  const genericRecords =
    activeModule === 'employeeWelfare'
      ? (activeRecords || []).filter((r) => r.subModuleCode !== 'EMP.D')
      : activeRecords;

  // Show the 4-dot loader briefly whenever the user switches module / submodule
  useEffect(() => {
    const prev = prevNavRef.current;
    if (prev.module === activeModule && prev.sub === activeSubFilter) return;
    prevNavRef.current = { module: activeModule, sub: activeSubFilter };
    setIsModuleLoading(true);
    const timer = setTimeout(() => setIsModuleLoading(false), 400);
    return () => clearTimeout(timer);
  }, [activeModule, activeSubFilter]);

  const handleSelectOverview = () => {
    setActiveView('overview');
    setLatestAddedId(null);
    setActiveSubFilter(null);
    setTableStatusFilter('ALL');
    setSurface('modules');
  };

  const handleSelectModule = (id: ModuleId) => {
    setActiveView(id);
    setLatestAddedId(null);
    const needsSubDefault =
      id === 'safety' || id === 'sustainability';
    setActiveSubFilter(needsSubDefault ? MODULE_CONFIGS[id].subModules[0]?.code || null : null);
    setTableStatusFilter('ALL');
    setSurface('modules');
  };

  const handleOpenEmployeeDetailsForm = () => {
    setSelectedSubModule({
      code: 'EMP.D',
      label: 'Employee Details',
      section: 'EMPLOYEE DETAILS',
      iconKey: 'users',
    });
    setEditingRecord(null);
    setIsModalOpen(true);
  };

  const handleOpenWelfareForm = () => {
    setSelectedSubModule({
      code: 'WEL',
      label: 'Employee Welfare',
      section: 'Employee Welfare',
      iconKey: 'heart',
    } as SubModuleTag);
    setEditingRecord(null);
    setIsModalOpen(true);
  };

  const handleSelectSubModule = (id: ModuleId, subCode: string) => {
    setActiveView(id);
    setLatestAddedId(null);
    setActiveSubFilter(subCode);
    setTableStatusFilter('ALL');
    setSurface('modules');
  };

  const redirectToModulesAfterAuth = (targetModule?: ModuleId | null) => {
    if (targetModule) {
      handleSelectModule(targetModule);
    } else {
      setSurface('modules');
    }
    setPendingModule(null);
  };

  useEffect(() => {
    return () => {
      if (authTransitionTimerRef.current !== null) {
        window.clearTimeout(authTransitionTimerRef.current);
      }
    };
  }, []);

  const triggerAuthTransition = (mode: 'signin' | 'signup', welcomeMsg: string) => {
    if (authTransitionTimerRef.current !== null) {
      window.clearTimeout(authTransitionTimerRef.current);
    }
    setAuthTransitionMode(mode);
    authTransitionTimerRef.current = window.setTimeout(() => {
      setAuthTransitionMode(null);
      authTransitionTimerRef.current = null;
      setToastMessage(welcomeMsg);
    }, 1700);
  };

  const handleOpenAuth = (mode: AuthMode, context?: string, targetModule?: ModuleId) => {
    setAuthMode(mode);
    setAuthContext(context || null);
    setPendingModule(targetModule || null);
    setAuthModalOpen(true);
  };

  const handleSignIn = async (email: string, password: string, rememberMe = true) => {
    const res = await signIn(email, password, rememberMe);
    if (res.ok && res.user) {
      setAuthModalOpen(false);
      redirectToModulesAfterAuth(pendingModule);
      triggerAuthTransition('signin', `Welcome back, ${res.user.fullName}.`);
    }
    return res;
  };

  const handleSignUp = async (payload: {
    fullName: string;
    email: string;
    password: string;
    company: string;
    role: string;
    sector: string;
  }) => {
    const res = await signUp(payload);
    if (res.ok && res.user) {
      setAuthModalOpen(false);
      redirectToModulesAfterAuth(pendingModule);
      triggerAuthTransition('signup', `Welcome to SUSTAIN 360, ${res.user.fullName}.`);
    }
    return res;
  };

  const handleSignOut = () => {
    if (authTransitionTimerRef.current !== null) {
      window.clearTimeout(authTransitionTimerRef.current);
      authTransitionTimerRef.current = null;
    }
    setAuthTransitionMode(null);
    signOut();
    setSurface('portal');
    setToastMessage('Signed out safely.');
  };

  const handleOpenAddPopup = (sub: SubModuleTag) => {
    setEditingRecord(null);
    setSelectedSubModule(sub);
    setIsModalOpen(true);
  };

  const handleOpenBboForm = (rec: EsgRecord | null) => {
    setBboEditingRecord(rec);
    setBboModalOpen(true);
  };

  const handleOpenNearMissForm = (rec: EsgRecord | null) => {
    setNearMissEditingRecord(rec);
    setNearMissModalOpen(true);
  };

  const handleOpenIncidentForm = (rec: EsgRecord | null) => {
    setIncidentEditingRecord(rec);
    setIncidentModalOpen(true);
  };

  // QR scan deep link (`#/safety/bbo/new`): open Safety > BBO and the New BBO form directly (mobile fill flow).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const intent = `${window.location.hash || ''} ${window.location.search || ''}`;
    if (!intent.includes('/safety/bbo/new') && !/[?&]bbo=new\b/.test(intent)) return;
    window.history.replaceState(null, '', window.location.pathname);
    setActiveView('safety');
    setLatestAddedId(null);
    setActiveSubFilter('SAF.B');
    setTableStatusFilter('ALL');
    setSurface('modules');
    handleOpenBboForm(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEditRecord = (rec: EsgRecord) => {
    if (rec.subModuleCode === 'SAF.B') {
      handleOpenBboForm(rec);
      return;
    }
    if (rec.subModuleCode === 'SAF.N' || rec.nearMissId) {
      handleOpenNearMissForm(rec);
      return;
    }
    if (rec.subModuleCode === 'SAF.A' || rec.incidentId) {
      handleOpenIncidentForm(rec);
      return;
    }
    if (rec.subModuleCode === 'EMP.D') {
      setEditingRecord(rec);
      setSelectedSubModule({
        code: 'EMP.D',
        label: 'Employee Details',
        section: 'EMPLOYEE DETAILS',
        iconKey: 'users',
      });
      setIsModalOpen(true);
      return;
    }
    const matchSub =
      activeConfig.subModules.find((s) => s.code === rec.subModuleCode) ||
      activeConfig.subModules[0];
    setEditingRecord(rec);
    setSelectedSubModule(matchSub);
    setIsModalOpen(true);
  };

  const handleSaveRecord = (savedRecord: EsgRecord, isEdit: boolean) => {
    upsertRecord(activeModule, savedRecord, isEdit);
    setLatestAddedId(savedRecord.id);
    setToastMessage(
      savedRecord.subModuleCode === 'SAF.B'
        ? 'BBO Observation saved successfully'
        : savedRecord.subModuleCode === 'SAF.N'
          ? 'Near Miss Report saved successfully'
          : savedRecord.subModuleCode === 'SAF.A'
            ? 'Incident Report saved successfully'
            : 'Saved successfully'
    );
  };

  const handleBulkImportEmployees = (records: EsgRecord[]) => {
    if (records.length === 0) return;
    bulkUpsertRecords('employeeDetails', records);
    setLatestAddedId(records[0].id);
    setToastMessage(
      `${records.length} employee record${records.length === 1 ? '' : 's'} imported successfully.`
    );
  };

  const handleDeleteRecord = (id: string) => {
    deleteRecord(activeModule, id);
    setToastMessage(
      activeModule === 'posh'
        ? 'Entry removed from Grievance Management.'
        : `Entry removed from ${activeConfig.shortName}.`
    );
  };

  const handleDeleteEmployeeRecord = (id: string) => {
    if ((recordsByModule.employeeDetails || []).some((r) => r.id === id)) {
      deleteRecord('employeeDetails', id);
    }
    if ((recordsByModule.employeeWelfare || []).some((r) => r.id === id)) {
      deleteRecord('employeeWelfare', id);
    }
    setToastMessage('Employee entry removed.');
  };

  const employeeDetailsRecords = [
    ...(recordsByModule.employeeDetails || []),
    ...(recordsByModule.employeeWelfare || []).filter(
      (r) => r.subModuleCode === 'EMP.D' || r.fullName || r.employeeId
    ),
  ].filter((r, i, arr) => arr.findIndex((x) => x.id === r.id) === i);
  const employeeDirectoryJson = JSON.stringify(employeeDetailsRecords);

  useEffect(() => {
    if (employeeDetailsRecords.length === 0) return;
    void fetch('/api/employee-directory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: employeeDetailsRecords }),
    }).catch(() => undefined);
  }, [employeeDirectoryJson]);

  // Public routes: grievance and BBO submission forms accessible without login
  // (QR-scanned mobile users land here directly).
  const publicPath = typeof window !== 'undefined' ? window.location.pathname : '';
  if (publicPath === '/public/grievance') {
    return <PublicGrievancePage />;
  }
  if (publicPath === '/public/bbo') {
    return <PublicBboPage />;
  }
  if (publicPath === '/grievance-qr') {
    return <PublicGrievanceQRPage />;
  }
  if (publicPath === '/bbo-qr') {
    return <PublicBboQRPage />;
  }

  // Site / Plant options synced with the Dashboard Site filter: config base
  // options plus every site value present across all module records.
  const dashboardSiteOptions = (() => {
    const base =
      MODULE_CONFIGS.employeeDetails.fields.find((f) => f.key === 'sitePlant')?.options || [];
    const set = new Set<string>(base);
    Object.values(recordsByModule)
      .flat()
      .forEach((r) => {
        const s = r.siteLocation || r.site || r.sitePlant || r.siteName;
        if (s && String(s).trim()) set.add(String(s).trim());
      });
    return Array.from(set).sort();
  })();

  const handleExportAllCsv = () => {
    exportEntireEsgCsv(recordsByModule);
    setToastMessage('Downloaded Entire ESG Report CSV.');
  };

  const handleExportAllPdf = () => {
    exportEntireEsgPdf(recordsByModule, user);
    setToastMessage('Downloaded Entire ESG Report PDF.');
  };

  const showPortal = false;

  // QR deep link (`?mobileBbo=1` or `#mobile-bbo`): standalone full-screen mobile BBO form
  // (no sidebar/workspace chrome, no sign-in gate) — checked before the desktop workspace renders.
  const isMobileBboView =
    typeof window !== 'undefined' &&
    (new URLSearchParams(window.location.search).get('mobileBbo') === '1' ||
      window.location.hash.includes('mobile-bbo'));
  if (isMobileBboView) {
    return (
      <MobileBboForm
        safetyRecords={recordsByModule.safety || []}
        employeeRecords={employeeDetailsRecords}
        onSubmitObservation={(record) => upsertRecord('safety', record, false)}
      />
    );
  }

  return (
    <>
      {showPortal ? (
        <EsgMainPortal
          user={user}
          onOpenAuth={handleOpenAuth}
          onEnterWorkspace={(targetModule) => {
            if (!user) {
              handleOpenAuth('signin', 'Sign in to access your SUSTAIN 360 workspace.', targetModule);
              return;
            }
            if (targetModule) handleSelectModule(targetModule);
            else setSurface('modules');
          }}
          onSignOut={handleSignOut}
          onNotify={(msg) => setToastMessage(msg)}
        />
      ) : (
        !user ? (
          <LoginPage
            onSignIn={handleSignIn}
            onSignUp={handleSignUp}
          />
        ) : authTransitionMode ? (
          <AuthLoadingScreen mode={authTransitionMode} userName={user.fullName} />
        ) : (
        <div
          className="module-fade-in flex min-h-screen flex-col text-slate-900 lg:flex-row"
          style={{ height: '100vh', maxHeight: '100vh', overflow: 'hidden' }}
        >
          {/* Left Sidebar: LOGO + DASHBOARD + SOCIAL dropdown */}
          <Sidebar
            activeModule={activeView}
            activeSubFilter={activeSubFilter}
            onSelectOverview={handleSelectOverview}
            onSelectModule={handleSelectModule}
            onSelectSubModule={handleSelectSubModule}
            onExportAllCsv={handleExportAllCsv}
            onExportAllPdf={handleExportAllPdf}
          />

          {/* Right Workspace */}
          <div
            style={{
              flex: '1 1 0%',
              minWidth: 0,
              height: '100vh',
              maxHeight: '100vh',
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: '#DFE6F0',
              overflow: 'hidden',
            }}
          >
            <header
              className="hidden h-[72px] shrink-0 items-center bg-white border-b border-slate-200 lg:flex"
              style={{
                height: 72,
                backgroundColor: '#FFFFFF',
                borderBottom: '1px solid #E2E8F0',
                padding: '0 20px',
                flexShrink: 0,
              }}
            >
              <div className="flex w-full items-center justify-between" style={{ gap: 14 }}>
                <div className="min-w-0">
                  <h2
                    className="truncate text-[18px] text-[#0F172A]"
                    style={{ fontWeight: 700, lineHeight: 1.2 }}
                  >
                    Dashboard
                  </h2>
                  <p
                    className="truncate text-[12px] text-[#64748B]"
                    style={{ fontWeight: 500, lineHeight: 1.2 }}
                  >
                    Overview / Dashboard
                  </p>
                </div>

                <div className="flex shrink-0 items-center" style={{ gap: 14 }}>
                  <button
                    type="button"
                    title="Help"
                    aria-label="Help"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] text-[#64748B] transition hover:bg-slate-50"
                  >
                    <HelpCircle className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    title="Sign Out"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-[14px] text-[13px] font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Sign Out</span>
                  </button>
                </div>
              </div>
            </header>

            <main
              style={{
                padding: '40px',
                flex: '1 1 auto',
                display: 'flex',
                flexDirection: 'column',
                minHeight: 0,
                backgroundColor: '#DFE6F0',
                width: '100%',
                minWidth: 0,
                boxSizing: 'border-box',
                overflowY: 'auto',
              }}
            >
              <div
                style={{
                  flex: '1 1 auto',
                  display: 'flex',
                  flexDirection: 'column',
                  backgroundColor: 'transparent',
                  minWidth: 0,
                  minHeight: 0,
                }}
              >
              {isModuleLoading ? (
                <div className="flex flex-1 items-center justify-center" style={{ minHeight: '50vh' }}>
                  <DotLoader />
                </div>
              ) : (
                <div
                  key={`${activeModule}-${activeSubFilter || 'all'}-${isOverview ? 'overview' : 'module'}`}
                  className="module-fade-in flex min-h-0 flex-1 flex-col"
                >
              {isOverview ? (
                <OverallDashboard
                  recordsByModule={recordsByModule}
                  user={user}
                  onNotify={(message) => setToastMessage(message)}
                  onExportAllCsv={handleExportAllCsv}
                  onExportAllPdf={handleExportAllPdf}
                  onSelectModule={(id) => {
                    handleSelectModule(id);
                  }}
                />
              ) : activeModule === 'posh' && activeSubFilter === 'POSH.G' ? (
                <GrievanceManagementPage
                  records={recordsByModule.posh || []}
                  employeeRecords={employeeDetailsRecords}
                  onSave={(record, isEdit) => {
                    upsertRecord('posh', record, isEdit);
                    setLatestAddedId(record.id);
                    setToastMessage(
                      isEdit
                        ? 'Grievance updated successfully.'
                        : 'Grievance registered successfully.'
                    );
                  }}
                  onDelete={handleDeleteRecord}
                  onSyncExternalRecords={(newRecords) =>
                    newRecords.forEach((record) => upsertRecord('posh', record, false))
                  }
                />
              ) : activeModule === 'employeeDetails' ||
                (activeModule === 'employeeWelfare' && activeSubFilter === 'EMP.D') ? (
                <EmployeeDetailsPage
                  records={employeeDetailsRecords}
                  onAdd={handleOpenEmployeeDetailsForm}
                  onView={(rec) => setSelectedRecord(rec)}
                  onEdit={handleEditRecord}
                  onDelete={handleDeleteEmployeeRecord}
                  author={user}
                />
              ) : activeModule === 'employeeWelfare' ? (
                <EmployeeWelfarePage
                  records={genericRecords}
                  onAdd={handleOpenWelfareForm}
                  onView={(rec) => setSelectedRecord(rec)}
                  onEdit={handleEditRecord}
                  onDelete={handleDeleteRecord}
                  onMarkComplete={(rec) => {
                    upsertRecord(
                      'employeeWelfare',
                      { ...rec, benefitStatus: 'Completed', status: 'Completed' },
                      true
                    );
                    setLatestAddedId(rec.id);
                    setToastMessage('Welfare record marked as Completed.');
                  }}
                  author={user}
                />
              ) : activeModule === 'safety' && activeSubFilter === 'SAF.B' ? (
                <BboPage
                  records={recordsByModule.safety || []}
                  latestAddedId={latestAddedId}
                  onAdd={() => handleOpenBboForm(null)}
                  onView={(rec) => setSelectedRecord(rec)}
                  onEdit={handleEditRecord}
                  onDelete={handleDeleteRecord}
                  onMarkClosed={(rec) => {
                    upsertRecord('safety', { ...rec, actionStatus: 'Closed', status: 'Closed' }, true);
                    setLatestAddedId(rec.id);
                    setToastMessage('BBO observation marked as closed.');
                  }}
                  onSyncExternalRecords={(items) => bulkUpsertRecords('safety', items)}
                />
              ) : activeModule === 'safety' && activeSubFilter === 'SAF.N' ? (
                <NearMissPage
                  records={recordsByModule.safety || []}
                  latestAddedId={latestAddedId}
                  onAdd={() => handleOpenNearMissForm(null)}
                  onView={(rec) => setSelectedRecord(rec)}
                  onEdit={handleEditRecord}
                  onDelete={handleDeleteRecord}
                  onMarkClosed={(rec) => {
                    upsertRecord(
                      'safety',
                      { ...rec, capaStatus: 'Closed', actionStatus: 'Closed', status: 'Closed' },
                      true
                    );
                    setLatestAddedId(rec.id);
                    setToastMessage('Near Miss report marked as closed.');
                  }}
                />
              ) : activeModule === 'safety' && activeSubFilter === 'SAF.A' ? (
                <IncidentReportPage
                  records={recordsByModule.safety || []}
                  latestAddedId={latestAddedId}
                  onAdd={() => handleOpenIncidentForm(null)}
                  onView={(rec) => setSelectedRecord(rec)}
                  onEdit={handleEditRecord}
                  onDelete={handleDeleteRecord}
                  onMarkClosed={(rec) => {
                    upsertRecord(
                      'safety',
                      {
                        ...rec,
                        investigationStatus: 'Closed',
                        capaStatus: 'Closed',
                        actionStatus: 'Closed',
                        status: 'Closed',
                      },
                      true
                    );
                    setLatestAddedId(rec.id);
                    setToastMessage('Incident report marked as closed.');
                  }}
                />
              ) : activeModule === 'sustainability' && activeSubFilter === 'SPM.C' ? (
                <CSRActivitiesPage
                  records={recordsByModule.sustainability || []}
                  onAdd={() => {
                    const sub = MODULE_CONFIGS.sustainability.subModules.find((s) => s.code === 'SPM.C');
                    if (sub) handleOpenAddPopup(sub);
                  }}
                  onView={(rec) => setSelectedRecord(rec)}
                  onEdit={handleEditRecord}
                  onDelete={handleDeleteRecord}
                  onMarkComplete={(rec) => {
                    upsertRecord(
                      'sustainability',
                      { ...rec, status: 'Completed' },
                      true
                    );
                    setLatestAddedId(rec.id);
                    setToastMessage('CSR activity marked as Completed.');
                  }}
                />
              ) : activeModule === 'sustainability' && activeSubFilter === 'SPM.E' ? (
                <EqualPayPage
                  records={recordsByModule.sustainability || []}
                  onAdd={() => {
                    const sub = MODULE_CONFIGS.sustainability.subModules.find((s) => s.code === 'SPM.E');
                    if (sub) handleOpenAddPopup(sub);
                  }}
                  onView={(rec) => setSelectedRecord(rec)}
                  onEdit={handleEditRecord}
                  onDelete={handleDeleteRecord}
                  onMarkComplete={(rec) => {
                    upsertRecord(
                      'sustainability',
                      { ...rec, equalPayStatus: 'Equal / Compliant' },
                      true
                    );
                    setLatestAddedId(rec.id);
                    setToastMessage('Pay equity record marked as Completed.');
                  }}
                />
              ) : activeModule === 'sustainability' && activeSubFilter === 'SPM.I' ? (
                <CommunityImpactAssessmentPage
                  records={recordsByModule.sustainability || []}
                  onAdd={() => {}}
                  onView={(rec) => setSelectedRecord(rec)}
                  onEdit={() => {}}
                  onDelete={handleDeleteRecord}
                  onMarkComplete={(rec) => {
                    upsertRecord(
                      'sustainability',
                      { ...rec, impactStatus: 'Completed' },
                      true
                    );
                    setLatestAddedId(rec.id);
                    setToastMessage('Community impact assessment marked as Completed.');
                  }}
                  onSaveRecord={(savedRecord, isEdit) => {
                    upsertRecord('sustainability', savedRecord, isEdit);
                    setLatestAddedId(savedRecord.id);
                    setToastMessage(
                      isEdit
                        ? 'Community impact assessment updated successfully.'
                        : 'Community impact assessment created successfully.'
                    );
                  }}
                />
              ) : (
                <div className="animate-fade-in flex min-h-0 flex-1 flex-col">
                  <SubModuleBar
                    config={activeConfig}
                    activeSubFilter={activeSubFilter}
                    onToggleFilter={(code) =>
                      setActiveSubFilter((prev) => (prev === code ? null : code))
                    }
                    onOpenAddPopup={handleOpenAddPopup}
                    records={genericRecords}
                  />

                  <div
                    style={{
                      flex: '1 1 auto',
                      display: 'flex',
                      flexDirection: 'column',
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #CBD5E1',
                      borderRadius: '18px',
                      padding: '20px',
                      boxShadow: '0 6px 24px rgba(15, 23, 42, 0.07)',
                      marginTop: 14,
                      minWidth: 0,
                      minHeight: 0,
                      overflowY: 'auto',
                    }}
                  >
                  <KpiSummary
                    moduleId={activeModule}
                    records={genericRecords}
                    activeSubFilter={activeSubFilter}
                    activeStatusFilter={tableStatusFilter}
                    activeScopeFilter={tableScopeFilter}
                    onSelectSubFilter={(code) => {
                      setActiveSubFilter(code);
                      setTableStatusFilter('ALL');
                    }}
                    onSelectStatusFilter={(status) => setTableStatusFilter(status)}
                    onSelectScopeFilter={(scope) => setTableScopeFilter(scope)}
                  />

                  <DataTable
                    config={activeConfig}
                    records={genericRecords}
                    latestAddedId={latestAddedId}
                    activeSubFilter={activeSubFilter}
                    statusFilterValue={tableStatusFilter}
                    scopeFilterValue={tableScopeFilter}
                    onStatusFilterChange={setTableStatusFilter}
                    onViewRecord={(rec) => setSelectedRecord(rec)}
                    onEditRecord={handleEditRecord}
                    onDeleteRecord={handleDeleteRecord}
                  />
                  </div>
                </div>
              )}
                </div>
              )}
              </div>
            </main>
          </div>

          <AddDataModal
            isOpen={isModalOpen}
            config={activeConfig}
            selectedSubModule={selectedSubModule}
            editingRecord={editingRecord}
            employeeRecords={
              activeConfig.id === 'employeeDetails' || activeConfig.id === 'employeeWelfare'
                ? employeeDetailsRecords
                : activeConfig.id === 'posh'
                  ? [...(recordsByModule.employeeWelfare || []), ...(recordsByModule.posh || [])]
                  : recordsByModule.employeeWelfare
            }
            welfareRecords={recordsByModule.employeeWelfare || []}
            siteOptions={dashboardSiteOptions}
            onClose={() => {
              setIsModalOpen(false);
              setEditingRecord(null);
              setSelectedSubModule(null);
            }}
            onSave={handleSaveRecord}
            onBulkSave={handleBulkImportEmployees}
            />

          <BboFormModal
            isOpen={bboModalOpen}
            record={bboEditingRecord}
            existingRecords={recordsByModule.safety || []}
            employeeRecords={employeeDetailsRecords}
            authorName={user?.fullName}
            siteOptions={dashboardSiteOptions}
            onClose={() => {
              setBboModalOpen(false);
              setBboEditingRecord(null);
            }}
            onSave={handleSaveRecord}
          />

          <NearMissFormModal
            isOpen={nearMissModalOpen}
            record={nearMissEditingRecord}
            existingRecords={recordsByModule.safety || []}
            employeeRecords={employeeDetailsRecords}
            authorName={user?.fullName}
            onClose={() => {
              setNearMissModalOpen(false);
              setNearMissEditingRecord(null);
            }}
            onSave={handleSaveRecord}
          />

          <IncidentReportFormModal
            isOpen={incidentModalOpen}
            record={incidentEditingRecord}
            existingRecords={recordsByModule.safety || []}
            employeeRecords={employeeDetailsRecords}
            authorName={user?.fullName}
            onClose={() => {
              setIncidentModalOpen(false);
              setIncidentEditingRecord(null);
            }}
            onSave={handleSaveRecord}
          />
          <RecordDetailModal
            record={selectedRecord}
            config={activeConfig}
            onClose={() => setSelectedRecord(null)}
          />
        </div>
        )
      )}

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authMode}
        promptContext={authContext}
        onClose={() => {
          setAuthModalOpen(false);
          setPendingModule(null);
        }}
        onSignIn={handleSignIn}
        onSignUp={handleSignUp}
      />

      <Toast message={toastMessage} />
    </>
  );
}

export default App;
