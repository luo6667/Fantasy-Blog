import clsx from 'clsx';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import styles from './Plan.module.css';

let openDialogCount = 0;
let previousBodyOverflow = '';

export default function PlanDialog({
  className,
  titleId,
  onClose,
  children,
  slide = false,
}: {
  className?: string;
  titleId: string;
  onClose: () => void;
  children: ReactNode | ((close: () => void) => ReactNode);
  slide?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);

  function close() {
    if (!slide || window.matchMedia('(prefers-reduced-motion: reduce)').matches) onClose();
    else setClosing(true);
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement;
    dialog.showModal();
    if (openDialogCount === 0) previousBodyOverflow = document.body.style.overflow;
    openDialogCount += 1;
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      openDialogCount -= 1;
      if (openDialogCount === 0) document.body.style.overflow = previousBodyOverflow;
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={clsx(className, slide && (closing ? styles.drawerLeaving : styles.drawerEntering))}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      onAnimationEnd={(event) => {
        if (closing && event.target === event.currentTarget && !event.nativeEvent.pseudoElement)
          onClose();
      }}
    >
      {typeof children === 'function' ? children(close) : children}
    </dialog>
  );
}
