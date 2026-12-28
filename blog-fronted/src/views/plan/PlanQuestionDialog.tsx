import clsx from 'clsx';
import dynamic from 'next/dynamic';
import { useId } from 'react';

import styles from './Plan.module.css';
import PlanDialog from './PlanDialog';

const MarkdownPreview = dynamic(() => import('@/components/common/MarkdownPreview'), {
  ssr: false,
  loading: () => <p role="status" className={styles.empty}>正在加载答案…</p>,
});

export default function PlanQuestionDialog({ title, answer, onClose }: {
  title: string;
  answer: string;
  onClose: () => void;
}) {
  const titleId = useId();
  const answerId = useId();

  return (
    <PlanDialog className={styles.answerDialog} titleId={titleId} onClose={onClose}>
      <div className={styles.answerPanel}>
        <header className={styles.answerHeader}>
          <h2 className="paper-handwriting" id={titleId}>{title}</h2>
          <button type="button" className={styles.drawerClose} aria-label="关闭答案" onClick={onClose}>×</button>
        </header>
        <div className={clsx(styles.answerBody, 'scrollbar-slim')} role="region" aria-labelledby={answerId} tabIndex={0}>
          <h3 className="paper-handwriting" id={answerId}>答案</h3>
          <MarkdownPreview mdx={answer} />
        </div>
      </div>
    </PlanDialog>
  );
}
