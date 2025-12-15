import React, { useState, useRef } from 'react';
import { EntityType, SourceType, ConfidenceLevel, Entity, TimelineEvent, Relationship } from '../types';
import { addEntity, addTimelineEvent, addRelationship, analyzeDocumentText } from '../services/caseService';

// Helper component for individual date rows to manage their own edit state
const ExtractedDateRow: React.FC<{ 
  originalDateStr: string; 
  onAdd: (date: string, desc: string) => void 
}> = ({ originalDateStr, onAdd }) => {
  // Helper to format for datetime-local input
  const formatForInput = (str: string) => {
    try {
      if (str.match(/^\d{1,2}:\d{2}$/)) {
        const today = new Date().toISOString().split('T')[0];
        return `${today}T${str.padStart(5, '0')}`;
      }
      const d = new Date(str);
      if (!isNaN(d.getTime())) {
         const offset = d.getTimezoneOffset() * 60000;
         return new Date(d.getTime() - offset).toISOString().slice(0, 16);
      }
    } catch(e) {}
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offset).toISOString().slice(0, 16);
  };

  const [dateVal, setDateVal] = useState(formatForInput(originalDateStr));
  const [desc, setDesc] = useState(`Event at ${originalDateStr}`);

  return (
    <li className="bg-white p-3 rounded shadow-sm border border-gray-100">
        <div className="flex flex-col gap-2">
            <div className="flex justify-between items-center">
                <span className="text-xs font-mono text-gray-500 bg-gray-100 px-1 rounded truncate max-w-[150px]" title={originalDateStr}>
                   Source: {originalDateStr}
                </span>
                <button 
                    onClick={() => onAdd(dateVal, desc)}
                    className="text-xs bg-indigo-100 text-indigo-700 px-3 py-1 rounded hover:bg-indigo-200 font-medium"
                >
                    Confirm & Add
                </button>
            </div>
            <div>
               <label className="block text-xs text-gray-400 mb-1">Timeline Date/Time</label>
               <input 
                   type="datetime-local"
                   value={dateVal}
                   onChange={e => setDateVal(e.target.value)}
                   className="block w-full rounded border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-sm border p-1.5"
               />
            </div>
            <div>
               <label className="block text-xs text-gray-400 mb-1">Description</label>
               <input 
                   type="text" 
                   value={desc}
                   onChange={e => setDesc(e.target.value)}
                   placeholder="Event description..." 
                   className="block w-full rounded border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-sm border p-1.5"
               />
            </div>
        </div>
    </li>
  );
};

