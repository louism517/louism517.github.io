import type { ThemeRegistration } from 'shiki';

// Built from the design's colour tokens so code blocks share the site palette.
// Background is transparent because the `surface` token comes from CSS.
interface Palette {
  fg: string;
  muted: string;
  accent: string;
  keyword: string;
  ink: string;
}

function theme(name: string, type: 'light' | 'dark', p: Palette): ThemeRegistration {
  return {
    name,
    type,
    colors: { 'editor.background': '#00000000', 'editor.foreground': p.fg },
    settings: [
      { settings: { foreground: p.fg } },
      { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: p.muted, fontStyle: 'italic' } },
      {
        scope: ['keyword', 'storage', 'storage.type', 'storage.modifier', 'keyword.control', 'keyword.operator.new'],
        settings: { foreground: p.keyword },
      },
      { scope: ['string', 'string.quoted', 'markup.inline.raw'], settings: { foreground: p.accent } },
      {
        scope: ['entity.name.function', 'support.function', 'entity.name.type', 'entity.name.class', 'support.class'],
        settings: { foreground: p.ink },
      },
      {
        scope: ['constant.numeric', 'constant.language', 'constant.other', 'support.constant', 'variable.other.constant'],
        settings: { foreground: p.keyword },
      },
      { scope: ['entity.name.tag', 'support.type.property-name', 'entity.other.attribute-name'], settings: { foreground: p.ink } },
      { scope: ['punctuation', 'meta.brace'], settings: { foreground: p.muted } },
    ],
  };
}

export const shikiLight = theme('louis-light', 'light', {
  fg: '#3d4742',
  muted: '#5a655f',
  accent: '#0a7044',
  keyword: '#7a4b0b',
  ink: '#141a17',
});

export const shikiDark = theme('louis-dark', 'dark', {
  fg: '#c3ccc6',
  muted: '#97a39c',
  accent: '#5fd39a',
  keyword: '#e3b673',
  ink: '#e8ede9',
});
