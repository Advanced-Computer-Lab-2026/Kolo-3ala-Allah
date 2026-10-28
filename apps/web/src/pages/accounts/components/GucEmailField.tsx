import { SymbolIcon as Icon } from "./SymbolIcon";
import { inputClasses } from "./auth-styles";

export function GucEmailField({
  email,
  setEmail,
  disabled,
}: {
  email: string;
  setEmail: (email: string) => void;
  disabled: boolean;
  reset?: boolean;
}) {
  return (
    <div className="grid min-w-0 gap-2">
      <label className="text-sm font-semibold text-ink" htmlFor="auth-email">
        GUC Email Address
      </label>
      <div className="relative flex items-center">
        <Icon name="mail" className="pointer-events-none absolute left-3.5 text-xl text-muted" />
        <input
          className={`${inputClasses} pr-4 pl-11`}
          id="auth-email"
          type="email"
          autoComplete="username"
          required
          value={email}
          disabled={disabled}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="identifier@student.guc.edu.eg"
        />
      </div>
    </div>
  );
}
