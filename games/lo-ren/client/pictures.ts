/** The SVG pictures the canvas draws, turned into sprites once. */
import { BEAST_IDS, beast } from './beasts.js';
import { arm, body, type Folk } from './folk.js';
import { WARE_IDS, ware } from './wares.js';

const FOLK: readonly Folk[] = ['ti', 'man', 'sau', 'lam', 'trang', 'tham', 'tho'];
/** Pixels a unit of a picture is kept at. */
const SHARP = 3;

export const dataUrl = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

export class Pictures {
  private readonly all = new Map<string, HTMLCanvasElement>();

  get(id: string): HTMLCanvasElement | undefined {
    return this.all.get(id);
  }

  async load(): Promise<void> {
    const list: [string, string][] = [
      ...FOLK.flatMap((id): [string, string][] => [
        [`folk:${id}`, body(id)],
        [`arm:${id}`, arm(id)],
      ]),
      ...BEAST_IDS.map((id): [string, string] => [`beast:${id}`, beast(id)]),
      ...WARE_IDS.map((id): [string, string] => [`ware:${id}`, ware(id)]),
    ];
    await Promise.all(
      list.map(async ([id, svg]) => {
        const image = new Image();
        image.src = dataUrl(svg);
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth * SHARP;
        canvas.height = image.naturalHeight * SHARP;
        canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
        this.all.set(id, canvas);
      }),
    );
  }
}
