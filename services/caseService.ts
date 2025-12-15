
import { CaseData, Entity, Relationship, TimelineEvent, AnalyticalHint, SourceType, EntityType, ConfidenceLevel } from '../types';
import { MOCK_CASE } from '../constants';

const STORAGE_KEY = 'case_canvas_data';

// Load initial data from LocalStorage or fall back to MOCK_CASE
const loadData = (): CaseData => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.error("Failed to load local data", e);
  }
  return { ...MOCK_CASE };
};

let currentCase: CaseData = loadData();

const saveData = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(currentCase));
  } catch (e) {
    console.error("Failed to save data locally", e);
  }
};

export const getCaseData = (): CaseData => {
  return currentCase;
};

export const addEntity = (entity: Entity) => {
  currentCase = {
    ...currentCase,
    entities: [...currentCase.entities, entity]
  };
  saveData();
};

export const updateEntity = (updatedEntity: Entity) => {
  currentCase = {
    ...currentCase,
    entities: currentCase.entities.map(e => 
      e.entity_id === updatedEntity.entity_id ? updatedEntity : e
    )
  };
  saveData();
};

export const addRelationship = (rel: Relationship) => {
  currentCase = {
    ...currentCase,
    relationships: [...currentCase.relationships, rel]
  };
  saveData();
};

export const deleteRelationship = (id: string) => {
  currentCase = {
    ...currentCase,
    relationships: currentCase.relationships.filter(r => r.id !== id)
  };
  saveData();
};

export const addTimelineEvent = (event: TimelineEvent) => {
  currentCase = {
    ...currentCase,
    timeline: [...currentCase.timeline, event]
  };
  saveData();
};

export const deleteTimelineEvent = (eventId: string) => {
  currentCase = {
    ...currentCase,
    timeline: currentCase.timeline.filter(t => t.event_id !== eventId)
  };
  saveData();
};

export const resetCaseData = () => {
  currentCase = { ...MOCK_CASE };
  saveData();
};

export const getEntityName = (id: string): string => {
  const ent = currentCase.entities.find(e => e.entity_id === id);
  return ent ? ent.primary_identifier : 'Unknown';
};

/**
 * Returns timeline events sorted by time.
 * If a camera entity is associated with the event (via related_entity_ids)
 * and has a time_offset_seconds, the time is adjusted.
 */
export const getNormalizedTimeline = (data: CaseData): { event: TimelineEvent, originalTime: string, isOffset: boolean, offsetAmount: number }[] => {
  return data.timeline.map(event => {
    let offset = 0;
    
    // Check if any related entity is a Camera with an offset
    // In a real scenario, we might link the Source Device explicitly. 
    // Here we assume if a Camera is tagged in the event, it's the source.
    const cameraEntity = data.entities.find(e => 
      e.type === EntityType.Camera && 
      event.related_entity_ids.includes(e.entity_id) &&
      e.time_offset_seconds && e.time_offset_seconds !== 0
    );

    if (cameraEntity && cameraEntity.time_offset_seconds) {
      offset = cameraEntity.time_offset_seconds;
    }

    const originalDate = new Date(event.datetime);
    const normalizedDate = new Date(originalDate.getTime() + (offset * 1000));
    
    return {
      event: { ...event, datetime: normalizedDate.toISOString() },
      originalTime: event.datetime,
      isOffset: offset !== 0,
      offsetAmount: offset
    };
  }).sort((a, b) => new Date(a.event.datetime).getTime() - new Date(b.event.datetime).getTime());
};

