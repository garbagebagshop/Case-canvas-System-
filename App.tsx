
import React, { useState, useMemo, useEffect } from 'react';
import { getCaseData, generateHints, resetCaseData, exportCaseData, createNewCase, loadDemoData } from './services/caseService';
import { TimelineView } from './components/TimelineView';
import { RelationshipGraph } from './components/RelationshipGraph';
import { RelationshipBuilder } from './components/RelationshipBuilder';
import { EntityList } from './components/EntityList';
import { AnalysisReport } from './components/AnalysisReport';
import { DocumentUpload } from './components/DocumentUpload';

enum Tab {
  Dashboard = 'Dashboard',
  Documents = 'Documents',
  Timeline = 'Timeline',
  Graph = 'Relations',
  Entities = 'Entities',
  Report = 'Report'
}

// Icons
const Icons = {
  Dashboard: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>,
  Documents: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>,
  Timeline: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
  Graph: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>,
  Entities: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>,
  Report: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
};

const StatCard: React.FC<{ title: string; value: number; color: string; icon: React.ReactNode }> = ({ title, value, color, icon }) => (
  <div className="bg-white rounded-2xl p-6 shadow-card hover:shadow-lg transition-all duration-300 transform hover:-translate-y-1 border border-slate-50">
      <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
            <h3 className="text-3xl font-bold text-slate-800 tracking-tight">{value}</h3>
          </div>
          <div className={`p-3 rounded-xl ${color} bg-opacity-10 text-opacity-100`}>
              {React.cloneElement(icon as React.ReactElement<{ className?: string }>, { className: `w-6 h-6 ${color.replace('bg-', 'text-').replace('-500', '-600')}` })}
          </div>
      </div>
  </div>
);

