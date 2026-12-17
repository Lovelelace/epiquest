"use client";

import {
  MAX_DISPLAY_NAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  registerRequestSchema,
} from "@epiquest/schemas";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/shared/lib/http";
import { useAccount } from "../AccountProvider";
import { register } from "../api";
import { fieldErrors, type FieldErrors } from "../form-errors";
import { nextQuery } from "../next-path";
import { FormAlert } from "./FormAlert";
import { TextField } from "./TextField";

type Field = "email" | "displayName" | "password";

/** Sign-up form: the new account is signed in right away. */
export function SignUpForm({ next = "/" }: { next?: string } = {}): React.JSX.Element {
  const router = useRouter();
  const { signedIn } = useAccount();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [alert, setAlert] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  function fail(message: string) {
    setAlert(message);
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = registerRequestSchema.safeParse({ email, displayName, password });
    if (!parsed.success) {
      setErrors(fieldErrors<Field>(parsed.error));
      fail("The form contains errors. Fix the highlighted fields.");
      return;
    }
    setErrors({});
    setIsSubmitting(true);
    try {
      signedIn(await register(parsed.data));
      router.push(next);
    } catch (error) {
      if (error instanceof ApiError && error.code === "EMAIL_TAKEN") {
        setErrors({ email: error.message });
        fail("This email address already has an account. Sign in or choose another one.");
      } else {
        fail(
          error instanceof ApiError
            ? error.message
            : "Could not create the account. Please try again.",
        );
      }
      setIsSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={submit} className="grid gap-4" aria-labelledby="sign-up-title">
      <h1 id="sign-up-title" className="text-3xl font-bold">
        Create an account
      </h1>
      <FormAlert ref={alertRef} message={alert} />
      <TextField
        label="Email address"
        hint="You use it to sign in."
        type="email"
        name="email"
        autoComplete="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={errors.email}
      />
      <TextField
        label="Display name"
        hint={`What the other players see at the table, at most ${MAX_DISPLAY_NAME_LENGTH} characters.`}
        name="displayName"
        autoComplete="nickname"
        required
        maxLength={MAX_DISPLAY_NAME_LENGTH}
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        error={errors.displayName}
      />
      <TextField
        label="Password"
        hint={`${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters. An easy-to-remember sentence works great.`}
        type={showPassword ? "text" : "password"}
        name="password"
        autoComplete="new-password"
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
        {isSubmitting ? "Creating the account…" : "Create my account"}
      </button>
      <p>
        Already have an account?{" "}
        <Link href={`/sign-in${nextQuery(next)}`} className="text-blue-800 underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
