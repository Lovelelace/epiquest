"use client";

import { loginRequestSchema } from "@epiquest/schemas";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/shared/lib/http";
import { useAccount } from "../AccountProvider";
import { login } from "../api";
import { fieldErrors, type FieldErrors } from "../form-errors";
import { FormAlert } from "./FormAlert";
import { TextField } from "./TextField";

type Field = "email" | "password";

const LOGIN_MESSAGES = { password: { too_small: "Saisissez votre mot de passe." } };

/** Formulaire de connexion : e-mail et mot de passe, puis retour à l'accueil. */
export function SignInForm(): React.JSX.Element {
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
    // Le message prend le focus : le lecteur d'écran le lit, le clavier repart de là.
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = loginRequestSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(fieldErrors<Field>(parsed.error, LOGIN_MESSAGES));
      fail("Le formulaire contient des erreurs. Corrigez les champs signalés.");
      return;
    }
    setErrors({});
    setIsSubmitting(true);
    try {
      signedIn(await login(parsed.data));
      router.push("/");
    } catch (error) {
      fail(error instanceof ApiError ? error.message : "Connexion impossible. Réessayez.");
      setIsSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={submit} className="grid gap-4" aria-labelledby="sign-in-title">
      <h1 id="sign-in-title" className="text-3xl font-bold">
        Se connecter
      </h1>
      <FormAlert ref={alertRef} message={alert} />
      <TextField
        label="Adresse e-mail"
        type="email"
        name="email"
        autoComplete="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={errors.email}
      />
      <TextField
        label="Mot de passe"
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
        Afficher le mot de passe
      </label>
      <button
        type="submit"
        disabled={isSubmitting}
        className="justify-self-start rounded bg-slate-900 px-4 py-2 font-semibold text-white disabled:opacity-60"
      >
        {isSubmitting ? "Connexion…" : "Se connecter"}
      </button>
      <p>
        Pas encore de compte ?{" "}
        <Link href="/inscription" className="text-blue-800 underline">
          Créer un compte
        </Link>
      </p>
    </form>
  );
}
