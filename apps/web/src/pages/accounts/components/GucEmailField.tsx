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
        className="flex items-center justify-between gap-2 px-1 pt-0.5 text-[10px] text-[#46464b]"
        id="auth-email-help"
      >
        <span>Email domain</span>
        <div className="flex shrink-0 gap-2">
          <button
            className="border-0 bg-transparent p-0 text-[11px] font-semibold text-[#005ab7] hover:underline"
            type="button"
            disabled={disabled}
            aria-pressed={studentEmail}
            onClick={() => selectDomain(true)}
          >
            Student
          </button>
          <span>•</span>
          <button
            className="border-0 bg-transparent p-0 text-[11px] font-semibold text-[#005ab7] hover:underline"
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
