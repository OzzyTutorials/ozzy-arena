"use client";

import {useEffect, useRef, useState, type PointerEvent} from "react";
import {Activities, TryNumber, action, panel, tuple} from "@/components/math/WorkshopTools";
import {compareVectors, geometryQuestion, norms} from "@/lib/geometry";
import type {Pair} from "@/lib/linear";

const coordinateLimit = 3;
const cyan = "#4de5ff", violet = "#d4aaff", amber = "#ffb969";
const print = (v: Pair) => tuple(v.map(String));
const round = (value: number) => Number(value.toFixed(4));
const length = (squared: number) => Number.isInteger(Math.sqrt(squared)) ? String(Math.sqrt(squared)) : "√" + squared;

type DrawPlane = {
  context: CanvasRenderingContext2D;
  point: (p: Pair) => Pair;
  path: (ps: Pair[], color: string, width?: number, dashed?: boolean) => void;
};

function Plane({label, range, draw, onPointer}: {
  label: string; range: number; draw: (plane: DrawPlane) => void;
  onPointer?: (position: Pair, start: boolean, pointerId: number) => boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const active = useRef<number | null>(null);
  const center = 320;
  const unit = 280 / range;
  const point = ([x, y]: Pair): Pair => [center + unit * x, center - unit * y];
  useEffect(() => {
    const context = ref.current?.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, 640, 640);
    function path(ps: Pair[], color: string, width = 2, dashed = false) {
      context!.beginPath();
      context!.setLineDash(dashed ? [10, 7] : []);
      context!.strokeStyle = color;
      context!.lineWidth = width;
      ps.forEach((p, i) => {
        if (i) context!.lineTo(...point(p));
        else context!.moveTo(...point(p));
      });
      context!.stroke();
      context!.setLineDash([]);
    }
    for (let i = -range; i <= range; i++) {
      const color = i === 0 ? "#7d929f" : "#233c4a";
      path([[i, -range], [i, range]], color);
      path([[-range, i], [range, i]], color);
    }
    context.fillStyle = "#bccbd6";
    context.font = "22px system-ui";
    for (const i of [-range, -1, 1, range]) {
      const [x] = point([i, 0]);
      const [, y] = point([0, i]);
      context.fillText(String(i), x - 8, center + 25);
      context.fillText(String(i), center + 8, y + 7);
    }
    draw({context, point, path});
  });

  function move(event: PointerEvent<HTMLCanvasElement>, start: boolean) {
    if (!onPointer || (start ? active.current !== null : active.current !== event.pointerId)) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width * 640 - center) / unit;
    const y = (center - (event.clientY - box.top) / box.height * 640) / unit;
    if (onPointer([x, y], start, event.pointerId) && start) {
      active.current = event.pointerId;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  }

  return <canvas ref={ref} width={640} height={640} role="img" aria-label={label}
    className={"mx-auto block w-full max-w-sm rounded-lg bg-[#081520] "+(onPointer ? "touch-none cursor-grab" : "")}
    onPointerDown={onPointer ? event => move(event, true) : undefined}
    onPointerMove={onPointer ? event => move(event, false) : undefined}
    onLostPointerCapture={() => {active.current = null;}}/>;
}

function arrow(plane: DrawPlane, vector: Pair, name: string, color: string) {
  const {context, path, point} = plane;
  const [x, y] = point(vector);
  if (vector[0] || vector[1]) {
    path([[0, 0], vector], color, 5);
    const angle = Math.atan2(-vector[1], vector[0]);
    context.beginPath();
    context.moveTo(x, y);
    for (const shift of [-0.45, 0.45]) {
      context.lineTo(x - 21 * Math.cos(angle + shift), y - 21 * Math.sin(angle + shift));
    }
    context.closePath();
    context.fillStyle = color;
    context.fill();
  }
  context.fillStyle = color;
  context.font = "bold 25px system-ui";
  context.fillText(name, x + (vector[0] > 0 ? -32 : 12), y + (name === "v" ? 30 : -12));
}

function VectorControls({name, value, change, color}: {name: string; value: Pair; change: (p: Pair) => void; color: string}) {
  return <fieldset className="space-y-1">
    <legend className="font-semibold" style={{color}}>{name} = {print(value)}</legend>
    <div className="grid grid-cols-2 gap-3">
      {(["x", "y"] as const).map((axis, index) =>
        <label className="text-sm" key={axis}>{axis} coordinate
          <input type="range" className="ozzy-slider block w-full" aria-label={name+" "+axis+" coordinate"}
            min={-coordinateLimit} max={coordinateLimit} value={value[index]}
            onChange={e => change(index === 0 ? [Number(e.target.value), value[1]] : [value[0], Number(e.target.value)])}/>
        </label>)}
    </div>
  </fieldset>;
}

