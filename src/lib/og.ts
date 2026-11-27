/**
 * Open Graph image generator (1200×630 PNG), used for link previews on
 * LinkedIn, X, Slack, WhatsApp…
 * satori turns the layout into SVG (text → vector paths, so no system fonts
 * are needed) and sharp converts it to PNG. Runs at build time only.
 */
import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import sharp from 'sharp';

const font = (pkg: string, file: string) =>
  fs.readFileSync(path.join(process.cwd(), 'node_modules', '@fontsource', pkg, 'files', file));

let fonts: Parameters<typeof satori>[1]['fonts'] | undefined;
const loadFonts = () =>
  (fonts ??= [
    { name: 'Geist', data: font('geist', 'geist-latin-400-normal.woff'), weight: 400, style: 'normal' },
    { name: 'Geist', data: font('geist', 'geist-latin-600-normal.woff'), weight: 600, style: 'normal' },
    { name: 'Geist Mono', data: font('geist-mono', 'geist-mono-latin-400-normal.woff'), weight: 400, style: 'normal' },
  ]);

const clamp = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

// Minimal hyperscript helper so we don't need JSX/React.
type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, ...children: (Node | string)[]): Node => ({
  type,
  props: { style: { display: 'flex', ...style }, children },
});

interface OgInput {
  eyebrow: string;
  title: string;
  subtitle: string;
  chips: string[];
  footer: string;
}

export async function renderOg({ eyebrow, title, subtitle, chips, footer }: OgInput): Promise<Buffer> {
  const C = { bg: '#0b0b0d', fg: '#ededef', muted: '#a1a1aa', line: 'rgba(255,255,255,0.12)', accent: '#ff6a4d' };

  const node = (filled = false) =>
    h('div', {
      width: 22,
      height: 22,
      flexShrink: 0,
      borderRadius: 7,
      border: `2px solid ${filled ? C.accent : C.line}`,
      background: filled ? C.accent : '#18181c',
    });
  const wire = h('div', { width: 34, height: 2, flexShrink: 0, background: C.line });

  const tree = h(
    'div',
    {
      width: 1200,
      height: 630,
      flexDirection: 'column',
      paddingTop: 60,
      paddingBottom: 52,
      paddingLeft: 72,
      paddingRight: 72,
      background: `radial-gradient(circle at 85% 0%, rgba(255,106,77,0.28), transparent 45%), ${C.bg}`,
      color: C.fg,
      fontFamily: 'Geist',
    },
    // top: eyebrow + mini workflow
    h(
      'div',
      { width: 1056, flexShrink: 0, justifyContent: 'space-between', alignItems: 'center' },
      h('div', { fontFamily: 'Geist Mono', fontSize: 22, color: C.accent, letterSpacing: 3 }, eyebrow.toUpperCase()),
      h('div', { alignItems: 'center' }, node(), wire, node(), wire, node(true), wire, node()),
    ),
    // middle: title + subtitle
    h(
      'div',
      { flexDirection: 'column', width: 1056, marginTop: 150 },
      h('div', { fontSize: title.length > 40 ? 64 : 76, fontWeight: 600, letterSpacing: -2, lineHeight: 1.05 }, title),
      h('div', { marginTop: 24, fontSize: 30, color: C.muted, lineHeight: 1.35, maxWidth: 960 }, clamp(subtitle, 130)),
    ),
    // bottom: divider, then chips + footer (absolutely positioned; satori collapses it otherwise)
    h(
      'div',
      { position: 'absolute', left: 72, bottom: 52, flexDirection: 'column', width: 1056 },
      h('div', { width: 1056, height: 1, background: C.line, marginBottom: 26 }),
      h(
        'div',
        { width: 1056, justifyContent: 'space-between', alignItems: 'center' },
        h(
          'div',
          { flexDirection: 'row' },
          ...chips.slice(0, 4).map((c) =>
            h(
              'div',
              {
                fontFamily: 'Geist Mono',
                fontSize: 20,
                color: C.muted,
                border: `1px solid ${C.line}`,
                borderRadius: 8,
                padding: '6px 12px',
                marginRight: 10,
              },
              c,
            ),
          ),
        ),
        h('div', { fontSize: 24, fontWeight: 600 }, footer),
      ),
    ),
  );

  const svg = await satori(tree as unknown as Parameters<typeof satori>[0], {
    width: 1200,
    height: 630,
    fonts: loadFonts(),
  });
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}