export const DocumentUpload: React.FC = () => {
  const [uploadMode, setUploadMode] = useState<'narrative' | 'csv'>('narrative');
  const [docTitle, setDocTitle] = useState('');
  const [docSource, setDocSource] = useState<SourceType>(SourceType.FIR);
  const [docContent, setDocContent] = useState('');
  const [docId, setDocId] = useState<string | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  
  const [extractedData, setExtractedData] = useState<{
    dates: string[];
    entities: string[];
    phones: string[];
    emails: string[];
  } | null>(null);

  const [selectedType, setSelectedType] = useState<EntityType>(EntityType.Person);

  // CSV States
  const [csvPreview, setCsvPreview] = useState<string[][]>([]);
  const [csvMapping, setCsvMapping] = useState({ dateCol: 0, descCol: 1, sourceCol: -1 });

  // Handle File Import
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setDocTitle(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setDocContent(text);
      if (uploadMode === 'csv') {
        parseCSVPreview(text);
      }
    };
    reader.readAsText(file);
  };

  // CSV Helper
  const parseCSVPreview = (text: string) => {
      const rows = text.split('\n').slice(0, 5).map(row => row.split(','));
      setCsvPreview(rows);
  };

  const handleCreateFromSelection = () => {
    if (!textAreaRef.current) return;
    const start = textAreaRef.current.selectionStart;
    const end = textAreaRef.current.selectionEnd;
    const selectedText = docContent.substring(start, end).trim();

    if (selectedText.length > 0) {
        handleAddEntity(selectedText);
    }
  };

  const handleAnalyze = () => {
    const newDocId = `doc-${Date.now()}`;
    const newDoc: Entity = {
      entity_id: newDocId,
      type: EntityType.Document,
      primary_identifier: docTitle || 'Untitled Document',
      description: docContent.substring(0, 50) + '...',
      source: docSource,
      notes: 'Uploaded via Manual Entry'
    };
    addEntity(newDoc);
    setDocId(newDocId);

    const results = analyzeDocumentText(docContent);
    setExtractedData({
      dates: results.potentialDates,
      entities: results.potentialEntities,
      phones: results.potentialPhones,
      emails: results.potentialEmails
    });
  };

  const handleAddEntity = (name: string, specificType?: EntityType) => {
    // If we haven't created a doc yet, create it on the fly
    let currentDocId = docId;
    if (!currentDocId) {
        currentDocId = `doc-${Date.now()}`;
        const newDoc: Entity = {
          entity_id: currentDocId,
          type: EntityType.Document,
          primary_identifier: docTitle || 'Untitled Document',
          description: docContent.substring(0, 50) + '...',
          source: docSource,
          notes: 'Auto-created container'
        };
        addEntity(newDoc);
        setDocId(currentDocId);
    }
    
    const entId = `e-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const typeToUse = specificType || selectedType;

    const newEntity: Entity = {
      entity_id: entId,
      type: typeToUse,
      primary_identifier: name,
      description: `Extracted from: ${docTitle}`,
      source: docSource,
      notes: 'Auto-extracted'
    };
    addEntity(newEntity);

    const rel: Relationship = {
      id: `r-${Date.now()}`,
      from_entity_id: entId,
      relationship_type: 'mentioned_in',
      to_entity_id: currentDocId,
      source: docSource
    };
    addRelationship(rel);
    
    // Remove from UI list if it exists there
    if (extractedData) {
        setExtractedData(prev => prev ? ({
            ...prev,
            entities: prev.entities.filter(e => e !== name),
            phones: prev.phones.filter(p => p !== name),
            emails: prev.emails.filter(e => e !== name)
        }) : null);
    }
  };

  const handleAddEvent = (originalDateStr: string, isoDateFromPicker: string, desc: string) => {
    if (!docId) return;
    const finalDate = new Date(isoDateFromPicker).toISOString();
    const newEvent: TimelineEvent = {
        event_id: `t-${Date.now()}`,
        related_entity_ids: [docId],
        datetime: finalDate,
        description: desc,
        source: docSource,
        confidence_level: ConfidenceLevel.Medium
    };
    addTimelineEvent(newEvent);
    setExtractedData(prev => prev ? ({
        ...prev,
        dates: prev.dates.filter(d => d !== originalDateStr)
    }) : null);
  };

  const handleBulkCSVImport = () => {
     // Basic CSV parsing logic
     const rows = docContent.split('\n');
     let count = 0;
     rows.forEach((row, idx) => {
         if (idx === 0) return; // Skip header
         const cols = row.split(',');
         if (cols.length < 2) return;

         const dateRaw = cols[csvMapping.dateCol];
         const descRaw = cols[csvMapping.descCol];
         
         if (dateRaw && descRaw) {
             try {
                // Attempt date parse
                const d = new Date(dateRaw);
                if (!isNaN(d.getTime())) {
                    const newEvent: TimelineEvent = {
                        event_id: `t-csv-${Date.now()}-${idx}`,
                        related_entity_ids: [],
                        datetime: d.toISOString(),
                        description: descRaw.replace(/"/g, ''),
                        source: docSource,
                        confidence_level: ConfidenceLevel.High
                    };
                    addTimelineEvent(newEvent);
                    count++;
                }
             } catch(e) {}
         }
     });
     alert(`Imported ${count} events from CSV.`);
     setDocContent('');
     setCsvPreview([]);
  };

  return (
    <div className="space-y-6">
      {/* Header / Mode Switcher */}
      <div className="bg-white shadow rounded-lg px-6 py-4 flex justify-between items-center">
         <h3 className="text-lg font-medium text-gray-900">Data Feed</h3>
         <div className="flex space-x-2 bg-gray-100 p-1 rounded-md">
            <button
               onClick={() => { setUploadMode('narrative'); setExtractedData(null); }}
               className={`px-3 py-1 text-sm font-medium rounded-md ${uploadMode === 'narrative' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-900'}`}
            >
               Narrative / Document
            </button>
            <button
               onClick={() => { setUploadMode('csv'); setDocContent(''); setExtractedData(null); }}
               className={`px-3 py-1 text-sm font-medium rounded-md ${uploadMode === 'csv' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-900'}`}
            >
               Structured Data (CSV)
            </button>
         </div>
      </div>

      <div className="bg-white shadow rounded-lg p-6">
        {/* Common Inputs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-6">
            <div>
            <label className="block text-sm font-medium text-gray-700">Name / Title</label>
            <input
                type="text"
                value={docTitle}
                onChange={e => setDocTitle(e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2"
                placeholder="e.g. Witness Statement"
            />
            </div>
            <div>
            <label className="block text-sm font-medium text-gray-700">Source Type</label>
            <select
                value={docSource}
                onChange={e => setDocSource(e.target.value as SourceType)}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2"
            >
                {Object.values(SourceType).map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            </div>
            <div>
               <label className="block text-sm font-medium text-gray-700">Import File (txt/csv)</label>
               <input 
                  type="file"
                  accept=".txt,.csv,.log,.json"
                  onChange={handleFileUpload}
                  className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
               />
            </div>
        </div>

        {uploadMode === 'narrative' ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                    <div className="flex justify-between items-center">
                        <label className="block text-sm font-medium text-gray-700">Narrative Text</label>
                        <button 
                            onClick={handleCreateFromSelection}
                            className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 px-2 py-1 rounded border"
                            title="Highlight text below and click this"
                        >
                            + Create Entity from Highlight
                        </button>
                    </div>
                    <textarea
                        ref={textAreaRef}
                        rows={15}
                        value={docContent}
                        onChange={e => setDocContent(e.target.value)}
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 font-mono leading-relaxed"
                        placeholder="Paste statement text here..."
                    />
                     <div className="flex justify-end gap-2">
                        <button 
                            onClick={() => setDocContent("On 2023-10-27 at 14:52, suspect John Doe called 9988776655. He emailed contact@evil.com later.")}
                            className="text-xs text-blue-600 hover:text-blue-800 underline mr-4"
                        >
                            Load Sample
                        </button>
                        <button
                            onClick={handleAnalyze}
                            disabled={!docContent}
                            className="inline-flex justify-center rounded-md border border-transparent bg-slate-900 py-2 px-4 text-sm font-medium text-white shadow-sm hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 disabled:opacity-50"
                        >
                            Process & Analyze
                        </button>
                    </div>
                </div>

                {/* Analysis Results */}
                {extractedData && (
                    <div className="bg-gray-50 rounded-lg p-4 border border-gray-200 h-full overflow-y-auto max-h-[500px]">
                        <h4 className="font-bold text-gray-900 mb-4 border-b pb-2">Extracted Data</h4>
                        
                        {/* Timestamps */}
                        <div className="mb-6">
                            <h5 className="text-xs font-semibold text-gray-500 uppercase mb-2">Dates/Times</h5>
                            <ul className="space-y-2">
                                {extractedData.dates.map((d, i) => (
                                    <ExtractedDateRow key={i} originalDateStr={d} onAdd={(pickerDate, desc) => handleAddEvent(d, pickerDate, desc)} />
                                ))}
                                {extractedData.dates.length === 0 && <span className="text-xs text-gray-400">None detected</span>}
                            </ul>
                        </div>

                        {/* Phones */}
                        {extractedData.phones.length > 0 && (
                            <div className="mb-6">
                                <h5 className="text-xs font-semibold text-gray-500 uppercase mb-2">Phone Numbers</h5>
                                <ul className="space-y-1">
                                    {extractedData.phones.map((p, i) => (
                                        <li key={i} className="flex justify-between items-center bg-white p-2 rounded border">
                                            <span className="text-sm font-mono">{p}</span>
                                            <button onClick={() => handleAddEntity(p, EntityType.Phone)} className="text-xs text-blue-600 font-bold">+</button>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Emails */}
                         {extractedData.emails.length > 0 && (
                            <div className="mb-6">
                                <h5 className="text-xs font-semibold text-gray-500 uppercase mb-2">Emails</h5>
                                <ul className="space-y-1">
                                    {extractedData.emails.map((email, i) => (
                                        <li key={i} className="flex justify-between items-center bg-white p-2 rounded border">
                                            <span className="text-sm truncate max-w-[150px]" title={email}>{email}</span>
                                            <button onClick={() => handleAddEntity(email, EntityType.Account)} className="text-xs text-blue-600 font-bold">+</button>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Entities */}
                        <div>
                             <h5 className="text-xs font-semibold text-gray-500 uppercase mb-2">Potential Entities</h5>
                             <div className="flex gap-2 mb-2">
                                <select 
                                    value={selectedType} 
                                    onChange={e => setSelectedType(e.target.value as EntityType)}
                                    className="text-xs border rounded p-1 w-full"
                                >
                                    {Object.values(EntityType).filter(t => t !== EntityType.Document && t !== EntityType.Event).map(t => (
                                        <option key={t} value={t}>{t}</option>
                                    ))}
                                </select>
                             </div>
                             <ul className="space-y-1">
                                {extractedData.entities.map((ent, i) => (
                                    <li key={i} className="flex justify-between items-center bg-white p-2 rounded border">
                                        <span className="text-sm">{ent}</span>
                                        <button onClick={() => handleAddEntity(ent)} className="text-xs text-blue-600 font-bold">+</button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                )}
            </div>
        ) : (
            /* CSV MODE */
            <div className="space-y-4">
                <div className="bg-blue-50 border border-blue-200 p-4 rounded text-sm text-blue-800">
                    Paste CSV content (CDR/Bank Logs) or load a file. Ensure the first row is headers. 
                    This mode quickly adds Timeline Events.
                </div>
                
                <textarea
                    rows={8}
                    value={docContent}
                    onChange={e => {
                        setDocContent(e.target.value);
                        parseCSVPreview(e.target.value);
                    }}
                    className="block w-full rounded-md border-gray-300 shadow-sm sm:text-xs font-mono border p-2"
                    placeholder="Date,Description,Caller,Receiver..."
                />

                {csvPreview.length > 0 && (
                    <div className="bg-gray-50 p-4 rounded border">
                         <h4 className="font-bold text-gray-700 mb-2">Map Columns</h4>
                         <div className="grid grid-cols-2 gap-4 mb-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-600">Date/Time Column</label>
                                <select 
                                    className="w-full border p-1 rounded text-sm"
                                    onChange={(e) => setCsvMapping({...csvMapping, dateCol: parseInt(e.target.value)})}
                                >
                                    {csvPreview[0].map((col, idx) => (
                                        <option key={idx} value={idx}>{idx}: {col}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-600">Description Column</label>
                                <select 
                                     className="w-full border p-1 rounded text-sm"
                                     onChange={(e) => setCsvMapping({...csvMapping, descCol: parseInt(e.target.value)})}
                                     defaultValue={1}
                                >
                                    {csvPreview[0].map((col, idx) => (
                                        <option key={idx} value={idx}>{idx}: {col}</option>
                                    ))}
                                </select>
                            </div>
                         </div>
                         
                         <div className="overflow-x-auto border rounded bg-white mb-4">
                             <table className="min-w-full divide-y divide-gray-200 text-xs">
                                 <thead className="bg-gray-100">
                                     <tr>
                                         {csvPreview[0].map((h, i) => (
                                             <th key={i} className={`px-2 py-1 text-left ${i === csvMapping.dateCol ? 'bg-green-100' : ''} ${i === csvMapping.descCol ? 'bg-blue-100' : ''}`}>
                                                 {h}
                                             </th>
                                         ))}
                                     </tr>
                                 </thead>
                                 <tbody>
                                     {csvPreview.slice(1).map((row, rIdx) => (
                                         <tr key={rIdx}>
                                             {row.map((c, cIdx) => (
                                                 <td key={cIdx} className="px-2 py-1 border-t">{c}</td>
                                             ))}
                                         </tr>
                                     ))}
                                 </tbody>
                             </table>
                         </div>

                         <button 
                            onClick={handleBulkCSVImport}
                            className="w-full bg-slate-900 text-white py-2 rounded shadow hover:bg-slate-800"
                        >
                            Import Events to Timeline
                         </button>
                    </div>
                )}
            </div>
        )}
      </div>
    </div>
  );
};