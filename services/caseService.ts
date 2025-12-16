
import { CaseData, Entity, Relationship, TimelineEvent, AnalyticalHint, SourceType, EntityType, ConfidenceLevel } from '../types';
import { MOCK_CASE, EMPTY_CASE } from '../constants';

const STORAGE_KEY = 'case_canvas_data';

// Load initial data from LocalStorage or fall back to EMPTY_CASE (plain start)
const loadData = (): CaseData => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.error("Failed to load local data", e);
  }
  return { ...EMPTY_CASE };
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

// --- DATA INTEGRITY & BACKUP ---

export const computeSHA256 = async (text: string): Promise<string> => {
  const msgBuffer = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

export const exportCaseData = () => {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(currentCase, null, 2));
  const downloadAnchorNode = document.createElement('a');
  downloadAnchorNode.setAttribute("href", dataStr);
  downloadAnchorNode.setAttribute("download", `${currentCase.case_id || 'case'}_backup_${new Date().toISOString().split('T')[0]}.json`);
  document.body.appendChild(downloadAnchorNode);
  downloadAnchorNode.click();
  downloadAnchorNode.remove();
};

// --- CRUD OPERATIONS ---

export const createNewCase = (meta: { case_id: string, title: string, jurisdiction: string, description: string }) => {
    currentCase = {
        ...EMPTY_CASE,
        ...meta,
        start_date: new Date().toISOString().split('T')[0],
        status: 'Open'
    };
    saveData();
};

export const loadDemoData = () => {
    currentCase = { ...MOCK_CASE };
    saveData();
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
  // Resets to empty state
  currentCase = { ...EMPTY_CASE };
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

// --- CONTEXTUAL ANALYSIS SERVICE ---

export interface SuggestedEvent {
    datetime: string; // ISO or partial
    description: string;
    confidence: ConfidenceLevel;
    originalText: string;
    requiresDateConfirmation: boolean;
}

export interface SuggestedEntity {
    name: string;
    type: EntityType;
    context: string;
}

// Helper to standardise DD/MM/YYYY or YYYY-MM-DD to YYYY-MM-DD
const normalizeDateStr = (dateStr: string): string | null => {
    if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) return dateStr;
    
    // Handle DD/MM/YYYY or DD-MM-YYYY
    const match = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (match) {
        const [_, day, month, year] = match;
        return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }
    return null;
};

