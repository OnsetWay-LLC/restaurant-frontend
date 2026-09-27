import {
  useEffect,
  useId,
  useRef,
  type CSSProperties,
} from "react";

/*
 * ==========================================
 * ONSETWAY BRAND SPHERE
 * ==========================================
 *
 * A geodesic sphere (icosahedron subdivided
 * twice: 162 nodes, 480 edges) drawn as SVG
 * with fine lines and small bright nodes.
 *
 * Animated like a globe: it turns in 3D
 * around its (slightly tilted) vertical
 * axis. Nodes and edges facing the viewer
 * are brighter and larger; the far side is
 * dimmer — the same depth cue as the brand
 * video.
 *
 * Colors come from the --brand-logo-*
 * design tokens (light/dark aware).
 */

type Point3D = {
  x: number;
  y: number;
  z: number;
};

type Face = [number, number, number];

type Edge = [number, number];

const PHI = (1 + Math.sqrt(5)) / 2;

const BASE_VERTICES: Point3D[] = [
  { x: -1, y: PHI, z: 0 },
  { x: 1, y: PHI, z: 0 },
  { x: -1, y: -PHI, z: 0 },
  { x: 1, y: -PHI, z: 0 },

  { x: 0, y: -1, z: PHI },
  { x: 0, y: 1, z: PHI },
  { x: 0, y: -1, z: -PHI },
  { x: 0, y: 1, z: -PHI },

  { x: PHI, y: 0, z: -1 },
  { x: PHI, y: 0, z: 1 },
  { x: -PHI, y: 0, z: -1 },
  { x: -PHI, y: 0, z: 1 },
];

const BASE_FACES: Face[] = [
  [0, 11, 5],
  [0, 5, 1],
  [0, 1, 7],
  [0, 7, 10],
  [0, 10, 11],

  [1, 5, 9],
  [5, 11, 4],
  [11, 10, 2],
  [10, 7, 6],
  [7, 1, 8],

  [3, 9, 4],
  [3, 4, 2],
  [3, 2, 6],
  [3, 6, 8],
  [3, 8, 9],

  [4, 9, 5],
  [2, 4, 11],
  [6, 2, 10],
  [8, 6, 7],
  [9, 8, 1],
];

function normalizePoint(point: Point3D): Point3D {
  const length = Math.hypot(point.x, point.y, point.z);

  return {
    x: point.x / length,
    y: point.y / length,
    z: point.z / length,
  };
}

/*
 * Subdivide the icosahedron `levels` times,
 * pushing every new point back onto the unit
 * sphere.
 */
function createSphereMesh(levels: number) {
  const vertices = BASE_VERTICES.map(normalizePoint);

  const midpointCache = new Map<string, number>();

  function getMidpointIndex(first: number, second: number) {
    const key = `${Math.min(first, second)}:${Math.max(first, second)}`;

    const cached = midpointCache.get(key);

    if (cached !== undefined) {
      return cached;
    }

    const a = vertices[first];
    const b = vertices[second];

    vertices.push(
      normalizePoint({
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        z: (a.z + b.z) / 2,
      }),
    );

    midpointCache.set(key, vertices.length - 1);

    return vertices.length - 1;
  }

  let faces: Face[] = BASE_FACES;

  for (let level = 0; level < levels; level++) {
    const next: Face[] = [];

    faces.forEach(([a, b, c]) => {
      const ab = getMidpointIndex(a, b);
      const bc = getMidpointIndex(b, c);
      const ca = getMidpointIndex(c, a);

      next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    });

    faces = next;
  }

  const edgeKeys = new Set<string>();
  const edges: Edge[] = [];

  function addEdge(first: number, second: number) {
    const low = Math.min(first, second);
    const high = Math.max(first, second);
    const key = `${low}:${high}`;

    if (!edgeKeys.has(key)) {
      edgeKeys.add(key);
      edges.push([low, high]);
    }
  }

  faces.forEach(([a, b, c]) => {
    addEdge(a, b);
    addEdge(b, c);
    addEdge(c, a);
  });

  return {
    vertices,
    edges,
  };
}

const MESH = createSphereMesh(2);

/*
 * ==========================================
 * GEOMETRY (viewBox units)
 * ==========================================
 *
 * Tight viewBox: the rendered element size is
 * the sphere's visible diameter.
 */
const VIEWBOX_SIZE = 200;

const CENTER = VIEWBOX_SIZE / 2;

/*
 * Node centers sit on this radius; the
 * outline circle just outside it. Leaves
 * room for the largest node.
 */
const RADIUS = 94;

const OUTLINE_RADIUS = 95.5;

