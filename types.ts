
export enum EntityType {
  Person = 'Person',
  Phone = 'Phone',
  Vehicle = 'Vehicle',
  Location = 'Location',
  Event = 'Event',
  Document = 'Document',
  Camera = 'Camera',
  Account = 'Account'
}

export enum SourceType {
  FIR = 'FIR',
  CDR = 'CDR',
  CCTV = 'CCTV',
  Witness = 'Witness',
  Seizure = 'Seizure',
  Other = 'Other'
}

export enum ConfidenceLevel {
  High = 'High',
  Medium = 'Medium',
  Low = 'Low'
}

export interface Entity {
  entity_id: string;
  type: EntityType;
  primary_identifier: string; // Name, Plate #, Phone #
  description: string;
  source: SourceType;
  notes: string;
  time_offset_seconds?: number; // For CCTV normalization
  file_hash?: string; // SHA-256 for data integrity
}

export interface Relationship {
  id: string;
  from_entity_id: string;
  relationship_type: string; // "owns", "seen_at", "called"
  to_entity_id: string;
  start_time?: string;
  end_time?: string;
  source: SourceType;
}

export interface TimelineEvent {
  event_id: string;
  related_entity_ids: string[];
  datetime: string; // ISO String
  description: string;
  source: SourceType;
  confidence_level: ConfidenceLevel;
}

export interface CaseData {
  case_id: string;
  title: string;
  description: string;
  jurisdiction: string;
  start_date: string;
  status: 'Open' | 'Closed' | 'Archived';
  entities: Entity[];
  relationships: Relationship[];
  timeline: TimelineEvent[];
}

export interface AnalyticalHint {
  type: 'Pattern' | 'Gap' | 'Conflict' | 'Variance' | 'Frequency';
  message: string;
  entity_ids?: string[];
  related_event_ids?: string[];
  source_attribution: SourceType[];
  confidence: ConfidenceLevel;
  timestamp?: string; // For reporting context
}
