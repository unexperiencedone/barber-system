import { ImageResponse } from 'next/og';
import { tagline } from '@/lib/seo';
import { settings } from '@/lib/settings';
import { tokens } from '@/lib/tokens';

const size = { width: 1200, height: 630 };

/** /og: the link preview (WhatsApp, Google, X) for every page that has none of its own; white page, green mark (M0-X). */
export function GET() {
  const t = tokens;
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 80,
        background: t.bg,
        color: t.text,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
        <div
          style={{
            width: 88,
            height: 88,
            borderRadius: 44,
            background: t.primary,
            color: t['on-primary'],
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 48,
            fontWeight: 800,
          }}
        >
          {settings.appName.charAt(0)}
        </div>
        <div style={{ fontSize: 56, fontWeight: 800, letterSpacing: -1 }}>{settings.appName}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, maxWidth: 980 }}>
          {tagline}
        </div>
        <div style={{ fontSize: 34, color: t['text-muted'] }}>
          Live wait times · book in a few taps · know when to leave
        </div>
      </div>
      <div style={{ height: 14, width: 260, borderRadius: 7, background: t.live }} />
    </div>,
    size,
  );
}
