// import {
//   useId,
//   type CSSProperties,
// } from "react";

// type Point3D = {
//   x: number;
//   y: number;
//   z: number;
// };

// type Face = [
//   number,
//   number,
//   number,
// ];

// type Edge = [
//   number,
//   number,
// ];
// type RestaurantNodeIcon =
//   | "pizza"
//   | "shawarma"
//   | "burger"
//   | "soup"
//   | "fish"
//   | "plate"
//   | "cake"
//   | "drink"
//   | "utensils";

// interface RestaurantNodeDecoration {
//   icon:
//     RestaurantNodeIcon;

//   scale:
//     number;
// }

// /*
//  * IMPORTANT:
//  *
//  * الأرقام هون هي indexes لعُقد حقيقية
//  * داخل sphereMesh.
//  *
//  * مش top/left وهمي.
//  *
//  * يعني:
//  *
//  * node 15
//  *   ↓
//  * projectedVertices[15]
//  *   ↓
//  * x / y / z الحقيقيين
//  *   ↓
//  * Chef icon تنرسم على نفس العقدة
//  */
// const RESTAURANT_NODE_DECORATIONS:
//   Partial<
//     Record<
//       number,
//       RestaurantNodeDecoration
//     >
//   > = {
//     15: {
//       icon: "pizza",
//       scale: 2.1,
//     },

//     14: {
//       icon: "shawarma",
//       scale: 2.2,
//     },

//     30: {
//       icon: "burger",
//       scale: 2.0,
//     },

//     13: {
//       icon: "fish",
//       scale: 1.95,
//     },

//     9: {
//       icon: "soup",
//       scale: 2.0,
//     },

//     24: {
//       icon: "plate",
//       scale: 1.85,
//     },

//     33: {
//       icon: "cake",
//       scale: 1.95,
//     },

//     32: {
//       icon: "drink",
//       scale: 1.9,
//     },

//     5: {
//       icon: "utensils",
//       scale: 1.85,
//     },
    
//   };
// const PHI =
//   (1 + Math.sqrt(5)) / 2;

// /*
//  * Base Icosahedron.
//  *
//  * هاي النقاط هي أساس المجسم.
//  * بعدين بنعمل subdivision حتى نحصل
//  * على network أغنى وأقرب للهوية.
//  */
// interface RestaurantNodeGlyphProps {
//   icon:
//     RestaurantNodeIcon;

//   x:
//     number;

//   y:
//     number;

//   size:
//     number;
// }

// function RestaurantNodeGlyph({
//   icon,
//   x,
//   y,
//   size,
// }: RestaurantNodeGlyphProps) {
//   return (
//     <svg
//       x={
//         x - size / 2
//       }
//       y={
//         y - size / 2
//       }
//       width={
//         size
//       }
//       height={
//         size
//       }
//       viewBox="0 0 24 24"

//       fill="none"

//       stroke="var(--brand-logo-deep)"

//       strokeWidth="1.75"

//       strokeLinecap="round"
//       strokeLinejoin="round"

//       overflow="visible"
//     >
//       {/* ==============================
//           PIZZA
//          ============================== */}
//       {icon ===
//         "pizza" && (
//         <>
//           <path
//             d="
//               M 5 20
//               L 9 6

//               C 13 4,
//                 17 5,
//                 20 8

//               Z
//             "
//           />

//           <path
//             d="
//               M 9 6

//               C 13 4,
//                 17 5,
//                 20 8
//             "
//           />

//           <circle
//             cx="11"
//             cy="10"
//             r="1"
//           />

//           <circle
//             cx="15"
//             cy="9"
//             r="1"
//           />

//           <circle
//             cx="10"
//             cy="14"
//             r="0.9"
//           />
//         </>
//       )}

//       {/* ==============================
//           SHAWARMA
//          ============================== */}
//       {icon ===
//         "shawarma" && (
//         <>
//           {/* Vertical spit */}
//           <path
//             d="
//               M 12 2
//               V 22
//             "
//           />

//           {/* Top */}
//           <path
//             d="
//               M 8 5
//               C 10 4,
//                 14 4,
//                 16 5

//               L 15 8
//               H 9
//               Z
//             "
//           />

