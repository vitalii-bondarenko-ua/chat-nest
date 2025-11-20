export interface WsClient {
  send(data: string): void;
  readyState: number;
}

export interface ChatUser {
  id: string;
  nickname: string;
}

export interface ChatMessage {
  id: string;
  userId: string;
  nickname: string;
  text: string;
  createdAt: string;
  updatedAt: string;
}
