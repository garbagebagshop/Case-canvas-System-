import React, { useState, useMemo, useEffect } from 'react';
import { getCaseData, generateHints, resetCaseData } from './services/caseService';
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

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>(Tab.Dashboard);
  // We use a simple counter to force re-render when data changes in services
  const [dataVersion, setDataVersion] = useState(0);
  
  const caseData = useMemo(() => getCaseData(), [dataVersion]);
  const hints = useMemo(() => generateHints(caseData), [caseData]);

  // Refresh data trigger
  const refreshData = () => setDataVersion(v => v + 1);

  // Poll for changes (since DocumentUpload might update data outside of React state)
  // In a real Redux/Context app this wouldn't be needed, but for this prototype it ensures sync.
  useEffect(() => {
    const interval = setInterval(() => {
        setDataVersion(v => v + 1);
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const handleReset = () => {
      if(confirm("This will wipe all local changes and reset to the mock case. Continue?")) {
          resetCaseData();
          refreshData();
      }
  };

  const renderContent = () => {
    switch (activeTab) {
      case Tab.Dashboard:
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
               <div className="bg-white overflow-hidden shadow rounded-lg p-5 border-l-4 border-blue-500">
                  <dt className="text-sm font-medium text-gray-500 truncate">Total Entities</dt>
                  <dd className="mt-1 text-3xl font-semibold text-gray-900">{caseData.entities.length}</dd>
               </div>
               <div className="bg-white overflow-hidden shadow rounded-lg p-5 border-l-4 border-green-500">
                  <dt className="text-sm font-medium text-gray-500 truncate">Evidence Items</dt>
                  <dd className="mt-1 text-3xl font-semibold text-gray-900">{caseData.timeline.length}</dd>
               </div>
               <div className="bg-white overflow-hidden shadow rounded-lg p-5 border-l-4 border-purple-500">
                  <dt className="text-sm font-medium text-gray-500 truncate">Connections</dt>
                  <dd className="mt-1 text-3xl font-semibold text-gray-900">{caseData.relationships.length}</dd>
               </div>
               <div className="bg-white overflow-hidden shadow rounded-lg p-5 border-l-4 border-orange-500">
                  <dt className="text-sm font-medium text-gray-500 truncate">Active Hints</dt>
                  <dd className="mt-1 text-3xl font-semibold text-gray-900">{hints.length}</dd>
               </div>
            </div>

            <div className="bg-white shadow rounded-lg p-6">
              <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">Case Overview</h3>
              <p className="text-gray-600">{caseData.description}</p>
              <div className="mt-4 border-t pt-4">
                 <h4 className="text-sm font-medium text-gray-500 uppercase">Analysis Hints</h4>
                 <ul className="mt-2 space-y-2">
                   {hints.map((hint, i) => (
                     <li key={i} className="text-sm text-orange-700 bg-orange-50 p-2 rounded border border-orange-100 flex items-start">
                        <span className="font-bold mr-2">[{hint.type}]</span> {hint.message}
                     </li>
                   ))}
                   {hints.length === 0 && <li className="text-sm text-gray-500 italic">No anomalies detected.</li>}
                 </ul>
              </div>
            </div>
          </div>
        );
      case Tab.Timeline:
        return (
           <div className="bg-white shadow rounded-lg p-6">
             <h3 className="text-lg font-medium text-gray-900 mb-6">Unified Timeline</h3>
             <TimelineView events={caseData.timeline} onUpdate={refreshData} />
           </div>
        );
      case Tab.Graph:
        return (
          <div className="bg-white shadow rounded-lg p-6">
             <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-medium text-gray-900">Entity Relationship Graph</h3>
                <span className="text-xs text-gray-500 no-print">Drag nodes to rearrange</span>
             </div>
             
             {/* Relationship Builder */}
             <RelationshipBuilder entities={caseData.entities} onRelationshipAdded={refreshData} />

             <RelationshipGraph entities={caseData.entities} relationships={caseData.relationships} />
          </div>
        );
      case Tab.Entities:
        return (
          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Case Entities</h3>
            <EntityList entities={caseData.entities} />
          </div>
        );
      case Tab.Documents:
        return <DocumentUpload />;
      case Tab.Report:
        return <AnalysisReport data={caseData} hints={hints} />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      <header className="bg-slate-900 text-white shadow no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center">
             <div className="font-bold text-xl tracking-wider">CASE<span className="text-blue-400">CANVAS</span></div>
             <span className="ml-4 px-2 py-1 bg-slate-800 text-xs rounded text-gray-300 border border-slate-700">OFFLINE MODE</span>
          </div>
          <div className="flex items-center space-x-4">
             <div className="text-sm font-mono text-gray-400 hidden sm:block">
               {caseData.case_id}
             </div>
             <button
               onClick={handleReset}
               className="text-xs text-red-300 hover:text-red-100 underline mr-2"
             >
               Reset Data
             </button>
             <button 
               onClick={handlePrint}
               className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded text-slate-900 bg-blue-100 hover:bg-blue-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
             >
               <svg className="mr-1.5 h-4 w-4 text-slate-800" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
               </svg>
               Print View
             </button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 gap-6">
        {/* Sidebar Nav */}
        <nav className="w-64 flex-shrink-0 space-y-1 no-print">
          {Object.values(Tab).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                activeTab === tab
                  ? 'bg-slate-200 text-slate-900'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              {tab}
            </button>
          ))}
          
          <div className="pt-8 mt-8 border-t border-gray-200">
             <div className="px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">
               Actions
             </div>
             <button onClick={() => setActiveTab(Tab.Documents)} className="mt-2 w-full text-left px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-md">
               + Add Entity
             </button>
             <button onClick={() => setActiveTab(Tab.Documents)} className="w-full text-left px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-md">
               + Add Document
             </button>
             <button onClick={() => setActiveTab(Tab.Timeline)} className="w-full text-left px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-md">
               + Add Event
             </button>
          </div>
        </nav>

        {/* Main Content */}
        <main className="flex-1">
          {renderContent()}
        </main>
      </div>
    </div>
  );
};

export default App;