//           {/* Meat layer 1 */}
//           <path
//             d="
//               M 9 8
//               H 15

//               L 16 11

//               H 8

//               Z
//             "
//           />

//           {/* Meat layer 2 */}
//           <path
//             d="
//               M 8 11
//               H 16

//               L 15 14

//               H 9

//               Z
//             "
//           />

//           {/* Meat layer 3 */}
//           <path
//             d="
//               M 9 14
//               H 15

//               L 14 17

//               H 10

//               Z
//             "
//           />

//           {/* Base */}
//           <path
//             d="
//               M 7 21
//               H 17
//             "
//           />
//         </>
//       )}

      
//       {/* ==============================
//           BURGER
//          ============================== */}
//       {icon ===
//         "burger" && (
//         <>
//           {/* top bun */}
//           <path
//             d="
//               M 5 10

//               C 6 5,
//                 18 5,
//                 19 10

//               Z
//             "
//           />

//           {/* filling */}
//           <path
//             d="
//               M 4 12
//               H 20
//             "
//           />

//           <path
//             d="
//               M 5 15
//               H 19
//             "
//           />

//           {/* bottom bun */}
//           <path
//             d="
//               M 6 18
//               H 18

//               C 18 20,
//                 6 20,
//                 6 18

//               Z
//             "
//           />
//         </>
//       )}

//       {/* ==============================
//           SOUP / HOT BOWL
//          ============================== */}
//       {icon ===
//         "soup" && (
//         <>
//           {/* steam */}
//           <path
//             d="
//               M 9 3

//               C 7 5,
//                 11 6,
//                 9 8
//             "
//           />

//           <path
//             d="
//               M 13 3

//               C 11 5,
//                 15 6,
//                 13 8
//             "
//           />

//           <path
//             d="
//               M 17 4

//               C 15 6,
//                 18 7,
//                 16 9
//             "
//           />

//           {/* bowl */}
//           <path
//             d="
//               M 5 11
//               H 19

//               C 18 17,
//                 15 20,
//                 12 20

//               C 9 20,
//                 6 17,
//                 5 11

//               Z
//             "
//           />

//           <path
//             d="
//               M 7 20
//               H 17
//             "
//           />
//         </>
//       )}

//       {/* ==============================
//           FISH
//          ============================== */}
//       {icon ===
//         "fish" && (
//         <>
//           <path
//             d="
//               M 3 12

//               C 7 7,
//                 13 7,
//                 17 12

//               C 13 17,
//                 7 17,
//                 3 12

//               Z
//             "
//           />

//           <path
//             d="
//               M 17 12

//               L 21 8

//               V 16

//               Z
//             "
//           />

//           <circle
//             cx="8"
//             cy="11"
//             r="0.8"
//             fill="var(--brand-logo-deep)"
//             stroke="none"
//           />
//         </>
//       )}
//       {/* ==============================
//           CAKE
//          ============================== */}
//       {icon ===
//         "cake" && (
//         <>
//           <path
//             d="
//               M 6 19
//               H 18
//               V 12
//               H 6
//               Z
//             "
//           />

//           <path
//             d="
//               M 6 12
//               C 8 9,
//                 10 9,
//                 12 12

//               C 14 9,
//                 16 9,
//                 18 12
//             "
//           />

//           <path
//             d="
//               M 12 7
//               V 12
//             "
//           />

//           <path
//             d="
//               M 12 5
//               C 11.2 6,
//                 11.4 7,
//                 12 7

//               C 12.6 7,
//                 12.8 6,
//                 12 5
//             "
//           />
//         </>
//       )}

//       {/* ==============================
//           DRINK
//          ============================== */}
//       {icon ===
//         "drink" && (
//         <>
//           <path
//             d="
//               M 8 6
//               H 16

//               L 15 20
//               H 9
//               Z
//             "
//           />

//           <path
//             d="
//               M 10 3
//               L 14 7
//             "
//           />

//           <path
//             d="
//               M 12 9
//               V 16
//             "
//             opacity="0.55"
//           />
//         </>
//       )}
//       {/* ==============================
//           PLATE
//          ============================== */}
//       {icon ===
//         "plate" && (
//         <>
//           <circle
//             cx="12"
//             cy="12"
//             r="7"
//           />

