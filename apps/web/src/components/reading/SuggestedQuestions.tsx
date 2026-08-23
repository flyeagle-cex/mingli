'use client';

export interface SuggestedQuestionsProps {
  /** 追问模板(只是问题,不给结论;§74) */
  questions: readonly string[];
  /** 点击后填入输入框(不自动发送,避免意外 AI 调用) */
  onPick: (q: string) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * SuggestedQuestions — 建议追问(Stage 8-F,§73/§74)
 * 点击只填充输入框,绝不自动发送(§111:不得意外触发 AI 调用)。
 */
export function SuggestedQuestions({ questions, onPick, disabled = false, className }: SuggestedQuestionsProps) {
  if (questions.length === 0) return null;
  return (
    <div className={className ?? ''}>
      <p className="text-label font-medium text-text-muted">你可以继续问(基于本次盘面)</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {questions.map((q) => (
          <button
            key={q}
            type="button"
            disabled={disabled}
            onClick={() => onPick(q)}
            className="rounded-full border border-border bg-surface-raised px-3 py-1 text-label text-text-secondary transition-colors duration-fast ease-ink hover:bg-border hover:text-text-primary disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}
