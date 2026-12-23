// 몸과 옷 SVG 를 높이(y)별 폭 비율로 변형한다. 옷은 한 벌만 그려 두고 체형마다 다르게 입히기 위한 것.

/** [y, 비율] 목록. 사이 값은 직선으로 잇는다. */
export type Profile = [number, number][];

export interface Body {
  torso: Profile;
  /** 팔의 폭 비율. 허리선이 팔까지 휘지 않게 몸통과 따로 둔다. */
  arm: number;
}

function lerp(p: Profile, y: number): number {
  if (y <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) {
    const [y1, k1] = p[i];
    if (y <= y1) {
      const [y0, k0] = p[i - 1];
      return k0 + ((k1 - k0) * (y - y0)) / (y1 - y0);
    }
  }
  return p[p.length - 1][1];
}

function scaleAt(body: Body, x: number, y: number): number {
  const torso = lerp(body.torso, y);
  if (y > 720 || (y > 610 && Math.abs(x - 300) < 90)) return torso; // 다리·신발 (손끝은 팔로 본다)
  const armness = Math.min(1, Math.max(0, (Math.abs(x - 300) - 66) / 24));
  return torso + (body.arm - torso) * armness;
}

const fx = (body: Body, x: number, y: number) => (300 + (x - 300) * scaleAt(body, x, y)).toFixed(1);
const point = (body: Body, x: number, y: number) => `${fx(body, x, y)} ${y.toFixed(1)}`;

const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
const STEPS = 10;

/** 경로를 잘게 나눈 직선으로 바꾸면서 점마다 폭을 조절한다. */
function warpPath(body: Body, d: string): string {
  const tokens = d.match(/[a-zA-Z]|[+-]?(?:\d*\.\d+|\d+\.?)(?:e[+-]?\d+)?/g) ?? [];
  let out = '';
  let cmd = '';
  let i = 0;
  let x = 0, y = 0, startX = 0, startY = 0;
  let cx = 0, cy = 0, prev = ''; // 직전 곡선의 조절점 (S·T 용)

  const curve = (pts: number[]) => {
    // pts: 시작점 뒤의 조절점들과 끝점
    const all = [x, y, ...pts];
    for (let s = 1; s <= STEPS; s++) {
      const t = s / STEPS;
      let level = all.slice();
      while (level.length > 2) {
        const next: number[] = [];
        for (let j = 0; j + 3 < level.length; j += 2) {
          next.push(level[j] + (level[j + 2] - level[j]) * t, level[j + 1] + (level[j + 3] - level[j + 1]) * t);
        }
        level = next;
      }
      out += `L${point(body, level[0], level[1])}`;
    }
  };

  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
    const up = cmd.toUpperCase();
    const n = ARGS[up];
    if (n === undefined) return d;
    if (up === 'Z') {
      // 닫는 변도 잘게 나눠야 허리선이 생긴다
      curve([startX, startY]);
      out += 'Z';
      x = startX;
      y = startY;
      prev = up;
      cmd = '';
      continue;
    }
    const a = tokens.slice(i, i + n).map(Number);
    if (a.length < n || a.some(Number.isNaN)) return d;
    i += n;
    const rel = cmd !== up;
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    if (up === 'M') {
      x = a[0] + ox;
      y = a[1] + oy;
      startX = x;
      startY = y;
      out += `M${point(body, x, y)}`;
      cmd = rel ? 'l' : 'L';
    } else if (up === 'L' || up === 'H' || up === 'V') {
      const nx = up === 'V' ? x : a[0] + ox;
      const ny = up === 'H' ? y : up === 'V' ? a[0] + oy : a[1] + oy;
      curve([nx, ny]);
      x = nx;
      y = ny;
    } else if (up === 'A') {
      const nx = a[5] + ox;
      const ny = a[6] + oy;
      const k = scaleAt(body, nx, ny);
      out += `A${(a[0] * k).toFixed(1)} ${a[1]} ${a[2]} ${a[3]} ${a[4]} ${point(body, nx, ny)}`;
      x = nx;
      y = ny;
    } else {
      const p = a.map((v, j) => v + (j % 2 === 0 ? ox : oy));
      const smooth = up === 'S' || up === 'T';
      const chained = up === 'S' ? prev === 'C' || prev === 'S' : prev === 'Q' || prev === 'T';
      if (smooth) p.unshift(chained ? 2 * x - cx : x, chained ? 2 * y - cy : y);
      curve(p);
      cx = p[p.length - 4];
      cy = p[p.length - 3];
      x = p[p.length - 2];
      y = p[p.length - 1];
    }
    prev = up;
  }
  return out;
}

export function warp(svg: string, body: Body): string {
  return svg.replace(/<(path|circle|ellipse|rect)\b[^>]*>/g, (tag, name: string) => {
    const num = (attr: string) => Number(tag.match(new RegExp(`\\s${attr}="([^"]*)"`))?.[1] ?? 0);
    const set = (t: string, attr: string, v: string) => t.replace(new RegExp(`(\\s${attr}=")[^"]*"`), `$1${v}"`);
    if (name === 'path') return tag.replace(/(\sd=")([^"]*)"/, (_, head: string, d: string) => `${head}${warpPath(body, d)}"`);
    if (name === 'rect') {
      const k = scaleAt(body, num('x') + num('width') / 2, num('y'));
      return set(set(tag, 'x', (300 + (num('x') - 300) * k).toFixed(1)), 'width', (num('width') * k).toFixed(1));
    }
    return set(tag, 'cx', fx(body, num('cx'), num('cy')));
  });
}