// New Case Form Component
const CreateCaseForm: React.FC<{ onCreate: (data: any) => void; onLoadDemo: () => void }> = ({ onCreate, onLoadDemo }) => {
    const [formData, setFormData] = useState({
        case_id: '',
        title: '',
        jurisdiction: '',
        description: ''
    });

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
            <div className="text-center mb-8">
                <div className="bg-slate-900 rounded-xl p-3 inline-flex shadow-lg shadow-blue-900/20 mb-4">
                    <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                </div>
                <h1 className="text-3xl font-bold text-slate-900">Case<span className="text-blue-600">Canvas</span></h1>
                <p className="text-slate-500 mt-2">Offline Investigative Intelligence Tool</p>
            </div>

            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-8 border border-slate-100">
                <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2">
                    <span className="w-2 h-6 bg-blue-500 rounded-full"></span>
                    Start New Investigation
                </h2>
                
                <div className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Case ID</label>
                        <input 
                            type="text" 
                            className="w-full border-slate-200 rounded-lg p-2.5 text-sm bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                            placeholder="e.g. CASE-2024-001"
                            value={formData.case_id}
                            onChange={e => setFormData({...formData, case_id: e.target.value})}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Title</label>
                        <input 
                            type="text" 
                            className="w-full border-slate-200 rounded-lg p-2.5 text-sm bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                            placeholder="Brief case title"
                            value={formData.title}
                            onChange={e => setFormData({...formData, title: e.target.value})}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Jurisdiction</label>
                        <input 
                            type="text" 
                            className="w-full border-slate-200 rounded-lg p-2.5 text-sm bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                            placeholder="District or Station"
                            value={formData.jurisdiction}
                            onChange={e => setFormData({...formData, jurisdiction: e.target.value})}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Description</label>
                        <textarea 
                            className="w-full border-slate-200 rounded-lg p-2.5 text-sm bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none"
                            rows={3}
                            placeholder="Initial incident details..."
                            value={formData.description}
                            onChange={e => setFormData({...formData, description: e.target.value})}
                        />
                    </div>

                    <button 
                        onClick={() => onCreate(formData)}
                        disabled={!formData.case_id || !formData.title}
                        className="w-full bg-slate-900 text-white py-3 rounded-xl font-bold hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-blue-900/10 mt-2"
                    >
                        Create Case File
                    </button>
                    
                    <div className="relative flex py-2 items-center">
                        <div className="flex-grow border-t border-slate-100"></div>
                        <span className="flex-shrink-0 mx-4 text-xs text-slate-400">OR</span>
                        <div className="flex-grow border-t border-slate-100"></div>
                    </div>

                    <button 
                        onClick={onLoadDemo}
                        className="w-full bg-white text-slate-600 border border-slate-200 py-2.5 rounded-xl font-medium hover:bg-slate-50 transition-colors text-sm"
                    >
                        Load Example Project
                    </button>
                </div>
            </div>
            <div className="mt-8 text-center text-xs text-slate-400 max-w-sm">
                Secure & Offline-First. No data leaves this device. 
                <br/>Compatible with Chrome, Edge, and Firefox.
            </div>
        </div>
    );
};

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>(Tab.Dashboard);
  const [dataVersion, setDataVersion] = useState(0);
  
  const caseData = useMemo(() => getCaseData(), [dataVersion]);
  const hints = useMemo(() => generateHints(caseData), [caseData]);
  
  // Read-only logic for closed/archived cases
  const isReadOnly = caseData.status === 'Closed' || caseData.status === 'Archived';
  const hasActiveCase = !!caseData.case_id;

  const refreshData = () => setDataVersion(v => v + 1);

  // Poll for changes
  useEffect(() => {
    const interval = setInterval(() => setDataVersion(v => v + 1), 2000);
    return () => clearInterval(interval);
  }, []);

  const handlePrint = () => window.print();
  const handleExport = () => exportCaseData();

  const handleReset = () => {
      if(confirm("Are you sure you want to close this case? Unsaved changes will be lost if not exported.")) {
          resetCaseData();
          refreshData();
          setActiveTab(Tab.Dashboard);
      }
  };

  const handleCreateCase = (data: any) => {
      createNewCase(data);
      refreshData();
  };

  const handleLoadDemo = () => {
      loadDemoData();
      refreshData();
  }

  const renderContent = () => {
    switch (activeTab) {
      case Tab.Dashboard:
        return (
          <div className="space-y-8 animate-fade-in">
            {isReadOnly && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 flex items-center gap-3">
                     <svg className="w-5 h-5 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                     <span className="text-sm font-bold text-yellow-800">Case is {caseData.status}. Read-only mode active. Editing disabled to preserve integrity.</span>
                </div>
            )}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
               <StatCard title="Total Entities" value={caseData.entities.length} color="bg-blue-500" icon={Icons.Entities} />
               <StatCard title="Timeline Events" value={caseData.timeline.length} color="bg-green-500" icon={Icons.Timeline} />
               <StatCard title="Connections" value={caseData.relationships.length} color="bg-purple-500" icon={Icons.Graph} />
               <StatCard title="Analysis Hints" value={hints.length} color="bg-orange-500" icon={<svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} />
            </div>

            <div className="bg-white shadow-card rounded-2xl p-6 sm:p-8 border border-slate-50">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                  <div>
                    <h3 className="text-xl font-bold text-slate-800">Case Overview</h3>
                    <p className="text-slate-500 mt-1">{caseData.title}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold tracking-wide uppercase ${caseData.status === 'Open' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                      {caseData.status}
                  </span>
              </div>
              
              <div className="prose prose-slate max-w-none text-slate-600 mb-8 bg-slate-50 p-4 rounded-xl border border-slate-100">
                  {caseData.description}
              </div>

              <div className="border-t border-slate-100 pt-6">
                 <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <svg className="w-4 h-4 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>
                    Automated Insights
                 </h4>
                 <div className="grid gap-3 sm:grid-cols-1 lg:grid-cols-2">
                   {hints.map((hint, i) => (
                     <div key={i} className="flex items-start gap-3 p-4 bg-orange-50/50 rounded-xl border border-orange-100 transition-colors hover:bg-orange-50">
                        <span className="shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-full bg-orange-100 text-orange-600 text-xs font-bold">
                            !
                        </span>
                        <div>
                            <span className="text-xs font-bold text-orange-700 uppercase tracking-wide block mb-1">{hint.type}</span>
                            <span className="text-sm text-slate-700 leading-relaxed">{hint.message}</span>
                        </div>
                     </div>
                   ))}
                   {hints.length === 0 && <p className="text-sm text-slate-500 italic p-4 bg-slate-50 rounded-xl">No anomalies detected yet. Add more data to generate insights.</p>}
                 </div>
              </div>
            </div>
          </div>
        );
      case Tab.Timeline:
        return (
           <div className="bg-white shadow-card rounded-2xl p-6 sm:p-8 border border-slate-50 animate-fade-in">
             <div className="flex justify-between items-center mb-8">
                 <h3 className="text-xl font-bold text-slate-800">Unified Timeline</h3>
                 {!isReadOnly && (
                    <button onClick={() => setActiveTab(Tab.Documents)} className="text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline">
                        + Add Event
                    </button>
                 )}
             </div>
             <TimelineView events={caseData.timeline} onUpdate={refreshData} readOnly={isReadOnly} />
           </div>
        );
      case Tab.Graph:
        return (
          <div className="space-y-6 animate-fade-in">
              <div className="bg-white shadow-card rounded-2xl p-6 border border-slate-50">
                <RelationshipBuilder entities={caseData.entities} onRelationshipAdded={refreshData} readOnly={isReadOnly} />
              </div>
              <div className="bg-white shadow-card rounded-2xl p-6 border border-slate-50 overflow-hidden">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-slate-800">Entity Network</h3>
                    <span className="text-xs font-medium text-slate-400 bg-slate-100 px-2 py-1 rounded">Interactive</span>
                </div>
                <RelationshipGraph entities={caseData.entities} relationships={caseData.relationships} />
              </div>
          </div>
        );
      case Tab.Entities:
        return (
          <div className="bg-white shadow-card rounded-2xl p-6 sm:p-8 border border-slate-50 animate-fade-in">
            <div className="flex justify-between items-center mb-6">
                 <h3 className="text-xl font-bold text-slate-800">Case Entities</h3>
                 <span className="text-sm text-slate-500">{caseData.entities.length} total</span>
             </div>
            <EntityList entities={caseData.entities} readOnly={isReadOnly} />
          </div>
        );
      case Tab.Documents:
        return (
            <div className="animate-fade-in">
                <DocumentUpload readOnly={isReadOnly} />
            </div>
        );
      case Tab.Report:
        return <AnalysisReport data={caseData} hints={hints} />;
      default:
        return null;
    }
  };

  if (!hasActiveCase) {
      return <CreateCaseForm onCreate={handleCreateCase} onLoadDemo={handleLoadDemo} />;
  }

  return (
    <div className="min-h-screen bg-slate-50/50 flex flex-col font-sans text-slate-900 selection:bg-blue-100 selection:text-blue-900">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm/50 backdrop-blur-md bg-white/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
             <div className="bg-slate-900 rounded-lg p-1.5 shadow-lg shadow-slate-500/20">
                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
             </div>
             <div>
                 <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 leading-none">Case<span className="text-blue-600">Canvas</span></h1>
                 <span className="hidden sm:block text-[10px] font-bold tracking-widest text-slate-400 uppercase mt-0.5">Offline Intelligence</span>
             </div>
          </div>
          <div className="flex items-center space-x-2 sm:space-x-4">
             <button
               onClick={handleExport}
               className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 px-3 py-1.5 rounded transition-colors border border-slate-200"
             >
               Export Backup
             </button>
             <button
                onClick={handleReset}
                className="text-xs font-medium text-red-500 hover:text-red-700 hover:bg-red-50 px-2 py-1 rounded transition-colors"
             >
                Close Case
             </button>
             <button 
               onClick={handlePrint}
               className="inline-flex items-center px-3 py-1.5 border border-slate-200 text-xs font-semibold rounded-lg text-slate-700 bg-white hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm"
             >
               <svg className="mr-1.5 h-3.5 w-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
               </svg>
               <span className="hidden sm:inline">Export PDF</span>
               <span className="sm:hidden">Print</span>
             </button>
          </div>
        </div>
      </header>

      {/* Layout Wrapper */}
      <div className="flex flex-col md:flex-row flex-1 max-w-7xl mx-auto w-full">
        
        {/* Mobile Nav - Top Scrollable Strip */}
        <div className="md:hidden bg-white border-b border-slate-200 sticky top-16 z-30 overflow-x-auto scrollbar-hide">
            <nav className="flex px-4 items-center h-14 space-x-1 min-w-max">
                {Object.values(Tab).map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`flex items-center px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 whitespace-nowrap ${
                            activeTab === tab 
                            ? 'bg-slate-900 text-white shadow-md transform scale-105' 
                            : 'text-slate-500 hover:bg-slate-100'
                        }`}
                    >
                        {activeTab === tab && <span className="mr-2 opacity-75">{Icons[tab]}</span>}
                        {tab}
                    </button>
                ))}
            </nav>
        </div>

        {/* Desktop Sidebar */}
        <aside className="hidden md:block w-64 flex-shrink-0 py-8 px-4 sm:px-6 lg:pl-8">
          <nav className="sticky top-24 space-y-2">
            <p className="px-4 text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Menu</p>
            {Object.values(Tab).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200 group ${
                  activeTab === tab
                    ? 'bg-white text-blue-600 shadow-soft ring-1 ring-slate-100'
                    : 'text-slate-500 hover:bg-white hover:text-slate-900 hover:shadow-sm'
                }`}
              >
                <span className={`transition-colors ${activeTab === tab ? 'text-blue-600' : 'text-slate-400 group-hover:text-slate-600'}`}>
                    {Icons[tab]}
                </span>
                {tab}
              </button>
            ))}
            
            <div className="pt-8 mt-8 border-t border-slate-200/60">
                <p className="px-4 text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Quick Actions</p>
                <button 
                    onClick={() => !isReadOnly && setActiveTab(Tab.Documents)} 
                    disabled={isReadOnly}
                    className={`w-full text-left px-4 py-2 text-sm rounded-lg transition-all flex items-center gap-2 ${isReadOnly ? 'text-slate-400 cursor-not-allowed' : 'text-slate-600 hover:bg-white hover:shadow-sm'}`}
                >
                    <span className="text-xl leading-none text-blue-500">+</span> Add Data
                </button>
            </div>
          </nav>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 py-6 px-4 sm:px-6 lg:px-8 lg:py-8">
            <div className="max-w-4xl mx-auto md:mx-0 md:max-w-none">
              {renderContent()}
            </div>
        </main>
      </div>
    </div>
  );
};

export default App;
