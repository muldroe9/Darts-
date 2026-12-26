import { useEffect, useRef, useState } from 'react';

/** True from the first time the element is on the screen, so its picture can fill up while somebody looks. */
export function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (seen || !ref.current) return;
    const io = new IntersectionObserver((all) => all.some((e) => e.isIntersecting) && setSeen(true), { threshold: 0.25 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen]);
  return { ref, className: seen ? ' seen' : ' unseen' };
}