//           <circle
//             cx="12"
//             cy="12"
//             r="3.8"
//           />

//           <path
//             d="
//               M 4 5
//               V 10
//             "
//           />

//           <path
//             d="
//               M 2.5 5
//               V 8

//               C 2.5 9,
//                 3 10,
//                 4 10

//               C 5 10,
//                 5.5 9,
//                 5.5 8

//               V 5
//             "
//           />

//           <path
//             d="
//               M 4 10
//               V 19
//             "
//           />

//           <path
//             d="
//               M 20 5
//               V 19
//             "
//           />
//         </>
//       )}

//       {/* ==============================
//           FORK + KNIFE
//          ============================== */}
//       {icon ===
//         "utensils" && (
//         <>
//           {/* Fork */}
//           <path
//             d="
//               M 7 3
//               V 9

//               C 7 11,
//                 9 11,
//                 9 9

//               V 3
//             "
//           />

//           <path
//             d="
//               M 8 3
//               V 9
//             "
//           />

//           <path
//             d="
//               M 8 11
//               V 21
//             "
//           />

//           {/* Knife */}
//           <path
//             d="
//               M 16 3

//               C 19 6,
//                 19 10,
//                 16 12

//               V 21
//             "
//           />
//         </>
        
//       )}
//     </svg>
//   );
// }
// const BASE_VERTICES: Point3D[] = [
//   { x: -1, y: PHI, z: 0 },
//   { x: 1, y: PHI, z: 0 },
//   { x: -1, y: -PHI, z: 0 },
//   { x: 1, y: -PHI, z: 0 },

//   { x: 0, y: -1, z: PHI },
//   { x: 0, y: 1, z: PHI },
//   { x: 0, y: -1, z: -PHI },
//   { x: 0, y: 1, z: -PHI },

//   { x: PHI, y: 0, z: -1 },
//   { x: PHI, y: 0, z: 1 },
//   { x: -PHI, y: 0, z: -1 },
//   { x: -PHI, y: 0, z: 1 },
// ];

// const BASE_FACES: Face[] = [
//   [0, 11, 5],
//   [0, 5, 1],
//   [0, 1, 7],
//   [0, 7, 10],
//   [0, 10, 11],

//   [1, 5, 9],
//   [5, 11, 4],
//   [11, 10, 2],
//   [10, 7, 6],
//   [7, 1, 8],

//   [3, 9, 4],
//   [3, 4, 2],
//   [3, 2, 6],
//   [3, 6, 8],
//   [3, 8, 9],

//   [4, 9, 5],
//   [2, 4, 11],
//   [6, 2, 10],
//   [8, 6, 7],
//   [9, 8, 1],
// ];

// function normalizePoint(
//   point: Point3D,
// ): Point3D {
//   const length =
//     Math.sqrt(
//       point.x ** 2 +
//       point.y ** 2 +
//       point.z ** 2,
//     );

//   return {
//     x: point.x / length,
//     y: point.y / length,
//     z: point.z / length,
//   };
// }

// function midpoint(
//   first: Point3D,
//   second: Point3D,
// ): Point3D {
//   return normalizePoint({
//     x:
//       (first.x + second.x) /
//       2,

//     y:
//       (first.y + second.y) /
//       2,

//     z:
//       (first.z + second.z) /
//       2,
//   });
// }

// function createSphereMesh() {
//   const vertices =
//     BASE_VERTICES.map(
//       normalizePoint,
//     );

//   const midpointCache =
//     new Map<string, number>();

//   function getMidpointIndex(
//     firstIndex: number,
//     secondIndex: number,
//   ) {
//     const low =
//       Math.min(
//         firstIndex,
//         secondIndex,
//       );

//     const high =
//       Math.max(
//         firstIndex,
//         secondIndex,
//       );

//     const key =
//       `${low}:${high}`;

//     const existing =
//       midpointCache.get(
//         key,
//       );

//     if (
//       existing !== undefined
//     ) {
//       return existing;
//     }

//     const point =
//       midpoint(
//         vertices[firstIndex],
//         vertices[secondIndex],
//       );

//     const index =
//       vertices.length;

//     vertices.push(
//       point,
//     );

