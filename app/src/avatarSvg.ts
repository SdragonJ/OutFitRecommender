// 캐릭터 + 옷 → SVG 문자열. 화면과 분리된 순수 함수. (FEATURE_SPEC D15)
import * as P from './avatarParts';
import type { CharacterId } from './character';
import type { Category } from './types';
import { Body, warp } from './warp';

export type Garments = Partial<Record<Category, string>>; // 슬롯 → 서버가 준 옷 SVG 조각

const widen = (k: number, inner: string) =>
  `<g transform="translate(${(300 * (1 - k)).toFixed(1)},0) scale(${k},1)">${inner}</g>`;
const lower = (inner: string) => `<g transform="translate(0,32)">${inner}</g>`;

// 체형: A = 여자(좁은 어깨·잘록한 허리), B = 남자(넓은 어깨·두꺼운 팔). 옷 좌표는 같고 폭만 다르다.
const BODIES: Record<CharacterId, Body> = {
  A: {
    torso: [
      [345, 1.12], [375, 1.18], [398, 1.29], [418, 1.33], [436, 1.22], [456, 1.0],
      [490, 0.9], [520, 0.98], [550, 1.16], [580, 1.34], [660, 1.2], [780, 1.06], [915, 1.08],
    ],
    arm: 1.12,
  },
  // 인형풍(C)은 착용 이미지가 AI 그림이고, 2D 로 보여 줄 때만 담백한 체형을 쓴다
  C: { torso: [[345, 1.2], [420, 1.14], [500, 1.06], [580, 1.14], [915, 1.08]], arm: 1.14 },
  D: { torso: [[345, 1.4], [500, 1.28], [915, 1.26]], arm: 1.32 },
  B: {
    torso: [[345, 1.62], [410, 1.56], [500, 1.34], [560, 1.3], [915, 1.34]],
    arm: 1.52,
  },
};
// 여자 캐릭터 상의의 입체 음영 (아우터를 입으면 가려지므로 뺀다)
// 몸통 폭을 따라 옆으로 길게 지는 완만한 옷 주름선 (좌우 한 줄씩)
const BUST_HALF =
  '<path d="M238 415 C244 440 276 446 295 431 C276 437 250 434 238 415 Z" fill="#3a2430" opacity="0.08"/>' +
  '<path d="M238 415 C244 440 276 446 295 431" fill="none" stroke="#3a2430" stroke-width="2" stroke-linecap="round" opacity="0.24"/>';
/** 몸의 선이 드러나는 옷인지: 얇은 티셔츠나 니트만. 셔츠·맨투맨·후드·두꺼운 옷은 아니다. */
export function showsFigure(subType?: string | null, warmth?: number | null): boolean {
  const name = subType ?? '';
  const level = warmth ?? 2;
  if (name.includes('후드') || name.includes('맨투맨')) return false;
  return (name.includes('티') && level <= 2) || (name.includes('니트') && level <= 3);
}

const BUST = `${BUST_HALF}<g transform="translate(600,0) scale(-1,1)">${BUST_HALF}</g>`;

// 옷에 가려지는 팔다리는 그리지 않는다(옷 가장자리로 살이 비치지 않게).
const SAME: Body = { torso: [[0, 1]], arm: 1 };

/** 옷이 내려오는 가장 아래 높이. minDx 보다 바깥(소매 쪽)만 볼 수 있다. */
function bottomOf(svg: string, minDx = 0): number {
  let max = 0;
  for (const m of warp(svg, SAME).matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) {
    if (Math.abs(Number(m[1]) - 300) >= minDx) max = Math.max(max, Number(m[2]));
  }
  return max;
}

/** y 아래쪽만 보이게 자른다. */
function below(id: string, y: number, inner: string): string {
  return `<clipPath id="${id}"><rect x="0" y="${y}" width="600" height="${1000 - y}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`;
}

/** @param fitted 상의가 몸의 선이 드러나는 옷인지. 상의가 없으면(기본 티) 항상 드러난다. */
export function avatarSvg(character: CharacterId, garments: Garments = {}, fitted = false): string {
  const female = character === 'A' || character === 'C';
  const body = BODIES[character];
  const fit = (svg: string) => warp(svg, body);
  const bottom = garments.BOTTOM ?? P.DEFAULT_BOTTOM;
  const top = garments.TOP ?? P.DEFAULT_TOP;
  const legFrom = Math.max(540, Math.round(bottomOf(bottom)) - 14);
  const sleeve = Math.round(bottomOf(top + (garments.OUTER ?? ''), 90));
  const armFrom = Math.max(0, sleeve - 9);
  // 상의의 목·앞섶이 비지 않게 몸통 가운데에만 흰 속옷을 깐다
  const inner = garments.TOP ? '<path d="M272 322 Q300 344 328 322 L338 336 L338 540 L262 540 L262 336 Z" fill="#f4f4f7"/>' : '';
  // 아래 층부터: 뒷머리 → (다리·하의·신발·팔·손) → 목 → (상의·아우터) → 얼굴
  const layers = [
    '<ellipse cx="300" cy="958" rx="118" ry="11" fill="#000" opacity="0.09"/>',
    lower(widen(1.18, female ? P.BACK_HAIR_A : P.BACK_HAIR_B)),
    below(`leg${character}${legFrom}`, legFrom, fit(P.LEGS)),
    fit(bottom + (garments.SHOES ?? P.DEFAULT_SHOES)),
    below(`arm${character}${armFrom}`, armFrom, fit(P.ARMS)),
    fit(P.HANDS),
    lower(widen(female ? 1.22 : 1.75, P.NECK)),
    fit(inner + top),
    character === 'A' && !garments.OUTER && (fitted || !garments.TOP) ? BUST : '',
    fit(garments.OUTER ?? ''),
    lower(widen(female ? 1.14 : 1.18, female ? P.HEAD_A : P.HEAD_B)),
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 1000">${layers.join('')}</svg>`;
}
