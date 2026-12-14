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
import { FormAlert } from "./FormAlert";
import { TextField } from "./TextField";

type Field = "email" | "displayName" | "password";

/** Formulaire d'inscription : le compte créé est aussitôt connecté. */
export function SignUpForm(): React.JSX.Element {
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
      fail("Le formulaire contient des erreurs. Corrigez les champs signalés.");
      return;
    }
    setErrors({});
    setIsSubmitting(true);
    try {
      signedIn(await register(parsed.data));
      router.push("/");
    } catch (error) {
      if (error instanceof ApiError && error.code === "EMAIL_TAKEN") {
        setErrors({ email: error.message });
        fail("Cette adresse e-mail a déjà un compte. Connectez-vous ou choisissez-en une autre.");
      } else {
        fail(error instanceof ApiError ? error.message : "Inscription impossible. Réessayez.");
      }
      setIsSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={submit} className="grid gap-4" aria-labelledby="sign-up-title">
      <h1 id="sign-up-title" className="text-3xl font-bold">
        Créer un compte
      </h1>
      <FormAlert ref={alertRef} message={alert} />
      <TextField
        label="Adresse e-mail"
        hint="Elle sert à vous connecter."
        type="email"
        name="email"
        autoComplete="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={errors.email}
      />
      <TextField
        label="Nom affiché"
        hint={`Ce que les autres joueurs voient à la table, ${MAX_DISPLAY_NAME_LENGTH} caractères au plus.`}
        name="displayName"
        autoComplete="nickname"
        required
        maxLength={MAX_DISPLAY_NAME_LENGTH}
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        error={errors.displayName}
      />
      <TextField
        label="Mot de passe"
        hint={`De ${MIN_PASSWORD_LENGTH} à ${MAX_PASSWORD_LENGTH} caractères. Une phrase facile à retenir convient très bien.`}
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
        Afficher le mot de passe
      </label>
      <button
        type="submit"
        disabled={isSubmitting}
        className="justify-self-start rounded bg-slate-900 px-4 py-2 font-semibold text-white disabled:opacity-60"
      >
        {isSubmitting ? "Création du compte…" : "Créer mon compte"}
      </button>
      <p>
        Déjà un compte ?{" "}
        <Link href="/connexion" className="text-blue-800 underline">
          Se connecter
        </Link>
      </p>
    </form>
  );
}
