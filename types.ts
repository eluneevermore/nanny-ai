export enum AppRole {
  NONE = 'NONE',
  BABY = 'BABY',
  PARENT = 'PARENT'
}

export interface CryEvent {
  id: string;
  timestamp: number;
  confidence: number;
  audioBase64: string; // Short snippet of the cry
}

export interface BroadcastMessage {
  type: 'CRY_DETECTED' | 'STREAM_CHUNK' | 'STATUS_UPDATE';
  payload?: any;
}

export interface AnalysisResult {
  isCrying: boolean;
  confidence: number;
  description?: string;
}
