import React, { useState } from 'react';
import { Entity, Relationship, SourceType } from '../types';
import { addRelationship } from '../services/caseService';

interface RelationshipBuilderProps {
  entities: Entity[];
  onRelationshipAdded: () => void;
}

export const RelationshipBuilder: React.FC<RelationshipBuilderProps> = ({ entities, onRelationshipAdded }) => {
  const [fromId, setFromId] = useState<string>('');
  const [toId, setToId] = useState<string>('');
  const [relType, setRelType] = useState<string>('');
  
  const commonTypes = [
    'owns', 'called', 'seen_at', 'lives_at', 'associate_of', 'employed_by', 'driver_of'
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
        source: SourceType.Other, // Default to analyst inference
    };

    addRelationship(newRel);
    onRelationshipAdded();
    setRelType('');
    // Keep IDs selected for rapid entry if needed, or clear them:
    // setToId(''); 
  };

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 mb-6">
       <h4 className="text-sm font-bold text-gray-700 uppercase mb-3">Add Connection</h4>
       <div className="flex flex-col md:flex-row gap-3 items-end">
          <div className="flex-1 w-full">
             <label className="block text-xs text-gray-500 mb-1">Subject (From)</label>
             <select 
                value={fromId} 
                onChange={e => setFromId(e.target.value)}
                className="w-full border rounded text-sm p-2 bg-gray-50"
             >
                <option value="">Select Entity...</option>
                {entities.map(e => (
                    <option key={e.entity_id} value={e.entity_id}>
                        {e.primary_identifier} ({e.type})
                    </option>
                ))}
             </select>
          </div>

          <div className="w-full md:w-1/4">
              <label className="block text-xs text-gray-500 mb-1">Relationship</label>
              <div className="relative">
                <input 
                    type="text" 
                    value={relType}
                    onChange={e => setRelType(e.target.value)}
                    list="relTypes"
                    className="w-full border rounded text-sm p-2"
                    placeholder="e.g. owns"
                />
                <datalist id="relTypes">
                    {commonTypes.map(t => <option key={t} value={t} />)}
                </datalist>
              </div>
          </div>

          <div className="flex-1 w-full">
             <label className="block text-xs text-gray-500 mb-1">Object (To)</label>
             <select 
                value={toId} 
                onChange={e => setToId(e.target.value)}
                className="w-full border rounded text-sm p-2 bg-gray-50"
             >
                <option value="">Select Entity...</option>
                {entities.map(e => (
                    <option key={e.entity_id} value={e.entity_id}>
                        {e.primary_identifier} ({e.type})
                    </option>
                ))}
             </select>
          </div>

          <button 
             onClick={handleSubmit}
             disabled={!fromId || !toId || !relType}
             className="w-full md:w-auto bg-blue-600 text-white text-sm font-medium px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
             Link
          </button>
       </div>
    </div>
  );
};