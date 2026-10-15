import { builtinEnvironments, type Environment } from 'vitest/environments';

/**
 * jsdom sustituye `AbortController`/`AbortSignal` por implementaciones propias, pero el `fetch`/`Request`
 * de Node (undici, usado también por MSW y React Router) exige las nativas ("Expected signal to be an
 * instance of AbortSignal"). En un navegador real `fetch` y `AbortController` son coherentes; este
 * entorno solo restaura esa coherencia en las pruebas. Es el único cambio sobre jsdom.
 */
const environment: Environment = {
  name: 'jsdom-native-abort',
  transformMode: 'web',
  async setup(global, options) {
    const NativeAbortController = global.AbortController;
    const NativeAbortSignal = global.AbortSignal;

    const jsdom = await builtinEnvironments.jsdom.setup(global, options);

    Object.defineProperty(global, 'AbortController', {
      value: NativeAbortController,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(global, 'AbortSignal', {
      value: NativeAbortSignal,
      configurable: true,
      writable: true,
    });
    return jsdom;
  },
};

export default environment;
