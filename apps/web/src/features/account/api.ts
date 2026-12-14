import {
  accountSchema,
  type Account,
  type LoginRequest,
  type RegisterRequest,
} from "@epiquest/schemas";
import { z } from "zod";
import { ApiError, apiRequest } from "@/shared/lib/http";

/** Creates the account and opens its session (cookie set by the API). */
export function register(request: RegisterRequest): Promise<Account> {
  return apiRequest(accountSchema, "/auth/register", { method: "POST", body: request });
}

/** Opens a session. */
export function login(request: LoginRequest): Promise<Account> {
  return apiRequest(accountSchema, "/auth/login", { method: "POST", body: request });
}

/** Closes the current session (204, no body). */
export async function logout(): Promise<void> {
  await apiRequest(z.null(), "/auth/logout", { method: "POST" });
}

/** The signed-in account, or `null` if nobody is signed in. */
export async function getCurrentAccount(): Promise<Account | null> {
  try {
    return await apiRequest(accountSchema, "/auth/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}
