// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { Avatar } from '@/components/ui/avatar';
import { isBrokenImage } from '@/components/ui/avatar-image';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const SRC = '/api/users/u1/avatar?v=1';
let root: Root | undefined;

/** The page as the server sends it, before any JavaScript runs. */
function serverPage() {
  const element = createElement(Avatar, { name: 'Laila Hassan', src: SRC });
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  document.body.replaceChildren(container);
  return { container, element };
}

/** What the browser already knows about the image when React hydrates. */
function imageState(container: HTMLElement, state: { complete: boolean; naturalWidth: number }) {
  const image = container.querySelector('img')!;
  Object.defineProperty(image, 'complete', { value: state.complete, configurable: true });
  Object.defineProperty(image, 'naturalWidth', { value: state.naturalWidth, configurable: true });
  return image;
}

async function hydrate(container: HTMLElement, element: ReturnType<typeof createElement>) {
  await act(async () => {
    root = hydrateRoot(container, element);
  });
}

afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
});

describe('Avatar', () => {
  it('shows initials when the image failed before React hydrated', async () => {
    const { container, element } = serverPage();
    expect(container.querySelector('img')).not.toBeNull();
    imageState(container, { complete: true, naturalWidth: 0 });

    await hydrate(container, element);

    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('LH');
    expect(container.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe(
      'Laila Hassan',
    );
  });

  it('shows initials when the image fails after hydration', async () => {
    const { container, element } = serverPage();
    const image = imageState(container, { complete: false, naturalWidth: 0 });

    await hydrate(container, element);
    expect(container.querySelector('img')).toBe(image);

    await act(async () => {
      image.dispatchEvent(new Event('error'));
    });

    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('LH');
  });

  it('keeps an image that loaded', async () => {
    const { container, element } = serverPage();
    imageState(container, { complete: true, naturalWidth: 96 });

    await hydrate(container, element);

    expect(container.querySelector('img')?.getAttribute('src')).toBe(SRC);
  });
});

describe('isBrokenImage', () => {
  it.each([
    [{ complete: true, naturalWidth: 0 }, true],
    [{ complete: true, naturalWidth: 64 }, false],
    [{ complete: false, naturalWidth: 0 }, false],
  ])('%o is broken: %s', (image, broken) => {
    expect(isBrokenImage(image)).toBe(broken);
  });
});