const presets: {name: string; u: Pair; v: Pair}[] = [
  {name: "Right angle", u: [2, 1], v: [-1, 2]},
  {name: "Opposite directions", u: [2, 1], v: [-2, -1]},
  {name: "Same direction", u: [2, 0], v: [3, 0]},
  {name: "Zero vector", u: [0, 0], v: [1, 2]},
];

function Similarity() {
  const [u, setU] = useState<Pair>(presets[0].u);
  const [v, setV] = useState<Pair>(presets[0].v);
  const [weight, setWeight] = useState(1);
  const [weightedView, setWeightedView] = useState(false);
  const dragging = useRef<"u" | "v" | null>(null);
  const read = compareVectors(u, v, weight);
  const degrees = read.degrees === null ? "Undefined" : round(read.degrees) + "°";
  const transform = (p: Pair): Pair => weightedView ? [p[0], Math.sqrt(weight) * p[1]] : p;
  const metric = weight === 1 ? "Euclidean" : "weighted";
  const snap = (p: Pair): Pair => [
    Math.max(-coordinateLimit, Math.min(coordinateLimit, Math.round(p[0]))),
    Math.max(-coordinateLimit, Math.min(coordinateLimit, Math.round(p[1]))),
  ];
  function pointer(p: Pair, start: boolean) {
    if (start) {
      const du = Math.hypot(p[0] - u[0], p[1] - u[1]);
      const dv = Math.hypot(p[0] - v[0], p[1] - v[1]);
      if (Math.min(du, dv) > 0.6) return false;
      dragging.current = du < dv ? "u" : "v";
    } else if (dragging.current === "u") setU(snap(p));
    else if (dragging.current === "v") setV(snap(p));
    return true;
  }
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Geometry of similarity</h2>
    <p>Start with two perpendicular vectors. Predict what happens to their angle when a change in y counts four times as much in the squared length.</p>
    <div className="grid gap-6 lg:grid-cols-2">
      <figure className="min-w-0 space-y-2">
        <Plane range={weightedView ? 6 : 3} onPointer={weightedView ? undefined : pointer}
          label={metric+" comparison of u "+print(u)+" and v "+print(v)+". Angle "+degrees}
          draw={plane => {
            const a = transform(u), b = transform(v);
            plane.path([a, b], "#95a6b5", 3, true);
            arrow(plane, a, "u", cyan);
            arrow(plane, b, "v", violet);
          }}/>
        <figcaption className="text-sm text-ozzy-dim">
          {weightedView
            ? "The plot scales y by √w. Euclidean lengths and angles here equal the weighted lengths and angles of the inputs."
            : "The plot shows the original coordinates. Drag an endpoint or use the labelled sliders."}
        </figcaption>
      </figure>
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {presets.map(p => <button className={action} key={p.name} onClick={() => {setU(p.u); setV(p.v); setWeight(1); setWeightedView(false);}}>{p.name}</button>)}
        </div>
        <VectorControls name="u" color={cyan} value={u} change={setU}/>
        <VectorControls name="v" color={violet} value={v} change={setV}/>
        <label className="text-sm block">Vertical weight w = {weight}
          <input className="ozzy-slider block w-full" aria-label="Vertical weight" type="range" min={1} max={4}
            value={weight} onChange={e => setWeight(Number(e.target.value))}/>
        </label>
        <button className={action} aria-pressed={weightedView} onClick={() => setWeightedView(!weightedView)}>Show weighted coordinates</button>
      </div>
    </div>
    <div role="status" className="space-y-2 rounded-xl bg-black/40 p-4">
      <p className="font-mono break-words">⟨u,v⟩ = u₁v₁ + {weight}u₂v₂ = {read.dot}</p>
      <p>Lengths {length(read.uSquared)} and {length(read.vSquared)}. Distance {length(read.distanceSquared)}.</p>
      <p>Angle {degrees.toLowerCase()}. Cosine similarity {read.cosine === null ? "undefined" : round(read.cosine)}.</p>
      <p>{read.cosine === null ? "The zero vector is orthogonal to every vector by the inner product test. An angle and cosine require two nonzero vectors."
        : read.orthogonal ? "The inner product vanishes, so the vectors are perpendicular in this geometry."
        : read.dot < 0 ? "A negative inner product gives an obtuse or straight angle."
        : "A positive inner product gives an acute or zero angle."}</p>
      <p>Unit vector along u {read.uSquared ? "= "+print(u)+" ÷ "+length(read.uSquared) : "is undefined for zero"}. Unit vector along v {read.vSquared ? "= "+print(v)+" ÷ "+length(read.vSquared) : "is undefined for zero"}.</p>
    </div>
    <details>
      <summary className="cursor-pointer text-ozzy-cyan">Check the two inequalities with these vectors</summary>
      <div className="mt-3 space-y-2">
        <p>Cauchy–Schwarz gives |⟨u,v⟩| ≤ ‖u‖‖v‖. Squaring gives {read.dot ** 2} {read.cauchyEquality ? "=" : "<"} {read.boundSquared}. Equality occurs when the vectors are linearly dependent, including when either is zero.</p>
        <p>The triangle inequality gives ‖u + v‖ ≤ ‖u‖ + ‖v‖. Here {length(read.sumSquared)} {read.triangleEquality ? "=" : "<"} {length(read.uSquared)} + {length(read.vSquared)}. Equality occurs when the nonzero vectors point in the same direction or either vector is zero.</p>
      </div>
    </details>
  </section>;
}

