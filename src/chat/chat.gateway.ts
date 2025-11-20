import {
  WebSocketGateway,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { WsClient, ChatUser, ChatMessage } from './chat.types';

@WebSocketGateway({
  path: '/chat',
  cors: {
    origin: '*',
  },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private clients = new Map<WsClient, ChatUser>();
  private messages: ChatMessage[] = [];
  private nextUserId = 1;
  private nextMessageId = 1;

  handleConnection() {
    console.log('Client connected');
  }

  handleDisconnect(client: WsClient): void {
    const user = this.clients.get(client);

    if (user) {
      this.clients.delete(client);
      this.broadcast('user_left', { userId: user.id });
      console.log(`User disconnected: ${user.nickname}`);
    } else {
      console.log('Client disconnected before joining');
    }
  }

  private send(client: WsClient, event: string, data: unknown) {
    const payload = JSON.stringify({ event, data });

    client.send(payload);
  }

  private broadcast(event: string, data: unknown, except?: WsClient): void {
    const payload = JSON.stringify({ event, data });

    this.clients.forEach((_user, client) => {
      if (client.readyState === 1 && client !== except) {
        client.send(payload);
      }
    });
  }

  private getUserList(): ChatUser[] {
    return Array.from(this.clients.values());
  }

  private getUserByClient(client: WsClient): ChatUser | undefined {
    return this.clients.get(client);
  }

  @SubscribeMessage('join')
  handleJoin(
    @MessageBody() body: { nickname?: string },
    @ConnectedSocket() client: WsClient,
  ) {
    let { nickname } = body;
    if (!nickname || !nickname.trim()) {
      nickname = 'Anonymous';
    }

    const user: ChatUser = {
      id: String(this.nextUserId++),
      nickname: nickname.trim(),
    };

    this.clients.set(client, user);

    this.send(client, 'user_list', {
      self: user,
      users: this.getUserList(),
    });

    this.broadcast(
      'user_joined',
      {
        user,
      },
      client,
    );
  }

  @SubscribeMessage('send_message')
  handleSendMessage(
    @MessageBody() body: { text?: string },
    @ConnectedSocket() client: WsClient,
  ) {
    const user = this.getUserByClient(client);

    if (!user) {
      return this.send(client, 'error', { message: 'You must join first' });
    }

    const text = (body.text || '').trim();

    if (!text) {
      return this.send(client, 'error', { message: 'Message is empty' });
    }

    const message: ChatMessage = {
      id: String(this.nextMessageId++),
      userId: user.id,
      nickname: user.nickname,
      text,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.messages.push(message);

    this.broadcast('new_message', { message });
  }

  @SubscribeMessage('edit_message')
  handleEditMessage(
    @MessageBody() body: { id?: string; text?: string },
    @ConnectedSocket() client: WsClient,
  ) {
    const user = this.getUserByClient(client);
    if (!user) {
      return this.send(client, 'error', { message: 'You must join first' });
    }

    const { id, text } = body;

    if (!id || !text) {
      return this.send(client, 'error', {
        message: 'id and text are required',
      });
    }

    const message = this.messages.find((m) => m.id === id);

    if (!message) {
      return this.send(client, 'error', { message: 'Message not found' });
    }

    if (message.userId !== user.id) {
      return this.send(client, 'error', {
        message: 'You can edit only your messages',
      });
    }

    message.text = text.trim();

    this.broadcast('message_edited', {
      message: { ...message, updatedAt: new Date().toISOString() },
    });
  }

  @SubscribeMessage('delete_message')
  handleDeleteMessage(
    @MessageBody() body: { id?: string },
    @ConnectedSocket() client: WsClient,
  ) {
    const user = this.getUserByClient(client);

    if (!user) {
      return this.send(client, 'error', { message: 'You must join first' });
    }

    const { id } = body;

    if (!id) {
      return this.send(client, 'error', { message: 'id is required' });
    }

    const index = this.messages.findIndex((m) => m.id === id);

    if (index === -1) {
      return this.send(client, 'error', { message: 'Message not found' });
    }

    if (this.messages[index].userId !== user.id) {
      return this.send(client, 'error', {
        message: 'You can delete only your messages',
      });
    }

    this.messages.splice(index, 1);

    this.broadcast('message_deleted', { id });
  }
}
