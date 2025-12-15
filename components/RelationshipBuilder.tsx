
import React, { useState } from 'react';
import { Entity, Relationship, SourceType } from '../types';
import { addRelationship } from '../services/caseService';

interface RelationshipBuilderProps {
  entities: Entity[];
  onRelationshipAdded: () => void;
  readOnly?: boolean;
}

export const RelationshipBuilder: React.FC<RelationshipBuilderProps> = ({ entities, onRelationshipAdded, readOnly }) => {
  const [fromId, setFromId] = useState<string>('');
  const [toId, setToId] = useState<string>('');
  const [relType, setRelType] = useState<string>('');
  
  const commonTypes = [
    'owns', 'called', 'seen_at', 'lives_at', 'associate_of', 'employed_by', 'driver_of', 'family_of'
  ];

  const handleSubmit = () => {
    if (!fromId || !toId || !relType) return;
    if (fromId === toId) {
        alert("Cannot link an entity to itself.");
        return;
    }

    const newRel: Relationship = {
        id: `r-${Date.now()}`,
        from_entity_id: fromId,
        to_entity_id: toId,
        relationship_type: relType,
        source: SourceType.Other,
    };

    addRelationship(newRel);
    onRelationshipAdded();
    setRelType('');
  };

  if (readOnly) {
      return null;
  }

  return (
    <div className="bg-slate-50 p-6 rounded-xl border border-slate-100">
       <div className="flex items-center gap-2 mb-4">
           <span className="p-1.5 bg-blue-100 rounded text-blue-600">
               <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
           </span>
           <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wide">Manual Link</h4>
       </div>
       
       <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-4">
             <label className="block text-xs font-semibold text-slate-500 mb-1.5 ml-1">Subject (Entity A)</label>
             <div className="relative">
                 <select 
                    value={fromId} 
                    onChange={e => setFromId(e.target.value)}
                    className="w-full appearance-none bg-white border border-slate-200 rounded-lg text-sm px-3 py-2.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm"
                 >
                    <option value="">Select Entity...</option>
                    {entities.map(e => (
                        <option key={e.entity_id} value={e.entity_id}>
                            {e.primary_identifier}
                        </option>
                    ))}
                 </select>
                 <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-400">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                 </div>
             </div>
          </div>

          <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-500 mb-1.5 ml-1">Relationship</label>
              <div className="relative">
                <input 
                    type="text" 
                    value={relType}
                    onChange={e => setRelType(e.target.value)}
                    list="relTypes"
                    className="w-full bg-white border border-slate-200 rounded-lg text-sm px-3 py-2.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
                    placeholder="e.g. called"
                />
                <datalist id="relTypes">
                    {commonTypes.map(t => <option key={t} value={t} />)}
                </datalist>
              </div>
          </div>

          <div className="md:col-span-4">
             <label className="block text-xs font-semibold text-slate-500 mb-1.5 ml-1">Object (Entity B)</label>
             <div className="relative">
                 <select 
                    value={toId} 
                    onChange={e => setToId(e.target.value)}
                    className="w-full appearance-none bg-white border border-slate-200 rounded-lg text-sm px-3 py-2.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm"
                 >
                    <option value="">Select Entity...</option>
                    {entities.map(e => (
                        <option key={e.entity_id} value={e.entity_id}>
                            {e.primary_identifier}
                        </option>
                    ))}
                 </select>
                 <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-400">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                 </div>
             </div>
          </div>

          <div className="md:col-span-1">
              <button 
                 onClick={handleSubmit}
                 disabled={!fromId || !toId || !relType}
                 className="w-full flex justify-center items-center bg-slate-900 text-white p-2.5 rounded-lg hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
                 title="Add Connection"
              >
                 <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                 </svg>
              </button>
          </div>
       </div>
    </div>
  );
};