function Norms() {
  const [p, set] = useState<Pair>([1, 1]);
  const [radius, grow] = useState(1);
  const {one, twoSquared, infinity} = norms(p);
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Three ways to measure distance</h2>
    <p>Predict which regions contain (1, 1) at radius 1. Then move the point or expand all three regions together.</p>
    <div className="grid gap-6 lg:grid-cols-2">
      <figure className="min-w-0 space-y-2">
        <Plane range={3} label={"Norm balls of radius "+radius+". L1 diamond, L2 circle, L infinity square. Point "+print(p)}
          draw={plane => {
            const {context, point, path} = plane;
            const r = radius;
            path([[-r,-r],[-r,r],[r,r],[r,-r],[-r,-r]], violet, 4, true);
            context.beginPath();
            const [cx, cy] = point([0,0]);
            context.arc(cx, cy, Math.abs(point([r,0])[0] - cx), 0, 2 * Math.PI);
            context.strokeStyle = cyan;
            context.lineWidth = 4;
            context.stroke();
            path([[0,r],[r,0],[0,-r],[-r,0],[0,r]], amber, 5);
            arrow(plane, p, "p", "#f3f7fb");
          }}/>
        <figcaption className="text-sm">Diamond · L¹. Circle · L². Dashed square · L∞.</figcaption>
      </figure>
      <div className="space-y-3 min-w-0">
        <VectorControls name="p" value={p} color="#f3f7fb" change={set}/>
        <label className="text-sm block">Radius = {radius}
          <input type="range" className="ozzy-slider block w-full" aria-label="Ball radius" min={1} max={3} value={radius}
            onChange={e => grow(Number(e.target.value))}/>
        </label>
        <ul role="status" className="space-y-2 rounded-xl bg-black/40 p-4">
          <li><strong style={{color: amber}}>L¹ distance</strong> {one}. {one <= radius ? "Inside or on" : "Outside"} the diamond.</li>
          <li><strong style={{color: cyan}}>L² distance</strong> {length(twoSquared)}. {twoSquared <= radius ** 2 ? "Inside or on" : "Outside"} the circle.</li>
          <li><strong style={{color: violet}}>L∞ distance</strong> {infinity}. {infinity <= radius ? "Inside or on" : "Outside"} the square.</li>
        </ul>
        <p>Distances from the origin equal norms. For any two points, take the norm of their difference.</p>
      </div>
    </div>
    <details>
      <summary className="cursor-pointer text-ozzy-cyan">Can changing the norm change the nearest neighbour?</summary>
      <p className="mt-2">Compare (3, 0) and (2, 2) from the origin. In L¹ their distances are 3 and 4, so (3, 0) is nearer. In L² their distances are 3 and √8, so (2, 2) is nearer. In L∞ the distances are 3 and 2, also favouring (2, 2).</p>
    </details>
  </section>;
}

function Practice() {
  const [index, setIndex] = useState(0);
  return <section className={panel}>
    <h2 className="text-2xl font-semibold">Practise lengths and inner products</h2>
    <TryNumber key={index} {...geometryQuestion(index)}/>
    <div className="flex flex-wrap gap-2">
      <button className={action} disabled={index === 0} onClick={() => setIndex(index - 1)}>Previous</button>
      <button className={action} onClick={() => setIndex(index + 1)}>Next question</button>
    </div>
  </section>;
}

export function GeometryStudio() {
  return <Activities items={[
    {name: "Similarity", body: <Similarity/>},
    {name: "Norm comparison", body: <Norms/>},
    {name: "Practice", body: <Practice/>},
  ]}/>;
}