export const analyzeDocumentText = (text: string) => {
  const datePattern = /(\d{4}-\d{2}-\d{2})|(\d{1,2}:\d{2}(?::\d{2})?)|(\d{1,2}\/\d{1,2}\/\d{2,4})/g;
  const potentialDates = text.match(datePattern) || [];

  const phonePattern = /\b\d{10,13}\b/g;
  const potentialPhones = text.match(phonePattern) || [];

  const emailPattern = /\b[\w\.-]+@[\w\.-]+\.\w{2,4}\b/g;
  const potentialEmails = text.match(emailPattern) || [];

  const namePattern = /([A-Z][a-z]+(?:\s[A-Z][a-z]+)*)/g;
  const potentialNames = [...new Set(text.match(namePattern) || [])]
    .filter(w => w.length > 3)
    .filter(w => !['The', 'This', 'That', 'What', 'When', 'Where', 'Then', 'There'].includes(w));

  return {
    potentialDates: [...new Set(potentialDates)],
    potentialEntities: [...new Set([...potentialNames])],
    potentialPhones: [...new Set(potentialPhones)],
    potentialEmails: [...new Set(potentialEmails)]
  };
};

export const generateHints = (data: CaseData): AnalyticalHint[] => {
  const hints: AnalyticalHint[] = [];
  const normalizedTimeline = getNormalizedTimeline(data);

  // 1. TIMELINE GAPS
  // Detect periods > 4 hours with no activity
  for (let i = 0; i < normalizedTimeline.length - 1; i++) {
    const current = new Date(normalizedTimeline[i].event.datetime);
    const next = new Date(normalizedTimeline[i+1].event.datetime);
    const diffHours = (next.getTime() - current.getTime()) / (1000 * 60 * 60);
    
    if (diffHours > 4) {
      hints.push({
        type: 'Gap',
        message: `Timeline Gap: No recorded events for ${diffHours.toFixed(1)} hours between ${current.toLocaleTimeString()} and ${next.toLocaleTimeString()}.`,
        related_event_ids: [normalizedTimeline[i].event.event_id, normalizedTimeline[i+1].event.event_id],
        source_attribution: [SourceType.Other],
        confidence: ConfidenceLevel.High
      });
    }
  }

  // 2. SIMULTANEOUS PRESENCE (Conflict)
  // Check if an entity appears in multiple events at the *exact* same time (or very close, e.g., 1 min)
  // but from different sources or locations.
  const eventsByTime = new Map<string, string[]>(); // Time bucket (min) -> event IDs
  
  normalizedTimeline.forEach(item => {
      // Round to nearest minute for "simultaneous" check
      const timeKey = item.event.datetime.substring(0, 16); 
      const existing = eventsByTime.get(timeKey) || [];
      eventsByTime.set(timeKey, [...existing, item.event.event_id]);
  });

  eventsByTime.forEach((eventIds, timeKey) => {
      if (eventIds.length > 1) {
          const entitiesInBucket = new Set<string>();
          const conflictedEntities = new Set<string>();
          const sources = new Set<SourceType>();
          
          eventIds.forEach(eid => {
              const ev = data.timeline.find(e => e.event_id === eid);
              if (ev) {
                  sources.add(ev.source);
                  ev.related_entity_ids.forEach(relId => {
                      if (entitiesInBucket.has(relId)) conflictedEntities.add(relId);
                      entitiesInBucket.add(relId);
                  });
              }
          });

          conflictedEntities.forEach(entId => {
               const entName = getEntityName(entId);
               hints.push({
                  type: 'Conflict',
                  message: `Entity '${entName}' is placed in multiple simultaneous events around ${timeKey}. Verify distinct locations.`,
                  entity_ids: [entId],
                  related_event_ids: eventIds,
                  source_attribution: Array.from(sources),
                  confidence: ConfidenceLevel.Medium
               });
          });
      }
  });

  // 3. WITNESS vs TECH VARIANCE
  // Compare Witness statements to Tech (CCTV/CDR) data for the same entity within a time window.
  const witnessEvents = normalizedTimeline.filter(t => t.event.source === SourceType.Witness);
  const techEvents = normalizedTimeline.filter(t => [SourceType.CCTV, SourceType.CDR].includes(t.event.source));

  witnessEvents.forEach(wItem => {
      const wTime = new Date(wItem.event.datetime).getTime();
      
      techEvents.forEach(tItem => {
          const tTime = new Date(tItem.event.datetime).getTime();
          const diffMinutes = Math.abs(tTime - wTime) / (1000 * 60);

          // Find intersection of entities
          const commonEntities = wItem.event.related_entity_ids.filter(id => tItem.event.related_entity_ids.includes(id));
          
          if (commonEntities.length > 0) {
              // If they are related to the same entity, check timing.
              // If they are somewhat close (within 2 hours) but significantly different (>15 mins), flag it.
              if (diffMinutes > 15 && diffMinutes < 120) {
                  const entNames = commonEntities.map(id => getEntityName(id)).join(', ');
                  hints.push({
                      type: 'Variance',
                      message: `Timing Mismatch: Witness places '${entNames}' at ${new Date(wTime).toLocaleTimeString()}, but technical evidence records activity at ${new Date(tTime).toLocaleTimeString()} (${diffMinutes.toFixed(0)} min diff).`,
                      entity_ids: commonEntities,
                      related_event_ids: [wItem.event.event_id, tItem.event.event_id],
                      source_attribution: [SourceType.Witness, tItem.event.source],
                      confidence: ConfidenceLevel.Medium
                  });
              }
          }
      });
  });

  // 4. FREQUENCY / REPETITION SIGNALS
  // Count entity occurrences in timeline
  const entityCounts = new Map<string, number>();
  data.timeline.forEach(t => {
      t.related_entity_ids.forEach(id => {
          entityCounts.set(id, (entityCounts.get(id) || 0) + 1);
      });
  });

  entityCounts.forEach((count, id) => {
      const totalEvents = data.timeline.length;
      if (totalEvents > 5 && count > (totalEvents * 0.3)) { // Appears in > 30% of events
          const entName = getEntityName(id);
          hints.push({
              type: 'Frequency',
              message: `Recurrent Entity: '${entName}' appears in ${count} events (${((count/totalEvents)*100).toFixed(0)}% of timeline).`,
              entity_ids: [id],
              source_attribution: [SourceType.Other],
              confidence: ConfidenceLevel.High
          });
      }
  });

  return hints;
};

