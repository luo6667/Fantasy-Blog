import type { SkillGroup } from '@/types';

/**
 * 关于页的叙事内容。它不需要后台维护：修改这里并发布即可更新站点。
 */
export const ABOUT_PROFILE = {
  eyebrow: 'Creator dossier / 2026',
  name: 'Fantasy',
  intro: '我是 Fantasy，前端 → 全栈开发者,热爱Golang与JavaScript，擅长 Vibe/Spec Coding，以规范驱动开发，注重Code Review，关注代码质量与可维护性，致力于打磨最适合自己的Workflow',
  focus: [
    { title: 'Golang & Databases', content: '学习 Gin、Gorm，深耕 MySQL、Redis 数据库，沉淀稳定的服务端开发实践，注重接口设计、性能优化与代码可维护性，关注索引优化、缓存一致性与慢查询治理' },
    { title: 'AI Workflow & Agents', content: '探索 AI Workflow 落地，打磨 AI 开发提效与 Agent 应用，搭建从需求拆解、方案设计、代码生成到 Code Review 的完整工作流' },
  ],
  pointOfView: 'There is nothing noble in being superior to your fellow man; true nobility is being superior to your former self',
} as const;

export const ABOUT_CORE_SKILLS: SkillGroup[] = [
  {
    label: '前端',
    tags: ['JavaScript', 'TypeScript', 'Vue.js', 'React', 'Next.js', 'Nuxt.js', 'uni-app'],
  },
  {
    label: '后端',
    tags: ['Go', 'Gin', 'GORM', 'Node.js', 'Express'],
  },
  {
    label: '数据库',
    tags: ['MySQL', 'Redis', 'MongoDB', 'PostgreSQL'],
  },
  {
    label: '工程化',
    tags: ['Vite', 'Webpack', 'CI/CD', 'Docker'],
  },
];

export const ABOUT_TOOL_GROUPS = [
  { label: '版本控制', icon: 'branch', tags: ['Git', 'GitHub', 'Gitee'] },
  { label: '部署运维', icon: 'server', tags: ['Docker', 'CI/CD'] },
  { label: '开发工具', icon: 'code', tags: ['Goland', 'Grok Build', 'DataGrip','Zed', 'Trae', 'ApiFox'] },
  {
    label: 'AI 开发',
    icon: 'sparkles',
    tags: ['Orca', 'Claude Code', 'Codex', 'Antigravity', 'WorkBuddy', 'DeepSeek Harness'],
  },
] satisfies (SkillGroup & { icon: 'branch' | 'server' | 'code' | 'sparkles' })[];