//     midpointCache.set(
//       key,
//       index,
//     );

//     return index;
//   }

//   const faces: Face[] = [];

//   BASE_FACES.forEach(
//     ([a, b, c]) => {
//       const ab =
//         getMidpointIndex(
//           a,
//           b,
//         );

//       const bc =
//         getMidpointIndex(
//           b,
//           c,
//         );

//       const ca =
//         getMidpointIndex(
//           c,
//           a,
//         );

//       faces.push(
//         [a, ab, ca],
//         [b, bc, ab],
//         [c, ca, bc],
//         [ab, bc, ca],
//       );
//     },
//   );

//   const edgeKeys =
//     new Set<string>();

//   const edges: Edge[] = [];

//   function addEdge(
//     first: number,
//     second: number,
//   ) {
//     const low =
//       Math.min(
//         first,
//         second,
//       );

//     const high =
//       Math.max(
//         first,
//         second,
//       );

//     const key =
//       `${low}:${high}`;

//     if (
//       edgeKeys.has(key)
//     ) {
//       return;
//     }

//     edgeKeys.add(key);

//     edges.push([
//       low,
//       high,
//     ]);
//   }

//   faces.forEach(
//     ([a, b, c]) => {
//       addEdge(a, b);
//       addEdge(b, c);
//       addEdge(c, a);
//     },
//   );

//   return {
//     vertices,
//     edges,
//   };
// }

// const sphereMesh =
//   createSphereMesh();

// /*
//  * Static 3D orientation.
//  *
//  * مش مخليين المجسم face-on بشكل ممل.
//  * بنميله قليلًا حتى تظهر الـdepth.
//  */
// function rotatePoint(
//   point: Point3D,
// ): Point3D {
//   const rotateX =
//     0.28;

//   const rotateY =
//     -0.42;

//   const cosX =
//     Math.cos(
//       rotateX,
//     );

//   const sinX =
//     Math.sin(
//       rotateX,
//     );

//   const cosY =
//     Math.cos(
//       rotateY,
//     );

//   const sinY =
//     Math.sin(
//       rotateY,
//     );

//   const yAfterX =
//     point.y * cosX -
//     point.z * sinX;

//   const zAfterX =
//     point.y * sinX +
//     point.z * cosX;

//   const xAfterY =
//     point.x * cosY +
//     zAfterX * sinY;

//   const zAfterY =
//     -point.x * sinY +
//     zAfterX * cosY;

//   return {
//     x: xAfterY,
//     y: yAfterX,
//     z: zAfterY,
//   };
// }

// const projectedVertices =
//   sphereMesh.vertices.map(
//     (vertex) => {
//       const rotated =
//         rotatePoint(
//           vertex,
//         );

//       return {
//         x:
//           120 +
//           rotated.x * 91,

//         y:
//           120 -
//           rotated.y * 91,

//         z:
//           rotated.z,
//       };
//     },
//   );

// const sortedEdges =
//   [...sphereMesh.edges].sort(
//     (
//       [firstA, firstB],
//       [secondA, secondB],
//     ) => {
//       const firstDepth =
//         (
//           projectedVertices[
//             firstA
//           ].z +
//           projectedVertices[
//             firstB
//           ].z
//         ) / 2;

//       const secondDepth =
//         (
//           projectedVertices[
//             secondA
//           ].z +
//           projectedVertices[
//             secondB
//           ].z
//         ) / 2;

//       return (
//         firstDepth -
//         secondDepth
//       );
//     },
//   );

// export interface BrandSphereProps {
//   className?: string;

//   style?: CSSProperties;

//   animated?: boolean;

//   decorative?: boolean;

//   ariaLabel?: string;

//   /*
//    * Show restaurant / food
//    * decorations on selected nodes.
//    *
//    * default = false
//    *
//    * حتى اللوجو الصغير يضل clean.
//    */
//   showRestaurantIcons?: boolean;
// }

// export function BrandSphere({
//   className,
//   style,

//   animated = false,

//   decorative = true,

//   ariaLabel =
//     "Onsetway geometric sphere",

//   showRestaurantIcons =
//     false,
// }: BrandSphereProps) {
//   const rawId =
//     useId();

//   const id =
//     rawId.replace(
//       /:/g,
//       "",
//     );

