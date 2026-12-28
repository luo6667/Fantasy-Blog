import { type ChangeEvent, useState } from 'react';

import { uploadApi } from '@/lib/api';
import type { HomeProjectItem, ResumeProjectItem } from '@/types/api';
import { getProjectPresentation } from '@/views/about/projectPresentation';

import { EditorCard, Field, SaveBar } from './contentFields';
import {
  editorBtnAdd,
  editorBtnDanger,
  editorBtnGhost,
  editorInputClass,
  useContentEditor,
} from './useContentEditor';

/**
 * 项目经历编辑器（简历页「项目经历」，含多段描述）
 */
export default function ResumeProjectEditor({
  value,
  homeProjects,
}: {
  value: ResumeProjectItem[] | undefined;
  homeProjects: HomeProjectItem[];
}) {
  const { draft, setDraft, dirty, saving, error, save } = useContentEditor<ResumeProjectItem[]>(
    'resumeProjects',
    value,
  );
  const [uploading, setUploading] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState('');
  if (draft === null) return null;

  const busy = saving || uploading !== null;
  const update = (i: number, patch: Partial<ResumeProjectItem>) => {
    setDraft((prev) =>
      prev === null ? prev : prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)),
    );
  };
  async function uploadCover(event: ChangeEvent<HTMLInputElement>, index: number) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploading(index);
    try {
      const { url } = await uploadApi.uploadImage(file, 'cover');
      update(index, { cover: url });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : String(err));
    } finally {
      input.value = '';
      setUploading(null);
    }
  }
  const updateDesc = (i: number, j: number, v: string) => {
    setDraft((prev) =>
      prev === null
        ? prev
        : prev.map((it, idx) =>
            idx === i ? { ...it, desc: it.desc.map((d, jdx) => (jdx === j ? v : d)) } : it,
          ),
    );
  };
  const addDesc = (i: number) => {
    setDraft((prev) =>
      prev === null
        ? prev
        : prev.map((it, idx) => (idx === i ? { ...it, desc: [...it.desc, ''] } : it)),
    );
  };
  const removeDesc = (i: number, j: number) => {
    setDraft((prev) =>
      prev === null
        ? prev
        : prev.map((it, idx) =>
            idx === i ? { ...it, desc: it.desc.filter((_, jdx) => jdx !== j) } : it,
          ),
    );
  };
  const remove = (i: number) => {
    setDraft((prev) => (prev === null ? prev : prev.filter((_, idx) => idx !== i)));
  };
  const add = () => {
    setDraft((prev) =>
      prev === null ? prev : [...prev, { title: '', meta: '', summary: '', cover: '', desc: [''] }],
    );
  };

  return (
    <EditorCard
      title="项目经历"
      desc="配置公开页面上的项目名称、简介、WebP 封面、时间、技术栈与实现亮点。"
      footer={
        <fieldset disabled={busy}>
          <SaveBar
            dirty={dirty}
            saving={saving}
            error={error}
            onSave={() => {
              void save().catch(() => undefined);
            }}
            onReset={() => {
              setDraft(value ?? null);
              setUploadError('');
            }}
          />
        </fieldset>
      }
    >
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        {draft.map((item, i) => {
          const { summary, cover } = getProjectPresentation(item, homeProjects);
          return (
            <div
              key={i}
              className="space-y-3 rounded-lg border border-[var(--color-border-light)] p-4"
            >
              <Field
                label="项目名称"
                value={item.title}
                placeholder="如 电商平台重构"
                onChange={(v) => {
                  update(i, { title: v });
                }}
              />
              <Field
                label="meta（时间 · 技术栈，用 · 分隔）"
                value={item.meta}
                placeholder="如 2023 – 2024 · React · TypeScript"
                onChange={(v) => {
                  update(i, { meta: v });
                }}
              />
              <Field
                label="项目简介"
                textarea
                rows={2}
                maxLength={500}
                value={summary}
                placeholder="用一两句话介绍项目"
                onChange={(v) => {
                  update(i, { summary: v });
                }}
              />
              <div className="space-y-2">
                <Field
                  label="项目封面（WebP）"
                  value={cover}
                  maxLength={500}
                  placeholder="/uploads/项目.webp 或 https://…/项目.webp"
                  onChange={(v) => {
                    update(i, { cover: v });
                  }}
                />
                <label
                  className={`${editorBtnGhost} inline-flex cursor-pointer focus-within:border-accent`}
                >
                  {uploading === i ? '正在上传并转换…' : '上传封面'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(event) => {
                      void uploadCover(event, i);
                    }}
                  />
                </label>
              </div>
              <div className="space-y-2">
                <span className="text-xs text-text-muted">描述段落</span>
                {item.desc.map((d, j) => (
                  <div key={j} className="flex items-start gap-2">
                    <textarea
                      className={editorInputClass}
                      rows={2}
                      value={d}
                      onChange={(e) => {
                        updateDesc(i, j, e.target.value);
                      }}
                    />
                    <button
                      type="button"
                      className={editorBtnDanger}
                      onClick={() => {
                        removeDesc(i, j);
                      }}
                    >
                      删除
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className={editorBtnAdd}
                  onClick={() => {
                    addDesc(i);
                  }}
                >
                  + 添加描述段落
                </button>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  className={editorBtnDanger}
                  onClick={() => {
                    remove(i);
                  }}
                >
                  删除项目
                </button>
              </div>
            </div>
          );
        })}
        <button type="button" className={editorBtnAdd} onClick={add}>
          + 添加项目
        </button>
      </fieldset>
      {uploadError && (
        <p role="alert" className="text-sm text-red-500">
          封面上传失败：{uploadError}
        </p>
      )}
    </EditorCard>
  );
}
