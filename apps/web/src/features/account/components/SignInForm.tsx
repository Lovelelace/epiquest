"use client";

import { loginRequestSchema } from "@epiquest/schemas";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/shared/lib/http";
import { useAccount } from "../AccountProvider";
import { login } from "../api";
import { fieldErrors, type FieldErrors } from "../form-errors";
import { nextQuery } from "../next-path";
import { FormAlert } from "./FormAlert";
import { TextField } from "./TextField";

type Field = "email" | "password";

const LOGIN_MESSAGES = { password: { too_small: "Enter your password." } };

/** Sign-in form: email and password, then back to `next` (the home page by default). */
export function SignInForm({ next = "/" }: { next?: string } = {}): React.JSX.Element {
  const router = useRouter();
  const { signedIn } = useAccount();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [alert, setAlert] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  function fail(message: string) {
    setAlert(message);
    // The message takes focus: the screen reader reads it, and keyboard navigation resumes from there.
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = loginRequestSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(fieldErrors<Field>(parsed.error, LOGIN_MESSAGES));
      fail("The form contains errors. Fix the highlighted fields.");
      return;
    }
    setErrors({});
    setIsSubmitting(true);
    try {
      signedIn(await login(parsed.data));
      router.push(next);
    } catch (error) {
      fail(error instanceof ApiError ? error.message : "Could not sign in. Please try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={submit} className="grid gap-4" aria-labelledby="sign-in-title">
      <h1 id="sign-in-title" className="text-3xl font-bold">
        Sign in
      </h1>
      <FormAlert ref={alertRef} message={alert} />
      <TextField
        label="Email address"
        type="email"
        name="email"
        autoComplete="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={errors.email}
      />
      <TextField
        label="Password"
        type={showPassword ? "text" : "password"}
        name="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={errors.password}
      />
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={showPassword}
          onChange={(event) => setShowPassword(event.target.checked)}
        />
        Show password
      </label>
      <button
        type="submit"
        disabled={isSubmitting}
        className="justify-self-start rounded bg-slate-900 px-4 py-2 font-semibold text-white disabled:opacity-60"
      >
        {isSubmitting ? "Signing in…" : "Sign in"}
      </button>
      <p>
        Don't have an account yet?{" "}
        <Link href={`/sign-up${nextQuery(next)}`} className="text-blue-800 underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
