import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { WsAdapter } from '@nestjs/platform-ws';

const PORT = process.env.PORT ?? 3005;

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useWebSocketAdapter(new WsAdapter(app));
  await app.listen(PORT);
}

bootstrap()
  .then(() => console.log(`Server running on port ${PORT}`))
  .catch((error) => console.log(error));
