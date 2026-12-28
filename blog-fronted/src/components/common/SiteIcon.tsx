export type SiteIconName =
  | 'xiaoxi' | 'yueliang' | 'wangzhi' | 'wenjian' | 'GitHub' | 'geren'
  | 'banshou' | 'taiyang' | 'youjian' | 'book' | 'fenxiang'

export default function SiteIcon({ name, className = '' }: { name: SiteIconName; className?: string }) {
  return (
    <svg className={`inline-block size-[1em] align-[-0.12em] ${className}`} fill="currentColor" aria-hidden="true" focusable="false">
      <use href={`/images/site-icons.svg#${name}`} />
    </svg>
  )
}
