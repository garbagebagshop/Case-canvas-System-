
import { CaseData, ConfidenceLevel, EntityType, SourceType } from './types';

export const EMPTY_CASE: CaseData = {
  case_id: '',
  title: '',
  description: '',
  jurisdiction: '',
  start_date: '',
  status: 'Open',
  entities: [],
  relationships: [],
  timeline: []
};

export const MOCK_CASE: CaseData = {
  case_id: 'CASE-2023-0042',
  title: 'Robbery at Central Jewelers',
  description: 'Armed robbery occurring at Central Jewelers, Main St. Suspects fled in a dark sedan.',
  jurisdiction: 'Metro District 4',
  start_date: '2023-10-27',
  status: 'Open',
  entities: [
    {
      entity_id: 'e1',
      type: EntityType.Location,
      primary_identifier: 'Central Jewelers',
      description: '123 Main St, Downtown',
      source: SourceType.FIR,
      notes: 'Primary crime scene'
    },
    {
      entity_id: 'e2',
      type: EntityType.Person,
      primary_identifier: 'John Doe (Suspect A)',
      description: 'Male, approx 30yo, wearing red hoodie',
      source: SourceType.Witness,
      notes: 'Identified by store clerk'
    },
    {
      entity_id: 'e3',
      type: EntityType.Vehicle,
      primary_identifier: 'KA-01-AB-1234',
      description: 'Black Sedan, Honda City',
      source: SourceType.CCTV,
      notes: 'Vehicle seen leaving alleyway'
    },
    {
      entity_id: 'e4',
      type: EntityType.Phone,
      primary_identifier: '9876543210',
      description: 'Prepaid SIM',
      source: SourceType.CDR,
      notes: 'Active near tower 402 during incident'
    },
    {
      entity_id: 'e5',
      type: EntityType.Camera,
      primary_identifier: 'CCTV-Main-04',
      description: 'Street corner camera facing West',
      source: SourceType.Other,
      notes: 'Time offset +4 minutes observed'
    }
  ],
  relationships: [
    {
      id: 'r1',
      from_entity_id: 'e2',
      relationship_type: 'seen_entering',
      to_entity_id: 'e3',
      source: SourceType.CCTV
    },
    {
      id: 'r2',
      from_entity_id: 'e3',
      relationship_type: 'parked_at',
      to_entity_id: 'e1',
      source: SourceType.Witness
    },
    {
      id: 'r3',
      from_entity_id: 'e4',
      relationship_type: 'pinged_tower_near',
      to_entity_id: 'e1',
      source: SourceType.CDR
    }
  ],
  timeline: [
    {
      event_id: 't1',
      related_entity_ids: ['e1'],
      datetime: '2023-10-27T14:00:00.000Z',
      description: 'Shop opens for business',
      source: SourceType.Witness,
      confidence_level: ConfidenceLevel.High
    },
    {
      event_id: 't2',
      related_entity_ids: ['e3', 'e1'],
      datetime: '2023-10-27T14:45:00.000Z',
      description: 'Black Sedan observed parking near alley',
      source: SourceType.Witness,
      confidence_level: ConfidenceLevel.Medium
    },
    {
      event_id: 't3',
      related_entity_ids: ['e2', 'e1'],
      datetime: '2023-10-27T14:52:00.000Z',
      description: 'Suspect enters store',
      source: SourceType.CCTV,
      confidence_level: ConfidenceLevel.High
    },
    {
      event_id: 't4',
      related_entity_ids: ['e4'],
      datetime: '2023-10-27T14:55:00.000Z',
      description: 'Phone call initiated (duration 20s)',
      source: SourceType.CDR,
      confidence_level: ConfidenceLevel.High
    },
     {
      event_id: 't5',
      related_entity_ids: ['e2', 'e3'],
      datetime: '2023-10-27T15:05:00.000Z',
      description: 'Suspect flees in vehicle',
      source: SourceType.CCTV,
      confidence_level: ConfidenceLevel.High
    }
  ]
};
