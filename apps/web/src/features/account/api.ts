import {
  accountSchema,
  type Account,
  type LoginRequest,
  type RegisterRequest,
} from "@epiquest/schemas";
import { z } from "zod";
import { ApiError, apiRequest } from "@/shared/lib/http";

/** Crée le compte et ouvre sa session (cookie posé par l'API). */
export function register(request: RegisterRequest): Promise<Account> {
  return apiRequest(accountSchema, "/auth/register", { method: "POST", body: request });
}

/** Ouvre une session. */
export function login(request: LoginRequest): Promise<Account> {
  return apiRequest(accountSchema, "/auth/login", { method: "POST", body: request });
}

/** Ferme la session courante (204, sans corps). */
export async function logout(): Promise<void> {
  await apiRequest(z.null(), "/auth/logout", { method: "POST" });
}

/** Compte connecté, ou `null` si personne ne l'est. */
export async function getCurrentAccount(): Promise<Account | null> {
  try {
    return await apiRequest(accountSchema, "/auth/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}
