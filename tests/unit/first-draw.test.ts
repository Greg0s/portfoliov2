import { describe, expect, it } from 'vitest';
import { drawFirst, takeFirstPictures, takeFirstWallpaper } from '../../src/scene/office/first-draw';

describe('the office’s first draw, made ahead on phones', () => {
  it('draws one picture per frame and one wallpaper, each taken once', () => {
    expect(takeFirstPictures()).toBeNull();
    let seed = 0.37;
    const random = (): number => (seed = (seed * 9301 + 0.49297) % 1);
    const drawn = drawFirst({ desk: ['a', 'b', 'c'], poster: ['d', 'e'], empty: [] }, 4, random);
    expect([...drawn.pictures.keys()].sort()).toEqual(['desk', 'poster']);
    expect(drawn.pictures.get('desk')).toBeGreaterThanOrEqual(0);
    expect(drawn.pictures.get('desk')).toBeLessThan(3);
    expect(drawn.pictures.get('poster')).toBeLessThan(2);
    expect(drawn.wallpaper).toBeGreaterThanOrEqual(0);
    expect(drawn.wallpaper).toBeLessThan(4);
    expect(takeFirstPictures()).toBe(drawn.pictures);
    expect(takeFirstPictures()).toBeNull();
    expect(takeFirstWallpaper()).toBe(drawn.wallpaper);
    expect(takeFirstWallpaper()).toBeNull();
  });
});
