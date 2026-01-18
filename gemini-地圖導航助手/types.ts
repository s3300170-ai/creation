
export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface GroundingChunk {
  maps?: {
    uri: string;
    title: string;
  };
}

export interface RoutePoint {
  id: string;
  address: string;
}

export interface SavedLocation {
  id: string;
  name: string;
  address: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  groundingChunks?: GroundingChunk[];
  isRoutePlan?: boolean;
  points?: RoutePoint[];
}

export interface LocationState {
  coords: Coordinates | null;
  loading: boolean;
  error: string | null;
}

export type AppMode = 'chat' | 'delivery';
