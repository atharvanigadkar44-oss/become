import type { CSSProperties, ReactNode, Ref } from 'react';

declare module '../reactbits/SplitText/SplitText' {
  export interface SplitTextProps {
    text: string;
    className?: string;
    delay?: number;
    duration?: number;
    ease?: string;
    splitType?: 'chars' | 'words' | 'lines';
    from?: Record<string, number | string>;
    to?: Record<string, number | string>;
    threshold?: number;
    rootMargin?: string;
    textAlign?: 'left' | 'center' | 'right';
    tag?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span';
    staggerFrom?: 'start' | 'end' | 'center' | 'edges' | 'random';
    mask?: boolean;
    effect?: 'rise' | 'blur' | 'fade' | 'slide';
    trigger?: 'view' | 'load' | 'mount';
    loop?: boolean;
    color?: string;
    accentColor?: string;
    onLetterAnimationComplete?: () => void;
  }
  export default function SplitText(props: SplitTextProps): ReactNode;
}

declare module '../reactbits/BlurText/BlurText' {
  export interface BlurTextProps {
    text?: string;
    delay?: number;
    className?: string;
    animateBy?: 'words' | 'chars';
    direction?: 'top' | 'bottom';
    threshold?: number;
    rootMargin?: string;
    stepDuration?: number;
    blur?: number;
    distance?: number;
    effect?: 'blur' | 'fade';
    staggerFrom?: 'start' | 'end' | 'center';
    trigger?: 'view' | 'load' | 'mount';
    loop?: boolean;
    color?: string;
    onAnimationComplete?: () => void;
  }
  export default function BlurText(props: BlurTextProps): ReactNode;
}

declare module '../reactbits/ShinyText/ShinyText' {
  export interface ShinyTextProps {
    text?: string;
    children?: ReactNode;
    color?: string;
    shineColor?: string;
    speed?: number;
    delay?: number;
    angle?: number;
    shineWidth?: number;
    softness?: number;
    bands?: number;
    glow?: number;
    direction?: 'left' | 'right';
    trigger?: 'loop' | 'hover';
    pauseOnHover?: boolean;
    disabled?: boolean;
    className?: string;
    style?: CSSProperties;
  }
  export default function ShinyText(props: ShinyTextProps): ReactNode;
}

declare module '../reactbits/GradientText/GradientText' {
  export interface GradientTextProps {
    children: ReactNode;
    colors?: string[];
    animationSpeed?: number;
    variant?: 'linear' | 'radial';
    angle?: number;
    scale?: number;
    yoyo?: boolean;
    glow?: number;
    showBorder?: boolean;
    pauseOnHover?: boolean;
    className?: string;
    style?: CSSProperties;
  }
  export default function GradientText(props: GradientTextProps): ReactNode;
}

declare module '../reactbits/CountUp/CountUp' {
  export interface CountUpProps {
    to: number;
    from?: number;
    direction?: 'up' | 'down';
    delay?: number;
    duration?: number;
    className?: string;
    style?: CSSProperties;
    startWhen?: boolean;
    separator?: string;
    prefix?: string;
    suffix?: string;
    decimals?: number;
    trigger?: 'view' | 'load' | 'mount';
    onStart?: () => void;
    onEnd?: () => void;
  }
  export default function CountUp(props: CountUpProps): ReactNode;
}

declare module '../reactbits/RotatingText/RotatingText' {
  export interface RotatingTextProps {
    texts: string[];
    effect?: 'slide' | 'blur' | 'fade';
    direction?: 'up' | 'down';
    highlight?: boolean;
    rotationInterval?: number;
    staggerDuration?: number;
    loop?: boolean;
    auto?: boolean;
    pauseOnHover?: boolean;
    splitBy?: 'characters' | 'words' | 'lines';
    animatePresenceMode?: 'wait' | 'sync' | 'popLayout';
    onNext?: (index: number) => void;
    mainClassName?: string;
    style?: CSSProperties;
  }
  export default function RotatingText(props: RotatingTextProps): ReactNode;
}

declare module '../reactbits/AnimatedContent/AnimatedContent' {
  export interface AnimatedContentProps {
    children: ReactNode;
    container?: string | HTMLElement | null;
    distance?: number;
    direction?: 'vertical' | 'horizontal';
    reverse?: boolean;
    duration?: number;
    ease?: string;
    initialOpacity?: number;
    animateOpacity?: boolean;
    scale?: number;
    threshold?: number;
    delay?: number;
    stagger?: number;
    trigger?: 'scroll' | 'load' | 'mount';
    once?: boolean;
    className?: string;
    style?: CSSProperties;
  }
  export default function AnimatedContent(props: AnimatedContentProps): ReactNode;
}