/*
 * Axis tilt toward the viewer (radians), so
 * the turning top/bottom caps are visible.
 */
const TILT = 0.28;

/*
 * Initial yaw, also the still frame for
 * prefers-reduced-motion.
 */
const START_ANGLE = -0.42;

/*
 * One full turn, in milliseconds.
 */
const DEFAULT_PERIOD_MS = 9_000;

type Projected = {
  x: number;
  y: number;
  /*
   * 0 = farthest from the viewer,
   * 1 = nearest.
   */
  depth: number;
};

function project(angle: number): Projected[] {
  const cosY = Math.cos(angle);
  const sinY = Math.sin(angle);
  const cosX = Math.cos(TILT);
  const sinX = Math.sin(TILT);

  return MESH.vertices.map((point) => {
    /*
     * Spin around the vertical axis…
     */
    const x1 = point.x * cosY + point.z * sinY;
    const z1 = -point.x * sinY + point.z * cosY;

    /*
     * …then tilt the whole globe.
     */
    const y2 = point.y * cosX - z1 * sinX;
    const z2 = point.y * sinX + z1 * cosX;

    return {
      x: CENTER + x1 * RADIUS,
      y: CENTER - y2 * RADIUS,
      depth: (z2 + 1) / 2,
    };
  });
}

/*
 * Depth → appearance. Shared by the first
 * (React) render and every animation frame.
 */
function edgeStyle(depth: number) {
  return {
    opacity: 0.12 + depth * 0.8,
    width: 0.55 + depth * 1.05,
  };
}

function nodeStyle(depth: number) {
  return {
    opacity: 0.35 + depth * 0.65,
    radius: 1.1 + depth * 1.7,
    highlight: depth > 0.62,
  };
}

/*
 * 30 fps is plenty for a slow turn and halves
 * the work on low-power POS / KDS devices.
 */
const FRAME_INTERVAL_MS = 1000 / 30;

const INITIAL = project(START_ANGLE);

function fixed(value: number) {
  return value.toFixed(2);
}

export interface BrandSphereProps {
  className?: string;

  style?: CSSProperties;

  /*
   * 3D rotation. Always still when the user
   * prefers reduced motion.
   */
  animated?: boolean;

  /*
   * Duration of one full turn (ms).
   */
  periodMs?: number;

  decorative?: boolean;

  ariaLabel?: string;
}

