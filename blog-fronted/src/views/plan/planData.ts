import type { PlanContent, PlanGoal, PlanItemStatus, PlanQuestion, PlanStage, PlanWeeklyGoal } from '@/types/api';

export const PLAN_QUESTION_CATEGORIES = [
  { value: 'frontend', label: '前端' },
  { value: 'backend', label: '后端' },
  { value: 'database', label: '数据库' },
  { value: 'http', label: 'HTTP' },
  { value: 'ai-agent', label: 'AI Agent' },
] as const;

export const PLAN_QUESTION_STATUS = {
  research: '待研究',
  active: '进行中',
  resolved: '已解决',
} as const;

const dayMs = 24 * 60 * 60 * 1000;
const beijingOffsetMs = 8 * 60 * 60 * 1000;

export function planWeekStart(now: Date, offset = 0): string {
  const day = new Date(now.getTime() + beijingOffsetMs);
  const daysSinceMonday = (day.getUTCDay() + 6) % 7;
  day.setUTCDate(day.getUTCDate() - daysSinceMonday + offset * 7);
  return day.toISOString().slice(0, 10);
}

export function nextPlanWeekTime(now: Date): number {
  return Date.parse(planWeekStart(now, 1)) - beijingOffsetMs;
}

export function isPlanWeek(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && planWeekStart(date) === value;
}

export function formatPlanWeek(week: string): string {
  const sunday = new Date(Date.parse(week) + 6 * dayMs).toISOString().slice(0, 10);
  return `${week} 至 ${sunday}`;
}

function normalizeWeeklyGoal(raw: Partial<PlanWeeklyGoal> | null, stage: number, index: number): PlanWeeklyGoal[] {
  if (typeof raw?.week !== 'string' || !isPlanWeek(raw.week) || typeof raw.title !== 'string') return [];
  return [{
    id: typeof raw.id === 'string' && raw.id ? raw.id : `weekly-${String(stage)}-${String(index)}`,
    week: raw.week,
    title: raw.title,
    done: raw.done === true,
  }];
}

function normalizeQuestion(raw: Partial<PlanQuestion> | null, stage: number, index: number): PlanQuestion[] {
  if (typeof raw?.title !== 'string') return [];
  const category = PLAN_QUESTION_CATEGORIES.find((item) => item.value === raw.category)?.value;
  return [{
    id: typeof raw.id === 'string' && raw.id ? raw.id : `question-${String(stage)}-${String(index)}`,
    title: raw.title,
    status: raw.status === 'active' || raw.status === 'resolved' ? raw.status : 'research',
    nextStep: typeof raw.nextStep === 'string' ? raw.nextStep : '',
    ...(typeof raw.answer === 'string' && raw.answer.trim() && { answer: raw.answer }),
    ...(category && { category }),
  }];
}

export type PlanProgress = {
  done: number;
  total: number;
  percent: number;
  status: PlanItemStatus;
};

function normalizeStatus(value: unknown): PlanItemStatus {
  return value === 'active' || value === 'done' ? value : 'planned';
}

function normalizeGoal(value: unknown, stageIndex: number, goalIndex: number): PlanGoal {
  const raw = value && typeof value === 'object' ? value as Partial<PlanGoal> : {};
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `goal-${String(stageIndex)}-${String(goalIndex)}`,
    title: typeof raw.title === 'string' ? raw.title : '',
    desc: typeof raw.desc === 'string' ? raw.desc : '',
    status: normalizeStatus(raw.status),
  };
}

/**
 * 运行时兼容层：旧部署中的 plan 是数组，不能仅靠 TypeScript 断言转换。
 * 遇到旧结构时回退到新结构的默认内容；新结构中个别缺失字段则安全归一化。
 */