//   const strokeGradientId =
//     `${id}-stroke`;

//   const nodeGradientId =
//     `${id}-node`;

//   const shadowId =
//     `${id}-shadow`;

//   return (
//     <svg
//       viewBox="0 0 240 240"
//       className={
//         className
//       }
//       style={style}
//       aria-hidden={
//         decorative
//           ? true
//           : undefined
//       }
//       role={
//         decorative
//           ? undefined
//           : "img"
//       }
//       aria-label={
//         decorative
//           ? undefined
//           : ariaLabel
//       }
//     >
//       <defs>
//         <linearGradient
//           id={
//             strokeGradientId
//           }
//           x1="0%"
//           y1="0%"
//           x2="100%"
//           y2="100%"
//         >
//           <stop
//             offset="0%"
//             stopColor="var(--brand-logo-highlight)"
//           />

//           <stop
//             offset="45%"
//             stopColor="var(--brand-logo-secondary)"
//           />

//           <stop
//             offset="100%"
//             stopColor="var(--brand-logo-deep)"
//           />
//         </linearGradient>

//         <radialGradient
//           id={
//             nodeGradientId
//           }
//           cx="35%"
//           cy="28%"
//           r="75%"
//         >
//           <stop
//             offset="0%"
//             stopColor="var(--brand-logo-highlight)"
//           />

//           <stop
//             offset="35%"
//             stopColor="var(--brand-logo-secondary)"
//           />

//           <stop
//             offset="100%"
//             stopColor="var(--brand-logo-deep)"
//           />
//         </radialGradient>

//         <filter
//           id={
//             shadowId
//           }
//           x="-30%"
//           y="-30%"
//           width="160%"
//           height="160%"
//         >
//           <feDropShadow
//             dx="0"
//             dy="1"
//             stdDeviation="1.4"
//             floodColor="var(--brand-logo-shadow)"
//             floodOpacity="0.28"
//           />
//         </filter>
//       </defs>

//       <style>
//         {`
//           @keyframes onsetway-brand-spin {
//             from {
//               transform: rotate(0deg);
//             }

//             to {
//               transform: rotate(360deg);
//             }
//           }

//           .onsetway-brand-spin {
//             transform-box: fill-box;
//             transform-origin: center;
//             animation:
//               onsetway-brand-spin
//               34s
//               linear
//               infinite;
//           }

//           @media (
//             prefers-reduced-motion:
//             reduce
//           ) {
//             .onsetway-brand-spin {
//               animation: none;
//             }
//           }
//         `}
//       </style>

//       <g
//         className={
//           animated
//             ? "onsetway-brand-spin"
//             : undefined
//         }
//         filter={
//           `url(#${shadowId})`
//         }
//       >
//         {/* Outer sphere boundary */}
//         <circle
//           cx="120"
//           cy="120"
//           r="93"
//           fill="none"
//           stroke={
//             `url(#${strokeGradientId})`
//           }
//           strokeWidth="1.8"
//           opacity="0.7"
//         />

//         {/* Network edges */}
//         {sortedEdges.map(
//           (
//             [
//               firstIndex,
//               secondIndex,
//             ],
//             index,
//           ) => {
//             const first =
//               projectedVertices[
//                 firstIndex
//               ];

//             const second =
//               projectedVertices[
//                 secondIndex
//               ];

//             const depth =
//               (
//                 first.z +
//                 second.z
//               ) / 2;

//             const normalizedDepth =
//               (depth + 1) / 2;

//             const opacity =
//               0.18 +
//               normalizedDepth *
//                 0.75;

//             const strokeWidth =
//               0.85 +
//               normalizedDepth *
//                 1.25;

//             return (
//               <line
//                 key={index}
//                 x1={first.x}
//                 y1={first.y}
//                 x2={second.x}
//                 y2={second.y}
//                 stroke={
//                   `url(#${strokeGradientId})`
//                 }
//                 strokeWidth={
//                   strokeWidth
//                 }
//                 strokeLinecap="round"
//                 opacity={
//                   opacity
//                 }
//                 vectorEffect="non-scaling-stroke"
//               />
//             );
//           },
//         )}

