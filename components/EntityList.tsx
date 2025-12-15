
import React, { useState } from 'react';
import { Entity, EntityType } from '../types';
import { updateEntity } from '../services/caseService';

interface EntityListProps {
  entities: Entity[];
  readOnly?: boolean;
}

export const EntityList: React.FC<EntityListProps> = ({ entities, readOnly }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tempOffset, setTempOffset] = useState<number>(0);

  const startEdit = (entity: Entity) => {
    if (readOnly) return;
    setEditingId(entity.entity_id);
    setTempOffset(entity.time_offset_seconds || 0);
  };

  const saveEdit = (entity: Entity) => {
    updateEntity({
        ...entity,
        time_offset_seconds: tempOffset
    });
    setEditingId(null);
  };

  return (
    <div className="overflow-x-auto border rounded-lg bg-white shadow-sm border-slate-200">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Type</th>
            <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Identifier</th>
            <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Description</th>
            <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Source Configuration</th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {entities.map((entity) => (
            <tr key={entity.entity_id} className="hover:bg-gray-50 transition-colors">
              <td className="px-6 py-4 whitespace-nowrap">
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium 
                  ${entity.type === EntityType.Person ? 'bg-blue-100 text-blue-800' : 
                    entity.type === EntityType.Camera ? 'bg-pink-100 text-pink-800' : 'bg-gray-100 text-gray-800'}`}>
                  {entity.type}
                </span>
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900">
                {entity.primary_identifier}
              </td>
              <td className="px-6 py-4 text-sm text-gray-500 max-w-xs truncate">
                {entity.description}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {entity.type === EntityType.Camera ? (
                   <div className="flex items-center gap-2">
                      {editingId === entity.entity_id ? (
                        <div className="flex items-center gap-2 animate-fade-in">
                            <input 
                                type="number" 
                                value={tempOffset}
                                onChange={(e) => setTempOffset(parseInt(e.target.value))}
                                className="w-20 text-xs border border-blue-300 rounded px-2 py-1 focus:ring-2 focus:ring-blue-500 outline-none"
                                placeholder="Secs"
                            />
                            <span className="text-xs text-slate-400">sec offset</span>
                            <button onClick={() => saveEdit(entity)} className="text-green-600 hover:text-green-800 font-bold px-2">Save</button>
                        </div>
                      ) : (
                        <div className={`flex items-center gap-2 group ${readOnly ? '' : 'cursor-pointer'}`} onClick={() => startEdit(entity)}>
                            <span className={`text-xs px-2 py-1 rounded border ${entity.time_offset_seconds ? 'bg-yellow-50 border-yellow-200 text-yellow-700 font-semibold' : 'bg-slate-50 border-slate-200 text-slate-400'}`}>
                                {entity.time_offset_seconds ? `${entity.time_offset_seconds > 0 ? '+' : ''}${entity.time_offset_seconds}s Sync` : 'No Time Offset'}
                            </span>
                            {!readOnly && <svg className="w-3 h-3 text-slate-300 group-hover:text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>}
                        </div>
                      )}
                   </div>
                ) : (
                   <span className="text-xs text-slate-400">-</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
