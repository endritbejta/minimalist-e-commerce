import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CART_BUMP_DURATION_MS,
  CART_BUMP_EASING,
  FLY_DURATION_MS,
  FLY_EASING,
  buildCartBumpKeyframes,
  buildFlightKeyframes,
  centerOf,
  getFlightOrigin,
  getFlightSize,
  getFlightStyle,
  pickFlightPath,
} from '../lib/flyToCart';
import { prefersReducedMotion } from '../lib/motion';
import { FlyToCartContext } from './FlyToCartContext';

/**
 * FlyingItem Component
 * One disc in flight. The animation runs through the Web Animations API rather
 * than React state, so the whole journey costs two renders — one to mount it,
 * one to clear it — instead of one per frame.
 *
 * @param {Object} props - Component props.
 * @param {Object} props.flight - The flight description (image, origin and target).
 * @param {Function} props.onLanded - Stable callback, given the flight id once the disc reaches the cart.
 */
function FlyingItem({ flight, onLanded }) {
  const elementRef = useRef(null);
  const imageRef = useRef(null);
  // The disc is a product, so there is no point flying it before there is a
  // product to see. Held back until the image is decoded, otherwise an
  // uncached one launches as a blank white circle and fills in mid-flight.
  const [isImageReady, setIsImageReady] = useState(false);

  // A cached image can finish before React attaches its load handler, in which
  // case onLoad never fires. Catch that case on mount.
  useEffect(() => {
    if (imageRef.current?.complete && imageRef.current.naturalWidth > 0) {
      setIsImageReady(true);
    }
  }, []);

  useEffect(() => {
    const element = elementRef.current;
    if (!element || !isImageReady) return undefined;

    const animation = element.animate(
      buildFlightKeyframes(flight.origin, flight.target, flight.path),
      { duration: FLY_DURATION_MS, easing: FLY_EASING, fill: 'forwards' }
    );

    let landed = false;
    animation.finished
      .then(() => {
        landed = true;
        onLanded(flight.id);
      })
      // `finished` rejects when the animation is cancelled on unmount.
      .catch(() => {});

    return () => {
      if (!landed) animation.cancel();
    };
  }, [flight, isImageReady, onLanded]);

  return (
    <div
      ref={elementRef}
      aria-hidden="true"
      className={`pointer-events-none z-flyer overflow-hidden rounded-full bg-white shadow-2xl ring-1 ring-black/10 ${
        isImageReady ? '' : 'invisible'
      }`}
      style={getFlightStyle(flight.origin, flight.size)}
    >
      <img
        ref={imageRef}
        src={flight.image}
        alt=""
        className="h-full w-full object-cover"
        onLoad={() => setIsImageReady(true)}
        // A broken image would otherwise hold the disc invisible for the whole
        // flight, and the add behind it. Land it now and let the cart update.
        onError={() => onLanded(flight.id)}
      />
    </div>
  );
}

/**
 * FlyToCartProvider Component
 * Sends a small circular image of a product arcing from the button that was
 * clicked to the cart in the header, and resolves once it lands so the caller
 * can add the item and open the drawer at the right moment.
 *
 * @param {Object} props - Component props.
 * @param {import('react').ReactNode} props.children - Subtree that can start flights.
 */
export const FlyToCartProvider = ({ children }) => {
  const [flights, setFlights] = useState([]);
  const cartTargetRef = useRef(null);
  const resolversRef = useRef(new Map());
  const fallbackTimersRef = useRef(new Map());
  const nextIdRef = useRef(0);

  const registerCartTarget = useCallback((element) => {
    cartTargetRef.current = element;
  }, []);

  const handleLanded = useCallback((id) => {
    const resolve = resolversRef.current.get(id);
    // Already landed — the animation and the safety net both reported in.
    if (!resolve) return;

    resolversRef.current.delete(id);
    window.clearTimeout(fallbackTimersRef.current.get(id));
    fallbackTimersRef.current.delete(id);

    cartTargetRef.current?.animate(buildCartBumpKeyframes(), {
      duration: CART_BUMP_DURATION_MS,
      easing: CART_BUMP_EASING,
    });

    setFlights((current) => current.filter((flight) => flight.id !== id));
    resolve();
  }, []);

  const flyToCart = useCallback(({ image, originRect, pointer }) => {
    const cartTarget = cartTargetRef.current;

    // No image, no destination, or the visitor asked for less motion: the
    // caller carries on immediately and the item is simply added.
    if (!image || !cartTarget || !originRect || prefersReducedMotion()) {
      return Promise.resolve();
    }

    const origin = getFlightOrigin(originRect, pointer);
    const target = centerOf(cartTarget.getBoundingClientRect());
    const id = (nextIdRef.current += 1);

    return new Promise((resolve) => {
      resolversRef.current.set(id, resolve);

      // The animation finishing is the normal signal. It does not arrive if the
      // tab is backgrounded mid-flight — and the caller is waiting on this
      // promise to actually add the item, so a lost signal would mean a lost
      // add. Land the flight regardless once its time is up.
      fallbackTimersRef.current.set(
        id,
        window.setTimeout(() => handleLanded(id), FLY_DURATION_MS + 250)
      );

      // Route and size are settled here, once, so neither a re-render nor a
      // window resize can change them mid-flight.
      setFlights((current) => [
        ...current,
        {
          id,
          image,
          origin,
          target,
          path: pickFlightPath(),
          size: getFlightSize(window.innerWidth),
        },
      ]);
    });
  }, [handleLanded]);

  // Never leave a caller awaiting a flight that can no longer finish.
  useEffect(() => {
    const resolvers = resolversRef.current;
    const timers = fallbackTimersRef.current;

    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
      resolvers.forEach((resolve) => resolve());
      resolvers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({ registerCartTarget, flyToCart }),
    [registerCartTarget, flyToCart]
  );

  return (
    <FlyToCartContext value={value}>
      {children}
      {flights.length > 0 &&
        createPortal(
          flights.map((flight) => (
            <FlyingItem key={flight.id} flight={flight} onLanded={handleLanded} />
          )),
          document.body
        )}
    </FlyToCartContext>
  );
};
