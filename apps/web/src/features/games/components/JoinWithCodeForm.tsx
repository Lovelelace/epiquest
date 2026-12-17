"use client";

import { INVITE_CODE_LENGTH, normalizeInviteCode } from "@epiquest/schemas";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, TextField } from "@/shared/components";
import { gamesPaths } from "../paths";

/** A code typed by hand (`k7qm-2xta`), opened as its invitation page. */
export function JoinWithCodeForm({
  label = "Join with a code",
  initialCode = "",
  submitLabel = "Join",
}: {
  label?: string;
  initialCode?: string;
  submitLabel?: string;
}): React.JSX.Element {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState<string>();

  function submit(event: FormEvent) {
    event.preventDefault();
    const normalized = normalizeInviteCode(code);
    if (normalized === null) {
      setError(`A code has ${INVITE_CODE_LENGTH} letters and digits, like K7QM-2XTA.`);
      return;
    }
    setError(undefined);
    router.push(gamesPaths.join(normalized));
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-wrap items-start gap-2">
      <div className="w-44">
        <TextField
          label={label}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="K7QM-2XTA"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          error={error}
        />
      </div>
      <Button type="submit" variant="secondary" className="mt-8">
        {submitLabel}
      </Button>
    </form>
  );
}