//         {/* Nodes */}
//         {/* ==================================
//     NODES
//    ================================== */}
// {projectedVertices.map(
//   (
//     point,
//     index,
//   ) => {
//     const normalizedDepth =
//       (point.z + 1) /
//       2;

//     /*
//      * Original node radius.
//      */
//     const baseRadius =
//       2.2 +
//       normalizedDepth *
//         2.1;

//     /*
//      * Is this node one of our
//      * Restaurant feature nodes?
//      */
//     const decoration =
//       showRestaurantIcons
//         ? RESTAURANT_NODE_DECORATIONS[
//             index
//           ]
//         : undefined;

//     /*
//      * Restaurant nodes are larger.
//      *
//      * Important:
//      * Same x/y as original node.
//      * فقط radius أكبر.
//      */
//     const radius =
//       decoration
//         ? baseRadius *
//           decoration.scale
//         : baseRadius;

//     const opacity =
//       0.45 +
//       normalizedDepth *
//         0.55;

//     return (
//       <g
//         key={index}
//         opacity={
//           opacity
//         }
//       >
//         {/* ==================================
//             NODE BODY
//            ================================== */}

//         {/* Outer halo only for restaurant node */}
//         {decoration && (
//           <circle
//             cx={
//               point.x
//             }
//             cy={
//               point.y
//             }
//             r={
//               radius +
//               1.25
//             }
//             fill="var(--brand-logo-highlight)"
//             opacity="0.11"
//           />
//         )}

//         {/* Actual node */}
//         <circle
//           cx={
//             point.x
//           }
//           cy={
//             point.y
//           }
//           r={
//             radius
//           }
//           fill={
//             `url(#${nodeGradientId})`
//           }
//           stroke={
//             decoration
//               ? "var(--brand-logo-primary)"
//               : "none"
//           }
//           strokeWidth={
//             decoration
//               ? 0.45
//               : undefined
//           }
//         />

//         {/* ==================================
//             RESTAURANT ICON
//            ================================== */}

//         {decoration && (
//           <RestaurantNodeGlyph
//             icon={
//               decoration.icon
//             }
//             x={
//               point.x
//             }
//             y={
//               point.y
//             }
//             size={
//               radius *
//               1.95
//             }
//           />
//         )}

//         {/* ==================================
//             METALLIC HIGHLIGHT
//            ================================== */}

//         {point.z >
//           0.15 && (
//           <circle
//             cx={
//               point.x -
//               radius *
//                 0.24
//             }
//             cy={
//               point.y -
//               radius *
//                 0.28
//             }
//             r={
//               Math.max(
//                 0.55,
//                 radius *
//                   (
//                     decoration
//                       ? 0.10
//                       : 0.22
//                   ),
//               )
//             }
//             fill="var(--brand-logo-highlight)"
//             opacity={
//               decoration
//                 ? 0.48
//                 : 0.85
//             }
//           />
//         )}
//       </g>
//     );
//   },
// )}
//       </g>
//     </svg>
//   );
// }

// without icons 
import {
  useId,
  type CSSProperties,
} from "react";

type Point3D = {
  x: number;
  y: number;
  z: number;
};

type Face = [
  number,
  number,
  number,
];

type Edge = [
  number,
  number,
];

const PHI =
  (1 + Math.sqrt(5)) / 2;

/*
 * Base Icosahedron.
 *
 * هاي النقاط هي أساس المجسم.
 * بعدين بنعمل subdivision حتى نحصل
 * على network أغنى وأقرب للهوية.
 */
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

function normalizePoint(
  point: Point3D,
): Point3D {
  const length =
    Math.sqrt(
      point.x ** 2 +
      point.y ** 2 +
      point.z ** 2,
    );

  return {
    x: point.x / length,
    y: point.y / length,
    z: point.z / length,
  };
}

function midpoint(
  first: Point3D,
  second: Point3D,
): Point3D {
  return normalizePoint({
    x:
      (first.x + second.x) /
      2,

    y:
      (first.y + second.y) /
      2,

    z:
      (first.z + second.z) /
      2,
  });
}

