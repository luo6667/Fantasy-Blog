import { useId, useRef, useState } from 'react';

import { PLAN_STATUS_LABEL } from '@/constants';
import type { PlanGoal, PlanWeeklyGoal } from '@/types/api';

import styles from './Plan.module.css';
import PlanDialog from './PlanDialog';

type Goal = Pick<PlanGoal, 'id' | 'title' | 'status'> & { desc?: string };
type GoalFilter = 'all' | 'unfinished' | 'done';

const filters: { value: GoalFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'unfinished', label: '未完成' },
  { value: 'done', label: '已完成' },
];

function GoalRow({ goal, weekly = false }: { goal: Goal; weekly?: boolean }) {
  const status = weekly && goal.status !== 'done' ? '未完成' : PLAN_STATUS_LABEL[goal.status];

  return (
    <li>
      <span className={styles.statusMark} data-status={goal.status} aria-hidden="true">
        {goal.status === 'done' && '✓'}
        {goal.status === 'active' && <span className={styles.statusClock} />}
      </span>
      <div className={styles.goalCopy}>
        <strong className={weekly ? undefined : 'paper-handwriting'}>
          <span className="sr-only">{status} </span>
          {goal.title || '未命名目标'}
        </strong>
        {goal.desc && <p className={styles.goalDescription}>{goal.desc}</p>}
      </div>
    </li>
  );
}

function GoalDrawer({
  title,
  stageTitle,
  goals,
  done,
  weekly,
  onClose,
}: {
  title: string;
  stageTitle?: string;
  goals: Goal[];
  done: number;
  weekly?: boolean;
  onClose: () => void;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [filter, setFilter] = useState<GoalFilter>('all');
  const visible =
    filter === 'all'
      ? goals
      : goals.filter((goal) => (goal.status === 'done') === (filter === 'done'));

  return (
    <PlanDialog className={styles.goalDrawer} titleId={titleId} onClose={onClose} slide>
      {(close) => (
        <div className={styles.drawerInner}>
          <header className={styles.drawerHeader}>
            <div className={styles.drawerTitle}>
              <div>
                {stageTitle && <p className="paper-handwriting">{stageTitle}</p>}
                <h2 className="paper-handwriting" id={titleId}>{title}</h2>
              </div>
              <button
                type="button"
                className={styles.drawerClose}
                aria-label="关闭目标清单"
                onClick={close}
              >
                ×
              </button>
            </div>
            <div className={styles.drawerProgress}>
              <progress
                className={styles.progressBar}
                aria-label="目标进度"
                value={done}
                max={goals.length}
              />
              <span className={styles.progressCount}>
                已完成 {done} / {goals.length}
              </span>
            </div>
            <div className={styles.drawerFilters} role="group" aria-label="按完成状态筛选">
              {filters.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => {
                    setFilter(value);
                    bodyRef.current?.scrollTo({ top: 0 });
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </header>
          <div
            ref={bodyRef}
            className={styles.drawerBody}
            role="region"
            aria-label="目标清单"
            tabIndex={0}
          >
            {visible.length ? (
              <ul className={styles.goalList}>
                {visible.map((goal) => (
                  <GoalRow key={goal.id} goal={goal} weekly={weekly} />
                ))}
              </ul>
            ) : (
              <p className={styles.empty}>没有符合这个状态的目标。</p>
            )}
          </div>
        </div>
      )}
    </PlanDialog>
  );
}

type GoalListLayout = { limit?: number; measure: boolean };

export function WeeklyGoalList({
  goals,
  limit = goals.length,
  measure,
}: GoalListLayout & { goals: PlanWeeklyGoal[] }) {
  const [open, setOpen] = useState(false);
  const unfinished = goals.filter((goal) => !goal.done);
  const completed = goals.filter((goal) => goal.done);
  const visible =
    measure || limit < goals.length ? [...unfinished, ...completed].slice(0, limit) : goals;
  const done = completed.length;

  return (
    <section
      className={styles.weekly}
      aria-labelledby={measure ? undefined : 'plan-weekly-title'}
      data-fit-group={measure ? 'weekly' : undefined}
    >
      <header className={styles.goalSectionHeader}>
        <h3 className="paper-handwriting" id={measure ? undefined : 'plan-weekly-title'}>本周目标</h3>
        {goals.length > 0 && (
          <span className={styles.progressCount}>
            已完成 {done} / {goals.length}
          </span>
        )}
      </header>
      {visible.length > 0 && (
        <ul className={styles.weeklyList}>
          {visible.map((goal) => (
            <GoalRow
              key={goal.id}
              goal={{ ...goal, status: goal.done ? 'done' : 'planned' }}
              weekly
            />
          ))}
        </ul>
      )}
      {goals.length === 0 && <p className={styles.empty}>本周还没有目标。</p>}
      {goals.length > 0 && (measure || limit < goals.length) && (
        <button
          type="button"
          className={styles.goalExpand}
          aria-haspopup="dialog"
          data-fit-more={measure || undefined}
          hidden={measure}
          onClick={() => {
            setOpen(true);
          }}
        >
          查看本周全部 {goals.length} 项{' '}
          <span className={styles.moreArrow} aria-hidden="true">→</span>
        </button>
      )}
      {open && goals.length > 0 && (
        <GoalDrawer
          title="本周目标"
          goals={goals.map((goal) => ({ ...goal, status: goal.done ? 'done' : 'planned' }))}
          done={done}
          weekly
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </section>
  );
}

export function StageGoalList({
  goals,
  done,
  stageTitle,
  limit = goals.length,
  measure,
}: GoalListLayout & { goals: PlanGoal[]; done: number; stageTitle: string }) {
  const [open, setOpen] = useState(false);
  const visible = goals.slice(0, limit);

  return (
    <section
      className={styles.stageSection}
      aria-labelledby={measure ? undefined : 'plan-goals-title'}
      data-fit-group={measure ? 'stage' : undefined}
    >
      <header className={styles.goalSectionHeader}>
        <h3 id={measure ? undefined : 'plan-goals-title'}>
          <span className="paper-handwriting">阶段目标</span> <span className={styles.goalCount}>（{goals.length} 项）</span>
        </h3>
        {goals.length > 0 && (measure || limit < goals.length) && (
          <button
            type="button"
            className={styles.goalExpand}
            aria-haspopup="dialog"
            data-fit-more={measure || undefined}
            hidden={measure}
            onClick={() => {
              setOpen(true);
            }}
          >
            查看全部 {goals.length} 项{' '}
            <span className={styles.moreArrow} aria-hidden="true">→</span>
          </button>
        )}
      </header>
      {visible.length > 0 && (
        <ul className={styles.goalList}>
          {visible.map((goal) => (
            <GoalRow key={goal.id} goal={goal} />
          ))}
        </ul>
      )}
      {goals.length === 0 && <p className={styles.empty}>这个阶段还没有目标。</p>}
      {open && goals.length > 0 && (
        <GoalDrawer
          title="阶段目标"
          stageTitle={stageTitle}
          goals={goals}
          done={done}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </section>
  );
}
