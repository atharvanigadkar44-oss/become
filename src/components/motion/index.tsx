import React, {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useMotionPreference } from '../../hooks/useMotionPreference';
import { useAppStore } from '../../store/useAppStore';
import { WebGLErrorBoundary, supportsWebGL2 } from './WebGLErrorBoundary';

// Direct imports for lightweight text/UI motion components
import SplitTextRaw from '../../reactbits/SplitText/SplitText';
import BlurTextRaw from '../../reactbits/BlurText/BlurText';
import ShinyTextRaw from '../../reactbits/ShinyText/ShinyText';
import GradientTextRaw from '../../reactbits/GradientText/GradientText';
import CountUpRaw from '../../reactbits/CountUp/CountUp';
import RotatingTextRaw from '../../reactbits/RotatingText/RotatingText';
import AnimatedContentRaw from '../../reactbits/AnimatedContent/AnimatedContent';
import FadeContentRaw from '../../reactbits/FadeContent/FadeContent';
import GlareHoverRaw from '../../reactbits/GlareHover/GlareHover';
import StarBorderRaw from '../../reactbits/StarBorder/StarBorder';
import MagnetRaw from '../../reactbits/Magnet/Magnet';
import ClickSparkRaw from '../../reactbits/ClickSpark/ClickSpark';
import PixelTransitionRaw from '../../reactbits/PixelTransition/PixelTransition';

// Lazy-loaded heavy canvas / WebGL / layout components
const AuroraLazy = lazy(() => import('../../reactbits/Aurora/Aurora'));
const SilkLazy = lazy(() => import('../../reactbits/Silk/Silk'));
const ParticlesLazy = lazy(() => import('../../reactbits/Particles/Particles'));
const DotGridLazy = lazy(() => import('../../reactbits/DotGrid/DotGrid'));

gsap.registerPlugin(ScrollTrigger);

export function useAppMotion() {
  const override = useAppStore((s) => s.settings.motionOverride);
  return useMotionPreference(override);
}

export function useScrollTriggerRefresh(deps: unknown[]) {
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      try {
        ScrollTrigger.refresh();
      } catch {
        // ignore
      }
    });
    return () => window.cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export function AppSplitText({
  text,
  tag = 'h1',
  className = '',
  effect = 'rise',
  delay = 45,
}: {
  text: string;
  tag?: 'h1' | 'h2' | 'h3' | 'p';
  className?: string;
  effect?: 'rise' | 'blur';
  delay?: number;
}) {
  const { level } = useAppMotion();
  const fromObj = useMemo(() => ({ opacity: 0, y: 18 }), []);
  const toObj = useMemo(() => ({ opacity: 1, y: 0 }), []);

  if (level !== 'full') {
    const Tag = tag;
    return <Tag className={className}>{text}</Tag>;
  }

  return (
    <SplitTextRaw
      text={text}
      tag={tag}
      className={className}
      splitType="chars"
      effect={effect}
      trigger="load"
      delay={delay}
      duration={0.9}
      textAlign="left"
      from={fromObj}
      to={toObj}
    />
  );
}

export function AppBlurText({
  text,
  className = '',
  as = 'h1',
}: {
  text: string;
  className?: string;
  as?: 'h1' | 'h2' | 'p' | 'span';
}) {
  const { level } = useAppMotion();
  const Tag = as;

  if (level !== 'full') {
    return <Tag className={className}>{text}</Tag>;
  }

  return (
    <Tag className={className}>
      <BlurTextRaw
        text={text}
        animateBy="words"
        direction="top"
        trigger="load"
        delay={60}
        stepDuration={0.28}
        distance={18}
        blur={6}
      />
    </Tag>
  );
}

