import { type RefObject, useLayoutEffect, useRef, useState } from 'react';

import type { PlanStage, PlanWeeklyGoal } from '@/types/api';

import styles from './Plan.module.css';
import { calculateProgress } from './planData';
import { StageGoalList, WeeklyGoalList } from './PlanGoalLists';

type GoalLimits = { weekly: number; stage: number };
type Details = { stage: PlanStage; weeklyGoals: PlanWeeklyGoal[]; week: string };

function measureGoalGroup(probe: HTMLElement, group: keyof GoalLimits) {
  const section = probe.querySelector(`[data-fit-group="${group}"]`);
  const list = section?.querySelector('ul');
  const rows = list?.querySelectorAll('li');
  const more = section?.querySelector<HTMLButtonElement>('[data-fit-more]');
  const total = rows?.length ?? 0;

  return {
    total,
    show(count: number) {
      if (list) list.hidden = count === 0;
      rows?.forEach((row, index) => { row.hidden = index >= count; });
      if (more) more.hidden = count === total;
    },
  };
}

// Search partial lists only: the full list may be shorter than expected
// because it no longer needs a "view all" button.
function largestPartialFit(min: number, max: number, fits: (count: number) => boolean) {
  while (min < max) {
    const middle = Math.ceil((min + max) / 2);
    if (fits(middle)) min = middle;
    else max = middle - 1;
  }
  return min;
}

function fitGoals(probe: HTMLElement, availableHeight: number): GoalLimits {
  const weekly = measureGoalGroup(probe, 'weekly');
  const stage = measureGoalGroup(probe, 'stage');
  const full = { weekly: weekly.total, stage: stage.total };
  const fits = (weekCount: number, stageCount: number) => {
    weekly.show(weekCount);
    stage.show(stageCount);
    return probe.getBoundingClientRect().height <= availableHeight;
  };

  try {
    if (fits(full.weekly, full.stage)) return full;
    const minimumWeekly = Math.min(3, full.weekly);
    if (!fits(minimumWeekly, full.stage)) {
      return {
        weekly: minimumWeekly,
        stage: largestPartialFit(0, Math.max(0, full.stage - 1), (count) => fits(minimumWeekly, count)),
      };
    }

    return {
      weekly: largestPartialFit(minimumWeekly, full.weekly - 1, (count) => fits(count, full.stage)),
      stage: full.stage,
    };
  } finally {
    weekly.show(full.weekly);
    stage.show(full.stage);
  }
}

function DetailContent({ stage, weeklyGoals, week, limits, measure }: Details & { limits?: GoalLimits; measure: boolean }) {
  const progress = calculateProgress(stage.goals);

  return (
    <>
      <WeeklyGoalList key={week} goals={weeklyGoals} limit={limits?.weekly} measure={measure} />

      <div className={styles.stageProgress}>
        <span>阶段进度 <strong>{progress.percent}%</strong></span>
        <progress className={styles.progressBar} aria-label="阶段进度" value={progress.done} max={Math.max(1, progress.total)} />
        <span className={styles.progressCount}>{progress.done} / {progress.total}</span>
      </div>

      {stage.summary && (
        <section className={styles.stageSection}>
          <h3 className="paper-handwriting">阶段描述</h3>
          <p>{stage.summary}</p>
        </section>
      )}

      <StageGoalList key={stage.id} goals={stage.goals} done={progress.done} stageTitle={stage.title || '未命名阶段'} limit={limits?.stage} measure={measure} />
    </>
  );
}

export default function PlanStageDetails({ bodyRef, stage, weeklyGoals, week }: Details & { bodyRef: RefObject<HTMLDivElement | null> }) {
  const probeRef = useRef<HTMLDivElement>(null);
  const [limits, setLimits] = useState<GoalLimits>();

  useLayoutEffect(() => {
    const viewport = bodyRef.current;
    const probe = probeRef.current;
    if (!viewport || !probe) return;
    const desktop = window.matchMedia('(width > 700px)');

    const updateFit = () => {
      if (!desktop.matches) {
        setLimits(undefined);
        return;
      }
      const padding = parseFloat(getComputedStyle(viewport).paddingBottom);
      const next = fitGoals(probe, viewport.getBoundingClientRect().height - padding);
      setLimits((previous) => previous?.weekly === next.weekly && previous.stage === next.stage ? previous : next);
    };

    updateFit();
    const observer = new ResizeObserver(updateFit);
    observer.observe(viewport);
    observer.observe(probe);
    desktop.addEventListener('change', updateFit);
    return () => {
      observer.disconnect();
      desktop.removeEventListener('change', updateFit);
    };
  }, [bodyRef, stage, weeklyGoals, week]);

  return (
    <div ref={bodyRef} className={styles.stageBody} role="region" aria-label="阶段详情内容" tabIndex={0}>
      <div className={styles.detailContent}>
        <DetailContent stage={stage} weeklyGoals={weeklyGoals} week={week} limits={limits} measure={false} />
        <div className={styles.fitProbe} aria-hidden="true" inert>
          <div className={styles.detailContent} ref={probeRef}>
            <DetailContent stage={stage} weeklyGoals={weeklyGoals} week={week} measure />
          </div>
        </div>
      </div>
    </div>
  );
}
