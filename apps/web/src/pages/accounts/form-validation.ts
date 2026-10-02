import type { FormEvent } from "react";
import { notify } from "../../shared/ui/messages";

export function validateAuthForm(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (event.currentTarget.checkValidity()) return true;
  const invalid = event.currentTarget.querySelector<HTMLInputElement>(":invalid");
  notify.error(invalid?.validationMessage ?? "Please check the form fields.");
  invalid?.focus();
  return false;
}
