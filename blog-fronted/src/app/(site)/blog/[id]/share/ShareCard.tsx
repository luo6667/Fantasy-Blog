import { SITE_AUTHOR, SITE_URL } from '@/lib/seo';

function shorten(text: string, limit: number) {
  const chars = Array.from(text.trim().replace(/\s+/g, ' '));
  return chars.length > limit ? chars.slice(0, limit - 1).join('') + '…' : text;
}

export default function ShareCard({ title, tag, cover }: { title: string; tag: string; cover?: string }) {
  return (
    <div style={{
      display: 'flex', width: '100%', height: '100%', backgroundColor: '#211e1b',
      backgroundImage: cover ? 'url(' + cover + ')' : 'linear-gradient(115deg, #191613, #59352c)',
      backgroundSize: 'cover', color: '#fffaf3', fontFamily: 'Noto, Noto SC', fontWeight: 700,
    }}>
      <div style={{
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        width: '100%', padding: '64px 78px', background: cover ? 'rgba(12, 10, 9, 0.68)' : 'transparent',
      }}>
        <div style={{ display: 'flex', color: '#ffc297', fontSize: 32 }}>{shorten(tag, 28)}</div>
        <div style={{ display: 'flex', fontSize: 64, lineHeight: 1.24, wordBreak: 'break-all', lineClamp: 3 }}>
          {shorten(title, 45)}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 32 }}>
          <span>{SITE_AUTHOR}</span>
          <span style={{ fontSize: 24, color: '#eaded1' }}>{SITE_URL.hostname}</span>
        </div>
      </div>
    </div>
  );
}
