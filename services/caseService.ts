import { CaseData, Entity, Relationship, TimelineEvent, AnalyticalHint } from '../types';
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
    timeline: [...currentCase.timeline, event].sort((a, b) => 
      new Date(a.datetime).getTime() - new Date(b.datetime).getTime()
    )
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

// Reset for testing/demo purposes
export const resetCaseData = () => {
  currentCase = { ...MOCK_CASE };
  saveData();
};

export const analyzeDocumentText = (text: string) => {
  // Simple heuristic for dates: YYYY-MM-DD, DD-MM-YYYY or HH:MM
  const datePattern = /(\d{4}-\d{2}-\d{2})|(\d{1,2}:\d{2}(?::\d{2})?)|(\d{1,2}\/\d{1,2}\/\d{2,4})/g;
  const potentialDates = text.match(datePattern) || [];

  // Phone Numbers (10-13 digits, simplified)
  const phonePattern = /\b\d{10,13}\b/g;
  const potentialPhones = text.match(phonePattern) || [];

  // Emails
  const emailPattern = /\b[\w\.-]+@[\w\.-]+\.\w{2,4}\b/g;
  const potentialEmails = text.match(emailPattern) || [];

  // Simple heuristic for Capitalized Words (Potential Proper Nouns)
  // Captures "John Doe", "Main Street", "Honda City"
  const namePattern = /([A-Z][a-z]+(?:\s[A-Z][a-z]+)*)/g;
  const potentialNames = [...new Set(text.match(namePattern) || [])]
    .filter(w => w.length > 3) // Ignore short words
    .filter(w => !['The', 'This', 'That', 'What', 'When', 'Where', 'Then', 'There'].includes(w)); // Basic stoplist

  return {
    potentialDates: [...new Set(potentialDates)],
    potentialEntities: [...new Set([...potentialNames])],
    potentialPhones: [...new Set(potentialPhones)],
    potentialEmails: [...new Set(potentialEmails)]
  };
};

export const generateHints = (data: CaseData): AnalyticalHint[] => {
  const hints: AnalyticalHint[] = [];

  // Hint 1: Entities with high connectivity (Hubs)
  data.entities.forEach(ent => {
    const relCount = data.relationships.filter(r => 
      r.from_entity_id === ent.entity_id || r.to_entity_id === ent.entity_id
    ).length;
    
    if (relCount > 2) {
      hints.push({
        type: 'Pattern',
        message: `${ent.primary_identifier} has ${relCount} connections, serving as a potential hub.`,
        entity_ids: [ent.entity_id]
      });
    }
  });

  // Hint 2: Time Gaps in Timeline
  const sortedTimeline = [...data.timeline].sort((a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime());
  for (let i = 0; i < sortedTimeline.length - 1; i++) {
    const current = new Date(sortedTimeline[i].datetime);
    const next = new Date(sortedTimeline[i+1].datetime);
    const diffHours = (next.getTime() - current.getTime()) / (1000 * 60 * 60);
    
    if (diffHours > 4) {
      hints.push({
        type: 'Gap',
        message: `Significant time gap of ${diffHours.toFixed(1)} hours detected between events.`,
        entity_ids: []
      });
    }
  }

  // Hint 3: Single Source Dependency
  const witnessEvents = data.timeline.filter(e => e.source === 'Witness');
  if (witnessEvents.length > 0 && witnessEvents.length === data.timeline.length) {
     hints.push({
        type: 'Conflict',
        message: 'Timeline relies solely on witness testimony. Corroborate with technical data.',
      });
  }

  // Hint 4: Simultaneous Appearance (Logical Conflict)
  // Check if an entity appears in multiple events at the exact same time
  const timeMap = new Map<string, string[]>(); // time -> eventIds
  data.timeline.forEach(t => {
      const key = new Date(t.datetime).toISOString();
      const existing = timeMap.get(key) || [];
      timeMap.set(key, [...existing, t.event_id]);
  });

  timeMap.forEach((eventIds, time) => {
      if (eventIds.length > 1) {
          // Check if same entity is in multiple events at this time
          const entitiesAtTime = new Set<string>();
          let conflictEntity: string | null = null;
          
          eventIds.forEach(eid => {
              const ev = data.timeline.find(e => e.event_id === eid);
              ev?.related_entity_ids.forEach(relId => {
                  if (entitiesAtTime.has(relId)) conflictEntity = relId;
                  entitiesAtTime.add(relId);
              });
          });

          if (conflictEntity) {
              const entName = getEntityName(conflictEntity);
              hints.push({
                  type: 'Conflict',
                  message: `Entity '${entName}' is linked to multiple events occurring simultaneously at ${new Date(time).toLocaleTimeString()}. Verify data sources.`,
                  entity_ids: [conflictEntity!]
              });
          }
      }
  });

  return hints;
};

export const getEntityName = (id: string): string => {
  const ent = currentCase.entities.find(e => e.entity_id === id);
  return ent ? ent.primary_identifier : 'Unknown';
};