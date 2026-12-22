import { readCookie, SESSION_COOKIE } from "./session-cookie.js";

/** The headers that may carry a session, in an HTTP request or a Socket.IO handshake. */
export interface SessionHeaders {
  authorization?: string | undefined;
  cookie?: string | undefined;
}

const BEARER = /^Bearer +([^\s]+)$/i;

/**
 * Session token of a request: `Authorization: Bearer <token>` from the mobile app, the cookie
 * from the web app. An `Authorization` header that is not a valid bearer token is never replaced
 * by the cookie: the request says who it is only once.
 */
export function sessionTokenFrom(headers: SessionHeaders): string | undefined {
  if (headers.authorization !== undefined) return BEARER.exec(headers.authorization)?.[1];
  return readCookie(headers.cookie, SESSION_COOKIE);
}
