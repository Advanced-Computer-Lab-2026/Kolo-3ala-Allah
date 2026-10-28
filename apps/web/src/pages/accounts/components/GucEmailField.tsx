import { useState } from "react";
import { SymbolIcon as Icon } from "./SymbolIcon";
import { inputClasses } from "./auth-styles";

export function GucEmailField({
  email,
  setEmail,
  disabled,
  reset = false,
}: {
  email: string;
  setEmail: (email: string) => void;
  disabled: boolean;
  reset?: boolean;
}) {
  const [studentEmail, setStudentEmail] = useState(true);
  const domain = studentEmail ? "@student.guc.edu.eg" : "@guc.edu.eg";
  const fieldClasses = `grid min-w-0 ${reset ? "gap-2.5" : "gap-1.5"}`;
  function selectDomain(student: boolean) {
    setStudentEmail(student);
    if (email) setEmail(email.split("@")[0] + (student ? "@student.guc.edu.eg" : "@guc.edu.eg"));
  }
  return (
    <div className={fieldClasses}>
      <label className="text-[13px] font-semibold" htmlFor="auth-email">
        GUC Email Address
      </label>
      <div className="relative flex items-center">
        <Icon
          name="mail"
          className="pointer-events-none absolute left-3.5 text-xl text-[#46464b]"
        />
        <input
          className={`${inputClasses} pr-3.5 pl-11`}
          id="auth-email"
          type="email"
          autoComplete="username"
          aria-describedby="auth-email-help"
          required
          value={email}
          disabled={disabled}
          onChange={(event) => {
            setEmail(event.target.value);
            if (event.target.value.includes("@"))
              setStudentEmail(event.target.value.toLowerCase().includes("@student."));
          }}
          placeholder={`identifier${domain}`}
        />
      </div>
      <div
        className="flex flex-wrap items-center justify-between gap-1 pt-1 text-xs text-muted"
        id="auth-email-help"
      >
        <span>Email domain</span>
        <div className="flex gap-1" role="group" aria-label="Email domain">
          <button
            className="min-h-11 rounded-md px-2.5 text-xs font-semibold text-secondary transition-colors hover:bg-wash aria-pressed:bg-wash aria-pressed:underline aria-pressed:underline-offset-4"
            type="button"
            disabled={disabled}
            aria-pressed={studentEmail}
            onClick={() => selectDomain(true)}
          >
            Student
          </button>
          <button
            className="min-h-11 rounded-md px-2.5 text-xs font-semibold text-secondary transition-colors hover:bg-wash aria-pressed:bg-wash aria-pressed:underline aria-pressed:underline-offset-4"
            type="button"
            disabled={disabled}
            aria-pressed={!studentEmail}
            onClick={() => selectDomain(false)}
          >
            Staff / Faculty
          </button>
        </div>
      </div>
    </div>
  );
}
