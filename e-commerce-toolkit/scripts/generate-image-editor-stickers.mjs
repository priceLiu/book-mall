/**
 * 生成图片编辑「添加」里的原创贴纸、画图形状和背景。
 * 这些图是本仓库自己画的矢量，不引用外部素材站。
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pub = path.join(root, "public/image-editor");
const S = `stroke="#ffffff" stroke-width="12" stroke-linejoin="round" stroke-linecap="round" paint-order="stroke"`;
const FONT = `font-family="PingFang SC, Noto Sans SC, sans-serif" font-weight="700"`;

const PALETTES = [
  ["#ff5a5f", "#ffd166", "#1d1d1f"],
  ["#7c5cff", "#d8ccff", "#24185c"],
  ["#0f9f6e", "#b7f3d8", "#08382a"],
  ["#2f80ed", "#c5dcff", "#102a56"],
  ["#f08a24", "#ffe0bf", "#5a3208"],
  ["#e84393", "#ffd0e6", "#5c1238"],
  ["#2d3436", "#dfe6e9", "#ffffff"],
  ["#d4a017", "#ffe7a3", "#3d2c00"],
];

function palette(i) {
  return PALETTES[i % PALETTES.length];
}

function svg(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">${body}</svg>\n`;
}

function rot(i) {
  return (i % 2 === 0 ? -1 : 1) * (6 + (i % 4) * 3);
}

function badge(text, fill, ink, i, w = 188) {
  const size = text.length > 4 ? 28 : text.length > 2 ? 36 : 44;
  return `
    <g transform="translate(128 132) rotate(${rot(i)})">
      <rect x="${-w / 2}" y="-40" width="${w}" height="80" rx="22" fill="${fill}" ${S}/>
      <text x="0" y="${size * 0.34}" text-anchor="middle" font-size="${size}" fill="${ink}" ${FONT}>${text}</text>
    </g>`;
}

function heartPath(fill) {
  return `<path d="M128 208 C128 208 46 150 46 98 C46 66 70 48 96 48 C112 48 124 58 128 72 C132 58 144 48 160 48 C186 48 210 66 210 98 C210 150 128 208 128 208 Z" fill="${fill}" ${S}/>`;
}

const MOTIFS = {
  spark(i) {
    const [a, b, ink] = palette(i);
    const rays = Array.from({ length: 8 }, (_, n) => {
      const ang = (Math.PI * 2 * n) / 8 + i;
      const x2 = 128 + Math.cos(ang) * 96;
      const y2 = 128 + Math.sin(ang) * 96;
      return `<line x1="128" y1="128" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${n % 2 ? b : a}" stroke-width="10" stroke-linecap="round"/>`;
    }).join("");
    return svg(`${rays}<circle cx="128" cy="128" r="28" fill="${a}" ${S}/><circle cx="128" cy="128" r="10" fill="${ink}"/>`);
  },
  newBadge(i) {
    const [a, , ink] = palette(i);
    return svg(badge("NEW", a, i % 7 === 6 ? "#1d1d1f" : "#fff", i, 160) + `<circle cx="196" cy="64" r="16" fill="${ink}" ${S}/>`);
  },
  emoji(i) {
    const [a, b] = palette(i);
    const mouths = [
      "M86 156 Q128 196 170 156",
      "M96 160 Q128 178 160 160",
      "M92 150 Q128 128 164 150",
      "M88 154 Q128 200 168 154",
    ];
    const wink = i % 3 === 1;
    return svg(`
      <circle cx="128" cy="128" r="96" fill="${a}" ${S}/>
      ${wink ? `<path d="M74 112 Q96 98 118 112" fill="none" stroke="${b}" stroke-width="8" stroke-linecap="round"/>` : `<circle cx="96" cy="114" r="12" fill="${b}"/>`}
      <circle cx="162" cy="114" r="12" fill="${b}"/>
      <path d="${mouths[i % mouths.length]}" fill="none" stroke="${b}" stroke-width="8" stroke-linecap="round"/>
    `);
  },
  glow(i) {
    const [a, b] = palette(i);
    return svg(`
      <defs>
        <radialGradient id="glow${i}" cx="50%" cy="46%" r="52%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="38%" stop-color="${b}"/>
          <stop offset="100%" stop-color="${a}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="128" cy="120" r="108" fill="url(#glow${i})"/>
      <circle cx="${78 + (i % 5) * 8}" cy="${70 + (i % 3) * 6}" r="7" fill="#fff"/>
      <circle cx="${168 - (i % 4) * 6}" cy="92" r="4" fill="#fff" opacity="0.85"/>
    `);
  },
  shadow(i) {
    const [a, b] = palette(i);
    return svg(`
      <ellipse cx="132" cy="168" rx="${78 + (i % 3) * 6}" ry="28" fill="${a}" opacity="0.35"/>
      <ellipse cx="120" cy="108" rx="70" ry="${46 + (i % 4) * 4}" fill="${b}" ${S}/>
      <ellipse cx="104" cy="96" rx="22" ry="14" fill="#fff" opacity="0.8"/>
    `);
  },
  heart(i) {
    const [a, b] = palette(i);
    const extra = i % 2 === 0
      ? `<g transform="translate(168 78) scale(0.42)">${heartPath(b)}</g>`
      : `<circle cx="78" cy="176" r="14" fill="${b}" ${S}/>`;
    return svg(heartPath(a) + extra);
  },
  promo(i) {
    const words = ["新品", "热卖", "限时", "包邮", "满减", "上新", "爆款", "直降"];
    const [a, , ink] = palette(i);
    return svg(badge(words[i % words.length], a, i % 7 === 6 ? "#1d1d1f" : "#fff", i));
  },
  confetti(i) {
    const [a, b, ink] = palette(i);
    const bits = Array.from({ length: 10 }, (_, n) => {
      const x = 36 + ((n * 47 + i * 13) % 184);
      const y = 32 + ((n * 29 + i * 17) % 190);
      const fill = n % 3 === 0 ? a : n % 3 === 1 ? b : ink;
      return n % 2
        ? `<rect x="${x}" y="${y}" width="16" height="8" rx="2" fill="${fill}" transform="rotate(${n * 18} ${x} ${y})"/>`
        : `<circle cx="${x}" cy="${y}" r="6" fill="${fill}"/>`;
    }).join("");
    return svg(`<path d="M40 150 Q128 40 216 150" fill="none" stroke="${a}" stroke-width="14" stroke-linecap="round"/>${bits}`);
  },
  travel(i) {
    const [a, b, ink] = palette(i);
    const icons = [
      `<path d="M40 150 L128 118 L216 150 L128 136 Z" fill="${a}" ${S}/><path d="M128 118 L128 168" stroke="${ink}" stroke-width="6"/>`,
      `<rect x="78" y="70" width="100" height="78" rx="12" fill="${a}" ${S}/><rect x="108" y="54" width="40" height="20" rx="6" fill="${b}" ${S}/>`,
      `<path d="M128 48 C128 48 188 100 188 142 C188 176 160 198 128 198 C96 198 68 176 68 142 C68 100 128 48 128 48 Z" fill="${a}" ${S}/><circle cx="128" cy="142" r="16" fill="${b}"/>`,
      `<circle cx="128" cy="120" r="64" fill="${b}" ${S}/><path d="M78 120 H178 M128 70 V170" stroke="${a}" stroke-width="8"/>`,
    ];
    return svg(icons[i % icons.length]);
  },
  literary(i) {
    const [a, b] = palette(i);
    const icons = [
      `<path d="M48 170 Q90 60 150 120 T220 80" fill="none" stroke="${a}" stroke-width="16" stroke-linecap="round"/>`,
      `<path d="M70 180 Q128 40 186 180" fill="${b}" ${S}/><circle cx="128" cy="78" r="22" fill="${a}" ${S}/>`,
      `<path d="M64 64 H168 V192 H64 Z" fill="${b}" ${S}/><path d="M168 64 L204 88 V216 L168 192 Z" fill="${a}"/>`,
      `<path d="M48 150 Q128 48 208 150" fill="none" stroke="${a}" stroke-width="10"/><circle cx="128" cy="168" r="18" fill="${b}" ${S}/>`,
    ];
    return svg(icons[i % icons.length]);
  },
  brush(i) {
    const [a, b] = palette(i);
    const y = 70 + (i % 4) * 10;
    return svg(`
      <path d="M36 ${y} Q100 ${y - 40} 150 ${y + 10} T230 ${y + 30}" fill="none" stroke="${a}" stroke-width="${18 + (i % 3) * 6}" stroke-linecap="round"/>
      <path d="M48 ${y + 48} Q120 ${y + 10} 210 ${y + 70}" fill="none" stroke="${b}" stroke-width="14" stroke-linecap="round"/>
    `);
  },
  shop(i) {
    const [a, b, ink] = palette(i);
    const icons = [
      `<path d="M58 96 H198 L184 188 H72 Z" fill="${a}" ${S}/><path d="M96 96 V78 Q128 48 160 78 V96" fill="none" stroke="${ink}" stroke-width="10"/>`,
      `<path d="M64 88 H192 L176 196 H80 Z" fill="${b}" ${S}/><circle cx="128" cy="132" r="22" fill="${a}"/>`,
      `<rect x="52" y="88" width="152" height="96" rx="16" fill="${a}" ${S}/><circle cx="88" cy="196" r="14" fill="${ink}"/><circle cx="176" cy="196" r="14" fill="${ink}"/>`,
      `<path d="M128 52 L196 92 V172 L128 208 L60 172 V92 Z" fill="${b}" ${S}/><path d="M128 96 V164" stroke="${a}" stroke-width="10"/>`,
    ];
    return svg(icons[i % icons.length]);
  },
  plant(i) {
    const [a, b] = palette(i);
    const leaves = [
      `<path d="M128 210 C128 210 48 150 72 96 C96 48 128 72 128 72 C128 72 160 48 184 96 C208 150 128 210 128 210 Z" fill="${a}" ${S}/>`,
      `<circle cx="128" cy="118" r="28" fill="${b}" ${S}/>${Array.from({ length: 6 }, (_, n) => {
        const ang = (Math.PI * 2 * n) / 6;
        const x = 128 + Math.cos(ang) * 52;
        const y = 118 + Math.sin(ang) * 52;
        return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="22" ry="12" fill="${a}" transform="rotate(${(n * 60).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" ${S}/>`;
      }).join("")}`,
      `<path d="M128 200 V90" stroke="${a}" stroke-width="8"/><ellipse cx="100" cy="120" rx="36" ry="16" fill="${a}" ${S}/><ellipse cx="156" cy="108" rx="36" ry="16" fill="${b}" ${S}/>`,
      `<circle cx="128" cy="128" r="18" fill="${b}"/><path d="M128 128 C90 90 70 150 128 128 C166 80 200 140 128 128 C150 180 80 190 128 128 Z" fill="${a}" ${S}/>`,
    ];
    return svg(leaves[i % leaves.length]);
  },
  cover(i) {
    const [a, b] = palette(i);
    return svg(`
      <circle cx="128" cy="132" r="78" fill="${a}" ${S}/>
      <ellipse cx="96" cy="124" rx="22" ry="${14 + (i % 3) * 2}" fill="${b}"/>
      <ellipse cx="160" cy="124" rx="22" ry="${14 + (i % 3) * 2}" fill="${b}"/>
      <path d="M96 168 Q128 ${i % 2 ? 150 : 186} 160 168" fill="none" stroke="${b}" stroke-width="8" stroke-linecap="round"/>
    `);
  },
  food(i) {
    const [a, b, ink] = palette(i);
    const icons = [
      `<ellipse cx="128" cy="150" rx="78" ry="28" fill="${a}" ${S}/><path d="M70 150 Q128 70 186 150" fill="${b}" ${S}/>`,
      `<path d="M78 88 H178 V150 Q128 210 78 150 Z" fill="${a}" ${S}/><path d="M96 88 V64 M160 88 V64" stroke="${ink}" stroke-width="8" stroke-linecap="round"/>`,
      `<circle cx="128" cy="128" r="70" fill="${b}" ${S}/><path d="M128 58 V198 M58 128 H198" stroke="${a}" stroke-width="8"/>`,
      `<path d="M70 150 Q128 60 186 150 V180 H70 Z" fill="${a}" ${S}/><ellipse cx="128" cy="150" rx="58" ry="16" fill="${b}"/>`,
    ];
    return svg(icons[i % icons.length]);
  },
  symbol(i) {
    const [a, b] = palette(i);
    const icons = [
      `<path d="M64 132 L112 180 L200 80" fill="none" stroke="${a}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>`,
      `<path d="M128 48 L148 104 H208 L160 140 L178 200 L128 162 L78 200 L96 140 L48 104 H108 Z" fill="${a}" ${S}/>`,
      `<path d="M48 128 H160" stroke="${a}" stroke-width="16" stroke-linecap="round"/><path d="M140 88 L208 128 L140 168" fill="${a}" ${S}/>`,
      `<path d="M128 48 V208 M48 128 H208" stroke="${a}" stroke-width="16" stroke-linecap="round"/>`,
      `<circle cx="128" cy="128" r="72" fill="none" stroke="${a}" stroke-width="16"/><circle cx="128" cy="128" r="10" fill="${b}"/>`,
      `<rect x="64" y="64" width="128" height="128" rx="18" fill="none" stroke="${a}" stroke-width="16"/>`,
      `<path d="M128 52 L176 176 H80 Z" fill="${a}" ${S}/>`,
      `<path d="M48 168 L128 56 L208 168" fill="none" stroke="${a}" stroke-width="16" stroke-linecap="round"/>`,
    ];
    return svg(icons[i % icons.length]);
  },
  animal(i) {
    const [a, b, ink] = palette(i);
    const icons = [
      `<circle cx="128" cy="140" r="64" fill="${a}" ${S}/><path d="M70 96 L96 48 L120 96" fill="${b}" ${S}/><path d="M186 96 L160 48 L136 96" fill="${b}" ${S}/><circle cx="106" cy="136" r="8" fill="${ink}"/><circle cx="150" cy="136" r="8" fill="${ink}"/>`,
      `<ellipse cx="128" cy="140" rx="80" ry="36" fill="${a}" ${S}/><circle cx="188" cy="120" r="22" fill="${a}" ${S}/><circle cx="196" cy="116" r="4" fill="${ink}"/>`,
      `<path d="M48 160 Q128 48 208 160 Q160 120 128 160 Q96 120 48 160 Z" fill="${a}" ${S}/>`,
      `<ellipse cx="128" cy="150" rx="70" ry="48" fill="${b}" ${S}/><ellipse cx="90" cy="100" rx="22" ry="36" fill="${a}" ${S}/><ellipse cx="166" cy="100" rx="22" ry="36" fill="${a}" ${S}/>`,
    ];
    return svg(icons[i % icons.length]);
  },
  edu(i) {
    const [a, b, ink] = palette(i);
    const icons = [
      `<path d="M48 120 L128 72 L208 120 L128 168 Z" fill="${a}" ${S}/><path d="M96 140 V184 H160" fill="none" stroke="${ink}" stroke-width="8"/>`,
      `<rect x="108" y="48" width="22" height="140" rx="6" fill="${b}" ${S}/><path d="M130 60 L196 96 L130 120 Z" fill="${a}" ${S}/>`,
      `<rect x="64" y="64" width="128" height="140" rx="8" fill="${b}" ${S}/><path d="M64 64 H192 V96 H64 Z" fill="${a}"/>`,
      badge("ABC", a, "#fff", i, 170),
    ];
    return svg(icons[i % icons.length]);
  },
  civic(i) {
    const [a, b] = palette(i % 2 === 0 ? 7 : 0);
    return svg(`
      <path d="M40 120 H216" stroke="${a}" stroke-width="22" stroke-linecap="round"/>
      <path d="M128 48 L156 112 H100 Z" fill="${b}" ${S}/>
      <circle cx="${70 + (i % 4) * 18}" cy="168" r="10" fill="${a}"/>
      <rect x="78" y="150" width="100" height="36" rx="8" fill="${b}" ${S}/>
    `);
  },
  cn(i) {
    const [a, b] = palette(i % 2 ? 7 : 4);
    const icons = [
      `<path d="M40 150 Q80 80 128 130 Q176 180 216 90" fill="none" stroke="${a}" stroke-width="16" stroke-linecap="round"/>`,
      `<path d="M128 48 Q196 128 128 208 Q60 128 128 48 Z" fill="${b}" ${S}/><circle cx="128" cy="128" r="16" fill="${a}"/>`,
      `<path d="M70 180 Q128 40 186 180" fill="none" stroke="${a}" stroke-width="12"/><path d="M96 180 Q128 90 160 180" fill="${b}" ${S}/>`,
      `<rect x="56" y="56" width="144" height="144" fill="none" stroke="${a}" stroke-width="10"/><path d="M56 104 H200 M56 152 H200 M104 56 V200 M152 56 V200" stroke="${b}" stroke-width="6"/>`,
    ];
    return svg(icons[i % icons.length]);
  },
  bubble(i) {
    const [a, b] = palette(i);
    const tail = i % 2 === 0
      ? `<path d="M78 168 L64 210 L118 176 Z" fill="${a}"/>`
      : `<path d="M168 168 L200 208 L150 174 Z" fill="${a}"/>`;
    return svg(`<rect x="40" y="56" width="176" height="120" rx="${i % 3 === 0 ? 60 : 28}" fill="${a}" ${S}/>${tail}<circle cx="96" cy="116" r="8" fill="${b}"/><circle cx="128" cy="116" r="8" fill="${b}"/><circle cx="160" cy="116" r="8" fill="${b}"/>`);
  },
  en(i) {
    const words = ["SALE", "WOW", "OK", "YES", "NEW", "HOT", "GO", "POP"];
    const [a] = palette(i);
    return svg(badge(words[i], a, "#fff", i, words[i].length > 3 ? 196 : 150));
  },
  gesture(i) {
    const [a, b] = palette(i);
    const hands = [
      `<rect x="108" y="48" width="40" height="120" rx="18" fill="${a}" ${S}/><rect x="70" y="100" width="34" height="78" rx="16" fill="${b}" ${S}/><rect x="152" y="100" width="34" height="78" rx="16" fill="${b}" ${S}/>`,
      `<path d="M128 56 C168 56 188 100 188 140 V180 H68 V130 C68 90 88 56 128 56 Z" fill="${a}" ${S}/>`,
      `<circle cx="128" cy="150" r="48" fill="${b}" ${S}/><rect x="108" y="48" width="40" height="90" rx="18" fill="${a}" ${S}/>`,
      `<path d="M80 160 Q128 60 176 160" fill="${a}" ${S}/><circle cx="128" cy="168" r="28" fill="${b}" ${S}/>`,
    ];
    return svg(hands[i % hands.length]);
  },
  birthday(i) {
    const [a, b, ink] = palette(i);
    const icons = [
      `<path d="M78 120 H178 L168 196 H88 Z" fill="${a}" ${S}/><rect x="78" y="104" width="100" height="22" fill="${b}"/><path d="M128 104 V64" stroke="${ink}" stroke-width="6"/><circle cx="128" cy="58" r="8" fill="${b}"/>`,
      `<ellipse cx="128" cy="168" rx="28" ry="10" fill="${a}"/><path d="M128 168 C128 168 96 120 128 70 C160 120 128 168 128 168 Z" fill="${b}" ${S}/>`,
      `<circle cx="100" cy="150" r="36" fill="${a}" ${S}/><circle cx="156" cy="120" r="28" fill="${b}" ${S}/><path d="M100 114 V70 M156 92 V60" stroke="${ink}" stroke-width="4"/>`,
      `<path d="M64 150 H192" stroke="${a}" stroke-width="8"/><circle cx="88" cy="120" r="22" fill="${b}" ${S}/><circle cx="128" cy="100" r="22" fill="${a}" ${S}/><circle cx="168" cy="120" r="22" fill="${b}" ${S}/>`,
    ];
    return svg(icons[i % icons.length]);
  },
  frame(i) {
    const [a, b] = palette(i);
    const r = 18 + (i % 4) * 10;
    return svg(`
      <rect x="40" y="40" width="176" height="176" rx="${r}" fill="none" stroke="${a}" stroke-width="14"/>
      <rect x="62" y="62" width="132" height="132" rx="${Math.max(8, r - 10)}" fill="none" stroke="${b}" stroke-width="6"/>
      <circle cx="40" cy="40" r="8" fill="${a}"/>
      <circle cx="216" cy="216" r="8" fill="${a}"/>
    `);
  },
  note(i) {
    const [a, b, ink] = palette(i);
    return svg(`
      <rect x="58" y="40" width="140" height="176" rx="12" fill="${b}" ${S}/>
      <path d="M158 40 V80 H198" fill="${a}"/>
      <path d="M82 108 H170 M82 136 H150 M82 164 H160" stroke="${ink}" stroke-width="6" stroke-linecap="round" opacity="0.55"/>
      <circle cx="${86 + (i % 3) * 10}" cy="72" r="8" fill="${a}"/>
    `);
  },
  alpha(i) {
    const chars = ["A", "B", "C", "1", "2", "3", "#", "@"];
    const [a, b] = palette(i);
    return svg(`<circle cx="128" cy="128" r="90" fill="${b}" ${S}/><text x="128" y="148" text-anchor="middle" font-size="96" fill="${a}" ${FONT}>${chars[i]}</text>`);
  },
  kids(i) {
    const [a, b] = palette(i);
    const icons = [
      `<rect x="64" y="64" width="56" height="56" rx="8" fill="${a}" ${S}/><rect x="136" y="64" width="56" height="56" rx="8" fill="${b}" ${S}/><rect x="100" y="136" width="56" height="56" rx="8" fill="${a}" ${S}/>`,
      `<path d="M128 48 L148 108 H208 L160 144 L176 204 L128 168 L80 204 L96 144 L48 108 H108 Z" fill="${a}" ${S}/>`,
      `<circle cx="128" cy="120" r="56" fill="${b}" ${S}/><rect x="116" y="168" width="24" height="40" fill="${a}"/>`,
      `<path d="M48 180 Q128 40 208 180" fill="none" stroke="${a}" stroke-width="16" stroke-linecap="round"/>`,
    ];
    return svg(icons[i % icons.length]);
  },
  sport(i) {
    const [a, b, ink] = palette(i);
    const icons = [
      `<circle cx="128" cy="128" r="72" fill="${b}" ${S}/><path d="M128 56 V200 M56 128 H200 M80 80 Q128 128 176 176 M176 80 Q128 128 80 176" fill="none" stroke="${a}" stroke-width="6"/>`,
      `<circle cx="128" cy="108" r="36" fill="${a}" ${S}/><path d="M88 168 H168 L156 204 H100 Z" fill="${b}" ${S}/>`,
      `<rect x="70" y="96" width="116" height="70" rx="10" fill="${a}" ${S}/><path d="M70 118 H186" stroke="${ink}" stroke-width="6"/>`,
      `<path d="M128 48 L156 120 H208 L166 156 L182 216 L128 180 L74 216 L90 156 L48 120 H100 Z" fill="${b}" ${S}/>`,
    ];
    return svg(icons[i % icons.length]);
  },
  cube(i) {
    const [a, b, ink] = palette(i);
    return svg(`
      <path d="M128 40 L208 84 V172 L128 216 L48 172 V84 Z" fill="${b}" ${S}/>
      <path d="M128 40 L208 84 L128 128 L48 84 Z" fill="${a}"/>
      <path d="M128 128 L208 84 V172 L128 216 Z" fill="${ink}" opacity="0.18"/>
      <path d="M128 128 V216" stroke="#fff" stroke-width="4" opacity="0.7"/>
    `);
  },
  city(i) {
    const [a, b, ink] = palette(i);
    const h1 = 90 + (i % 3) * 16;
    return svg(`
      <rect x="36" y="${180 - h1}" width="48" height="${h1}" fill="${a}" ${S}/>
      <rect x="96" y="70" width="58" height="130" fill="${b}" ${S}/>
      <rect x="164" y="${120 - (i % 4) * 8}" width="52" height="${80 + (i % 4) * 8}" fill="${a}" ${S}/>
      <path d="M28 200 H228" stroke="${ink}" stroke-width="8" stroke-linecap="round"/>
    `);
  },
  office(i) {
    const [a, b, ink] = palette(i);
    const icons = [
      `<rect x="64" y="88" width="128" height="88" rx="10" fill="${a}" ${S}/><path d="M96 88 V72 H160 V88" fill="none" stroke="${ink}" stroke-width="8"/>`,
      `<path d="M52 180 H204" stroke="${ink}" stroke-width="6"/><rect x="64" y="120" width="28" height="60" fill="${a}"/><rect x="104" y="80" width="28" height="100" fill="${b}"/><rect x="144" y="100" width="28" height="80" fill="${a}"/>`,
      `<circle cx="128" cy="100" r="36" fill="${b}" ${S}/><path d="M64 196 Q128 140 192 196" fill="${a}" ${S}/>`,
      `<rect x="60" y="60" width="136" height="136" rx="12" fill="${b}" ${S}/><path d="M88 148 L116 120 L140 144 L176 100" fill="none" stroke="${a}" stroke-width="8" stroke-linecap="round"/>`,
    ];
    return svg(icons[i % icons.length]);
  },
  health(i) {
    const [a, b] = palette(i % 2 ? 2 : 3);
    return svg(`
      <circle cx="128" cy="128" r="84" fill="${b}" ${S}/>
      <rect x="110" y="72" width="36" height="112" rx="10" fill="${a}"/>
      <rect x="72" y="110" width="112" height="36" rx="10" fill="${a}"/>
      <path d="M48 ${168 + (i % 3) * 4} H96 L110 150 L128 186 L150 132 L168 168 H210" fill="none" stroke="${a}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    `);
  },
  seal(i) {
    const words = ["已验", "原创", "通过", "存档", "确认", "样品", "完成", "签收"];
    const [a] = palette(i % 2 ? 0 : 7);
    return svg(`
      <circle cx="128" cy="128" r="90" fill="none" stroke="${a}" stroke-width="10"/>
      <circle cx="128" cy="128" r="74" fill="none" stroke="${a}" stroke-width="3"/>
      <text x="128" y="140" text-anchor="middle" font-size="40" fill="${a}" ${FONT}>${words[i]}</text>
    `);
  },
  globe(i) {
    const [a, b, ink] = palette(i);
    return svg(`
      <circle cx="128" cy="128" r="80" fill="${b}" ${S}/>
      <path d="M128 48 V208 M48 128 H208 M70 88 H186 M70 168 H186" fill="none" stroke="${a}" stroke-width="6"/>
      <ellipse cx="128" cy="128" rx="34" ry="80" fill="none" stroke="${ink}" stroke-width="6"/>
      <rect x="${150 + (i % 3) * 4}" y="150" width="36" height="28" rx="4" fill="${a}"/>
    `);
  },
  solar(i) {
    const words = ["立春", "雨水", "惊蛰", "春分", "清明", "谷雨", "立夏", "小满"];
    const [a, b] = palette(i % 2 ? 2 : 7);
    return svg(`
      <circle cx="128" cy="128" r="92" fill="${b}" ${S}/>
      <text x="128" y="140" text-anchor="middle" font-size="40" fill="${a}" ${FONT}>${words[i]}</text>
    `);
  },
  body(i) {
    const [a, b] = palette(i);
    const lean = (i % 5) * 6 - 12;
    return svg(`
      <circle cx="${128 + lean}" cy="68" r="26" fill="${b}" ${S}/>
      <path d="M${100 + lean} 108 Q${128 + lean} 96 ${156 + lean} 108 L${168 + lean} 188 H${88 + lean} Z" fill="${a}" ${S}/>
      <path d="M${108 + lean} 188 L${96 + lean} 228 M${148 + lean} 188 L${164 + lean} 228" stroke="${a}" stroke-width="12" stroke-linecap="round"/>
    `);
  },
};

const GROUPS = [
  ["recommend", "推荐素材", "spark"],
  ["latest", "最新素材", "newBadge"],
  ["emoji", "emoji表情", "emoji"],
  ["light", "光效", "glow"],
  ["shadow", "光影", "shadow"],
  ["heart", "爱心", "heart"],
  ["promo", "电商促销文字", "promo"],
  ["mood", "氛围装饰", "confetti"],
  ["travel", "旅游出行", "travel"],
  ["literary", "文艺风", "literary"],
  ["brush", "笔刷", "brush"],
  ["shop", "电商", "shop"],
  ["plant", "植物", "plant"],
  ["cover", "挡脸表情图", "cover"],
  ["food", "餐饮食物", "food"],
  ["symbol", "符号标记", "symbol"],
  ["animal", "动物", "animal"],
  ["edu", "教育元素", "edu"],
  ["civic", "党政元素", "civic"],
  ["cn", "中国风", "cn"],
  ["bubble", "会话气泡", "bubble"],
  ["en", "英文", "en"],
  ["gesture", "手势", "gesture"],
  ["birthday", "生日庆祝", "birthday"],
  ["frame", "边框", "frame"],
  ["xhs", "小红书风格", "note"],
  ["alphanum", "数字字母", "alpha"],
  ["kids", "学生儿童", "kids"],
  ["sport", "体育运动", "sport"],
  ["solid3d", "3D立体", "cube"],
  ["city", "城市建筑", "city"],
  ["office", "职场商务", "office"],
  ["health", "医疗保健", "health"],
  ["seal", "印章", "seal"],
  ["crossborder", "跨境电商", "globe"],
  ["solar", "二十四节气", "solar"],
  ["body", "体型", "body"],
];

const DRAW = [
  ["line", "直线", `<line x1="36" y1="200" x2="220" y2="56" stroke="#1d1d1f" stroke-width="12" stroke-linecap="round"/>`],
  ["arrow", "箭头", `<line x1="40" y1="196" x2="188" y2="68" stroke="#1d1d1f" stroke-width="12" stroke-linecap="round"/><path d="M156 52 H214 V110" fill="none" stroke="#1d1d1f" stroke-width="12" stroke-linejoin="round"/>`],
  ["rect", "矩形", `<rect x="48" y="64" width="160" height="128" fill="#1d1d1f"/>`],
  ["scribble", "涂鸦", `<path d="M40 150 C70 80 90 200 120 120 S180 40 220 110" fill="none" stroke="#1d1d1f" stroke-width="12" stroke-linecap="round"/>`],
  ["measure", "尺寸", `<path d="M48 128 H208" stroke="#1d1d1f" stroke-width="6"/><path d="M48 108 V148 M208 108 V148" stroke="#1d1d1f" stroke-width="6" stroke-linecap="round"/><text x="128" y="104" text-anchor="middle" font-size="28" fill="#1d1d1f" ${FONT}>尺寸</text>`],
  ["callout", "标注", `<rect x="48" y="56" width="150" height="88" rx="16" fill="none" stroke="#1d1d1f" stroke-width="6" stroke-dasharray="8 8"/><path d="M120 144 L96 196" stroke="#1d1d1f" stroke-width="6"/><circle cx="90" cy="204" r="8" fill="#1d1d1f"/>`],
  ["circle", "圆形", `<circle cx="128" cy="128" r="78" fill="#1d1d1f"/>`],
  ["triangle", "三角", `<path d="M128 48 L208 200 H48 Z" fill="#1d1d1f"/>`],
  ["star", "星形", `<path d="M128 40 L150 104 H218 L164 144 L184 208 L128 168 L72 208 L92 144 L38 104 H106 Z" fill="#1d1d1f"/>`],
  ["ellipse", "椭圆", `<ellipse cx="128" cy="128" rx="96" ry="60" fill="#1d1d1f"/>`],
  ["diamond", "菱形", `<path d="M128 36 L220 128 L128 220 L36 128 Z" fill="#1d1d1f"/>`],
  ["plus", "加号", `<path d="M108 40 H148 V108 H216 V148 H148 V216 H108 V148 H40 V108 H108 Z" fill="#1d1d1f"/>`],
];

const BACKGROUNDS = [
  ["cream", "米白", "#f6f1e7", "#efe4d2"],
  ["blush", "浅粉", "#ffe8ef", "#ffd0de"],
  ["sage", "豆沙绿", "#e5f4ec", "#cfe6d8"],
  ["sky", "天蓝", "#e7f1ff", "#d4e4fb"],
  ["ink", "墨色", "#2c2c2e", "#1d1d1f"],
  ["grid", "格纹", "#f7f4ee", "#e4ddd0"],
];

function write(rel, body) {
  const file = path.join(pub, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, body);
}

const groups = GROUPS.map(([id, label, motif]) => {
  const draw = MOTIFS[motif];
  const items = Array.from({ length: 8 }, (_, index) => {
    const itemId = `${id}-${index + 1}`;
    const src = `/image-editor/stickers/${id}/${index + 1}.svg`;
    write(`stickers/${id}/${index + 1}.svg`, draw(index));
    return { id: itemId, label: `${label} ${index + 1}`, src };
  });
  return { id, label, items };
});

const shapes = DRAW.map(([id, label, body]) => {
  const src = `/image-editor/draw/${id}.svg`;
  write(`draw/${id}.svg`, svg(body));
  return { id, label, src };
});

const backgrounds = BACKGROUNDS.map(([id, label, c1, c2], index) => {
  const src = `/image-editor/backgrounds/${id}.svg`;
  const grid = id === "grid"
    ? `<pattern id="g" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0 H0 V32" fill="none" stroke="${c2}" stroke-width="1"/></pattern><rect width="256" height="256" fill="url(#g)"/>`
    : "";
  write(
    `backgrounds/${id}.svg`,
    svg(`<defs><linearGradient id="bg${index}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="256" height="256" fill="url(#bg${index})"/>${grid}`),
  );
  return { id, label, src };
});

const catalog = `/* 由 scripts/generate-image-editor-stickers.mjs 生成，请改脚本后重跑。 */
export type ImageEditorCatalogAsset = {
  id: string;
  label: string;
  src: string;
};

export type ImageEditorStickerGroup = {
  id: string;
  label: string;
  items: ImageEditorCatalogAsset[];
};

export const IMAGE_EDITOR_STICKER_GROUPS: ImageEditorStickerGroup[] = ${JSON.stringify(groups, null, 2)};

export const IMAGE_EDITOR_DRAW_SHAPES: ImageEditorCatalogAsset[] = ${JSON.stringify(shapes, null, 2)};

export const IMAGE_EDITOR_BACKGROUNDS: ImageEditorCatalogAsset[] = ${JSON.stringify(backgrounds, null, 2)};

export const IMAGE_EDITOR_STICKER_PREVIEW_COUNT = 6;

const stickerById = new Map(
  IMAGE_EDITOR_STICKER_GROUPS.flatMap((group) => group.items.map((item) => [item.id, item] as const)),
);

export function imageEditorStickerById(id: string): ImageEditorCatalogAsset | undefined {
  return stickerById.get(id);
}
`;

writeFileSync(path.join(root, "lib/image-editor-sticker-catalog.ts"), catalog);
console.log(`groups ${groups.length}, stickers ${groups.reduce((n, g) => n + g.items.length, 0)}, shapes ${shapes.length}, backgrounds ${backgrounds.length}`);
