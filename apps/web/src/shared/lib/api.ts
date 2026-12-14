/** Base URL of the NestJS API. All data goes through it (Next.js holds no server logic). */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";
