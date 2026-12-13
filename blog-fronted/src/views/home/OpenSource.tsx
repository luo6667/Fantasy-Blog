'use client'

import { lazy, Suspense, useEffect, useRef, useState } from 'react'

import type { OpenProject, ProjectPage } from '@/lib/api'

import ProjectCard from './ProjectCard'

const ProjectList = lazy(() => import('./ProjectList'))

function ProjectDialog({ project, close }: { project: OpenProject | null; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const opener = document.activeElement
    const previous = document.body.style.overflow
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = previous
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="project-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
      className={`fixed inset-0 m-auto w-[96vw] overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] shadow-2xl backdrop:bg-black/45 ${project ? 'max-w-[760px]' : 'max-w-[1040px]'}`}
    >
      <div className="flex max-h-[92dvh] flex-col sm:max-h-[85dvh]">
        <div className="flex shrink-0 items-center justify-between px-4 pt-3 sm:px-6">
          <h2 id="project-title" className="text-xl font-bold">
            {project ? '项目简介' : '全部贡献'}
          </h2>
          <button aria-label="关闭" className="size-9 cursor-pointer rounded-md text-2xl text-text-secondary hover:bg-bg-alt hover:text-accent focus-visible:outline-accent" onClick={close}>
            ×
          </button>
        </div>
        {project ? (
          <div className="scrollbar-slim overflow-auto p-4">
            <ProjectCard project={project} />
          </div>
        ) : (
          <Suspense
            fallback={
              <p role="status" className="p-6">
                正在加载项目…
              </p>
            }
          >
            <ProjectList />
          </Suspense>
        )}
      </div>
    </dialog>
  )
}

export default function OpenSource({ data }: { data: ProjectPage }) {
  const [dialog, setDialog] = useState<OpenProject | null | 'all'>(null)
  if (!data.items.length && !data.more) return null
  return (
    <section
      id="open-source"
      className="scroll-mt-20 border-b border-[var(--color-border)] px-6 py-16 md:py-24"
    >
      <div className="mx-auto max-w-page">
        <p className="mb-3 text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-accent">
          Open Source
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[clamp(1.7rem,3vw,2.3rem)] font-extrabold tracking-[-0.03em]">
            开源贡献
          </h2>
          {data.more && (
            <button
              aria-haspopup="dialog"
              className="cursor-pointer border-b border-current pb-1 text-sm text-text-muted hover:text-accent"
              onClick={() => {
                setDialog('all')
              }}
            >
              全部贡献 →
            </button>
          )}
        </div>
        {!!data.items.length && (
          <div
            className={`mt-8 grid gap-5 ${data.items.length === 2 ? 'md:grid-cols-2' : data.items.length >= 3 ? 'md:grid-cols-[minmax(0,.87fr)_minmax(0,1.13fr)] md:gap-x-7' : ''}`}
          >
            {data.items[0] && (
              <ProjectCard
                project={data.items[0]}
                variant={data.items.length === 1 ? 'wide' : 'lead'}
                onRead={setDialog}
              />
            )}
            {data.items.length === 2 && data.items[1] && (
              <ProjectCard project={data.items[1]} variant="pair" onRead={setDialog} />
            )}
            {data.items.length > 2 && (
              <div className="flex min-w-0 flex-col divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
                {data.items.slice(1).map((project) => (
                  <ProjectCard
                    key={project.repo}
                    project={project}
                    variant="row"
                    onRead={setDialog}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      {dialog && (
        <ProjectDialog
          project={dialog === 'all' ? null : dialog}
          close={() => {
            setDialog(null)
          }}
        />
      )}
    </section>
  )
}
