import { useEffect, useRef } from 'react';

/**
 * The back button of Android and the browser, and the swipe on an iPhone: one step back inside the app instead
 * of out of it. The history of the browser holds as many entries as the screen is deep, plus one per open
 * dialog. Everything goes through `sync`, which brings the history in step after the app itself moved.
 */
type Layer = { close?: () => void };

const layers: Layer[] = [];
let page = { depth: 0, back: () => {} };
/** How deep the browser's history is now. */
let at = 0;
let timer: number | undefined;

const depthOf = (state: unknown) => Number((state as { depth?: number } | null)?.depth) || 0;

function sync() {
  window.clearTimeout(timer);
  // After the current step, so a dialog closing and a screen opening together count once.
  timer = window.setTimeout(() => {
    const move = page.depth + layers.length - at;
    if (move < 0) {
      at += move;
      window.history.go(move);
    }
    for (let i = 0; i < move; i++) window.history.pushState({ depth: ++at }, '');
  }, 0);
}

function onPop(e: PopStateEvent) {
  const to = depthOf(e.state);
  // Where the app went by itself.
  if (to === at) return;
  const back = to < at;
  at = to;
  if (back) {
    const top = layers[layers.length - 1];
    if (top) top.close?.();
    else if (page.depth > 0) page.back();
  }
  sync();
}

/** The screen shown: how many steps it is from Start, and what one step back does. */
export function useBack(depth: number, back: () => void) {
  page.back = back;
  useEffect(() => {
    at = depthOf(window.history.state);
    window.history.scrollRestoration = 'manual';
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => {
    page = { depth, back };
    sync();
  });
}

/** An open dialog: back closes it. */
export function useBackCloses(close?: () => void) {
  const layer = useRef<Layer>({});
  layer.current.close = close;
  useEffect(() => {
    const l = layer.current;
    layers.push(l);
    sync();
    return () => {
      layers.splice(layers.indexOf(l), 1);
      sync();
    };
  }, []);
}
