export interface PhotoMetadata {
  lat?: number;
  lng?: number;
  dateTime?: string;
  make?: string;
}

export interface TravelPhoto {
  id: string;
  url: string;
  base64: string;
  mimeType: string;
  metadata?: PhotoMetadata;
  description?: string;
}

export enum VideoFormat {
  LANDSCAPE = '16:9',
  PORTRAIT = '9:16'
}

export enum AppMode {
  TRAVEL = 'TRAVEL',
  LIFE = 'LIFE'
}

export enum StoryArchetype {
  // Travel Archetypes
  ADVENTURE = 'Adventure Discovery',
  CULTURAL = 'Cultural Immersion',
  HIDDEN_GEM = 'Hidden Gem Quest',
  // Life Archetypes
  LEGACY = 'Legacy Tribute',
  MILESTONE = 'Life Milestone',
  DAILY = 'Daily Fragments'
}

export enum ProcessStatus {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  RESEARCHING = 'RESEARCHING',
  THINKING = 'THINKING',
  WRITING = 'WRITING',
  CONFIRMING = 'CONFIRMING',
  NARRATING = 'NARRATING',
  POSTING = 'POSTING',
  READY = 'READY',
  ERROR = 'ERROR'
}

export interface SocialMetadata {
  platform: string;
  title: string;
  description: string;
  hashtags: string[];
}

export interface GroundingChunk {
  web?: {
    uri?: string;
    title?: string;
  };
}

export interface SceneTiming {
  photoId: string;
  durationSeconds: number;
}

export interface DocumentaryData {
  script: string;
  audioBuffer: AudioBuffer | null;
  photos: TravelPhoto[];
  citations: GroundingChunk[];
  sceneTimings: SceneTiming[];
  format: VideoFormat;
  socialMetadata?: SocialMetadata;
  archetype: StoryArchetype;
  mode: AppMode;
}