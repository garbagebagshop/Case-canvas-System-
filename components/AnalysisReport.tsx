
import React, { useMemo } from 'react';
import { CaseData, AnalyticalHint, ConfidenceLevel } from '../types';
import { generateMissingDataChecklist, generateOpenQuestions, calculateCaseReadiness } from '../services/caseService';

interface AnalysisReportProps {
  data: CaseData;
  hints: AnalyticalHint[];
}

export const AnalysisReport: React.FC<AnalysisReportProps> = ({ data, hints }) => {
  const gaps = hints.filter(h => h.type === 'Gap');
  const variances = hints.filter(h => h.type === 'Variance' || h.type === 'Conflict');
  const frequencies = hints.filter(h => h.type === 'Frequency' || h.type === 'Pattern');

  const missingData = useMemo(() => generateMissingDataChecklist(data), [data]);
  const openQuestions = useMemo(() => generateOpenQuestions(hints), [hints]);
  const readiness = useMemo(() => calculateCaseReadiness(data, hints), [data, hints]);

  const renderConfidenceBadge = (conf: ConfidenceLevel) => {
      const color = conf === ConfidenceLevel.High ? 'bg-green-100 text-green-800' : conf === ConfidenceLevel.Medium ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-100 text-gray-800';
      return <span className={`ml-2 px-1.5 py-0.5 rounded text-[10px] uppercase font-bold ${color}`}>{conf} Conf.</span>
  };

  const renderSourceBadge = (sources: string[]) => {
      return (
        <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600 border border-slate-200">
            src: {sources.join(', ')}
        </span>
      );
  };

  return (
    <div className="max-w-4xl mx-auto bg-white p-12 border shadow-lg my-8 print:shadow-none print:border-none print:my-0 print:p-0">
      <div className="flex justify-between items-start border-b pb-6 mb-6">
        <div>
           <h1 className="text-3xl font-bold text-gray-900 uppercase tracking-wide">Investigative Analysis Report</h1>
           <div className="mt-4 flex flex-col text-sm text-gray-600">
             <div><span className="font-semibold">Case ID:</span> {data.case_id}</div>
             <div><span className="font-semibold">Date Generated:</span> {new Date().toLocaleDateString()}</div>
             <div><span className="font-semibold">Status:</span> {data.status}</div>
           </div>
        </div>
        <button 
           onClick={() => window.print()}
           className="no-print inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-slate-800 hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500"
        >
           Print Full Report
        </button>
      </div>

      {/* CASE READINESS SUMMARY (New Section) */}
      <section className="mb-8 p-4 bg-slate-50 border border-slate-200 rounded-lg">
          <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide mb-4">Case Readiness Status</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                  <div className="text-xs text-gray-500">Timeline Completeness</div>
                  <div className="text-xl font-bold text-slate-800">{readiness.completeness}%</div>
                  <div className="text-[10px] text-gray-400">Time range covered by evidence</div>
              </div>
              <div>
                  <div className="text-xs text-gray-500">Sources Covered</div>
                  <div className="flex flex-wrap gap-1 mt-1">
                      {readiness.sourcesCovered.map(s => (
                          <span key={s} className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[10px] text-slate-600">{s}</span>
                      ))}
                  </div>
              </div>
              <div>
                  <div className="text-xs text-gray-500">Major Gaps Remaining</div>
                  <div className={`text-xl font-bold ${readiness.hasMajorGaps ? 'text-amber-600' : 'text-green-600'}`}>
                      {readiness.hasMajorGaps ? 'Yes' : 'No'}
                  </div>
              </div>
          </div>
      </section>

      <section className="mb-8">
        <h2 className="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2 mb-4">1. Case Summary</h2>
        <p className="text-gray-700 leading-relaxed">
          {data.title} - {data.description}
        </p>
        <p className="mt-2 text-sm text-gray-500">Jurisdiction: {data.jurisdiction}</p>
      </section>

      {/* MISSING DATA CHECKLIST */}
      <section className="mb-8 break-inside-avoid">
        <h2 className="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2 mb-4">2. Missing Data Checklist</h2>
        <div className="grid grid-cols-2 gap-4">
            {missingData.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-sm font-medium text-slate-700">{item.item}</span>
                    <span className={`text-xs px-2 py-1 rounded font-bold uppercase ${item.status === 'Missing' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                        {item.status}
                    </span>
                </div>
            ))}
        </div>
      </section>

      {/* TIMELINE ANALYSIS */}
      <section className="mb-8">
        <h2 className="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2 mb-4">3. Timeline Analysis</h2>
        
        {/* Gaps */}
        <div className="mb-4">
            <h3 className="text-sm font-semibold text-gray-800 uppercase tracking-wide mb-2 text-slate-500">Information Gaps</h3>
            {gaps.length > 0 ? (
                <ul className="list-disc pl-5 space-y-2">
                    {gaps.map((hint, idx) => (
                        <li key={idx} className="text-gray-700 text-sm">
                            {hint.message}
                            <div className="mt-1">
                                {hint.timestamp && <span className="text-xs text-slate-400 mr-2">Time: {hint.timestamp}</span>}
                                {renderSourceBadge(hint.source_attribution)}
                                {renderConfidenceBadge(hint.confidence)}
                            </div>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="text-sm text-gray-400 italic">No significant timeline gaps detected.</p>
            )}
        </div>

        {/* Variances */}
        <div className="mb-4">
            <h3 className="text-sm font-semibold text-gray-800 uppercase tracking-wide mb-2 text-slate-500">Timing Variances & Inconsistencies</h3>
            {variances.length > 0 ? (
                <ul className="list-disc pl-5 space-y-2">
                    {variances.map((hint, idx) => (
                        <li key={idx} className="text-gray-700 text-sm">
                            <span className="font-medium text-amber-700">[{hint.type === 'Conflict' ? 'Inconsistency' : hint.type}]</span> {hint.message}
                            <div className="mt-1">
                                {hint.timestamp && <span className="text-xs text-slate-400 mr-2">Time: {hint.timestamp}</span>}
                                {renderSourceBadge(hint.source_attribution)}
                                {renderConfidenceBadge(hint.confidence)}
                            </div>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="text-sm text-gray-400 italic">No timeline inconsistencies or witness-tech mismatches detected.</p>
            )}
        </div>
      </section>

      {/* ENTITY ANALYSIS */}
      <section className="mb-8">
        <h2 className="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2 mb-4">4. Entity Signals</h2>
        
        {frequencies.length > 0 ? (
             <ul className="list-disc pl-5 space-y-2">
                {frequencies.map((hint, idx) => (
                    <li key={idx} className="text-gray-700 text-sm">
                        {hint.message}
                        <div className="mt-1">
                            {renderSourceBadge(hint.source_attribution)}
                            {renderConfidenceBadge(hint.confidence)}
                        </div>
                    </li>
                ))}
            </ul>
        ) : (
            <p className="text-sm text-gray-400 italic">No specific entity repetition patterns detected.</p>
        )}

        <div className="mt-6">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Key Entities Recorded</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {data.entities.slice(0, 9).map(ent => (
                <div key={ent.entity_id} className="p-2 bg-gray-50 border rounded text-xs print:break-inside-avoid">
                    <div className="font-semibold text-slate-700 truncate">{ent.primary_identifier}</div>
                    <div className="text-slate-500">{ent.type}</div>
                    {ent.file_hash && (
                         <div className="mt-1 text-[8px] font-mono text-gray-400 truncate" title={`SHA-256: ${ent.file_hash}`}>
                             Hash: {ent.file_hash.substring(0, 10)}...
                         </div>
                    )}
                </div>
            ))}
            </div>
        </div>
      </section>

      {/* OPEN QUESTIONS */}
      <section className="mb-8 break-inside-avoid">
        <h2 className="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2 mb-4">5. Generated Open Questions</h2>
        <div className="bg-blue-50 border border-blue-100 rounded-xl p-6">
             {openQuestions.length > 0 ? (
                 <ul className="space-y-3">
                     {openQuestions.map((q, i) => (
                         <li key={i} className="flex items-start gap-3">
                             <span className="text-blue-500 font-bold">?</span>
                             <span className="text-slate-700 font-medium">{q}</span>
                         </li>
                     ))}
                 </ul>
             ) : (
                 <p className="text-center text-slate-500 italic">No pending automated questions based on current data anomalies.</p>
             )}
        </div>
      </section>
      
      <div className="mt-12 pt-6 border-t text-center text-xs text-gray-400">
        Generated by Offline Case Intelligence Tool. All automated hints are neutral observations requiring human verification.
        <br/>Data Integrity: Evidence items include SHA-256 hashes for verification.
      </div>
    </div>
  );
};
