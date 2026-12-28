import { useQueries } from '@tanstack/react-query';
import clsx from 'clsx';
import Link from 'next/link';
import { useId, useState } from 'react';

import { ApiError, articleApi } from '@/lib/api';
import { articleKeys } from '@/lib/queryKeys';
import type { PlanQuestion, PlanQuestionCategory } from '@/types/api';

import styles from './Plan.module.css';
import { PLAN_QUESTION_CATEGORIES, PLAN_QUESTION_STATUS } from './planData';
import PlanDialog from './PlanDialog';
import PlanQuestionDialog from './PlanQuestionDialog';

export function PlanArticles({ ids }: { ids: string[] }) {
  const articles = useQueries({
    queries: ids.map((id) => ({
      queryKey: articleKeys.detail(id),
      queryFn: () => articleApi.detail(id),
      retry: false,
    })),
  });
  const posts = articles.flatMap((article) => (article.data ? [article.data] : []));
  const pending = articles.some((article) => article.isPending);
  const failed = articles.some(
    ({ error }) => error && !(error instanceof ApiError && error.status === 404),
  );

  return (
    <section className={clsx(styles.card, styles.articles)} aria-labelledby="plan-articles-title">
      <h2 className={clsx(styles.resourceTitle, 'paper-handwriting')} id="plan-articles-title">
        关联文章
      </h2>
      <div className={styles.articleBody} role="region" aria-label="文章列表" tabIndex={0}>
        {posts.length > 0 && (
          <ul className={styles.resourceList}>
            {posts.map((post) => (
              <li key={post.id}>
                <Link href={`/blog/${encodeURIComponent(post.id)}`}>
                  <span className="paper-handwriting">{post.title}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {pending && <p className={styles.empty}>正在加载文章…</p>}
        {failed && <p className={styles.empty}>部分关联文章暂时无法加载。</p>}
        {!posts.length && !pending && !failed && (
          <p className={styles.empty}>这个阶段还没有关联文章。</p>
        )}
      </div>
    </section>
  );
}

type QuestionAnswer = { title: string; answer: string };

function QuestionList({
  questions,
  onAnswer,
  showCategory,
}: {
  questions: PlanQuestion[];
  onAnswer: (answer: QuestionAnswer) => void;
  showCategory?: boolean;
}) {
  return (
    <ul className={styles.resourceList}>
      {questions.map((question) => {
        const answer = question.status === 'resolved' ? question.answer : undefined;
        const category =
          showCategory && PLAN_QUESTION_CATEGORIES.find((item) => item.value === question.category);
        return (
          <li key={question.id} className={styles.question}>
            <strong className="paper-handwriting">{question.title}</strong>
            <span className={styles.badge} data-status={question.status}>
              {PLAN_QUESTION_STATUS[question.status]}
            </span>
            {category && (
              <span className={clsx(styles.badge, styles.questionCategory)}>{category.label}</span>
            )}
            {question.nextStep && <p className={styles.nextStep}>下一步 · {question.nextStep}</p>}
            {answer && (
              <button
                type="button"
                className={styles.answerLink}
                aria-haspopup="dialog"
                onClick={() => {
                  onAnswer({ title: question.title, answer });
                }}
              >
                查看答案 →
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function PlanQuestions({ questions }: { questions: PlanQuestion[] }) {
  const [showAll, setShowAll] = useState(false);
  const [category, setCategory] = useState<PlanQuestionCategory | 'all'>('all');
  const [selected, setSelected] = useState<QuestionAnswer>();
  const drawerTitleId = useId();
  const open = questions.filter((question) => question.status !== 'resolved');
  const resolved = questions.filter((question) => question.status === 'resolved');
  const preview = open.slice(0, 2);
  const hasMore = questions.length > preview.length;
  const filtered = [...open, ...resolved].filter(
    (question) => category === 'all' || question.category === category,
  );

  return (
    <section className={clsx(styles.card, styles.questions)} aria-labelledby="plan-questions-title">
      <header className={clsx(styles.resourceTitle, styles.questionsHeader)}>
        <h2 id="plan-questions-title">
          <span className="paper-handwriting">待解决问题</span>{' '}
          <span className={styles.badge} aria-label={`${String(open.length)} 个待解决问题`}>
            {open.length}
          </span>
        </h2>
        {(hasMore || questions.some((question) => question.category)) && (
          <button
            type="button"
            className={styles.questionsAll}
            aria-haspopup="dialog"
            onClick={() => {
              setCategory('all');
              setShowAll(true);
            }}
          >
            查看全部 {questions.length} 条{' '}
            <span className={styles.moreArrow} aria-hidden="true">→</span>
          </button>
        )}
      </header>
      {preview.length > 0 ? (
        <QuestionList questions={preview} onAnswer={setSelected} />
      ) : (
        <p className={styles.empty}>目前没有待解决问题。</p>
      )}
      {showAll && (
        <PlanDialog
          className={styles.goalDrawer}
          titleId={drawerTitleId}
          onClose={() => {
            setShowAll(false);
          }}
          slide
        >
          {(close) => (
            <div className={styles.drawerInner}>
              <header className={styles.drawerHeader}>
                <div className={styles.drawerTitle}>
                  <h2 className="paper-handwriting" id={drawerTitleId}>全部问题</h2>
                  <button
                    type="button"
                    className={styles.drawerClose}
                    aria-label="关闭问题清单"
                    onClick={close}
                  >
                    ×
                  </button>
                </div>
                <div className={styles.drawerFilters} role="group" aria-label="按问题分类筛选">
                  <button
                    type="button"
                    aria-pressed={category === 'all'}
                    onClick={() => {
                      setCategory('all');
                    }}
                  >
                    全部
                  </button>
                  {PLAN_QUESTION_CATEGORIES.map(({ value, label }) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={category === value}
                      onClick={() => {
                        setCategory(value);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </header>
              <div className={styles.drawerBody} role="region" aria-label="问题清单" tabIndex={0}>
                {filtered.length ? (
                  <QuestionList questions={filtered} onAnswer={setSelected} showCategory />
                ) : (
                  <p className={styles.empty}>这个分类还没有问题。</p>
                )}
              </div>
            </div>
          )}
        </PlanDialog>
      )}
      {selected && (
        <PlanQuestionDialog
          {...selected}
          onClose={() => {
            setSelected(undefined);
          }}
        />
      )}
    </section>
  );
}