export function normalizePlanContent(value: unknown, fallback: PlanContent): PlanContent {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fallback;

  const raw = value as Partial<PlanContent>;
  if (!Array.isArray(raw.stages)) return fallback;
  const summary = typeof raw.summary === 'string' ? raw.summary : fallback.summary;
  const legacySummary = /^从浏览器基础到\s*Go\s*后端、数据层与工程交付的完整成长路线[。.]?$/.test(summary.trim());
  const stages = raw.stages as unknown[];
  const weeklyGoals = Array.isArray(raw.weeklyGoals)
    ? raw.weeklyGoals.flatMap((goal, index) => normalizeWeeklyGoal(goal, -1, index))
    : stages.flatMap((stage, stageIndex) => {
      const item = stage as { weeklyGoals?: Partial<PlanWeeklyGoal>[] } | null;
      return Array.isArray(item?.weeklyGoals)
        ? item.weeklyGoals.flatMap((goal, index) => normalizeWeeklyGoal(goal, stageIndex, index))
        : [];
    });
  const questions = Array.isArray(raw.questions)
    ? raw.questions.flatMap((question, index) => normalizeQuestion(question, -1, index))
    : stages.flatMap((stage, stageIndex) => {
      const item = stage as { questions?: Partial<PlanQuestion>[] } | null;
      return Array.isArray(item?.questions)
        ? item.questions.flatMap((question, index) => normalizeQuestion(question, stageIndex, index))
        : [];
    });

  return {
    title: typeof raw.title === 'string' ? raw.title : fallback.title,
    summary: legacySummary ? fallback.summary : summary,
    stages: stages.map((stage, stageIndex) => {
      const item = stage && typeof stage === 'object' ? stage as Partial<PlanStage> : {};
      const articleIds = Array.isArray(item.articleIds)
        ? [...new Set(item.articleIds.filter((id) => typeof id === 'string' && /^[0-9a-f]{24}$/.test(id)))]
        : [];
      return {
        id: typeof item.id === 'string' && item.id ? item.id : `stage-${String(stageIndex)}`,
        order: typeof item.order === 'number' && Number.isInteger(item.order) && item.order > 0 ? item.order : stageIndex + 1,
        title: typeof item.title === 'string' ? item.title : '',
        summary: typeof item.summary === 'string' ? item.summary : '',
        goals: Array.isArray(item.goals)
          ? item.goals.map((goal, goalIndex) => normalizeGoal(goal, stageIndex, goalIndex))
          : [],
        ...(item.current === true && { current: true }),
        ...(articleIds.length > 0 && { articleIds }),
      };
    }),
    ...(weeklyGoals.length > 0 && { weeklyGoals }),
    ...(questions.length > 0 && { questions }),
  };
}

export function sortPlanStages(stages: PlanStage[]): PlanStage[] {
  return [...stages].sort((a, b) => a.order - b.order);
}

/** 阶段与总目标的进度均由子目标状态推导，避免手动状态与实际完成情况不一致。 */
export function calculateProgress(goals: PlanStage['goals']): PlanProgress {
  const total = goals.length;
  const done = goals.filter((goal) => goal.status === 'done').length;
  const hasActive = goals.some((goal) => goal.status === 'active');

  return {
    done,
    total,
    percent: total === 0 ? 0 : Math.round((done / total) * 100),
    status: total > 0 && done === total ? 'done' : hasActive || done > 0 ? 'active' : 'planned',
  };
}

export function calculatePlanProgress(content: PlanContent): PlanProgress {
  return calculateProgress(content.stages.flatMap((stage) => stage.goals));
}

/** 后台手动指定优先；未指定时优先进行中，其次第一个尚未开始的阶段。 */
export function findCurrentStage(content: PlanContent): PlanStage | undefined {
  const stages = sortPlanStages(content.stages);
  return stages.find((stage) => stage.current === true)
    ?? stages.find((stage) => calculateProgress(stage.goals).status === 'active')
    ?? stages.find((stage) => calculateProgress(stage.goals).status === 'planned');
}
