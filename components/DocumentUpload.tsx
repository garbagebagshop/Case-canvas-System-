
import React, { useState, useRef } from 'react';
import { EntityType, SourceType, ConfidenceLevel, Entity, TimelineEvent, Relationship } from '../types';
import { addEntity, addTimelineEvent, addRelationship, analyzeContextualData, computeSHA256, SuggestedEvent, SuggestedEntity } from '../services/caseService';

interface DocumentUploadProps {
    readOnly?: boolean;
}

const SuggestionCardEvent: React.FC<{ 
    suggestion: SuggestedEvent;
    onAdd: (date: string, desc: string, conf: ConfidenceLevel) => void;
    onIgnore: () => void;
}> = ({ suggestion, onAdd, onIgnore }) => {
    
    // Normalize date for input (YYYY-MM-DDTHH:mm)
    const getInitialDate = () => {
        try {
            // If we have a nice string, try to use it
            const raw = suggestion.datetime;
            const d = new Date(raw);
            if (!isNaN(d.getTime())) {
                 // Adjust for timezone to ensure input displays correct local time
                 const offset = d.getTimezoneOffset() * 60000;
                 return new Date(d.getTime() - offset).toISOString().slice(0, 16);
            }
            return '';
        } catch { return ''; }
    };

    const [dateTime, setDateTime] = useState(getInitialDate());
    const [desc, setDesc] = useState(suggestion.description);
    const [conf, setConf] = useState(suggestion.confidence);

    return (
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-3">
             <div className="flex items-start justify-between gap-4">
                 <div className="flex-1 space-y-3">
                     <div className="flex items-center gap-2 flex-wrap">
                         {suggestion.requiresDateConfirmation ? (
                             <span className="bg-amber-100 text-amber-700 text-[10px] font-bold px-2 py-0.5 rounded uppercase flex items-center gap-1">
                                 <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                                 Verify Date
                             </span>
                         ) : (
                             <span className="bg-green-100 text-green-700 text-[10px] font-bold px-2 py-0.5 rounded uppercase">Date Context Found</span>
                         )}
                         <span className="text-xs text-slate-400 font-mono truncate max-w-[200px]" title={suggestion.originalText}>"{suggestion.originalText}"</span>
                     </div>
                     
                     <div className="grid grid-cols-2 gap-3">
                         <div>
                             <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1">Date & Time</label>
                             <input 
                                type="datetime-local" 
                                className={`w-full text-xs border rounded p-1.5 bg-slate-50 ${suggestion.requiresDateConfirmation && !dateTime ? 'border-amber-300 ring-1 ring-amber-100' : 'border-slate-200'}`}
                                value={dateTime}
                                onChange={(e) => setDateTime(e.target.value)}
                             />
                         </div>
                         <div>
                            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1">Confidence</label>
                            <select 
                                value={conf}
                                onChange={(e) => setConf(e.target.value as ConfidenceLevel)}
                                className="w-full text-xs border-slate-200 rounded p-1.5 bg-slate-50"
                            >
                                {Object.values(ConfidenceLevel).map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                         </div>
                     </div>

                     <div>
                         <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1">Event Label (Contextual)</label>
                         <textarea 
                            className="w-full text-xs border-slate-200 rounded p-1.5 bg-slate-50 resize-none focus:ring-1 focus:ring-blue-500 outline-none"
                            rows={2}
                            value={desc}
                            onChange={(e) => setDesc(e.target.value)}
                         />
                     </div>
                 </div>
                 <div className="flex flex-col gap-2 pt-6">
                     <button 
                        onClick={() => onAdd(dateTime, desc, conf)}
                        disabled={!dateTime}
                        className="p-2 bg-blue-50 text-blue-600 rounded hover:bg-blue-100 disabled:opacity-50 transition-colors"
                        title="Add to Timeline"
                     >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                     </button>
                     <button 
                        onClick={onIgnore}
                        className="p-2 bg-slate-50 text-slate-400 rounded hover:bg-slate-100 hover:text-slate-600 transition-colors"
                        title="Ignore Suggestion"
                     >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                     </button>
                 </div>
             </div>
        </div>
    );
};

const SuggestionCardEntity: React.FC<{ 
    suggestion: SuggestedEntity;
    onAdd: (name: string, type: EntityType) => void;
    onIgnore: () => void;
}> = ({ suggestion, onAdd, onIgnore }) => {
    const [type, setType] = useState<EntityType>(suggestion.type);
    const [name, setName] = useState(suggestion.name);

    return (
        <div className="flex items-center justify-between bg-white p-3 rounded-lg border border-slate-100 shadow-sm mb-2 group hover:border-blue-100 transition-colors">
            <div className="flex-1 mr-4">
                <div className="flex items-center gap-2 mb-1">
                    <input 
                        className="font-bold text-sm text-slate-700 bg-transparent border-none p-0 focus:ring-0 w-full"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                    />
                </div>
                <div className="flex items-center gap-2">
                    <select 
                        value={type}
                        onChange={(e) => setType(e.target.value as EntityType)}
                        className="text-[10px] border-slate-200 rounded py-0.5 px-1 bg-slate-50 cursor-pointer"
                    >
                         {Object.values(EntityType).filter(t => t !== EntityType.Document && t !== EntityType.Event).map(t => (
                            <option key={t} value={t}>{t}</option>
                        ))}
                    </select>
                    <span className="text-[10px] text-slate-400 italic truncate max-w-[150px] border-l border-slate-200 pl-2">{suggestion.context}</span>
                </div>
            </div>
            <div className="flex gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                 <button onClick={() => onAdd(name, type)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded" title="Create Entity">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                 </button>
                 <button onClick={onIgnore} className="p-1.5 text-slate-400 hover:bg-slate-100 rounded" title="Ignore">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                 </button>
            </div>
        </div>
    );
};

export const DocumentUpload: React.FC<DocumentUploadProps> = ({ readOnly }) => {
  const [uploadMode, setUploadMode] = useState<'narrative' | 'csv'>('narrative');
  const [docTitle, setDocTitle] = useState('');
  const [docSource, setDocSource] = useState<SourceType>(SourceType.FIR);
  const [docContent, setDocContent] = useState('');
  const [docId, setDocId] = useState<string | null>(null);
  const [fileHash, setFileHash] = useState<string | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  
  // New Suggestion State
  const [suggestedEvents, setSuggestedEvents] = useState<SuggestedEvent[]>([]);
  const [suggestedEntities, setSuggestedEntities] = useState<SuggestedEntity[]>([]);

  // CSV States
  const [csvPreview, setCsvPreview] = useState<string[][]>([]);
  const [csvMapping, setCsvMapping] = useState({ dateCol: 0, descCol: 1, sourceCol: -1 });

  if (readOnly) {
      return (
          <div className="text-center py-12 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200">
              <p className="text-slate-400">Document upload is disabled in Read-only mode.</p>
          </div>
      );
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setDocTitle(file.name);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      setDocContent(text);
      // Integrity Hash
      const hash = await computeSHA256(text);
      setFileHash(hash);
      
      if (uploadMode === 'csv') {
        parseCSVPreview(text);
      }
    };
    reader.readAsText(file);
  };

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
        handleAddEntity(selectedText, EntityType.Person); // Default to person for manual add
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
      notes: 'Uploaded via Manual Entry',
      file_hash: fileHash || undefined
    };
    addEntity(newDoc);
    setDocId(newDocId);

    // Call new service
    const results = analyzeContextualData(docContent, docSource);
    setSuggestedEvents(results.events);
    setSuggestedEntities(results.entities);
  };

  const handleAddEntity = (name: string, type: EntityType) => {
    let currentDocId = docId;
    // Create doc container if doesn't exist yet
    if (!currentDocId) {
        currentDocId = `doc-${Date.now()}`;
        const newDoc: Entity = {
          entity_id: currentDocId,
          type: EntityType.Document,
          primary_identifier: docTitle || 'Untitled Document',
          description: docContent.substring(0, 50) + '...',
          source: docSource,
          notes: 'Auto-created container',
          file_hash: fileHash || undefined
        };
        addEntity(newDoc);
        setDocId(currentDocId);
    }
    
    const entId = `e-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    const newEntity: Entity = {
      entity_id: entId,
      type: type,
      primary_identifier: name,
      description: `Extracted from: ${docTitle}`,
      source: docSource,
      notes: 'Auto-extracted'
    };
    addEntity(newEntity);

    // Link entity to document
    const rel: Relationship = {
      id: `r-${Date.now()}`,
      from_entity_id: entId,
      relationship_type: 'mentioned_in',
      to_entity_id: currentDocId,
      source: docSource
    };
    addRelationship(rel);
    
    // Remove from suggestions
    setSuggestedEntities(prev => prev.filter(e => e.name !== name));
  };

  const handleAddEvent = (isoDate: string, desc: string, conf: ConfidenceLevel, originalSuggestion: SuggestedEvent) => {
    if (!docId) return;
    const newEvent: TimelineEvent = {
        event_id: `t-${Date.now()}`,
        related_entity_ids: [docId],
        datetime: new Date(isoDate).toISOString(),
        description: desc,
        source: docSource,
        confidence_level: conf
    };
    addTimelineEvent(newEvent);
    // Remove from suggestions
    setSuggestedEvents(prev => prev.filter(e => e !== originalSuggestion));
  };

  const handleBulkCSVImport = () => {
     const rows = docContent.split('\n');
     let count = 0;
     rows.forEach((row, idx) => {
         if (idx === 0) return;
         const cols = row.split(',');
         if (cols.length < 2) return;

         const dateRaw = cols[csvMapping.dateCol];
         const descRaw = cols[csvMapping.descCol];
         
         if (dateRaw && descRaw) {
             try {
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
      <div className="bg-white shadow-card rounded-2xl px-6 py-4 flex flex-col sm:flex-row justify-between items-center gap-4 border border-slate-50">
         <h3 className="text-xl font-bold text-slate-800">Data Feed</h3>
         <div className="flex p-1 bg-slate-100 rounded-lg w-full sm:w-auto">
            <button
               onClick={() => { setUploadMode('narrative'); setSuggestedEvents([]); setSuggestedEntities([]); }}
               className={`flex-1 sm:flex-none px-4 py-2 text-sm font-semibold rounded-md transition-all ${uploadMode === 'narrative' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
               Narrative
            </button>
            <button
               onClick={() => { setUploadMode('csv'); setDocContent(''); setSuggestedEvents([]); setSuggestedEntities([]); }}
               className={`flex-1 sm:flex-none px-4 py-2 text-sm font-semibold rounded-md transition-all ${uploadMode === 'csv' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
               Structured CSV
            </button>
         </div>
      </div>

      <div className="bg-white shadow-card rounded-2xl p-6 sm:p-8 border border-slate-50">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 mb-8">
            <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Document Title</label>
                <input
                    type="text"
                    value={docTitle}
                    onChange={e => setDocTitle(e.target.value)}
                    className="block w-full rounded-lg border-slate-200 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm py-2.5 px-3 bg-slate-50 focus:bg-white transition-colors"
                    placeholder="e.g. Witness Statement A"
                />
            </div>
            <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Source Type</label>
                <select
                    value={docSource}
                    onChange={e => setDocSource(e.target.value as SourceType)}
                    className="block w-full rounded-lg border-slate-200 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm py-2.5 px-3 bg-slate-50 focus:bg-white"
                >
                    {Object.values(SourceType).map(s => <option key={s} value={s}>{s}</option>)}
                </select>
            </div>
            <div className="space-y-2">
               <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Import File</label>
               <input 
                  type="file"
                  accept=".txt,.csv,.log,.json"
                  onChange={handleFileUpload}
                  className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
               />
               {fileHash && (
                   <div className="text-[10px] text-green-600 font-mono mt-1 break-all">
                       SHA256 Verified: {fileHash}
                   </div>
               )}
            </div>
        </div>

        {uploadMode === 'narrative' ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Content Editor</label>
                        <button 
                            onClick={handleCreateFromSelection}
                            className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg border border-slate-200 font-medium transition-colors"
                        >
                            + Entity from Selection
                        </button>
                    </div>
                    <textarea
                        ref={textAreaRef}
                        rows={16}
                        value={docContent}
                        onChange={e => {
                            setDocContent(e.target.value);
                            setFileHash(null); // Reset hash on manual edit
                        }}
                        className="block w-full rounded-xl border-slate-200 shadow-inner focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-4 font-mono leading-relaxed bg-slate-50 focus:bg-white resize-y"
                        placeholder="Paste case text, witness statements, or reports here..."
                    />
                     <div className="flex flex-col sm:flex-row justify-between gap-4 mt-4">
                        <button 
                            onClick={() => {
                                const sample = "On 2023-10-27, the shop opened at 8:00 AM. At 2:45 PM, a Black Sedan was seen near the alley. The driver, John Doe, was wearing a red hoodie.\n\nThe next day, a complaint was filed at Station 4.";
                                setDocContent(sample);
                                setFileHash(null);
                            }}
                            className="text-sm text-blue-600 hover:text-blue-800 hover:underline"
                        >
                            Load Sample Data
                        </button>
                        <button
                            onClick={handleAnalyze}
                            disabled={!docContent}
                            className="w-full sm:w-auto inline-flex justify-center items-center px-6 py-2.5 border border-transparent rounded-xl shadow-sm text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                        >
                            <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>
                            Process & Analyze
                        </button>
                    </div>
                </div>

                {/* Analysis Results Panel */}
                {(suggestedEvents.length > 0 || suggestedEntities.length > 0) && (
                    <div className="bg-slate-50 rounded-xl p-5 border border-slate-200 h-full max-h-[600px] flex flex-col">
                        <h4 className="font-bold text-slate-800 mb-4 pb-3 border-b border-slate-200 flex items-center justify-between">
                            <span>Suggestions</span>
                            <span className="text-xs bg-white px-2 py-1 rounded border border-slate-200 text-slate-500 font-normal">Context-Aware</span>
                        </h4>
                        
                        <div className="overflow-y-auto pr-2 space-y-6 flex-1 scrollbar-hide">
                            
                            {/* Suggested Events */}
                            {suggestedEvents.length > 0 && (
                                <div>
                                    <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Timeline Events ({suggestedEvents.length})</h5>
                                    <div>
                                        {suggestedEvents.map((ev, i) => (
                                            <SuggestionCardEvent 
                                                key={i} 
                                                suggestion={ev} 
                                                onAdd={(date, desc, conf) => handleAddEvent(date, desc, conf, ev)}
                                                onIgnore={() => setSuggestedEvents(prev => prev.filter(p => p !== ev))}
                                            />
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Suggested Entities */}
                            {suggestedEntities.length > 0 && (
                                <div>
                                    <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Potential Entities ({suggestedEntities.length})</h5>
                                    <div>
                                        {suggestedEntities.map((ent, i) => (
                                            <SuggestionCardEntity 
                                                key={i} 
                                                suggestion={ent} 
                                                onAdd={(name, type) => handleAddEntity(name, type)}
                                                onIgnore={() => setSuggestedEntities(prev => prev.filter(p => p !== ent))}
                                            />
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        ) : (
            /* CSV MODE */
            <div className="space-y-6">
                <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl flex gap-3 text-sm text-blue-800">
                    <svg className="w-5 h-5 flex-shrink-0 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    <p>Paste CSV content (CDR/Bank Logs) or load a file. Ensure the first row contains headers. This mode allows for rapid bulk import of timeline events.</p>
                </div>
                
                <textarea
                    rows={8}
                    value={docContent}
                    onChange={e => {
                        setDocContent(e.target.value);
                        parseCSVPreview(e.target.value);
                        setFileHash(null);
                    }}
                    className="block w-full rounded-xl border-slate-200 shadow-inner focus:border-blue-500 focus:ring-blue-500 text-xs font-mono p-4 bg-slate-50 focus:bg-white"
                    placeholder="Date,Description,Caller,Receiver..."
                />

                {csvPreview.length > 0 && (
                    <div className="bg-slate-50 p-6 rounded-xl border border-slate-200">
                         <h4 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center text-xs">1</span>
                            Map Columns
                         </h4>
                         <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Date/Time Column</label>
                                <select 
                                    className="w-full border-slate-200 p-2.5 rounded-lg text-sm bg-white shadow-sm"
                                    onChange={(e) => setCsvMapping({...csvMapping, dateCol: parseInt(e.target.value)})}
                                >
                                    {csvPreview[0].map((col, idx) => (
                                        <option key={idx} value={idx}>{idx}: {col}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Description Column</label>
                                <select 
                                     className="w-full border-slate-200 p-2.5 rounded-lg text-sm bg-white shadow-sm"
                                     onChange={(e) => setCsvMapping({...csvMapping, descCol: parseInt(e.target.value)})}
                                     defaultValue={1}
                                >
                                    {csvPreview[0].map((col, idx) => (
                                        <option key={idx} value={idx}>{idx}: {col}</option>
                                    ))}
                                </select>
                            </div>
                         </div>
                         
                         <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white mb-6 shadow-sm">
                             <table className="min-w-full divide-y divide-slate-100 text-xs">
                                 <thead className="bg-slate-50">
                                     <tr>
                                         {csvPreview[0].map((h, i) => (
                                             <th key={i} className={`px-3 py-2 text-left font-semibold text-slate-600 ${i === csvMapping.dateCol ? 'bg-green-50 text-green-700' : ''} ${i === csvMapping.descCol ? 'bg-blue-50 text-blue-700' : ''}`}>
                                                 {h}
                                             </th>
                                         ))}
                                     </tr>
                                 </thead>
                                 <tbody className="divide-y divide-slate-50">
                                     {csvPreview.slice(1, 6).map((row, rIdx) => (
                                         <tr key={rIdx}>
                                             {row.map((c, cIdx) => (
                                                 <td key={cIdx} className="px-3 py-2 text-slate-500">{c}</td>
                                             ))}
                                         </tr>
                                     ))}
                                 </tbody>
                             </table>
                             <div className="px-3 py-2 text-xs text-slate-400 bg-slate-50 border-t border-slate-100 italic">Showing first 5 rows preview</div>
                         </div>

                         <button 
                            onClick={handleBulkCSVImport}
                            className="w-full bg-slate-900 text-white py-3 rounded-xl shadow hover:bg-slate-800 font-semibold transition-transform active:scale-[0.99]"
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