declare module '../reactbits/AnimatedList/AnimatedList' {
  export interface AnimatedListProps<T = unknown> {
    items?: T[];
    onItemSelect?: (item: T, index: number) => void;
    renderItem?: (item: T, index: number, isSelected: boolean) => ReactNode;
    initialSelectedIndex?: number;
    selectOnHover?: boolean;
    enableArrowNavigation?: boolean;
    loop?: boolean;
    animation?: 'pop' | 'slide' | 'fade';
    animateOnce?: boolean;
    stagger?: number;
    showGradients?: boolean;
    displayScrollbar?: boolean;
    frame?: boolean;
    theme?: 'light' | 'dark';
    accentColor?: string;
    radius?: number;
    gap?: number;
    width?: number | string;
    maxHeight?: number | string;
    className?: string;
    itemClassName?: string;
    style?: CSSProperties;
  }
  export default function AnimatedList<T = unknown>(
    props: AnimatedListProps<T>
  ): ReactNode;
}

declare module '../reactbits/FadeContent/FadeContent' {
  export interface FadeContentProps {
    children: ReactNode;
    container?: string | HTMLElement | null;
    effect?: 'fade' | 'focus' | 'mist';
    blur?: boolean;
    duration?: number;
    ease?: string;
    delay?: number;
    threshold?: number;
    initialOpacity?: number;
    stagger?: number;
    trigger?: 'scroll' | 'load' | 'mount';
    once?: boolean;
    className?: string;
    style?: CSSProperties;
  }
  export default function FadeContent(props: FadeContentProps): ReactNode;
}

declare module '../reactbits/GlareHover/GlareHover' {
  export interface GlareHoverProps {
    width?: string;
    height?: string;
    background?: string;
    borderRadius?: string;
    borderColor?: string;
    children: ReactNode;
    glareColor?: string;
    glareOpacity?: number;
    glareAngle?: number;
    glareSize?: number;
    mode?: 'hover' | 'click' | 'auto';
    transitionDuration?: number;
    playOnce?: boolean;
    className?: string;
    style?: CSSProperties;
  }
  export default function GlareHover(props: GlareHoverProps): ReactNode;
}

declare module '../reactbits/StarBorder/StarBorder' {
  export interface StarBorderProps {
    as?: 'div' | 'section' | 'article' | 'button';
    children: ReactNode;
    className?: string;
    style?: CSSProperties;
    color?: string;
    trailColor?: string;
    duration?: number;
    thickness?: number;
    radius?: number;
    glow?: number;
    sparkle?: boolean;
    hover?: 'lap' | 'pause' | 'none';
    clickPulse?: boolean;
    theme?: 'light' | 'dark';
    backgroundColor?: string;
    textColor?: string;
    borderColor?: string;
  }
  export default function StarBorder(props: StarBorderProps): ReactNode;
}

declare module '../reactbits/Magnet/Magnet' {
  export interface MagnetProps {
    children: ReactNode;
    padding?: number;
    disabled?: boolean;
    magnetStrength?: number;
    maxOffset?: number;
    wrapperClassName?: string;
    innerClassName?: string;
    style?: CSSProperties;
  }
  export default function Magnet(props: MagnetProps): ReactNode;
}

declare module '../reactbits/Aurora/Aurora' {
  export interface AuroraProps {
    colorStops?: string[];
    amplitude?: number;
    blend?: number;
    speed?: number;
    height?: number;
    scale?: number;
    glow?: number;
    brightness?: number;
    layers?: number;
    direction?: 'top' | 'bottom';
    mouseInteraction?: boolean;
    intro?: boolean;
    opacity?: number;
    lightMode?: boolean;
    paused?: boolean;
    dpr?: number;
    className?: string;
    style?: CSSProperties;
  }
  export default function Aurora(props: AuroraProps): ReactNode;
}

declare module '../reactbits/Silk/Silk' {
  export interface SilkProps {
    speed?: number;
    scale?: number;
    color?: string;
    sheenColor?: string;
    noiseIntensity?: number;
    rotation?: number;
    sheen?: number;
    depth?: number;
    glow?: number;
    mouseInteraction?: boolean;
    clickRipple?: boolean;
    intro?: boolean;
    fade?: number;
    lightMode?: boolean;
    paused?: boolean;
    dpr?: number;
    className?: string;
    style?: CSSProperties;
  }
  export default function Silk(props: SilkProps): ReactNode;
}

