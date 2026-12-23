import {
  accountSchema,
  type Account,
  type AppSession,
  appSessionSchema,
  type LoginRequest,
  type RegisterRequest,
} from "@epiquest/schemas";
import { z } from "zod";
import { apiRequest } from "../../shared/api";

/** Creates the account and opens its session. */
export function register(request: RegisterRequest): Promise<AppSession> {
  return apiRequest(appSessionSchema, "/auth/app/register", { method: "POST", body: request });
}

/** Opens a session. */
export function login(request: LoginRequest): Promise<AppSession> {
  return apiRequest(appSessionSchema, "/auth/app/login", { method: "POST", body: request });
}

/** Closes the current session (204, no body). */
export async function logout(): Promise<void> {
  await apiRequest(z.null(), "/auth/logout", { method: "POST" });
}

/** Account of the current session; fails with a 401 when the server no longer accepts it. */
export function getCurrentAccount(): Promise<Account> {
  return apiRequest(accountSchema, "/auth/me");
}
