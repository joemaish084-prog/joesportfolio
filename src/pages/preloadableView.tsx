import { lazy, useState, type ComponentType } from "react";

/**
 * A lazy view that renders at once, with no Suspense fallback, after `preload()`
 * has resolved. React.lazy alone still suspends on its first render even when
 * the chunk is already downloaded.
 */
export function preloadableView<P extends object = Record<string, never>>(load: () => Promise<{ default: ComponentType<P> }>) {
  let ready: ComponentType<P> | undefined;
  let pending: ReturnType<typeof load> | undefined;
  const preload = () => pending ??= load().then((module) => {
    ready = module.default;
    return module;
  });
  const LazyView = lazy(preload);
  function View(props: P) {
    // Chosen once per mount: swapping component types later would remount the page.
    const [Component] = useState<ComponentType<P>>(() => ready ?? (LazyView as unknown as ComponentType<P>));
    return <Component {...props} />;
  }
  return { preload, View };
}
