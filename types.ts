
export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  imageUrl?: string;
  sources?: { uri: string; title: string }[];
  timestamp: Date;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
}

export interface NeuralNode {
  id: string;
  x?: number;
  y?: number;
  group: number;
}

export interface NeuralLink {
  source: string;
  target: string;
  value: number;
}
