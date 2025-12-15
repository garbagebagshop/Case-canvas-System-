import React from 'react';
import { TimelineEvent, SourceType } from '../types';
import { getEntityName, deleteTimelineEvent } from '../services/caseService';

interface TimelineViewProps {
  events: TimelineEvent[];
  onUpdate?: () => void;
}

const SourceBadge: React.FC<{ source: SourceType }> = ({ source }) => {
  const colors = {
    [SourceType.FIR]: 'bg-red-100 text-red-700 ring-red-600/20',
    [SourceType.CDR]: 'bg-blue-100 text-blue-700 ring-blue-600/20',
    [SourceType.CCTV]: 'bg-purple-100 text-purple-700 ring-purple-600/20',
    [SourceType.Witness]: 'bg-amber-100 text-amber-700 ring-amber-600/20',
    [SourceType.Seizure]: 'bg-emerald-100 text-emerald-700 ring-emerald-600/20',
    [SourceType.Other]: 'bg-slate-100 text-slate-700 ring-slate-600/20',
  };
  return (
    <span className={`inline-flex items-center px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ring-1 ring-inset ${colors[source]}`}>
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

  if (sortedEvents.length === 0) {
      return (
          <div className="text-center py-12 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200">
              <p className="text-slate-400">No events recorded in the timeline yet.</p>
          </div>
      );
  }

  return (
    <div className="flow-root relative px-2 sm:px-4">
      <ul role="list" className="-mb-8">
        {sortedEvents.map((event, eventIdx) => {
          const isLast = eventIdx === sortedEvents.length - 1;
          const prevEvent = eventIdx > 0 ? sortedEvents[eventIdx - 1] : null;
          
          let hasGap = false;
          if (prevEvent) {
             const diff = new Date(event.datetime).getTime() - new Date(prevEvent.datetime).getTime();
             if (diff > 1000 * 60 * 60 * 4) { // 4 hour gap
               hasGap = true;
             }
          }

          return (
            <li key={event.event_id}>
              {hasGap && (
                <div className="relative pb-8">
                   <div className="absolute top-4 left-6 -ml-px h-full w-0.5 bg-dashed bg-slate-300" aria-hidden="true" />
                   <div className="relative flex space-x-3 items-center ml-2">
                      <div className="bg-orange-50 text-orange-600 px-3 py-1 rounded-full border border-orange-200 text-[10px] font-bold uppercase tracking-wide z-10 shadow-sm">
                        Significant Time Gap detected
                      </div>
                   </div>
                </div>
              )}
              
              <div className="relative pb-8 group">
                {!isLast ? (
                  <span className="absolute top-5 left-6 -ml-px h-full w-0.5 bg-slate-200" aria-hidden="true" />
                ) : null}
                <div className="relative flex space-x-4">
                  <div className="flex-shrink-0 mt-1">
                    <span className="h-12 w-12 rounded-full bg-white border-2 border-slate-200 flex items-center justify-center shadow-sm z-10 relative">
                      <svg className="h-5 w-5 text-slate-400 group-hover:text-blue-500 transition-colors" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                      </svg>
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 pt-1.5 flex flex-col sm:flex-row sm:justify-between gap-4 p-4 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100">
                    <div className="flex-1">
                      <div className="text-sm font-medium text-slate-400 mb-1 flex items-center gap-2">
                        {new Date(event.datetime).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                        <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                        {new Date(event.datetime).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      <p className="text-base font-semibold text-slate-800 leading-snug">{event.description}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                         {event.related_entity_ids.length > 0 && event.related_entity_ids.map(id => (
                            <span key={id} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
                               {getEntityName(id)}
                            </span>
                         ))}
                      </div>
                    </div>
                    <div className="flex flex-row sm:flex-col justify-between items-center sm:items-end gap-2 mt-2 sm:mt-0">
                      <SourceBadge source={event.source} />
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] uppercase font-bold text-slate-300 tracking-wider">
                            {event.confidence_level} Conf.
                        </span>
                        <button 
                            onClick={() => handleDelete(event.event_id)}
                            className="text-slate-300 hover:text-red-600 p-1 rounded-full hover:bg-red-50 transition-all"
                            title="Delete Event"
                        >
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                        </button>
                      </div>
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