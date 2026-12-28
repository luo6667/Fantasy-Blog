import ScrollProgress from '@/components/common/ScrollProgress'
import Footer from '@/components/layout/Footer'
import Nav from '@/components/layout/Nav'

import NavigationFeedback from './NavigationFeedback'

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ScrollProgress />
      <NavigationFeedback header={<Nav />}>
        <div className="site-theme bg-[var(--color-bg)] text-[var(--color-text)]">{children}</div>
        <Footer />
      </NavigationFeedback>
    </>
  )
}