function createSphereMesh() {
  const vertices =
    BASE_VERTICES.map(
      normalizePoint,
    );

  const midpointCache =
    new Map<string, number>();

  function getMidpointIndex(
    firstIndex: number,
    secondIndex: number,
  ) {
    const low =
      Math.min(
        firstIndex,
        secondIndex,
      );

    const high =
      Math.max(
        firstIndex,
        secondIndex,
      );

    const key =
      `${low}:${high}`;

    const existing =
      midpointCache.get(
        key,
      );

    if (
      existing !== undefined
    ) {
      return existing;
    }

    const point =
      midpoint(
        vertices[firstIndex],
        vertices[secondIndex],
      );

    const index =
      vertices.length;

    vertices.push(
      point,
    );

    midpointCache.set(
      key,
      index,
    );

    return index;
  }

  const faces: Face[] = [];

  BASE_FACES.forEach(
    ([a, b, c]) => {
      const ab =
        getMidpointIndex(
          a,
          b,
        );

      const bc =
        getMidpointIndex(
          b,
          c,
        );

      const ca =
        getMidpointIndex(
          c,
          a,
        );

      faces.push(
        [a, ab, ca],
        [b, bc, ab],
        [c, ca, bc],
        [ab, bc, ca],
      );
    },
  );

  const edgeKeys =
    new Set<string>();

  const edges: Edge[] = [];

  function addEdge(
    first: number,
    second: number,
  ) {
    const low =
      Math.min(
        first,
        second,
      );

    const high =
      Math.max(
        first,
        second,
      );

    const key =
      `${low}:${high}`;

    if (
      edgeKeys.has(key)
    ) {
      return;
    }

    edgeKeys.add(key);

    edges.push([
      low,
      high,
    ]);
  }

  faces.forEach(
    ([a, b, c]) => {
      addEdge(a, b);
      addEdge(b, c);
      addEdge(c, a);
    },
  );

  return {
    vertices,
    edges,
  };
}

const sphereMesh =
  createSphereMesh();

/*
 * Static 3D orientation.
 *
 * مش مخليين المجسم face-on بشكل ممل.
 * بنميله قليلًا حتى تظهر الـdepth.
 */
function rotatePoint(
  point: Point3D,
): Point3D {
  const rotateX =
    0.28;

  const rotateY =
    -0.42;

  const cosX =
    Math.cos(
      rotateX,
    );

  const sinX =
    Math.sin(
      rotateX,
    );

  const cosY =
    Math.cos(
      rotateY,
    );

  const sinY =
    Math.sin(
      rotateY,
    );

  const yAfterX =
    point.y * cosX -
    point.z * sinX;

  const zAfterX =
    point.y * sinX +
    point.z * cosX;

  const xAfterY =
    point.x * cosY +
    zAfterX * sinY;

  const zAfterY =
    -point.x * sinY +
    zAfterX * cosY;

  return {
    x: xAfterY,
    y: yAfterX,
    z: zAfterY,
  };
}

const projectedVertices =
  sphereMesh.vertices.map(
    (vertex) => {
      const rotated =
        rotatePoint(
          vertex,
        );

      return {
        x:
          120 +
          rotated.x * 91,

        y:
          120 -
          rotated.y * 91,

        z:
          rotated.z,
      };
    },
  );

const sortedEdges =
  [...sphereMesh.edges].sort(
    (
      [firstA, firstB],
      [secondA, secondB],
    ) => {
      const firstDepth =
        (
          projectedVertices[
            firstA
          ].z +
          projectedVertices[
            firstB
          ].z
        ) / 2;

      const secondDepth =
        (
          projectedVertices[
            secondA
          ].z +
          projectedVertices[
            secondB
          ].z
        ) / 2;

      return (
        firstDepth -
        secondDepth
      );
    },
  );

export interface BrandSphereProps {
  className?: string;

  style?: CSSProperties;

  animated?: boolean;

  decorative?: boolean;

  ariaLabel?: string;
}

