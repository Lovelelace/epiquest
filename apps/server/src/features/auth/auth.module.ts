import { Module } from "@nestjs/common";
import { authDatabaseProvider } from "./auth-database.js";
import { AUTH_LIMITERS, createAuthLimiters } from "./auth-limits.js";
import { AuthController } from "./auth.controller.js";
import { AUTH_CLOCK, AuthService, type Clock } from "./auth.service.js";
import { argon2Hasher, PASSWORD_HASHER } from "./password-hasher.js";

/** Comptes utilisateurs et sessions en cookie (ADR 0005). */
@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    authDatabaseProvider,
    { provide: PASSWORD_HASHER, useValue: argon2Hasher },
    { provide: AUTH_LIMITERS, useFactory: () => createAuthLimiters() },
    { provide: AUTH_CLOCK, useValue: (() => new Date()) satisfies Clock },
  ],
  exports: [AuthService],
})
export class AuthModule {}
