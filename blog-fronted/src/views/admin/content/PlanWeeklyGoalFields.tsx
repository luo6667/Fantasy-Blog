import { useState } from 'react';

import type { PlanWeeklyGoal } from '@/types/api';
import { formatPlanWeek, planWeekStart } from '@/views/plan/planData';
import { usePlanWeek } from '@/views/plan/usePlanWeek';

import { Field } from './contentFields';
import { editorBtnAdd, editorBtnDanger, editorInputClass } from './useContentEditor';

export default function PlanWeeklyGoalFields({ goals, onChange, createID }: {
  goals: PlanWeeklyGoal[];
  onChange: (goals: PlanWeeklyGoal[]) => void;
  createID: (prefix: string) => string;
}) {
  const thisWeek = usePlanWeek(planWeekStart(new Date()));
  const nextWeek = planWeekStart(new Date(thisWeek), 1);
  const [selectedWeek, setSelectedWeek] = useState<string>();
  const week = selectedWeek === nextWeek ? nextWeek : thisWeek;
  const goalsForWeek = goals.filter((goal) => goal.week === week);

  return (
    <section aria-labelledby="admin-plan-weekly-goals" className="space-y-3 rounded-md border border-[var(--color-border-light)] p-4">
      <h4 id="admin-plan-weekly-goals" className="text-sm font-semibold">周目标</h4>
      <p className="text-xs text-text-muted">按北京时间每周一切换，并自动清理过期目标。</p>
      <label className="flex max-w-sm flex-col gap-1.5">
        <span className="text-xs text-text-muted">选择周次（北京时间）</span>
        <select className={editorInputClass} value={week} onChange={(event) => { setSelectedWeek(event.target.value); }}>
          <option value={thisWeek}>本周 · {formatPlanWeek(thisWeek)}</option>
          <option value={nextWeek}>下周 · {formatPlanWeek(nextWeek)}</option>
        </select>
      </label>
      {goalsForWeek.map((goal) => (
        <div key={goal.id} className="space-y-2 rounded-md border border-[var(--color-border-light)] bg-bg-alt p-3">
          <Field label="周目标标题" value={goal.title} maxLength={64} onChange={(title) => {
            onChange(goals.map((item) => item.id === goal.id ? { ...item, title } : item));
          }} />
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={goal.done} onChange={(event) => {
                const done = event.target.checked;
                onChange(goals.map((item) => item.id === goal.id ? { ...item, done } : item));
              }} />
              已完成
            </label>
            <button type="button" className={editorBtnDanger} onClick={() => {
              onChange(goals.filter((item) => item.id !== goal.id));
            }}>删除周目标</button>
          </div>
        </div>
      ))}
      <button type="button" className={editorBtnAdd} onClick={() => {
        onChange([...goals, { id: createID('weekly'), week, title: '', done: false }]);
      }}>+ 添加周目标</button>
    </section>
  );
}