export function AppShinyText({
  text,
  className = '',
  isDark,
}: {
  text: string;
  className?: string;
  isDark?: boolean;
}) {
  const { level } = useAppMotion();

  if (level !== 'full') {
    return <span className={className}>{text}</span>;
  }

  return (
    <ShinyTextRaw
      text={text}
      color={isDark ? '#A9C4A9' : '#596B54'}
      shineColor={isDark ? '#F0F3ED' : '#879B83'}
      speed={3.6}
      delay={3.5}
      shineWidth={35}
      className={className}
    />
  );
}

export function AppGradientText({
  children,
  className = '',
  isDark,
}: {
  children: ReactNode;
  className?: string;
  isDark?: boolean;
}) {
  const { level } = useAppMotion();
  const colors = useMemo(
    () =>
      isDark
        ? ['#A9C4A9', '#91AD91', '#D6E4D2', '#A9C4A9']
        : ['#596B54', '#879B83', '#596B54', '#3D4D39'],
    [isDark]
  );

  if (level === 'off') {
    return (
      <span className={className} style={{ color: 'var(--accent-deep)' }}>
        {children}
      </span>
    );
  }

  return (
    <GradientTextRaw
      colors={colors}
      animationSpeed={10}
      glow={0}
      className={className}
    >
      {children}
    </GradientTextRaw>
  );
}