export const analyzeContextualData = (text: string, sourceType: SourceType): { events: SuggestedEvent[], entities: SuggestedEntity[] } => {
    const events: SuggestedEvent[] = [];
    const entities: SuggestedEntity[] = [];

    // 1. Determine Base Confidence based on Source
    let baseConfidence = ConfidenceLevel.Medium;
    if ([SourceType.CCTV, SourceType.CDR, SourceType.Seizure].includes(sourceType)) {
        baseConfidence = ConfidenceLevel.High;
    } else if (sourceType === SourceType.Witness) {
        baseConfidence = ConfidenceLevel.Low;
    }

    // 2. Split text into logical segments (sentences)
    // Basic split by punctuation
    const sentences = text.match(/[^.!?\n]+[.!?\n]+/g) || [text];
    
    let currentContextDate: string | null = null;
    
    // Regex Patterns
    // Supports: YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY
    const dateRegex = /(\d{4}-\d{2}-\d{2})|(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/;
    // Supports: HH:MM, HH:MM:SS, with optional AM/PM
    const timeRegex = /(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AaPp][Mm])?)/;
    
    const phoneRegex = /\b\d{10,13}\b/g;
    const emailRegex = /\b[\w\.-]+@[\w\.-]+\.\w{2,4}\b/g;
    // Vehicles: Simple patterns for plates or common keywords
    const vehicleRegex = /\b([A-Z]{2}[ -]?\d{1,2}[ -]?[A-Z]{1,2}[ -]?\d{4})\b|(\b(Honda|Toyota|Ford|Sedan|SUV|Bike|Motorcycle|Car)\b)/i;
    // Names: Capitalized words (heuristic)
    const nameRegex = /([A-Z][a-z]+(?:\s[A-Z][a-z]+)+)/g; 

    for (const sentence of sentences) {
        const cleanSentence = sentence.trim();
        if (!cleanSentence) continue;

        // A. Date Context Extraction
        const dateMatch = cleanSentence.match(dateRegex);
        if (dateMatch) {
            const normalized = normalizeDateStr(dateMatch[0]);
            if (normalized) {
                currentContextDate = normalized;
            }
        }

        // B. Event Extraction (Time-based)
        const timeMatch = cleanSentence.match(timeRegex);
        if (timeMatch) {
            const timeStr = timeMatch[0];
            let finalDateTime = timeStr;
            let requiresDate = true;
            let eventConfidence = baseConfidence;

            // Check for explicit "next day" or "following day" which creates ambiguity without explicit date
            const isNextDay = /\b(next day|following day|tomorrow)\b/i.test(cleanSentence);

            if (currentContextDate && !isNextDay) {
                // Combine context date + found time
                finalDateTime = `${currentContextDate} ${timeStr}`;
                requiresDate = false;
            } else {
                // If we found a time but no date (or ambiguous next day), downgrade confidence and require manual check
                eventConfidence = ConfidenceLevel.Low;
            }

            // Create context-aware title from sentence
            const title = cleanSentence.replace(/[\r\n]+/g, ' ').substring(0, 150);

            events.push({
                datetime: finalDateTime,
                description: title,
                confidence: eventConfidence,
                originalText: cleanSentence,
                requiresDateConfirmation: requiresDate
            });
        }

        // C. Entity Suggestion
        
        // 1. Phones
        const phones = cleanSentence.match(phoneRegex) || [];
        phones.forEach(p => entities.push({ name: p, type: EntityType.Phone, context: 'Found phone number' }));

        // 2. Emails
        const emails = cleanSentence.match(emailRegex) || [];
        emails.forEach(e => entities.push({ name: e, type: EntityType.Account, context: 'Found email address' }));

        // 3. Vehicles
        const vehicleMatch = cleanSentence.match(vehicleRegex);
        if (vehicleMatch) {
            entities.push({ name: vehicleMatch[0], type: EntityType.Vehicle, context: cleanSentence.substring(0, 50) + '...' });
        }

        // 4. Persons / Names
        const names: string[] = cleanSentence.match(nameRegex) || [];
        names.forEach(n => {
            // Filter out common false positives (Start of sentence words usually capitalised)
            if (!['The', 'This', 'That', 'When', 'Where', 'Then', 'What', 'However', 'After', 'Before'].includes(n.split(' ')[0])) {
                entities.push({ name: n, type: EntityType.Person, context: cleanSentence.substring(0, 50) + '...' });
            }
        });
        
        // 5. Locations (Simple heuristic looking for "at [Proper Noun]")
        const locMatch = cleanSentence.match(/\b(at|in|near)\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)*)/);
        if (locMatch && locMatch[2] && locMatch[2].length > 3) {
             entities.push({ name: locMatch[2], type: EntityType.Location, context: cleanSentence.substring(0, 50) + '...' });
        }
    }

    // Deduplicate entities by name
    const uniqueEntitiesMap = new Map();
    entities.forEach(e => uniqueEntitiesMap.set(e.name, e));
    const uniqueEntities = Array.from(uniqueEntitiesMap.values());

    return { events, entities: uniqueEntities };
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
        confidence: ConfidenceLevel.High,
        timestamp: `${current.toLocaleTimeString()} - ${next.toLocaleTimeString()}`
      });
    }
  }

  // 2. SIMULTANEOUS PRESENCE (Conflict -> Observed Inconsistency)
  const eventsByTime = new Map<string, string[]>();
  
  normalizedTimeline.forEach(item => {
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
                  // NEUTRAL LANGUAGE ENFORCEMENT
                  message: `Observed Inconsistency: Entity '${entName}' appears in simultaneous events around ${timeKey}. Distinct locations require verification.`,
                  entity_ids: [entId],
                  related_event_ids: eventIds,
                  source_attribution: Array.from(sources),
                  confidence: ConfidenceLevel.Medium,
                  timestamp: timeKey
               });
          });
      }
  });

  // 3. WITNESS vs TECH VARIANCE
  const witnessEvents = normalizedTimeline.filter(t => t.event.source === SourceType.Witness);
  const techEvents = normalizedTimeline.filter(t => [SourceType.CCTV, SourceType.CDR].includes(t.event.source));

  witnessEvents.forEach(wItem => {
      const wTime = new Date(wItem.event.datetime).getTime();
      
      techEvents.forEach(tItem => {
          const tTime = new Date(tItem.event.datetime).getTime();
          const diffMinutes = Math.abs(tTime - wTime) / (1000 * 60);

          const commonEntities = wItem.event.related_entity_ids.filter(id => tItem.event.related_entity_ids.includes(id));
          
          if (commonEntities.length > 0) {
              if (diffMinutes > 15 && diffMinutes < 120) {
                  const entNames = commonEntities.map(id => getEntityName(id)).join(', ');
                  hints.push({
                      type: 'Variance',
                      // NEUTRAL LANGUAGE ENFORCEMENT
                      message: `Timing Variance: Witness recollection for '${entNames}' differs from technical record (${diffMinutes.toFixed(0)} min difference).`,
                      entity_ids: commonEntities,
                      related_event_ids: [wItem.event.event_id, tItem.event.event_id],
                      source_attribution: [SourceType.Witness, tItem.event.source],
                      confidence: ConfidenceLevel.Medium,
                      timestamp: wItem.event.datetime
                  });
              }
          }
      });
  });

  // 4. FREQUENCY / REPETITION SIGNALS
  const entityCounts = new Map<string, number>();
  data.timeline.forEach(t => {
      t.related_entity_ids.forEach(id => {
          entityCounts.set(id, (entityCounts.get(id) || 0) + 1);
      });
  });

  entityCounts.forEach((count, id) => {
      const totalEvents = data.timeline.length;
      if (totalEvents > 5 && count > (totalEvents * 0.3)) { 
          const entName = getEntityName(id);
          hints.push({
              type: 'Frequency',
              // NEUTRAL LANGUAGE ENFORCEMENT
              message: `Recurrent Entity: '${entName}' is present in ${count} events (${((count/totalEvents)*100).toFixed(0)}% of timeline).`,
              entity_ids: [id],
              source_attribution: [SourceType.Other],
              confidence: ConfidenceLevel.High
          });
      }
  });

  return hints;
};