export function BrandSphere({
  className,
  style,
  animated = true,
  periodMs = DEFAULT_PERIOD_MS,
  decorative = true,
  ariaLabel = "Onsetway geometric sphere",
}: BrandSphereProps) {
  const id = useId().replace(/:/g, "");

  const strokeGradientId = `${id}-stroke`;
  const nodeGradientId = `${id}-node`;
  const shadowId = `${id}-shadow`;

  const svgRef = useRef<SVGSVGElement>(null);
  const edgeRefs = useRef<(SVGLineElement | null)[]>([]);
  const nodeRefs = useRef<(SVGGElement | null)[]>([]);
  const dotRefs = useRef<(SVGCircleElement | null)[]>([]);
  const glintRefs = useRef<(SVGCircleElement | null)[]>([]);

  /*
   * ==========================================
   * ANIMATION LOOP
   * ==========================================
   *
   * Mutates SVG attributes directly (no React
   * re-render per frame). Runs only while the
   * sphere is on screen and the tab is
   * visible.
   */
  useEffect(() => {
    const svg = svgRef.current;

    if (!animated || !svg) {
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    let frame = 0;
    let onScreen = true;
    let angle = START_ANGLE;
    let lastTime: number | null = null;

    function draw(points: Projected[]) {
      MESH.edges.forEach(([a, b], index) => {
        const line = edgeRefs.current[index];

        if (!line) {
          return;
        }

        const first = points[a];
        const second = points[b];
        const { opacity, width } = edgeStyle(
          (first.depth + second.depth) / 2,
        );

        line.setAttribute("x1", fixed(first.x));
        line.setAttribute("y1", fixed(first.y));
        line.setAttribute("x2", fixed(second.x));
        line.setAttribute("y2", fixed(second.y));
        line.setAttribute("stroke-width", fixed(width));
        line.setAttribute("opacity", fixed(opacity));
      });

      points.forEach((point, index) => {
        const node = nodeRefs.current[index];
        const dot = dotRefs.current[index];
        const glint = glintRefs.current[index];

        if (!node || !dot || !glint) {
          return;
        }

        const { opacity, radius, highlight } = nodeStyle(point.depth);

        node.setAttribute("opacity", fixed(opacity));
        dot.setAttribute("cx", fixed(point.x));
        dot.setAttribute("cy", fixed(point.y));
        dot.setAttribute("r", fixed(radius));

        glint.setAttribute("cx", fixed(point.x - radius * 0.24));
        glint.setAttribute("cy", fixed(point.y - radius * 0.28));
        glint.setAttribute("r", fixed(Math.max(0.55, radius * 0.22)));
        glint.setAttribute("opacity", highlight ? "0.85" : "0");
      });
    }

    function tick(time: number) {
      frame = requestAnimationFrame(tick);

      if (lastTime === null) {
        lastTime = time;

        return;
      }

      const elapsed = time - lastTime;

      if (elapsed < FRAME_INTERVAL_MS) {
        return;
      }

      lastTime = time;

      /*
       * Clamp so a long pause never jumps.
       */
      angle += (Math.min(elapsed, 100) / periodMs) * Math.PI * 2;

      draw(project(angle));
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = null;
    }

    function update() {
      const shouldRun =
        onScreen &&
        document.visibilityState === "visible" &&
        !reducedMotion.matches;

      if (shouldRun && !frame) {
        frame = requestAnimationFrame(tick);
      } else if (!shouldRun && frame) {
        stop();
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true;
      update();
    });

    observer.observe(svg);

    document.addEventListener("visibilitychange", update);
    reducedMotion.addEventListener("change", update);

    update();

    return () => {
      stop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      reducedMotion.removeEventListener("change", update);
    };
  }, [animated, periodMs]);

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
      className={className}
      style={{
        overflow: "visible",
        ...style,
      }}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : ariaLabel}
    >
      <defs>
        <linearGradient
          id={strokeGradientId}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="0"
          x2={VIEWBOX_SIZE}
          y2={VIEWBOX_SIZE}
        >
          <stop offset="0%" stopColor="var(--brand-logo-highlight)" />
          <stop offset="45%" stopColor="var(--brand-logo-secondary)" />
          <stop offset="100%" stopColor="var(--brand-logo-deep)" />
        </linearGradient>

        <radialGradient id={nodeGradientId} cx="35%" cy="28%" r="75%">
          <stop offset="0%" stopColor="var(--brand-logo-highlight)" />
          <stop offset="35%" stopColor="var(--brand-logo-secondary)" />
          <stop offset="100%" stopColor="var(--brand-logo-deep)" />
        </radialGradient>

        <filter
          id={shadowId}
          x="-20%"
          y="-20%"
          width="140%"
          height="140%"
        >
          <feDropShadow
            dx="0"
            dy="1"
            stdDeviation="1.4"
            floodColor="var(--brand-logo-shadow)"
            floodOpacity="0.28"
          />
        </filter>
      </defs>

      <g filter={`url(#${shadowId})`}>
        {/* Outline */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={OUTLINE_RADIUS}
          fill="none"
          stroke={`url(#${strokeGradientId})`}
          strokeWidth="1.1"
          opacity="0.5"
        />

        {/* Edges */}
        {MESH.edges.map(([a, b], index) => {
          const first = INITIAL[a];
          const second = INITIAL[b];
          const { opacity, width } = edgeStyle(
            (first.depth + second.depth) / 2,
          );

          return (
            <line
              key={index}
              ref={(element) => {
                edgeRefs.current[index] = element;
              }}
              x1={fixed(first.x)}
              y1={fixed(first.y)}
              x2={fixed(second.x)}
              y2={fixed(second.y)}
              stroke={`url(#${strokeGradientId})`}
              strokeWidth={fixed(width)}
              strokeLinecap="round"
              opacity={fixed(opacity)}
            />
          );
        })}

        {/* Nodes */}
        {INITIAL.map((point, index) => {
          const { opacity, radius, highlight } = nodeStyle(point.depth);

          return (
            <g
              key={index}
              ref={(element) => {
                nodeRefs.current[index] = element;
              }}
              opacity={fixed(opacity)}
            >
              <circle
                ref={(element) => {
                  dotRefs.current[index] = element;
                }}
                cx={fixed(point.x)}
                cy={fixed(point.y)}
                r={fixed(radius)}
                fill={`url(#${nodeGradientId})`}
              />

              <circle
                ref={(element) => {
                  glintRefs.current[index] = element;
                }}
                cx={fixed(point.x - radius * 0.24)}
                cy={fixed(point.y - radius * 0.28)}
                r={fixed(Math.max(0.55, radius * 0.22))}
                fill="var(--brand-logo-highlight)"
                opacity={highlight ? "0.85" : "0"}
              />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
