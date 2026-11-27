import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Icon } from "../../shared/ui/Icon";
import { badge } from "../../shared/ui/styles";
import { answerQuestion, type AssistantAnswer } from "./assistant";
import type { SearchEntry } from "./feature-index";

type Turn = { id: number; question: string; answer: AssistantAnswer | null };

function AiMark({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-lg bg-secondary text-white ${size === "sm" ? "size-7 [&_svg]:size-4" : "size-9 [&_svg]:size-5"}`}
    >
      <Icon name="sparkles" />
    </span>
  );
}

function Typing() {
  return (
    <span className="inline-flex items-center gap-1 py-1.5" aria-label="Chronos AI is answering">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          style={{ animationDelay: `${delay}ms` }}
          className="size-1.5 rounded-full bg-secondary/60 motion-safe:animate-pulse"
        />
      ))}
    </span>
  );
}

/** Chat view of the search dialog: the question, Chronos AI's answer and a composer. */
export function AssistantPanel({
  entries,
  initialQuestion,
  onBack,
  onOpen,
}: {
  entries: SearchEntry[];
  initialQuestion: string;
  onBack: () => void;
  onOpen: (entry: SearchEntry) => void;
}) {
  const id = useId();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const counter = useRef(0);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const asked = useRef(false);

  function ask(question: string) {
    const text = question.trim();
    if (!text) return;
    const turnId = ++counter.current;
    setTurns((current) => [...current, { id: turnId, question: text, answer: null }]);
    void Promise.all([
      answerQuestion(entries, text),
      // A short beat so the answer reads as a reply rather than a flash.
      new Promise((resolve) => setTimeout(resolve, 450)),
    ]).then(([answer]) =>
      setTurns((current) =>
        current.map((turn) => (turn.id === turnId ? { ...turn, answer } : turn)),
      ),
    );
  }

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    ask(initialQuestion);
    input.current?.focus();
    // Asked once on entry; later questions come from the composer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    log.current?.scrollTo?.({ top: log.current.scrollHeight, behavior: "smooth" });
  }, [turns]);

  function submit(event: FormEvent) {
    event.preventDefault();
    ask(draft);
    setDraft("");
  }

  return (
    <div className="flex max-h-[calc(100svh-1.5rem)] flex-col sm:max-h-[min(36rem,80svh)]">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to search results"
          className="grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-[background-color,color,transform] duration-150 hover:bg-wash hover:text-ink active:scale-[0.94] motion-reduce:transition-none"
        >
          <Icon name="chevronLeft" />
        </button>
        <AiMark />
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-title`} className="text-sm font-semibold text-ink">
            Chronos AI
          </h2>
          <p className="text-xs text-muted">AI may make mistakes</p>
        </div>
        <span className={badge.accent}>Beta</span>
      </div>
      <div
        ref={log}
        role="log"
        aria-live="polite"
        aria-labelledby={`${id}-title`}
        className="min-h-48 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-5 sm:px-5"
      >
        {turns.map((turn) => (
          <div key={turn.id} className="space-y-3 motion-safe:animate-rise">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-secondary px-3.5 py-2 text-sm text-white wrap-anywhere">
              {turn.question}
            </p>
            <div className="flex items-start gap-2.5">
              <AiMark size="sm" />
              <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-line bg-white px-3.5 py-2.5 text-sm text-ink">
                {turn.answer === null ? (
                  <Typing />
                ) : (
                  <div className="motion-safe:animate-fade-in">
                    <p className="leading-relaxed">{turn.answer.text}</p>
                    {turn.answer.sources.length > 0 && (
                      <ul className="mt-3 grid gap-1.5">
                        {turn.answer.sources.map((entry) => (
                          <li key={entry.key}>
                            <button
                              type="button"
                              onClick={() => onOpen(entry)}
                              className="group flex min-h-11 w-full items-center gap-3 rounded-lg border border-line bg-surface/50 px-3 py-2 text-left transition-[background-color,border-color] duration-150 ease-out hover:border-accent/50 hover:bg-wash focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
                            >
                              <Icon name={entry.icon} className="size-4 shrink-0 text-secondary" />
                              <span className="min-w-0 flex-1">
                                <span className="block font-semibold">{entry.title}</span>
                                <span className="block truncate text-xs text-muted">
                                  {entry.description}
                                </span>
                              </span>
                              {entry.requirementId !== undefined && (
                                <span className={`${badge.neutral} tabular-nums`}>
                                  Req {entry.requirementId}
                                </span>
                              )}
                              <Icon
                                name="arrow"
                                className="size-4 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-secondary motion-reduce:transition-none"
                              />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      <form
        onSubmit={submit}
        className="flex items-center gap-2 border-t border-line px-3 py-3 sm:px-4"
      >
        <label htmlFor={`${id}-ask`} className="sr-only">
          Ask Chronos AI a follow-up
        </label>
        <input
          ref={input}
          id={`${id}-ask`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          autoComplete="off"
          placeholder="Ask a follow-up…"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-line bg-white px-3 text-base text-ink transition-[border-color,box-shadow] duration-150 placeholder:text-muted focus:border-accent focus:shadow-[0_0_0_4px_#17675f1f] focus:outline-none motion-reduce:transition-none sm:text-sm"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label="Send question"
          className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary text-white transition-[background-color,opacity,transform] duration-150 hover:bg-accent active:scale-[0.94] disabled:opacity-40 motion-reduce:transition-none"
        >
          <Icon name="arrow" />
        </button>
      </form>
    </div>
  );
}
