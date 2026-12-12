import { useEffect, useRef } from 'react';

export default (callback = () => {}, deps) => {
  const didMount = useRef(false);

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }

    const cleanup = callback();
    // Only a function is a valid cleanup; React 18+ calls any other non-undefined value (e.g. an async callback's Promise).
    return typeof cleanup === 'function' ? cleanup : undefined;
  // eslint-disable-next-line
  }, deps);
};