// --- REASONING HELPERS ---

export const generateOpenQuestions = (hints: AnalyticalHint[]): string[] => {
    const questions: string[] = [];
    hints.forEach(h => {
        const entName = h.entity_ids && h.entity_ids.length > 0 ? getEntityName(h.entity_ids[0]) : 'the subject';
        
        switch (h.type) {
            case 'Gap':
                questions.push(`What investigative steps can cover the ${h.message.match(/[\d\.]+/)?.[0] || 'detected'} hour timeline gap?`);
                break;
            case 'Conflict':
                questions.push(`Can independent verification clarify the location of ${entName} during the detected inconsistency?`);
                questions.push(`Is a device time calibration check required for the conflicting sources?`);
                break;
            case 'Variance':
                questions.push(`Does the witness recollection of ${entName}'s actions align with technical timestamps?`);
                break;
            case 'Frequency':
                questions.push(`What is the nature of ${entName}'s repeated presence? Is this consistent with established routines?`);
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

// --- CASE READINESS SUMMARY ---
export const calculateCaseReadiness = (data: CaseData, hints: AnalyticalHint[]) => {
  const sources = new Set<string>();
  data.timeline.forEach(t => sources.add(t.source));
  data.entities.forEach(e => sources.add(e.source));

  const gaps = hints.filter(h => h.type === 'Gap');
  const hasMajorGaps = gaps.length > 0;
  
  let completeness = 0;
  const timeline = getNormalizedTimeline(data);
  if (timeline.length > 1) {
      const start = new Date(timeline[0].event.datetime).getTime();
      const end = new Date(timeline[timeline.length - 1].event.datetime).getTime();
      const totalDuration = end - start;
      
      let gapDuration = 0;
      // Re-calculate specific gap durations strictly for the metric
      for (let i = 0; i < timeline.length - 1; i++) {
          const s = new Date(timeline[i].event.datetime).getTime();
          const e = new Date(timeline[i+1].event.datetime).getTime();
          if (e - s > 1000 * 60 * 60 * 4) { // 4 hours
              gapDuration += (e - s);
          }
      }
      
      if (totalDuration > 0) {
        completeness = Math.max(0, 100 - ((gapDuration / totalDuration) * 100));
      } else {
        completeness = 100; // Single point
      }
  }

  return {
      completeness: Math.round(completeness),
      sourcesCovered: Array.from(sources),
      hasMajorGaps
  };
};
