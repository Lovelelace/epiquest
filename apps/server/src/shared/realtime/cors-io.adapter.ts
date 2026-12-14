import type { INestApplicationContext } from "@nestjs/common";
import { IoAdapter } from "@nestjs/platform-socket.io";
import type { Server, ServerOptions } from "socket.io";

/** Socket.IO adapter that applies the same allowed origin as the HTTP API. */
export class CorsIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly origin: string,
  ) {
    super(app);
  }

  override createIOServer(port: number | undefined, options?: ServerOptions): Server {
    const withCors = {
      ...options,
      cors: { origin: this.origin, credentials: true },
    } as ServerOptions; // exactOptionalPropertyTypes: Nest's options are partial
    return super.createIOServer(port, withCors);
  }
}
