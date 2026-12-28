import type { PlanQuestion, PlanQuestionCategory, PlanQuestionStatus } from '@/types/api';
import { PLAN_QUESTION_CATEGORIES, PLAN_QUESTION_STATUS } from '@/views/plan/planData';

import { Field, SelectField } from './contentFields';
import { editorBtnAdd, editorBtnDanger } from './useContentEditor';

const questionOptions: { value: PlanQuestionStatus; label: string }[] = [
  { value: 'research', label: PLAN_QUESTION_STATUS.research },
  { value: 'active', label: PLAN_QUESTION_STATUS.active },
  { value: 'resolved', label: PLAN_QUESTION_STATUS.resolved },
];

const categoryOptions: { value: PlanQuestionCategory | ''; label: string }[] = [
  { value: '', label: '请选择分类' },
  ...PLAN_QUESTION_CATEGORIES,
];

export default function PlanQuestionFields({
  questions,
  onChange,
  createID,
}: {
  questions: PlanQuestion[];
  onChange: (questions: PlanQuestion[]) => void;
  createID: (prefix: string) => string;
}) {
  function updateQuestion(next: PlanQuestion) {
    onChange(questions.map((question) => (question.id === next.id ? next : question)));
  }

  function renderGroup(label: string, category?: PlanQuestionCategory) {
    const group = questions.filter((question) => question.category === category);
    return (
      <details
        key={category ?? 'legacy'}
        name="admin-plan-question-category"
        className="rounded-md border border-[var(--color-border-light)]"
      >
        <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">
          {label}{' '}
          <span className="ml-1 text-xs font-normal text-text-muted">（{group.length} 条）</span>
        </summary>
        <div className="space-y-3 border-t border-[var(--color-border-light)] p-3">
          {group.map((question) => (
            <div
              key={question.id}
              className="space-y-2 rounded-md border border-[var(--color-border-light)] bg-bg-alt p-3"
            >
              <div className="grid gap-2 sm:grid-cols-[1fr_8rem_8rem]">
                <Field
                  label="问题"
                  value={question.title}
                  maxLength={64}
                  onChange={(title) => {
                    updateQuestion({ ...question, title });
                  }}
                />
                <SelectField
                  label="问题状态"
                  value={question.status}
                  options={questionOptions}
                  onChange={(status) => {
                    updateQuestion({ ...question, status });
                  }}
                />
                <SelectField
                  label="问题分类"
                  value={question.category ?? ''}
                  options={categoryOptions}
                  onChange={(next) => {
                    if (next) updateQuestion({ ...question, category: next });
                  }}
                />
              </div>
              <Field
                label="下一步（可选）"
                textarea
                rows={2}
                value={question.nextStep}
                maxLength={400}
                onChange={(nextStep) => {
                  updateQuestion({ ...question, nextStep });
                }}
              />
              <Field
                label="答案（支持 Markdown，标记为已解决后公开）"
                textarea
                rows={5}
                value={question.answer ?? ''}
                onChange={(answer) => {
                  updateQuestion({ ...question, answer });
                }}
              />
              <div className="text-right">
                <button
                  type="button"
                  className={editorBtnDanger}
                  onClick={() => {
                    onChange(questions.filter((item) => item.id !== question.id));
                  }}
                >
                  删除问题
                </button>
              </div>
            </div>
          ))}
          {category && (
            <button
              type="button"
              className={editorBtnAdd}
              onClick={() => {
                onChange([
                  ...questions,
                  {
                    id: createID('question'),
                    title: '',
                    status: 'research',
                    nextStep: '',
                    category,
                  },
                ]);
              }}
            >
              + 添加问题
            </button>
          )}
        </div>
      </details>
    );
  }

  return (
    <section
      aria-labelledby="admin-plan-questions"
      className="space-y-3 rounded-md border border-[var(--color-border-light)] p-4"
    >
      <h4 id="admin-plan-questions" className="text-sm font-semibold">
        待解决问题
      </h4>
      {PLAN_QUESTION_CATEGORIES.map(({ value, label }) => renderGroup(label, value))}
      {questions.some((question) => !question.category) && renderGroup('待归类')}
    </section>
  );
}
