import { tokens } from '@/lib/tokens';
import { ImageResponse } from 'next/og';
import { settings } from '@/lib/settings';

/** App icon drawn from tokens (no image file can hold raw colours). Placeholder until branding exists. */
export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const size = Math.min(1024, Math.max(48, Number((await params).size) || 192));
  const t = tokens;
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: t.primary,
        color: t['on-primary'],
        fontSize: size * 0.5,
        fontWeight: 800,
      }}
    >
      {settings.appName.charAt(0)}
      <div
        style={{
          position: 'absolute',
          bottom: size * 0.16,
          width: size * 0.4,
          height: size * 0.06,
          background: t.action,
          borderRadius: size,
        }}
      />
    </div>,
    { width: size, height: size },
  );
}
