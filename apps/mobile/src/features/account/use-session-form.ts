import type { AppSession } from "@epiquest/schemas";
import { useRouter } from "expo-router";
import { useState } from "react";
import { errorMessage } from "../../shared/api";
import { useAccount } from "./AccountProvider";

/** What the sign-in and sign-up forms share: the request, its error and the way back. */
export function useSessionForm() {
  const router = useRouter();
  const { signedIn } = useAccount();
  const [alert, setAlert] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function open(request: () => Promise<AppSession>) {
    setAlert("");
    setIsSubmitting(true);
    try {
      await signedIn(await request());
      router.dismissTo("/account");
    } catch (error) {
      setAlert(errorMessage(error));
      setIsSubmitting(false);
    }
  }

  return { alert, setAlert, isSubmitting, open };
}

export const INVALID_FORM = "The form contains errors. Fix the highlighted fields.";