export function BrandSphere({
  className,
  style,
  animated = false,
  decorative = true,
  ariaLabel =
    "Onsetway geometric sphere",
}: BrandSphereProps) {
  const rawId =
    useId();

  const id =
    rawId.replace(
      /:/g,
      "",
    );

  const strokeGradientId =
    `${id}-stroke`;

  const nodeGradientId =
    `${id}-node`;

  const shadowId =
    `${id}-shadow`;

  return (
    <svg
      viewBox="0 0 240 240"
      className={
        className
      }
      style={style}
      aria-hidden={
        decorative
          ? true
          : undefined
      }
      role={
        decorative
          ? undefined
          : "img"
      }
      aria-label={
        decorative
          ? undefined
          : ariaLabel
      }
    >
      <defs>
        <linearGradient
          id={
            strokeGradientId
          }
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop
            offset="0%"
            stopColor="var(--brand-logo-highlight)"
          />

          <stop
            offset="45%"
            stopColor="var(--brand-logo-secondary)"
          />

          <stop
            offset="100%"
            stopColor="var(--brand-logo-deep)"
          />
        </linearGradient>

        <radialGradient
          id={
            nodeGradientId
          }
          cx="35%"
          cy="28%"
          r="75%"
        >
          <stop
            offset="0%"
            stopColor="var(--brand-logo-highlight)"
          />

          <stop
            offset="35%"
            stopColor="var(--brand-logo-secondary)"
          />

          <stop
            offset="100%"
            stopColor="var(--brand-logo-deep)"
          />
        </radialGradient>

        <filter
          id={
            shadowId
          }
          x="-30%"
          y="-30%"
          width="160%"
          height="160%"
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

      <style>
        {`
          @keyframes onsetway-brand-spin {
            from {
              transform: rotate(0deg);
            }

            to {
              transform: rotate(360deg);
            }
          }

          .onsetway-brand-spin {
            transform-box: fill-box;
            transform-origin: center;
            animation:
              onsetway-brand-spin
              34s
              linear
              infinite;
          }

          @media (
            prefers-reduced-motion:
            reduce
          ) {
            .onsetway-brand-spin {
              animation: none;
            }
          }
        `}
      </style>

      <g
        className={
          animated
            ? "onsetway-brand-spin"
            : undefined
        }
        filter={
          `url(#${shadowId})`
        }
      >
        {/* Outer sphere boundary */}
        <circle
          cx="120"
          cy="120"
          r="93"
          fill="none"
          stroke={
            `url(#${strokeGradientId})`
          }
          strokeWidth="1.8"
          opacity="0.7"
        />

        {/* Network edges */}
        {sortedEdges.map(
          (
            [
              firstIndex,
              secondIndex,
            ],
            index,
          ) => {
            const first =
              projectedVertices[
                firstIndex
              ];

            const second =
              projectedVertices[
                secondIndex
              ];

            const depth =
              (
                first.z +
                second.z
              ) / 2;

            const normalizedDepth =
              (depth + 1) / 2;

            const opacity =
              0.18 +
              normalizedDepth *
                0.75;

            const strokeWidth =
              0.85 +
              normalizedDepth *
                1.25;

            return (
              <line
                key={index}
                x1={first.x}
                y1={first.y}
                x2={second.x}
                y2={second.y}
                stroke={
                  `url(#${strokeGradientId})`
                }
                strokeWidth={
                  strokeWidth
                }
                strokeLinecap="round"
                opacity={
                  opacity
                }
                vectorEffect="non-scaling-stroke"
              />
            );
          },
        )}

        {/* Nodes */}
        {projectedVertices.map(
          (
            point,
            index,
          ) => {
            const normalizedDepth =
              (point.z + 1) /
              2;

            const radius =
              2.2 +
              normalizedDepth *
                2.1;

            const opacity =
              0.45 +
              normalizedDepth *
                0.55;

            return (
              <g
                key={index}
                opacity={
                  opacity
                }
              >
                <circle
                  cx={
                    point.x
                  }
                  cy={
                    point.y
                  }
                  r={
                    radius
                  }
                  fill={
                    `url(#${nodeGradientId})`
                  }
                />

                {point.z >
                  0.15 && (
                  <circle
                    cx={
                      point.x -
                      radius * 0.24
                    }
                    cy={
                      point.y -
                      radius * 0.28
                    }
                    r={
                      Math.max(
                        0.55,
                        radius *
                          0.22,
                      )
                    }
                    fill="var(--brand-logo-highlight)"
                    opacity="0.85"
                  />
                )}
              </g>
            );
          },
        )}
      </g>
    </svg>
  );
}