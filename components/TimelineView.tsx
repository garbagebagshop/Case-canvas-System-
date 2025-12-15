import React from 'react';
import { TimelineEvent, SourceType } from '../types';
import { getEntityName, deleteTimelineEvent } from '../services/caseService';

interface TimelineViewProps {
  events: TimelineEvent[];
  onUpdate?: () => void;
}

const SourceBadge: React.FC<{ source: SourceType }> = ({ source }) => {
  const colors = {
    [SourceType.FIR]: 'bg-red-100 text-red-800',
    [SourceType.CDR]: 'bg-blue-100 text-blue-800',
    [SourceType.CCTV]: 'bg-purple-100 text-purple-800',
    [SourceType.Witness]: 'bg-yellow-100 text-yellow-800',
    [SourceType.Seizure]: 'bg-green-100 text-green-800',
    [SourceType.Other]: 'bg-gray-100 text-gray-800',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${colors[source]}`}>
      {source}
    </span>
  );
};

export const TimelineView: React.FC<TimelineViewProps> = ({ events, onUpdate }) => {
  const sortedEvents = [...events].sort((a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime());

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to remove this event?")) {
        deleteTimelineEvent(id);
        if (onUpdate) onUpdate();
    }
  };

  return (
    <div className="flow-root relative">
      <ul role="list" className="-mb-8">
        {sortedEvents.map((event, eventIdx) => {
          const isLast = eventIdx === sortedEvents.length - 1;
          const prevEvent = eventIdx > 0 ? sortedEvents[eventIdx - 1] : null;
          
          let hasGap = false;
          if (prevEvent) {
             const diff = new Date(event.datetime).getTime() - new Date(prevEvent.datetime).getTime();
             // Gap > 2 hours
             if (diff > 1000 * 60 * 60 * 2) {
               hasGap = true;
             }
          }

          return (
            <li key={event.event_id}>
              {hasGap && (
                <div className="relative pb-8">
                   <div className="absolute top-4 left-4 -ml-px h-full w-0.5 bg-dashed bg-gray-300" aria-hidden="true" />
                   <div className="relative flex space-x-3 items-center justify-center">
                      <div className="bg-orange-50 text-orange-600 px-3 py-1 rounded-full border border-orange-200 text-xs font-semibold z-10">
                        Information Gap Detected
                      </div>
                   </div>
                </div>
              )}
              
              <div className="relative pb-8 group">
                {!isLast ? (
                  <span className="absolute top-4 left-4 -ml-px h-full w-0.5 bg-gray-200" aria-hidden="true" />
                ) : null}
                <div className="relative flex space-x-3">
                  <div>
                    <span className="h-8 w-8 rounded-full bg-slate-500 flex items-center justify-center ring-8 ring-white">
                      <svg className="h-5 w-5 text-white" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                      </svg>
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 pt-1.5 flex justify-between space-x-4">
                    <div>
                      <p className="text-sm text-gray-500">
                        {new Date(event.datetime).toLocaleString()} 
                      </p>
                      <p className="font-semibold text-gray-900 mt-1">{event.description}</p>
                      <div className="mt-2">
                         {event.related_entity_ids.length > 0 && (
                            <div className="flex gap-2 text-xs text-gray-500">
                               <span>Entities:</span>
                               {event.related_entity_ids.map(id => (
                                 <span key={id} className="bg-gray-100 px-1 rounded border">
                                    {getEntityName(id)}
                                 </span>
                               ))}
                            </div>
                         )}
                      </div>
                    </div>
                    <div className="text-right text-sm whitespace-nowrap text-gray-500 flex flex-col items-end">
                      <div className="flex items-center gap-2">
                         <SourceBadge source={event.source} />
                         <button 
                            onClick={() => handleDelete(event.event_id)}
                            className="text-gray-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                            title="Delete Event"
                         >
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                         </button>
                      </div>
                      <span className="text-xs mt-1 text-gray-400">Conf: {event.confidence_level}</span>
                    </div>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};