export function AppCountUp({
  value,
  suffix = '',
  className = '',
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const { level } = useAppMotion();
  const prevRef = useRef<number>(value);
  const [fromVal, setFromVal] = useState<number>(value);

  useEffect(() => {
    setFromVal(prevRef.current);
    prevRef.current = value;
  }, [value]);

  if (level !== 'full') {
    return (
      <span className={`tabular-nums ${className}`}>
        {value}
        {suffix}
      </span>
    );
  }

  return (
    <CountUpRaw
      key={`${fromVal}->${value}`}
      from={fromVal}
      to={value}
      duration={0.9}
      suffix={suffix}
      trigger="load"
      className={`tabular-nums ${className}`}
    />
  );
}

export function AppRotatingText({
  texts,
  className = '',
  stopAfterCycles = false,
}: {
  texts: string[];
  className?: string;
  stopAfterCycles?: boolean;
}) {
  const { level, isTouch } = useAppMotion();
  const [cycles, setCycles] = useState(0);

  if (level !== 'full' || (stopAfterCycles && cycles >= texts.length)) {
    return <span className={className}>{texts[0]}</span>;
  }

  return (
    <RotatingTextRaw
      texts={texts}
      effect="slide"
      direction="up"
      highlight={false}
      animatePresenceMode="popLayout"
      rotationInterval={3200}
      pauseOnHover={!isTouch}
      splitBy="words"
      onNext={() => {
        if (stopAfterCycles) {
          setCycles((c) => c + 1);
        }
      }}
      mainClassName={className}
    />
  );
}

export function AppAnimatedContent({
  children,
  className = '',
  stagger = 0.06,
  distance = 28,
}: {
  children: ReactNode;
  className?: string;
  stagger?: number;
  distance?: number;
}) {
  const { level, isTouch } = useAppMotion();
  if (level !== 'full') {
    return <div className={className}>{children}</div>;
  }

  return (
    <AnimatedContentRaw
      container="#snap-main-container"
      distance={isTouch ? Math.min(20, distance) : distance}
      duration={0.65}
      ease="power3.out"
      stagger={stagger}
      trigger="mount"
      once={true}
      className={className}
    >
      {children}
    </AnimatedContentRaw>
  );
}

export function AppFadeContent({
  children,
  className = '',
  effect = 'fade',
  duration = 0.5,
}: {
  children: ReactNode;
  className?: string;
  effect?: 'fade' | 'focus' | 'mist';
  duration?: number;
}) {
  const { level } = useAppMotion();
  if (level !== 'full') {
    return <div className={className}>{children}</div>;
  }

  return (
    <FadeContentRaw
      container="#snap-main-container"
      effect={effect}
      duration={duration}
      trigger="mount"
      once={true}
      className={className}
    >
      {children}
    </FadeContentRaw>
  );
}

export function AppGlareCard({
  children,
  className = '',
  isDark,
  borderless = false,
}: {
  children: ReactNode;
  className?: string;
  isDark?: boolean;
  borderless?: boolean;
}) {
  const { level, isTouch } = useAppMotion();

  if (level !== 'full') {
    return (
      <div className={borderless ? className : `becoming-card ${className}`}>
        {children}
      </div>
    );
  }

  return (
    <GlareHoverRaw
      width="100%"
      height="100%"
      background={borderless ? 'transparent' : 'var(--card)'}
      borderRadius="16px"
      borderColor={borderless ? 'transparent' : 'var(--border)'}
      glareColor={isDark ? '#A9C4A9' : '#FFFFFF'}
      glareOpacity={isDark ? 0.14 : 0.22}
      mode={isTouch ? 'click' : 'hover'}
      transitionDuration={isTouch ? 350 : 600}
      className={`${borderless ? '' : 'shadow-[var(--shadow-card)] '}${className}`}
    >
      {children}
    </GlareHoverRaw>
  );
}

export function AppStarBorder({
  children,
  className = '',
  isDark,
}: {
  children: ReactNode;
  className?: string;
  isDark?: boolean;
}) {
  const { level } = useAppMotion();
  if (level !== 'full') {
    return <div className={`becoming-card ${className}`}>{children}</div>;
  }

  return (
    <StarBorderRaw
      as="div"
      theme={isDark ? 'dark' : 'light'}
      color={isDark ? '#A9C4A9' : '#596B54'}
      trailColor={isDark ? '#91AD91' : '#879B83'}
      duration={7}
      glow={0.25}
      sparkle={false}
      hover="lap"
      clickPulse={true}
      radius={16}
      backgroundColor="var(--card)"
      textColor="var(--text)"
      borderColor="var(--border)"
      className={`becoming-star-card w-full ${className}`}
    >
      {children}
    </StarBorderRaw>
  );
}

export function AppMagnet({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const { level, isTouch } = useAppMotion();
  if (level !== 'full' || isTouch) {
    return <div className={className}>{children}</div>;
  }
  return (
    <MagnetRaw
      disabled={false}
      magnetStrength={3.5}
      maxOffset={10}
      padding={70}
      wrapperClassName={className}
    >
      {children}
    </MagnetRaw>
  );
}

export function AppAuroraBackdrop({
  isDark,
  paused = false,
}: {
  isDark: boolean;
  paused?: boolean;
}) {
  const { level, isTouch, isDocumentHidden } = useAppMotion();
  const [hasGl, setHasGl] = useState(false);

  useEffect(() => {
    setHasGl(supportsWebGL2());
  }, []);

  const colorStops = useMemo(
    () =>
      isDark
        ? ['#0F3D2E', '#2F6F62', '#5E9C8F']
        : ['#DCE5D7', '#B3C1AF', '#EFEDE4'],
    [isDark]
  );

  const staticFallback = (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-56 opacity-70"
      style={{
        background: isDark
          ? 'radial-gradient(ellipse 85% 65% at 50% 0%, rgba(47, 111, 98, 0.28), transparent 75%)'
          : 'radial-gradient(ellipse 85% 65% at 50% 0%, rgba(179, 193, 175, 0.45), transparent 75%)',
      }}
    />
  );

  if (level !== 'full' || !hasGl) {
    return staticFallback;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-56 overflow-hidden"
      style={{
        maskImage: 'linear-gradient(to bottom, black 55%, transparent 100%)',
        WebkitMaskImage:
          'linear-gradient(to bottom, black 55%, transparent 100%)',
      }}
    >
      <WebGLErrorBoundary fallback={staticFallback}>
        <Suspense fallback={staticFallback}>
          <AuroraLazy
            colorStops={colorStops}
            height={0.42}
            amplitude={0.75}
            speed={0.45}
            glow={0.35}
            mouseInteraction={!isTouch}
            lightMode={!isDark}
            paused={paused || isDocumentHidden}
            dpr={isTouch ? 1 : 1.5}
            opacity={isDark ? 0.55 : 0.65}
            className="h-full w-full"
          />
        </Suspense>
      </WebGLErrorBoundary>
    </div>
  );
}

export function AppSilkBackdrop({ isDark }: { isDark: boolean }) {
  const { level, isTouch, isDocumentHidden } = useAppMotion();
  const [hasGl, setHasGl] = useState(false);

  useEffect(() => {
    setHasGl(supportsWebGL2());
  }, []);

  const staticFallback = (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0"
      style={{
        background: isDark
          ? 'radial-gradient(circle at 30% 20%, #1E2E24 0%, #111713 70%)'
          : 'radial-gradient(circle at 30% 20%, #E7ECE2 0%, #F7F6F0 72%)',
      }}
    />
  );

  if (level !== 'full' || !hasGl) {
    return staticFallback;
  }

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0">
      <WebGLErrorBoundary fallback={staticFallback}>
        <Suspense fallback={staticFallback}>
          <SilkLazy
            color={isDark ? '#2B3D30' : '#DCE4D7'}
            sheenColor={isDark ? '#91AD91' : '#F7F6F0'}
            speed={2.2}
            noiseIntensity={1.1}
            fade={0.35}
            lightMode={!isDark}
            clickRipple={!isTouch}
            mouseInteraction={!isTouch}
            paused={isDocumentHidden}
            dpr={isTouch ? 1 : 1.5}
            className="h-full w-full"
          />
        </Suspense>
      </WebGLErrorBoundary>
    </div>
  );
}

export function AppParticlesBackdrop({
  isDark,
  active,
}: {
  isDark: boolean;
  active: boolean;
}) {
  const { level, isTouch, isDocumentHidden } = useAppMotion();
  const particlesEnabled = useAppStore((s) => s.settings.particlesEnabled);
  const [hasGl, setHasGl] = useState(false);

  useEffect(() => {
    setHasGl(supportsWebGL2());
  }, []);

  const colors = useMemo(
    () =>
      isDark
        ? ['#A9C4A9', '#91AD91', '#F0F3ED']
        : ['#596B54', '#879B83', '#B3C1AF'],
    [isDark]
  );

  if (!active || !particlesEnabled || level !== 'full' || !hasGl) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-60"
    >
      <WebGLErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <ParticlesLazy
            particleColors={colors}
            particleCount={isTouch ? 36 : 80}
            drift="up"
            driftSpeed={0.35}
            glow={0.25}
            connections={false}
            clickBurst={true}
            lightMode={!isDark}
            paused={isDocumentHidden}
            pixelRatio={isTouch ? 1 : 1.5}
            className="h-full w-full"
          />
        </Suspense>
      </WebGLErrorBoundary>
    </div>
  );
}

export function AppDotGridBackdrop({ isDark }: { isDark: boolean }) {
  const { level, isTouch, isDocumentHidden } = useAppMotion();
  const [hasGl, setHasGl] = useState(false);

  useEffect(() => {
    setHasGl(supportsWebGL2());
  }, []);

  if (level !== 'full' || !hasGl) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-45"
    >
      <WebGLErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <DotGridLazy
            baseColor={isDark ? '#26332B' : '#E5E3D9'}
            activeColor={isDark ? '#91AD91' : '#879B83'}
            dotSize={3.5}
            gap={26}
            proximity={100}
            strength={0.6}
            fade={0.65}
            opacity={isDark ? 0.5 : 0.65}
            mouseInteraction={!isTouch}
            clickShock={false}
            paused={isDocumentHidden}
            dpr={isTouch ? 1 : 1.5}
            className="h-full w-full"
          />
        </Suspense>
      </WebGLErrorBoundary>
    </div>
  );
}

export { ClickSparkRaw, PixelTransitionRaw };
