'use client';

import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';

import PaperTitleArt from '@/components/common/PaperTitleArt'
import VisibleMotionImage from '@/components/common/VisibleMotionImage';
import { PLAN_CONTENT, PLAN_STATUS_LABEL } from '@/constants';
import { useSiteContentQuery } from '@/hooks/queries';

import styles from './Plan.module.css';
import { calculateProgress, findCurrentStage, normalizePlanContent, sortPlanStages } from './planData';
import { PlanArticles, PlanQuestions } from './PlanResources';
import PlanStageDetails from './PlanStageDetails';
import { usePlanWeek } from './usePlanWeek';

export default function Plan({ initialWeek }: { initialWeek: string }) {
  const { data, refetch } = useSiteContentQuery('plan');
  const content = normalizePlanContent(data?.value, PLAN_CONTENT);
  const title = content.title || '学习规划';
  const stages = sortPlanStages(content.stages);
  const current = findCurrentStage(content);
  const [selectedID, setSelectedID] = useState<string>();
  const week = usePlanWeek(initialWeek);
  const fetchedWeek = useRef(initialWeek);
  const stageBody = useRef<HTMLDivElement>(null);
  const selected = stages.find((stage) => stage.id === selectedID) ?? current ?? stages[0];
  const selectedIndex = stages.findIndex((stage) => stage.id === selected?.id);
  const weeklyGoals = (content.weeklyGoals ?? []).filter((goal) => goal.week === week);

  useEffect(() => {
    if (week === fetchedWeek.current) return;
    fetchedWeek.current = week;
    void refetch();
  }, [week, refetch]);

  function selectStage(id: string | undefined) {
    setSelectedID(id);
    stageBody.current?.scrollTo({ top: 0 });
  }

  return (
    <main className={clsx('paper-handwriting', styles.page)}>
      <header className={clsx('paper-hero', styles.hero)}>
        <div className={clsx(styles.container, styles.heroInner)}>
          <div>
            {title === '全栈成长路线' ? (
              <h1 className={clsx('paper-hero-title paper-art-heading', styles.title)}>
                <span className="paper-title-label">{title}</span>
                <PaperTitleArt name="plan" />
              </h1>
            ) : (
              <h1 className={clsx('paper-hero-title paper-hero-mark', styles.title)}>{title}</h1>
            )}
            {content.summary && <p className={styles.summary}>{content.summary}</p>}
          </div>
          <VisibleMotionImage
            className={styles.cat}
            poster="/images/desk-cat/checklist-loop-poster.webp"
            animation="/images/desk-cat/checklist-loop-transparent.webp"
            alt=""
            width={232}
            height={183}
            loading="eager"
          />
        </div>
      </header>

      <div className={clsx(styles.container, styles.layout)}>
        {selected ? (
          <>
            <section className={clsx(styles.card, styles.roadmap)} aria-labelledby="plan-roadmap">
              <header className={styles.roadmapHeader}>
                <h2 className="paper-handwriting" id="plan-roadmap">学习路线图</h2>
                <span className={styles.badge}>
                  {current ? `当前 ${String(stages.indexOf(current) + 1)} / ${String(stages.length)}` : '全部完成'}
                </span>
              </header>
              <ol className={styles.timeline}>
                {stages.map((stage) => {
                  const { status } = calculateProgress(stage.goals);
                  const isCurrent = stage.id === current?.id;
                  return (
                    <li key={stage.id} data-status={status} data-current={isCurrent}>
                      <span className={styles.dot} aria-hidden="true">{status === 'done' ? '✓' : ''}</span>
                      <button
                        type="button"
                        className={styles.stageButton}
                        aria-pressed={stage.id === selected.id}
                        aria-controls="plan-stage"
                        onClick={() => { selectStage(stage.id); }}
                      >
                        <span className={styles.stageNumber}>{String(stage.order).padStart(2, '0')}</span>
                        <span>
                          <strong className="paper-handwriting">{stage.title || '未命名阶段'}</strong>
                          {stage.summary && <span className={styles.stageSummary}>{stage.summary}</span>}
                          <span className="sr-only">{isCurrent ? '当前学习阶段' : PLAN_STATUS_LABEL[status]}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>

            <label className={styles.mobileSelect}>
              <span>切换阶段</span>
              <select className="paper-handwriting" value={selected.id} onChange={(event) => { selectStage(event.target.value); }}>
                {stages.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {String(stage.order).padStart(2, '0')} {stage.title || '未命名阶段'}{stage.id === current?.id ? '（当前）' : ''}
                  </option>
                ))}
              </select>
            </label>

            <section className={clsx(styles.card, styles.stage)} id="plan-stage" aria-labelledby="plan-stage-title">
              <header className={styles.stageHeader}>
                <h2 className="paper-handwriting" id="plan-stage-title" aria-live="polite">{selected.title || '未命名阶段'}</h2>
                <div className={styles.stepButtons} role="group" aria-label="相邻阶段">
                  <button type="button" disabled={selectedIndex <= 0} onClick={() => { selectStage(stages[selectedIndex - 1]?.id); }}>← 上一阶段</button>
                  <button type="button" disabled={selectedIndex >= stages.length - 1} onClick={() => { selectStage(stages[selectedIndex + 1]?.id); }}>下一阶段 →</button>
                </div>
              </header>

              <PlanStageDetails bodyRef={stageBody} stage={selected} weeklyGoals={weeklyGoals} week={week} />
            </section>

            <PlanArticles ids={selected.articleIds ?? []} />
            <PlanQuestions questions={content.questions ?? []} />
          </>
        ) : <p className={clsx(styles.card, styles.noStages)}>还没有阶段性目标。</p>}
      </div>
    </main>
  );
}
