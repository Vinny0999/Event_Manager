import { drawArtwork } from './artwork';

const KINDS = ['music', 'technology', 'arts', 'food', 'sports', 'wellness', 'business', 'education', 'category'];

it('draws the same picture for the same event, so the server and the browser agree', () => {
  for (const kind of KINDS) expect(drawArtwork(kind, 'Night Run')).toEqual(drawArtwork(kind, 'Night Run'));
  expect(drawArtwork('music', 'Night Run')).not.toEqual(drawArtwork('music', 'Winter Jazz'));
});

it('only produces valid shapes, whatever the title', () => {
  for (const kind of KINDS) {
    for (const title of ['', 'a', '🎈', 'x'.repeat(100)]) {
      for (const wide of [true, false]) {
        const { shapes } = drawArtwork(kind, title, wide);
        expect(shapes.length).toBeGreaterThan(0);
        for (const { d } of shapes) expect(d).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
  }
});

it('uses the color of a category it does not know', () => {
  expect(drawArtwork('category', 'Film', false, '#ff0000').shapes[0].fill).toBe('#ff0000');
});