declare module '../reactbits/Particles/Particles' {
  export interface ParticlesProps {
    particleCount?: number;
    particleSpread?: number;
    speed?: number;
    particleColors?: string[];
    moveParticlesOnHover?: boolean;
    particleBaseSize?: number;
    alphaParticles?: boolean;
    glow?: number;
    connections?: boolean;
    clickBurst?: boolean;
    drift?: 'none' | 'up' | 'down';
    driftSpeed?: number;
    intro?: boolean;
    opacity?: number;
    lightMode?: boolean;
    paused?: boolean;
    pixelRatio?: number;
    className?: string;
    style?: CSSProperties;
  }
  export default function Particles(props: ParticlesProps): ReactNode;
}

declare module '../reactbits/DotGrid/DotGrid' {
  export interface DotGridProps {
    dotSize?: number;
    gap?: number;
    baseColor?: string;
    activeColor?: string;
    proximity?: number;
    strength?: number;
    glow?: number;
    fade?: number;
    opacity?: number;
    intro?: boolean;
    mouseInteraction?: boolean;
    clickShock?: boolean;
    paused?: boolean;
    dpr?: number;
    className?: string;
    style?: CSSProperties;
  }
  export default function DotGrid(props: DotGridProps): ReactNode;
}

declare module '../reactbits/ClickSpark/ClickSpark' {
  export interface ClickSparkHandle {
    spark: (x?: number, y?: number) => void;
  }
  export interface ClickSparkProps {
    ref?: Ref<ClickSparkHandle>;
    sparkColor?: string | string[];
    sparkSize?: number;
    sparkRadius?: number;
    sparkCount?: number;
    sparkWidth?: number;
    duration?: number;
    shape?: 'line' | 'star' | 'dot';
    glow?: number;
    disabled?: boolean;
    className?: string;
    style?: CSSProperties;
    children?: ReactNode;
  }
  export default function ClickSpark(props: ClickSparkProps): ReactNode;
}

declare module '../reactbits/PixelTransition/PixelTransition' {
  export interface PixelTransitionProps {
    firstContent: ReactNode;
    secondContent: ReactNode;
    gridSize?: number;
    pixelColor?: string;
    animationStepDuration?: number;
    trigger?: 'click' | 'hover' | 'manual';
    active?: boolean;
    once?: boolean;
    onActiveChange?: (active: boolean) => void;
    aspectRatio?: string;
    className?: string;
    style?: CSSProperties;
  }
  export default function PixelTransition(props: PixelTransitionProps): ReactNode;
}

declare module '../reactbits/MagicBento/MagicBento' {
  export interface MagicBentoItem {
    id?: string;
    title?: string;
    description?: string;
    label?: string;
    colSpan?: number;
    rowSpan?: number;
    content?: ReactNode;
    visual?: ReactNode;
    className?: string;
  }
  export interface MagicBentoProps {
    items: MagicBentoItem[];
    columns?: number;
    rowHeight?: number;
    gap?: number;
    radius?: number;
    theme?: 'light' | 'dark';
    glowColor?: string;
    textAutoHide?: boolean;
    enableBorderGlow?: boolean;
    enableSpotlight?: boolean;
    enableStars?: boolean;
    enableTilt?: boolean;
    enableMagnetism?: boolean;
    clickEffect?: boolean;
    intro?: boolean;
    disableAnimations?: boolean;
    onItemClick?: (item: MagicBentoItem, index: number) => void;
    className?: string;
    style?: CSSProperties;
  }
  export default function MagicBento(props: MagicBentoProps): ReactNode;
}

declare module '../reactbits/Dock/Dock' {
  export interface DockMenuItem {
    label: string;
    onClick: () => void;
  }
  export interface DockItem {
    icon: ReactNode;
    label: string;
    onClick?: () => void;
    active?: boolean;
    badge?: number | string;
    menu?: DockMenuItem[];
    className?: string;
  }
  export interface DockProps {
    items: DockItem[];
    position?: 'bottom' | 'left' | 'right' | 'top';
    theme?: 'light' | 'dark';
    baseItemSize?: number;
    magnification?: number;
    distance?: number;
    panelHeight?: number;
    gap?: number;
    bounce?: boolean;
    autoHide?: boolean;
    tiles?: boolean;
    showLabels?: boolean;
    showIndicators?: boolean;
    showBadges?: boolean;
    accentColor?: string;
    className?: string;
    style?: CSSProperties;
  }
  export default function Dock(props: DockProps): ReactNode;
}