// --- NEW REASONING HELPERS ---

export const generateOpenQuestions = (hints: AnalyticalHint[]): string[] => {
    const questions: string[] = [];
    hints.forEach(h => {
        const entName = h.entity_ids && h.entity_ids.length > 0 ? getEntityName(h.entity_ids[0]) : 'the subject';
        
        switch (h.type) {
            case 'Gap':
                questions.push(`What investigative steps can cover the ${h.message.match(/[\d\.]+/)?.[0] || 'detected'} hour timeline gap? Are CDRs or CCTV available?`);
                break;
            case 'Conflict':
                questions.push(`Can independent verification clarify the location of ${entName} during the conflicting timeframe?`);
                questions.push(`Is a device time calibration check required for the conflicting sources?`);
                break;
            case 'Variance':
                questions.push(`Does the witness recollection of ${entName}'s actions align with technical timestamps, or is there a perception error?`);
                break;
            case 'Frequency':
                questions.push(`What is the nature of ${entName}'s repeated presence? Is this consistent with their routine or role?`);
                break;
        }
    });
    return [...new Set(questions)];
};

export const generateMissingDataChecklist = (data: CaseData): { item: string, status: 'Missing' | 'Present', type: SourceType }[] => {
    const checks = [
        { type: SourceType.Witness, label: "Witness Statements" },
        { type: SourceType.CCTV, label: "CCTV Footage" },
        { type: SourceType.CDR, label: "Call Detail Records" },
        { type: SourceType.FIR, label: "First Information Report" },
        { type: SourceType.Seizure, label: "Seizure Memos" }
    ];

    return checks.map(c => ({
        item: c.label,
        type: c.type,
        status: data.timeline.some(t => t.source === c.type) || data.entities.some(e => e.source === c.type) ? 'Present' : 'Missing'
    }));
};
