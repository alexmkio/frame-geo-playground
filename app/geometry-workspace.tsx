"use client";

import { RotateCcw } from "lucide-react";
import {
  type ChangeEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  getBikeProfilesSnapshot,
  getServerBikeProfilesSnapshot,
  parseBikeProfiles,
  persistBikeProfiles,
  subscribeToBikeProfiles,
} from "./bike-profiles";
import {
  DEFAULT_SETUP,
  deriveGeometry,
  parseBikeGeometryImport,
  toBikeGeometryExport,
  toRoundedBikeGeometryExport,
  validateBikeSetup,
  type BikeSetup,
  type BikeGeometryExport,
  type DerivedGeometry,
  type Point,
} from "./geometry-model";
import {
  MEASUREMENT_DEFINITIONS,
  formatMeasurement,
  isMeasurementVisible,
  measurementStep,
  measurementDescription,
  normalizeMeasurement,
  type Category,
  type MeasurementDefinition,
  type MeasurementKey,
  type MeasurementUnit,
} from "./geometry-measurements";

type Measurement = {
  title: string;
  description: string;
  value: string;
};
type MeasurementItem = MeasurementDefinition & {
  value: number;
  displayValue: string;
  position: Point;
  anchorPoint: Point;
};

const CATEGORY_LABELS: Array<{
  id: Category;
  label: string;
  color: string;
}> = [
  { id: "measure", label: "Measure", color: "mint" },
  { id: "frame", label: "Frame geometry", color: "amber" },
  { id: "components", label: "Components", color: "blue" },
  { id: "bikeFit", label: "Bike fit", color: "violet" },
  { id: "quickFit", label: "Quick fit", color: "rose" },
  { id: "extra", label: "Extra", color: "slate" },
];

const CATEGORY_DEFAULTS: Record<Category, boolean> = {
  measure: false,
  frame: true,
  components: false,
  bikeFit: false,
  quickFit: false,
  extra: false,
};

const CANVAS = {
  width: 1024,
  height: 500,
  baseline: 438,
  scale: 0.44,
};

function screenNumber(value: number) {
  return Math.round(value * 1000) / 1000;
}

function pointOnCanvas(point: Point, geometry: DerivedGeometry) {
  return {
    x: screenNumber(500 + point.x * CANVAS.scale),
    y: screenNumber(
      CANVAS.baseline -
        (geometry.bottomBracketHeight + point.y) * CANVAS.scale,
    ),
  };
}

function formatNumber(value: number, digits = 0) {
  return Number.isFinite(value) ? value.toFixed(digits) : "—";
}

function pointBetween(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function measurementAnchors(
  geometry: DerivedGeometry,
) {
  const bb = pointOnCanvas({ x: 0, y: 0 }, geometry);
  const rearHub = pointOnCanvas(geometry.rearHub, geometry);
  const frontHub = pointOnCanvas(geometry.frontHub, geometry);
  const headTubeBottom = pointOnCanvas(geometry.headTubeBottom, geometry);
  const headTubeTop = pointOnCanvas(geometry.headTubeTop, geometry);
  const topTubeHead = pointOnCanvas(geometry.topTubeHeadCenter, geometry);
  const seatTubeTop = pointOnCanvas(geometry.seatTubeTop, geometry);
  const seatTubeJunction = pointOnCanvas(geometry.seatTubeJunction, geometry);
  const saddle = pointOnCanvas(geometry.saddleTop, geometry);
  const handlebarTop = pointOnCanvas(geometry.handlebarTop, geometry);
  const handlebarBack = pointOnCanvas(geometry.handlebarBack, geometry);
  const stemBase = pointOnCanvas(geometry.stemBase, geometry);
  const seatpostTop = pointOnCanvas(geometry.seatpostTop, geometry);
  const crankForward = pointOnCanvas(geometry.crankForward, geometry);
  const stack = { x: bb.x - 34, y: (bb.y + headTubeTop.y) / 2 };
  const reach = { x: (bb.x + headTubeTop.x) / 2, y: headTubeTop.y - 24 };

  return {
    saddle,
    seatTubeTop,
    headTubeTop,
    headTubeBottom,
    handlebarBack,
    handlebarTop,
    stemBase,
    seatpostTop,
    rearHub,
    frontHub,
    forkMid: pointBetween(headTubeBottom, frontHub),
    steererMid: pointBetween(headTubeTop, stemBase),
    stemMid: pointBetween(stemBase, handlebarBack),
    crankForward,
    origin: { x: bb.x, y: CANVAS.baseline - 8 },
    bb,
    stack,
    reach,
    topTubeMid: pointBetween(seatTubeJunction, topTubeHead),
    topTubeHead,
    seatTubeMid: pointBetween(bb, seatTubeTop),
    chainStayMid: pointBetween(bb, rearHub),
    wheelBase: {
      x: (rearHub.x + frontHub.x) / 2,
      y: CANVAS.baseline - 24,
    },
    bottomBracketToFrontHub: pointBetween(bb, frontHub),
    headTubeMid: pointBetween(headTubeBottom, headTubeTop),
    trail: { x: frontHub.x + 14, y: frontHub.y + 8 },
  };
}

function buildMeasurementItems(
  setup: BikeSetup,
  geometry: DerivedGeometry,
): MeasurementItem[] {
  const exported = toBikeGeometryExport(setup);
  const anchors = measurementAnchors(geometry);
  return MEASUREMENT_DEFINITIONS.map((definition) => {
    const value: BikeGeometryExport[MeasurementKey] = exported[definition.key];
    const anchorPoint = anchors[definition.anchor];
    return {
      ...definition,
      value,
      displayValue: `${formatMeasurement(value, definition.unit)}${definition.unit === "°" ? "°" : ""}`,
      position: {
        x: screenNumber(anchorPoint.x + definition.offset.x),
        y: screenNumber(anchorPoint.y + definition.offset.y),
      },
      anchorPoint,
    };
  });
}

function layoutMeasurementItems(items: MeasurementItem[]) {
  const placed: Array<{
    left: number;
    right: number;
    top: number;
    bottom: number;
  }> = [];
  const directions = [
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 1, y: -1 },
    { x: 1, y: 1 },
    { x: -1, y: 1 },
    { x: -1, y: -1 },
  ];

  return items.map((item) => {
    const width = Math.max(24, item.displayValue.length * 7 + 6);
    const boundsAt = (position: Point) => ({
      left: position.x - width / 2,
      right: position.x + width / 2,
      top: position.y - 12,
      bottom: position.y + 4,
    });
    const candidates = [item.position];
    for (let radius = 18; radius <= 144; radius += 18) {
      for (const direction of directions) {
        candidates.push({
          x: item.position.x + direction.x * radius,
          y: item.position.y + direction.y * radius,
        });
      }
    }

    const position =
      candidates.find((candidate) => {
        const bounds = boundsAt(candidate);
        return (
          bounds.left >= 8 &&
          bounds.right <= CANVAS.width - 8 &&
          bounds.top >= 8 &&
          bounds.bottom <= CANVAS.height - 8 &&
          placed.every(
            (other) =>
              bounds.right + 4 <= other.left ||
              bounds.left - 4 >= other.right ||
              bounds.bottom + 3 <= other.top ||
              bounds.top - 3 >= other.bottom,
          )
        );
      }) ?? item.position;
    const bounds = boundsAt(position);
    placed.push(bounds);
    return { ...item, position };
  });
}

function Glyph({
  name,
  size = 18,
}: {
  name:
    | "bike"
    | "ruler"
    | "lock"
    | "unlock"
    | "download"
    | "upload"
    | "chevron";
  size?: number;
}) {
  const paths: Record<typeof name, ReactNode> = {
    bike: (
      <>
        <circle cx="6" cy="17" r="3" />
        <circle cx="18" cy="17" r="3" />
        <path d="m6 17 4-8 4 8H6Zm4-8h4l4 8m-8-8-2-3H5m7 3 2-3h3" />
      </>
    ),
    ruler: (
      <>
        <path d="m4 18 14-14 3 3L7 21l-3-3Z" />
        <path d="m12 7 2 2m-5 1 2 2m-5 1 2 2m9-10 2 2" />
      </>
    ),
    lock: (
      <>
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" />
      </>
    ),
    unlock: (
      <>
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 7.5-2m-3.5 10v2" />
      </>
    ),
    download: (
      <>
        <path d="M12 3v12m-5-5 5 5 5-5M4 20h16" />
      </>
    ),
    upload: (
      <>
        <path d="M12 16V4m-5 5 5-5 5 5M4 20h16" />
      </>
    ),
    chevron: <path d="m7 10 5 5 5-5" />,
  };

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function Parameter({
  id,
  label,
  value,
  unit,
  min,
  max,
  disabled = false,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  unit: MeasurementUnit;
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [draftValue, setDraftValue] = useState(formatMeasurement(value, unit));

  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setDraftValue(formatMeasurement(value, unit));
    }
  }, [unit, value]);

  return (
    <label className={`parameter-row${disabled ? " is-disabled" : ""}`}>
      <span className="parameter-name">{label}</span>
      <span className="parameter-input-wrap">
        <input
          ref={inputRef}
          aria-label={label}
          id={id}
          type="number"
          min={min}
          max={max}
          step={measurementStep(unit)}
          required
          value={draftValue}
          disabled={disabled}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            const rawValue = event.currentTarget.value;
            setDraftValue(rawValue);
            const nextValue = Number(rawValue);
            if (
              rawValue !== "" &&
              Number.isFinite(nextValue) &&
              nextValue >= min &&
              nextValue <= max
            ) {
              onChange(normalizeMeasurement(nextValue, unit));
            }
          }}
          onBlur={() => {
            const nextValue = Number(draftValue);
            if (
              draftValue !== "" &&
              Number.isFinite(nextValue) &&
              nextValue >= min &&
              nextValue <= max
            ) {
              onChange(normalizeMeasurement(nextValue, unit));
              setDraftValue(formatMeasurement(nextValue, unit));
            } else {
              inputRef.current?.reportValidity();
              setDraftValue(formatMeasurement(value, unit));
            }
          }}
        />
        <span className="parameter-unit">{unit}</span>
      </span>
    </label>
  );
}

function Readout({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div className="parameter-row readout-row">
      <span className="parameter-name">{label}</span>
      <span className="parameter-input-wrap">
        <span className="parameter-readout">{value}</span>
        <span className="parameter-unit">{unit}</span>
      </span>
    </div>
  );
}

function EditorSection({
  title,
  subtitle,
  children,
  open = true,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details className="editor-section" open={open}>
      <summary>
        <span className="section-title-block">
          <strong>{title}</strong>
          <small>{subtitle}</small>
        </span>
        <Glyph name="chevron" size={16} />
      </summary>
      <div className="section-fields">{children}</div>
    </details>
  );
}

function MeasurementLine({
  title,
  description,
  value,
  children,
  onSelect,
}: {
  title: string;
  description: string;
  value: string;
  children: ReactNode;
  onSelect: (measurement: Measurement | null) => void;
}) {
  return (
    <g
      className="measurement-hit"
      role="img"
      tabIndex={0}
      aria-label={`${title}: ${value}. ${description}`}
      onMouseEnter={() => onSelect({ title, description, value })}
      onMouseLeave={() => onSelect(null)}
      onFocus={() => onSelect({ title, description, value })}
      onBlur={() => onSelect(null)}
    >
      {children}
    </g>
  );
}

function MeasurementMark({
  item,
  fitLocked,
  onSelect,
  onEdit,
  onInvalid,
}: {
  item: MeasurementItem;
  fitLocked: boolean;
  onSelect: (measurement: Measurement | null) => void;
  onEdit: (parameter: string, value: number) => void;
  onInvalid: (message: string) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftValue, setDraftValue] = useState(String(item.value));
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelOnBlur = useRef(false);
  const focused = useRef(false);
  const edit = item.editable;
  const canEdit = Boolean(edit && !(fitLocked && edit.fitDependent));
  const formattedValue =
    item.unit === "°"
      ? item.displayValue
      : `${item.displayValue} ${item.unit}`;
  const selectedMeasurement = {
    title: item.title,
    description: measurementDescription(item),
    value: formattedValue,
  };

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  function beginEditing() {
    if (!canEdit) return;
    setDraftValue(formatMeasurement(item.value, item.unit));
    setIsEditing(true);
  }

  function commitEdit() {
    if (cancelOnBlur.current) {
      cancelOnBlur.current = false;
      return;
    }
    const nextValue = Number(draftValue);
    if (
      edit &&
      draftValue.trim() !== "" &&
      Number.isFinite(nextValue) &&
      nextValue >= edit.min &&
      nextValue <= edit.max
    ) {
      onEdit(edit.parameter, nextValue);
    } else if (edit) {
      onInvalid(
        `${item.title} must be between ${edit.min} and ${edit.max} ${item.unit}.`,
      );
    }
  }

  return (
    <g
      className={`measurement-mark ${item.category}${isEditing ? " is-editing" : ""}`}
      role="button"
      tabIndex={0}
      aria-label={`${item.title}: ${formattedValue}. ${measurementDescription(item)}${canEdit ? " Click or press Enter to edit." : fitLocked && edit?.fitDependent ? " Fit is locked." : ""}`}
      aria-disabled={!canEdit}
      onMouseEnter={() => onSelect(selectedMeasurement)}
      onMouseLeave={() => {
        if (!focused.current && !isEditing) onSelect(null);
      }}
      onFocus={() => {
        focused.current = true;
        onSelect(selectedMeasurement);
      }}
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          event.currentTarget.contains(event.relatedTarget as Node)
        ) {
          return;
        }
        focused.current = false;
        if (!isEditing) onSelect(null);
      }}
      onClick={() => {
        if (!isEditing) beginEditing();
      }}
      onKeyDown={(event) => {
        if (
          canEdit &&
          event.target === event.currentTarget &&
          (event.key === "Enter" || event.key === " ")
        ) {
          event.preventDefault();
          beginEditing();
        }
      }}
    >
      <line
        x1={item.anchorPoint.x}
        y1={item.anchorPoint.y}
        x2={item.position.x}
        y2={item.position.y}
        className="measurement-leader"
      />
      {!isEditing ? (
        <text x={item.position.x} y={item.position.y} textAnchor="middle">
          {item.displayValue}
        </text>
      ) : (
        <foreignObject
          x={item.position.x - 39}
          y={item.position.y - 12}
          width="78"
          height="24"
        >
          <input
            ref={inputRef}
            className="measurement-editor"
            type="number"
            aria-label={`Edit ${item.title}`}
            min={edit?.min}
            max={edit?.max}
            step={measurementStep(item.unit)}
            value={draftValue}
            onFocus={() => onSelect(selectedMeasurement)}
            onChange={(event) => setDraftValue(event.currentTarget.value)}
            onClick={(event) => event.stopPropagation()}
            onBlur={() => {
              commitEdit();
              setIsEditing(false);
              onSelect(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                inputRef.current?.blur();
              } else if (event.key === "Escape") {
                event.preventDefault();
                cancelOnBlur.current = true;
                inputRef.current?.blur();
                setIsEditing(false);
                onSelect(null);
              }
            }}
          />
        </foreignObject>
      )}
    </g>
  );
}

function Wheel({
  center,
  radius,
}: {
  center: { x: number; y: number };
  radius: number;
}) {
  return (
    <g>
      <circle
        cx={center.x}
        cy={center.y}
        r={radius + 4}
        fill="none"
        stroke="#252b29"
        strokeWidth="4"
      />
      <circle
        cx={center.x}
        cy={center.y}
        r={radius}
        fill="none"
        stroke="#9ba39c"
        strokeWidth="1"
      />
      <circle
        cx={center.x}
        cy={center.y}
        r={radius - 9}
        fill="none"
        stroke="#d8ddd8"
        strokeWidth="0.8"
      />
      <circle
        cx={center.x}
        cy={center.y}
        r="4"
        fill="#fff"
        stroke="#303833"
        strokeWidth="1.5"
      />
    </g>
  );
}

function Tube({
  from,
  to,
  width = 8,
  className = "",
}: {
  from: { x: number; y: number };
  to: { x: number; y: number };
  width?: number;
  className?: string;
}) {
  return (
    <g className={className}>
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke="#4f5b52"
        strokeWidth={width + 2}
        strokeLinecap="round"
      />
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke="#d5dbd4"
        strokeWidth={width}
        strokeLinecap="round"
      />
    </g>
  );
}

function BikeDrawing({
  setup,
  geometry,
  measurements,
  visible,
  fitLocked,
  onSelectMeasurement,
  onEditMeasurement,
  onInvalidMeasurement,
}: {
  setup: BikeSetup;
  geometry: DerivedGeometry;
  measurements: MeasurementItem[];
  visible: Record<Category, boolean>;
  fitLocked: boolean;
  onSelectMeasurement: (measurement: Measurement | null) => void;
  onEditMeasurement: (parameter: string, value: number) => void;
  onInvalidMeasurement: (message: string) => void;
}) {
  const bb = pointOnCanvas({ x: 0, y: 0 }, geometry);
  const rear = pointOnCanvas(geometry.rearHub, geometry);
  const front = pointOnCanvas(geometry.frontHub, geometry);
  const headBottom = pointOnCanvas(geometry.headTubeBottom, geometry);
  const headTop = pointOnCanvas(geometry.headTubeTop, geometry);
  const topTubeHead = pointOnCanvas(geometry.topTubeHeadCenter, geometry);
  const seatJunction = pointOnCanvas(geometry.seatTubeJunction, geometry);
  const seatTop = pointOnCanvas(geometry.seatTubeTop, geometry);
  const seatpostTop = pointOnCanvas(geometry.seatpostTop, geometry);
  const saddle = pointOnCanvas(geometry.saddleTop, geometry);
  const saddleClamp = {
    x: seatpostTop.x + setup.seatpostSetback * CANVAS.scale,
    y: seatpostTop.y - setup.saddleStack * CANVAS.scale,
  };
  const barTop = pointOnCanvas(geometry.handlebarTop, geometry);
  const barBack = pointOnCanvas(geometry.handlebarBack, geometry);
  const stemBase = pointOnCanvas(geometry.stemBase, geometry);
  const crankForward = pointOnCanvas(geometry.crankForward, geometry);
  const crankBack = pointOnCanvas(geometry.crankBack, geometry);
  const wheelRadius = setup.wheelRadius * CANVAS.scale;
  const saddleHalfLength = (setup.saddleLength * CANVAS.scale) / 2;
  const forkRakePoint = {
    x: headBottom.x + setup.forkRake * CANVAS.scale,
    y: headBottom.y,
  };

  return (
    <svg
      className="bike-canvas"
      viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}
      role="group"
      aria-label="Interactive side view of a 700c drop-bar road bike with focusable geometry measurements"
    >
      <defs>
        <marker
          id="dimension-arrow"
          markerWidth="7"
          markerHeight="7"
          refX="3.5"
          refY="3.5"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 7 3.5 L 0 7 z" fill="#72837a" />
        </marker>
        <marker
          id="fit-arrow"
          markerWidth="7"
          markerHeight="7"
          refX="3.5"
          refY="3.5"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 7 3.5 L 0 7 z" fill="#238b6d" />
        </marker>
      </defs>
      <line
        x1="30"
        y1={CANVAS.baseline}
        x2="994"
        y2={CANVAS.baseline}
        stroke="#b9c2b9"
        strokeWidth="1.5"
      />
      <text x="34" y={CANVAS.baseline - 9} className="canvas-label">
        GROUND LINE
      </text>
      <Wheel center={rear} radius={wheelRadius} />
      <Wheel center={front} radius={wheelRadius} />

      <Tube from={bb} to={rear} width={5} />
      <Tube from={rear} to={seatJunction} width={4} />
      <Tube from={bb} to={seatTop} width={6} />
      <Tube from={seatJunction} to={topTubeHead} width={5} />
      <Tube from={bb} to={headBottom} width={7} />
      <Tube from={headBottom} to={headTop} width={8} />
      <Tube from={headBottom} to={front} width={5} />

      <line
        x1={bb.x}
        y1={bb.y}
        x2={crankForward.x}
        y2={crankForward.y}
        stroke="#5b655e"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <line
        x1={bb.x}
        y1={bb.y}
        x2={crankBack.x}
        y2={crankBack.y}
        stroke="#5b655e"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle
        cx={bb.x}
        cy={bb.y}
        r="15"
        fill="#f3f5ef"
        stroke="#66736b"
        strokeWidth="5"
      />
      <circle
        cx={bb.x}
        cy={bb.y}
        r="5"
        fill="#9aa59b"
      />
      <rect
        x={crankForward.x - 8}
        y={crankForward.y - 3}
        width="24"
        height="6"
        rx="3"
        transform={`rotate(-18 ${crankForward.x} ${crankForward.y})`}
        fill="#4a554d"
      />
      <rect
        x={crankBack.x - 8}
        y={crankBack.y - 3}
        width="24"
        height="6"
        rx="3"
        transform={`rotate(-18 ${crankBack.x} ${crankBack.y})`}
        fill="#4a554d"
      />
      <Tube from={seatTop} to={seatpostTop} width={4} />
      <line
        x1={seatpostTop.x}
        y1={seatpostTop.y}
        x2={saddleClamp.x}
        y2={saddleClamp.y}
        stroke="#4f5b52"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d={`M ${saddle.x - saddleHalfLength} ${saddle.y - 2} Q ${saddle.x - 17} ${saddle.y - 8} ${saddle.x + 5} ${saddle.y - 6} L ${saddle.x + saddleHalfLength} ${saddle.y - 2} Q ${saddle.x + 15} ${saddle.y + 5} ${saddle.x - saddleHalfLength} ${saddle.y + 3} Z`}
        fill="#29332d"
        stroke="#1f2722"
        strokeWidth="1"
        transform={`rotate(${-setup.saddleAngle} ${saddle.x} ${saddle.y})`}
      />
      <Tube from={headTop} to={stemBase} width={4} />
      <Tube from={stemBase} to={barBack} width={4} />
      <path
        d={`M ${barBack.x} ${barBack.y} C ${barBack.x + 24 * CANVAS.scale} ${barBack.y - 5 * CANVAS.scale}, ${barTop.x - 42 * CANVAS.scale} ${barTop.y + 16 * CANVAS.scale}, ${barTop.x - 12 * CANVAS.scale} ${barTop.y + 9 * CANVAS.scale} C ${barTop.x + 1 * CANVAS.scale} ${barTop.y + 2 * CANVAS.scale}, ${barTop.x + 12 * CANVAS.scale} ${barTop.y + 7 * CANVAS.scale}, ${barTop.x + 13 * CANVAS.scale} ${barTop.y + 23 * CANVAS.scale} C ${barTop.x + 16 * CANVAS.scale} ${barTop.y + 49 * CANVAS.scale}, ${barTop.x + 29 * CANVAS.scale} ${barTop.y + 70 * CANVAS.scale}, ${barTop.x + 12 * CANVAS.scale} ${barTop.y + 82 * CANVAS.scale} C ${barTop.x - 1 * CANVAS.scale} ${barTop.y + 91 * CANVAS.scale}, ${barTop.x - 20 * CANVAS.scale} ${barTop.y + 80 * CANVAS.scale}, ${barTop.x - 24 * CANVAS.scale} ${barTop.y + 64 * CANVAS.scale} Q ${barBack.x + 21 * CANVAS.scale} ${barBack.y + 17 * CANVAS.scale} ${barBack.x} ${barBack.y}`}
        fill="none"
        stroke="#38463d"
        strokeWidth={Math.max(
          1.5,
          setup.handlebarDiameter * CANVAS.scale * 0.2,
        )}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={`M ${barTop.x - 13} ${barTop.y - 8} Q ${barTop.x + 1} ${barTop.y - 15} ${barTop.x + 8} ${barTop.y - 2} L ${barTop.x + 3} ${barTop.y + 17} Q ${barTop.x - 1} ${barTop.y + 23} ${barTop.x - 10} ${barTop.y + 16} Z`}
        fill="#36423a"
        stroke="#202a23"
        strokeWidth="1.5"
        transform={`rotate(${-setup.stemToHoodsAngle} ${barTop.x} ${barTop.y})`}
      />

      {visible.measure && (
        <g className="measurement-layer fit-layer">
          <MeasurementLine
            title="Saddle top to bottom bracket"
            description="The rider's saddle height, measured from the bottom bracket to the saddle contact point."
            value={`${formatNumber(setup.fit.saddleHeight, 0)} mm`}
            onSelect={onSelectMeasurement}
          >
            <line
              x1={bb.x}
              y1={bb.y}
              x2={saddle.x}
              y2={saddle.y}
              className="dimension-line fit-dimension"
              markerStart="url(#fit-arrow)"
              markerEnd="url(#fit-arrow)"
            />
            <text
              x={(bb.x + saddle.x) / 2 - 30}
              y={(bb.y + saddle.y) / 2 - 11}
              className="dimension-label fit-label"
            >
              SADDLE HEIGHT
            </text>
          </MeasurementLine>
          <MeasurementLine
            title="Bottom bracket to hoods"
            description="The fixed handlebar contact point: horizontal reach and vertical stack are measured from the bottom bracket."
            value={`${formatNumber(setup.fit.handlebarReach, 0)} × ${formatNumber(setup.fit.handlebarStack, 0)} mm`}
            onSelect={onSelectMeasurement}
          >
            <path
              d={`M ${bb.x} ${bb.y} L ${barTop.x} ${bb.y} L ${barTop.x} ${barTop.y}`}
              className="dimension-line fit-dimension"
              markerStart="url(#fit-arrow)"
              markerEnd="url(#fit-arrow)"
            />
            <text
              x={(bb.x + barTop.x) / 2 - 18}
              y={bb.y + 17}
              className="dimension-label fit-label"
            >
              FIXED HAND POSITION
            </text>
          </MeasurementLine>
          <MeasurementLine
            title="Saddle setback"
            description="Horizontal distance from the bottom bracket to the saddle contact point."
            value={`${formatNumber(setup.fit.saddleSetback, 0)} mm`}
            onSelect={onSelectMeasurement}
          >
            <line
              x1={saddle.x}
              y1={saddle.y + 15}
              x2={bb.x}
              y2={saddle.y + 15}
              className="dimension-line fit-dimension"
              markerStart="url(#fit-arrow)"
              markerEnd="url(#fit-arrow)"
            />
          </MeasurementLine>
        </g>
      )}

      {visible.frame && (
        <g className="measurement-layer frame-layer">
          <MeasurementLine
            title="Frame stack"
            description="Vertical distance from the bottom bracket to the top center of the head tube."
            value={`${formatNumber(geometry.stack, 0)} mm`}
            onSelect={onSelectMeasurement}
          >
            <line
              x1={bb.x - 34}
              y1={bb.y}
              x2={bb.x - 34}
              y2={headTop.y}
              className="dimension-line frame-dimension"
              markerStart="url(#dimension-arrow)"
              markerEnd="url(#dimension-arrow)"
            />
            <line
              x1={bb.x - 41}
              y1={bb.y}
              x2={bb.x - 5}
              y2={bb.y}
              className="extension-line"
            />
            <line
              x1={bb.x - 41}
              y1={headTop.y}
              x2={headTop.x - 8}
              y2={headTop.y}
              className="extension-line"
            />
            <text
              x={bb.x - 48}
              y={(bb.y + headTop.y) / 2}
              className="dimension-label"
              transform={`rotate(-90 ${bb.x - 48} ${(bb.y + headTop.y) / 2})`}
            >
              STACK {formatNumber(geometry.stack, 0)}
            </text>
          </MeasurementLine>
          <MeasurementLine
            title="Frame reach"
            description="Horizontal distance from the bottom bracket to the top center of the head tube."
            value={`${formatNumber(geometry.reach, 0)} mm`}
            onSelect={onSelectMeasurement}
          >
            <line
              x1={bb.x}
              y1={headTop.y - 24}
              x2={headTop.x}
              y2={headTop.y - 24}
              className="dimension-line frame-dimension"
              markerStart="url(#dimension-arrow)"
              markerEnd="url(#dimension-arrow)"
            />
            <text
              x={(bb.x + headTop.x) / 2 - 10}
              y={headTop.y - 31}
              className="dimension-label"
            >
              REACH {formatNumber(geometry.reach, 0)}
            </text>
          </MeasurementLine>
          <MeasurementLine
            title="Wheelbase"
            description="Distance between the front and rear wheel axles."
            value={`${formatNumber(geometry.wheelBase, 0)} mm`}
            onSelect={onSelectMeasurement}
          >
            <line
              x1={rear.x}
              y1={CANVAS.baseline - 24}
              x2={front.x}
              y2={CANVAS.baseline - 24}
              className="dimension-line frame-dimension"
              markerStart="url(#dimension-arrow)"
              markerEnd="url(#dimension-arrow)"
            />
            <text
              x={(rear.x + front.x) / 2 - 30}
              y={CANVAS.baseline - 30}
              className="dimension-label"
            >
              WHEELBASE {formatNumber(geometry.wheelBase, 0)}
            </text>
          </MeasurementLine>
          <MeasurementLine
            title="Head tube angle"
            description="The steering axis angle, measured from the ground line."
            value={`${formatNumber(setup.headTubeAngle, 1)}°`}
            onSelect={onSelectMeasurement}
          >
            <path
              d={`M ${headBottom.x + 44} ${headBottom.y} A 44 44 0 0 0 ${headBottom.x + 13} ${headBottom.y - 42}`}
              className="dimension-line frame-dimension"
            />
            <text
              x={headBottom.x + 42}
              y={headBottom.y - 21}
              className="dimension-label"
            >
              HTA {formatNumber(setup.headTubeAngle, 1)}°
            </text>
          </MeasurementLine>
          <MeasurementLine
            title="Bottom bracket drop"
            description="Vertical drop from the wheel axle line to the bottom bracket."
            value={`${formatNumber(setup.bottomBracketDrop, 0)} mm`}
            onSelect={onSelectMeasurement}
          >
            <line
              x1={bb.x + 22}
              y1={bb.y}
              x2={bb.x + 22}
              y2={rear.y}
              className="dimension-line frame-dimension"
              markerStart="url(#dimension-arrow)"
              markerEnd="url(#dimension-arrow)"
            />
          </MeasurementLine>
        </g>
      )}

      {visible.components && (
        <g className="measurement-layer component-layer">
          <MeasurementLine
            title="Crank length"
            description="Distance from the bottom bracket center to the pedal axle."
            value={`${formatNumber(setup.crankLength)} mm`}
            onSelect={onSelectMeasurement}
          >
            <line
              x1={bb.x}
              y1={bb.y}
              x2={crankForward.x}
              y2={crankForward.y}
              className="dimension-line component-dimension"
              markerStart="url(#dimension-arrow)"
              markerEnd="url(#dimension-arrow)"
            />
            <text
              x={(bb.x + crankForward.x) / 2 + 5}
              y={(bb.y + crankForward.y) / 2 + 12}
              className="dimension-label component-label"
            >
              CRANK
            </text>
          </MeasurementLine>
          <MeasurementLine
            title="Fork offset"
            description="Fork rake or offset moves the front axle forward relative to the steering axis."
            value={`${formatNumber(setup.forkRake, 0)} mm`}
            onSelect={onSelectMeasurement}
          >
            <line
              x1={headBottom.x}
              y1={headBottom.y + 25}
              x2={forkRakePoint.x}
              y2={headBottom.y + 25}
              className="dimension-line component-dimension"
              markerStart="url(#dimension-arrow)"
              markerEnd="url(#dimension-arrow)"
            />
            <text
              x={headBottom.x + 10}
              y={headBottom.y + 39}
              className="dimension-label component-label"
            >
              FORK RAKE
            </text>
          </MeasurementLine>
          <MeasurementLine
            title="Stem length"
            description="The stem bridges the steerer and handlebar while the locked hood point stays fixed."
            value={`${formatNumber(setup.stemLength, 0)} mm`}
            onSelect={onSelectMeasurement}
          >
            <line
              x1={stemBase.x}
              y1={stemBase.y}
              x2={barBack.x}
              y2={barBack.y}
              className="dimension-line component-dimension"
              markerStart="url(#dimension-arrow)"
              markerEnd="url(#dimension-arrow)"
            />
          </MeasurementLine>
        </g>
      )}
      {layoutMeasurementItems(
        measurements.filter((measurement) =>
          isMeasurementVisible(measurement, visible),
        ),
      )
        .map((measurement) => (
          <MeasurementMark
            key={measurement.key}
            item={measurement}
            fitLocked={fitLocked}
            onSelect={onSelectMeasurement}
            onEdit={onEditMeasurement}
            onInvalid={onInvalidMeasurement}
          />
        ))}
      <circle cx={saddle.x} cy={saddle.y} r="5" className="fit-point" />
      <circle cx={barTop.x} cy={barTop.y} r="5" className="fit-point" />
      <text x={bb.x - 13} y={bb.y + 31} className="canvas-label">
        BB
      </text>
      <text x={saddle.x - 6} y={saddle.y - 15} className="canvas-label">
        SADDLE
      </text>
      <text x={barTop.x + 7} y={barTop.y + 1} className="canvas-label">
        HOODS
      </text>
    </svg>
  );
}

function updateGeometryParameter(
  setup: BikeSetup,
  parameter: string,
  value: number,
): BikeSetup {
  const next = { ...setup, fit: { ...setup.fit } };
  const geometry = deriveGeometry(setup);
  const exported = toBikeGeometryExport(setup);
  if (parameter.startsWith("fit.")) {
    const fitKey = parameter.slice(4) as keyof BikeSetup["fit"];
    next.fit[fitKey] = value;
    return next;
  }
  if (parameter === "saddleTopToBottomBracket") {
    next.fit.saddleHeight = value;
    return next;
  }
  if (parameter === "wheelBase") {
    next.headTubeBottomCenterX += value - geometry.wheelBase;
    return next;
  }
  if (parameter === "bottomBracketDrop") {
    next.bottomBracketDrop = value;
    next.headTubeBottomCenterY += value - setup.bottomBracketDrop;
    return next;
  }
  if (parameter === "bottomBracketX") {
    next.chainStayLength = Math.hypot(
      value - exported.backHubX,
      setup.bottomBracketDrop,
    );
    return next;
  }
  if (parameter === "bottomBracketY") {
    next.bottomBracketDrop = setup.wheelRadius - value;
    next.headTubeBottomCenterY +=
      next.bottomBracketDrop - setup.bottomBracketDrop;
    return next;
  }
  if (parameter === "backHubX") {
    next.chainStayLength = Math.hypot(
      exported.bottomBracketX - value,
      setup.bottomBracketDrop,
    );
    return next;
  }
  if (parameter === "frontHubX") {
    next.headTubeBottomCenterX += value - exported.frontHubX;
    return next;
  }
  if (parameter === "hubY") {
    next.wheelRadius = value;
    return next;
  }
  if (parameter === "headTubeTopCenterX") {
    next.headTubeBottomCenterX += value - exported.headTubeTopCenterX;
    return next;
  }
  if (parameter === "headTubeTopCenterY") {
    next.headTubeBottomCenterY += value - exported.headTubeTopCenterY;
    return next;
  }
  if (parameter === "headTubeBottomCenterX") {
    next.headTubeBottomCenterX = value - exported.bottomBracketX;
    return next;
  }
  if (parameter === "headTubeBottomCenterY") {
    next.headTubeBottomCenterY = value - exported.bottomBracketY;
    return next;
  }
  if (parameter === "handlebarBackX") {
    next.handlebarAndHoodsReach =
      exported.hoodsRestTopX - value - setup.handlebarDiameter / 2;
    return next;
  }
  if (
    parameter === "handlebarTopY" ||
    parameter === "hoodsRestTopY"
  ) {
    next.fit.handlebarStack = value - exported.bottomBracketY;
    return next;
  }
  if (parameter === "hoodsRestTopX") {
    next.fit.handlebarReach = value - exported.bottomBracketX;
    return next;
  }
  if (parameter === "saddleTopY") {
    next.fit.saddleHeight = Math.hypot(
      setup.fit.saddleSetback,
      value - exported.bottomBracketY,
    );
    return next;
  }
  if (parameter === "saddleBackX") {
    next.fit.saddleSetback =
      exported.bottomBracketX -
      (value + setup.saddleFrontToCenter);
    return next;
  }
  if (parameter === "bottomBracketToFrontHub") {
    const headAngle = (setup.headTubeAngle * Math.PI) / 180;
    const frontHubX = Math.sqrt(
      Math.max(0, value ** 2 - setup.bottomBracketDrop ** 2),
    );
    next.forkLength =
      (frontHubX -
        setup.headTubeBottomCenterX -
        Math.sin(headAngle) * setup.forkRake) /
      Math.cos(headAngle);
    return next;
  }
  if (parameter === "reach") {
    const headAngle = (setup.headTubeAngle * Math.PI) / 180;
    next.headTubeBottomCenterX =
      value + Math.cos(headAngle) * setup.headTubeLength;
    return next;
  }
  if (parameter === "stack") {
    const headAngle = (setup.headTubeAngle * Math.PI) / 180;
    next.headTubeBottomCenterY =
      value - Math.sin(headAngle) * setup.headTubeLength;
    return next;
  }
  if (parameter === "trail") {
    const headAngle = (setup.headTubeAngle * Math.PI) / 180;
    next.forkRake =
      setup.wheelRadius * Math.cos(headAngle) -
      value * Math.sin(headAngle);
    return next;
  }
  if (parameter === "topTubeHorizontal") {
    const horizontal = value;
    const seatX = geometry.topTubeHeadCenter.x - horizontal;
    const seatY = -seatX * Math.tan((setup.seatTubeAngle * Math.PI) / 180);
    next.topTubeAngle =
      (Math.atan2(
        geometry.topTubeHeadCenter.y - seatY,
        horizontal,
      ) *
        180) /
      Math.PI;
    return next;
  }
  if (parameter === "seatTubeLength") {
    const seatJunctionDistance =
      value - setup.seatTubeTopToTopTubeCenter;
    const radians = (setup.seatTubeAngle * Math.PI) / 180;
    const seatPoint = {
      x: -Math.cos(radians) * seatJunctionDistance,
      y: Math.sin(radians) * seatJunctionDistance,
    };
    next.topTubeAngle =
      (Math.atan2(
        geometry.topTubeHeadCenter.y - seatPoint.y,
        geometry.topTubeHeadCenter.x - seatPoint.x,
      ) *
        180) /
      Math.PI;
    return next;
  }
  if (parameter === "topTubeLength") {
    const seatAxis = {
      x: -Math.cos((setup.seatTubeAngle * Math.PI) / 180),
      y: Math.sin((setup.seatTubeAngle * Math.PI) / 180),
    };
    const headPoint = geometry.topTubeHeadCenter;
    const projection =
      seatAxis.x * headPoint.x + seatAxis.y * headPoint.y;
    const discriminant =
      projection ** 2 -
      (headPoint.x ** 2 + headPoint.y ** 2 - value ** 2);
    if (discriminant < 0) {
      throw new Error("That top tube length does not reach the seat tube.");
    }
    const offset = Math.sqrt(discriminant);
    const currentJunctionDistance =
      geometry.seatTubeJunction.x * seatAxis.x +
      geometry.seatTubeJunction.y * seatAxis.y;
    const candidateA = projection + offset;
    const candidateB = projection - offset;
    const junctionDistance =
      Math.abs(candidateA - currentJunctionDistance) <
      Math.abs(candidateB - currentJunctionDistance)
        ? candidateA
        : candidateB;
    const seatPoint = {
      x: seatAxis.x * junctionDistance,
      y: seatAxis.y * junctionDistance,
    };
    next.topTubeAngle =
      (Math.atan2(
        headPoint.y - seatPoint.y,
        headPoint.x - seatPoint.x,
      ) *
        180) /
      Math.PI;
    return next;
  }
  switch (parameter) {
    case "headTubeAngle":
      next.headTubeAngle = value;
      break;
    case "headTubeLength":
      next.headTubeLength = value;
      break;
    case "seatTubeAngle":
      next.seatTubeAngle = value;
      break;
    case "topTubeAngle":
      next.topTubeAngle = value;
      break;
    case "chainStayLength":
      next.chainStayLength = value;
      break;
    case "forkLength":
      next.forkLength = value;
      break;
    case "forkRake":
      next.forkRake = value;
      break;
    case "crankLength":
      next.crankLength = value;
      break;
    case "stemLength":
      next.stemLength = value;
      break;
    case "stemAngle":
      next.stemAngle = value;
      break;
    case "stemStack":
      next.stemStack = value;
      break;
    case "headsetBottomStack":
      next.headsetBottomStack = value;
      break;
    case "headsetTopStack":
      next.headsetTopStack = value;
      break;
    case "headsetSpacersStack":
      next.headsetSpacersStack = value;
      break;
    case "handlebarAndHoodsReach":
      next.handlebarAndHoodsReach = value;
      break;
    case "handlebarDiameter":
      next.handlebarDiameter = value;
      break;
    case "saddleFrontToCenter":
      next.saddleFrontToCenter = value;
      break;
    case "saddleLength":
      next.saddleLength = value;
      break;
    case "saddleAngle":
      next.saddleAngle = value;
      break;
    case "saddleStack":
      next.saddleStack = value;
      break;
    case "seatpostSetback":
      next.seatpostSetback = value;
      break;
    case "stemToHoodsAngle":
      next.stemToHoodsAngle = value;
      break;
    case "wheelRadius":
      next.wheelRadius = value;
      break;
    case "seatTubeTopToTopTubeCenter":
      next.seatTubeTopToTopTubeCenter = value;
      break;
    case "headTubeTopToTopTubeCenter":
      next.headTubeTopToTopTubeCenter = value;
      break;
    default:
      throw new Error(`Unknown geometry parameter: ${parameter}`);
  }
  return next;
}

export default function GeometryWorkspace() {
  const [setup, setSetup] = useState<BikeSetup>(DEFAULT_SETUP);
  const profileSnapshot = useSyncExternalStore(
    subscribeToBikeProfiles,
    getBikeProfilesSnapshot,
    getServerBikeProfilesSnapshot,
  );
  const profileStore = useMemo(
    () => parseBikeProfiles(profileSnapshot),
    [profileSnapshot],
  );
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [fitLocked, setFitLocked] = useState(true);
  const [visible, setVisible] =
    useState<Record<Category, boolean>>(CATEGORY_DEFAULTS);
  const [activeMeasurement, setActiveMeasurement] =
    useState<Measurement | null>(null);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const selectedProfile = profileStore.profiles.find(
    (profile) => profile.id === selectedProfileId,
  );
  const geometry = deriveGeometry(setup);
  const measurements = buildMeasurementItems(setup, geometry);

  function changeParameter(parameter: string, value: number) {
    try {
        const angleParameters = [
          "headTubeAngle",
          "seatTubeAngle",
          "topTubeAngle",
          "stemAngle",
          "saddleAngle",
          "stemToHoodsAngle",
        ];
        const unit = angleParameters.includes(parameter) ? "°" : "mm";
        const nextSetup = updateGeometryParameter(
          setup,
          parameter,
          normalizeMeasurement(value, unit),
        );
      validateBikeSetup(nextSetup);
      setSetup(nextSetup);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "That measurement could not be applied.",
      );
      return;
    }
    const isFitParameter =
      parameter.startsWith("fit.") ||
      parameter === "saddleTopToBottomBracket" ||
      [
        "handlebarTopY",
        "hoodsRestTopX",
        "hoodsRestTopY",
        "saddleTopY",
        "saddleBackX",
      ].includes(parameter);
    setMessage(
      isFitParameter
        ? "Rider fit updated — contact points moved."
        : fitLocked
          ? "Geometry updated — fit contact points are unchanged."
          : "Geometry updated.",
    );
  }

  function toggleCategory(category: Category) {
    setVisible((current) => ({
      ...current,
      [category]: !current[category],
    }));
  }

  function exportGeometry() {
    const data = toRoundedBikeGeometryExport(setup);
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${setup.name.trim().replace(/[^a-z0-9-]+/gi, "-") || "bike-geometry"}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
    setErrorMessage("");
    setMessage("Geometry exported as BikeGeocalc-compatible JSON.");
  }

  async function importGeometry(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const importedSetup = parseBikeGeometryImport(await file.text());
      setSetup(importedSetup);
      setSelectedProfileId("");
      setFitLocked(true);
      setErrorMessage("");
      setMessage(`Imported “${importedSetup.name}”. Fit points are locked.`);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not import that geometry file.",
      );
    } finally {
      input.value = "";
    }
  }

  function resetWorkspace() {
    setSetup({ ...DEFAULT_SETUP, fit: { ...DEFAULT_SETUP.fit } });
    setSelectedProfileId("");
    setFitLocked(true);
    setVisible(CATEGORY_DEFAULTS);
    setActiveMeasurement(null);
    setErrorMessage("");
    setMessage("Loaded the 700c road starting geometry.");
  }

  function loadProfile(profileId: string) {
    setSelectedProfileId(profileId);
    setErrorMessage("");
    if (!profileId) return;

    const profile = profileStore.profiles.find(
      (savedProfile) => savedProfile.id === profileId,
    );
    if (!profile) {
      setSelectedProfileId("");
      setErrorMessage("That saved bike profile is no longer available.");
      return;
    }

    setSetup({
      ...profile.setup,
      fit: { ...profile.setup.fit },
    });
    setFitLocked(true);
    setMessage(`Loaded "${profile.setup.name}". Fit points are locked.`);
  }

  function saveProfile() {
    const name = setup.name.trim();
    if (!name) {
      setErrorMessage("Enter a build name before saving a profile.");
      return;
    }
    if (profileStore.error) {
      setErrorMessage(profileStore.error);
      return;
    }

    const matchingName = profileStore.profiles.find(
      (profile) =>
        profile.setup.name.trim().toLowerCase() === name.toLowerCase(),
    );
    const existingProfile = matchingName;
    const nextProfile = {
      id: existingProfile?.id ?? crypto.randomUUID(),
      setup: { ...setup, name, fit: { ...setup.fit } },
      updatedAt: Date.now(),
    };
    const nextProfiles = existingProfile
      ? profileStore.profiles.map((profile) =>
          profile.id === existingProfile.id ? nextProfile : profile,
        )
      : [...profileStore.profiles, nextProfile];

    try {
      persistBikeProfiles(nextProfiles);
      setSetup(nextProfile.setup);
      setSelectedProfileId(nextProfile.id);
      setErrorMessage("");
      setMessage(
        existingProfile
          ? `Updated profile "${name}".`
          : `Saved profile "${name}".`,
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not save this bike profile.",
      );
    }
  }

  function deleteProfile() {
    if (!selectedProfile || profileStore.error) return;
    if (
      !window.confirm(
        `Delete "${selectedProfile.setup.name}"? Your current setup will be kept.`,
      )
    ) {
      return;
    }

    try {
      persistBikeProfiles(
        profileStore.profiles.filter(
          (profile) => profile.id !== selectedProfile.id,
        ),
      );
      setSelectedProfileId("");
      setErrorMessage("");
      setMessage(
        `Deleted "${selectedProfile.setup.name}". Your current setup was kept.`,
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not delete this bike profile.",
      );
    }
  }

  function fitPointChange(key: keyof BikeSetup["fit"], value: number) {
    changeParameter(`fit.${key}`, value);
  }

  const activeInfo = activeMeasurement;
  const visibleMeasurements = measurements.filter(
    (measurement) => isMeasurementVisible(measurement, visible),
  );

  return (
    <div className="workspace-shell">
      <aside className="left-rail">
        <div className="brand-lockup" aria-label="Frame / Geo">
          <span className="brand-mark">
            <span />
            <span />
            <span />
          </span>
        </div>
        <div className="rail-divider" />
        <nav className="rail-nav" aria-label="Main navigation">
          <button
            className="rail-button is-current"
            aria-label="Geometry studio"
            title="Geometry studio"
          >
            <Glyph name="bike" size={20} />
          </button>
          <button
            className="rail-button"
            aria-label="Measurements"
            title="Measurements"
            onClick={() => document.getElementById("fit-section")?.scrollIntoView()}
          >
            <Glyph name="ruler" size={19} />
          </button>
        </nav>
        <div className="rail-bottom">
          <span className="avatar">A</span>
        </div>
      </aside>

      <main className="main-stage">
        <header className="top-bar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="crumb-slash">/</span>
            <strong>Road 700C</strong>
          </div>
          <div className="top-actions">
            <span className="save-state">
              <span className="save-dot" />
              Editing session
            </span>
            <button
              className={`fit-lock-button${fitLocked ? " is-locked" : ""}`}
              onClick={() => {
                setFitLocked((locked) => !locked);
                setMessage(
                  fitLocked
                    ? "Fit unlocked — saddle and hand points can now move."
                    : "Fit locked — rider contact points will stay fixed.",
                );
              }}
            >
              <Glyph name={fitLocked ? "lock" : "unlock"} size={15} />
              {fitLocked ? "Fit locked" : "Fit unlocked"}
            </button>
          </div>
        </header>

        <div className="stage-content">
          <section className="page-intro">
            <div>
              <p className="eyebrow">FRAME / GEO STUDIO <span>01</span></p>
              <h1>Geometry, made personal.</h1>
              <p className="intro-copy">
                Keep your fit. Explore everything around it.
              </p>
            </div>
            <div className="build-profile-controls">
              <label className="build-name-wrap">
                <span>BUILD NAME</span>
                <input
                  aria-label="Build name"
                  maxLength={60}
                  value={setup.name}
                  onChange={(event) => {
                    const name = event.currentTarget.value;
                    setSetup((current) => ({
                      ...current,
                      name,
                    }));
                    if (
                      selectedProfile &&
                      selectedProfile.setup.name.trim().toLowerCase() !==
                        name.trim().toLowerCase()
                    ) {
                      setSelectedProfileId("");
                    }
                  }}
                />
              </label>
              <div className="profile-actions">
                <select
                  aria-label="Load saved profile"
                  value={selectedProfile?.id ?? ""}
                  disabled={
                    Boolean(profileStore.error) ||
                    profileStore.profiles.length === 0
                  }
                  onChange={(event) => loadProfile(event.currentTarget.value)}
                >
                  <option value="">
                    {profileStore.profiles.length > 0
                      ? "Load saved profile…"
                      : "No saved profiles"}
                  </option>
                  {profileStore.profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.setup.name}
                    </option>
                  ))}
                </select>
                <button
                  className="profile-button"
                  type="button"
                  aria-label="Save profile"
                  title="Save under this name; an existing profile with the same name is updated."
                  disabled={Boolean(profileStore.error)}
                  onClick={saveProfile}
                >
                  Save
                </button>
                <button
                  className="profile-button"
                  type="button"
                  aria-label="Delete saved profile"
                  disabled={!selectedProfile || Boolean(profileStore.error)}
                  onClick={deleteProfile}
                >
                  Delete
                </button>
              </div>
              {profileStore.error && (
                <p className="profile-error" role="alert">
                  {profileStore.error}
                </p>
              )}
            </div>
          </section>

          <section className="diagram-card" aria-label="Bike geometry canvas">
            <div className="diagram-topline">
              <div className="diagram-heading">
                <span className="live-indicator" />
                <span>Side profile</span>
                <span className="diagram-separator">·</span>
                <span className="muted">700c / drop bar</span>
              </div>
              <div className="diagram-actions">
                <input
                  ref={fileInput}
                  className="visually-hidden"
                  type="file"
                  accept="application/json,.json"
                  aria-label="Choose a geometry JSON file"
                  onChange={importGeometry}
                />
                <button
                  className="quiet-button"
                  onClick={() => fileInput.current?.click()}
                >
                  <Glyph name="upload" size={16} />
                  Import
                </button>
                <button className="quiet-button" onClick={exportGeometry}>
                  <Glyph name="download" size={16} />
                  Export
                </button>
                <button
                  className="quiet-button"
                  aria-label="Reset to starting geometry"
                  onClick={resetWorkspace}
                  title="Reset to starting geometry"
                >
                  <RotateCcw aria-hidden="true" size={16} strokeWidth={1.8} />
                  Reset
                </button>
              </div>
            </div>

            <div className="measurement-toggles" aria-label="Visible overlays">
              {CATEGORY_LABELS.map((category) => (
                <button
                  className={`toggle-chip ${category.color}${visible[category.id] ? " is-on" : ""}`}
                  key={category.id}
                  aria-pressed={visible[category.id]}
                  onClick={() => toggleCategory(category.id)}
                >
                  <span className="chip-indicator" />
                  {category.label}
                </button>
              ))}
            </div>

            <div className="drawing-wrap">
              <BikeDrawing
                setup={setup}
                geometry={geometry}
                measurements={measurements}
                visible={visible}
                fitLocked={fitLocked}
                onSelectMeasurement={setActiveMeasurement}
                onEditMeasurement={changeParameter}
                onInvalidMeasurement={setErrorMessage}
              />
            </div>

            <div className="measurement-info" aria-live="polite">
              <span className="info-icon">
                <Glyph name="ruler" size={17} />
              </span>
              {activeInfo ? (
                <div className="measurement-copy">
                  <strong>{activeInfo.title}</strong>
                  <span>{activeInfo.description}</span>
                </div>
              ) : (
                <div className="measurement-copy">
                  <strong>Explore a measurement</strong>
                  <span>
                    Hover a line or value to identify it; click a value to edit.
                  </span>
                </div>
              )}
              {activeInfo && (
                <span className="measurement-value">{activeInfo.value}</span>
              )}
            </div>

            <div className="diagram-footer">
              <span>
                <span className="footer-point" />
                Rider contact points
              </span>
              <span>All dimensions in millimeters unless noted</span>
            </div>
          </section>

          <section className="summary-strip" aria-label="Calculated highlights">
            <div className="summary-item">
              <span className="summary-icon green">
                <Glyph name="ruler" size={16} />
              </span>
              <span className="summary-label">Frame stack</span>
              <strong>{formatNumber(geometry.stack)} <small>mm</small></strong>
            </div>
            <div className="summary-item">
              <span className="summary-icon amber">
                <span className="angle-glyph">∠</span>
              </span>
              <span className="summary-label">Trail</span>
              <strong>{formatNumber(geometry.trail)} <small>mm</small></strong>
            </div>
            <div className="summary-item">
              <span className="summary-icon blue">
                <Glyph name="bike" size={16} />
              </span>
              <span className="summary-label">Wheelbase</span>
              <strong>{formatNumber(geometry.wheelBase)} <small>mm</small></strong>
            </div>
            <div className="summary-note">
              <span className="note-line" />
              <span>
                {fitLocked
                  ? "Fit measurements are fixed while you explore the frame."
                  : "Fit is unlocked. Adjust the rider contact points below."}
              </span>
            </div>
          </section>
          {(message || errorMessage) && (
            <p
              className={`workspace-message${errorMessage ? " is-error" : ""}`}
              role={errorMessage ? "alert" : "status"}
            >
              {errorMessage || message}
            </p>
          )}
        </div>
      </main>

      <aside className="editor-panel" aria-label="Geometry editor">
        <div className="editor-header">
          <div>
            <p className="eyebrow">DESIGN PARAMETERS</p>
            <h2>Geometry</h2>
          </div>
          <span className="editor-count">700c</span>
        </div>
        <div className="editor-scroll">
          <EditorSection
            title="Rider fit"
            subtitle={fitLocked ? "Fixed contact points" : "Editable contact points"}
          >
            <div id="fit-section" className="fit-lock-note">
              <span className={`lock-note-icon${fitLocked ? " locked" : ""}`}>
                <Glyph name={fitLocked ? "lock" : "unlock"} size={15} />
              </span>
              <span>
                {fitLocked
                  ? "Unlock Fit above to edit these points."
                  : "Edit the rider's three contact points."}
              </span>
            </div>
            <Parameter
              id="fit-saddle-height"
              label="Saddle height"
              value={setup.fit.saddleHeight}
              unit="mm"
              min={550}
              max={900}
              disabled={fitLocked}
              onChange={(value) => fitPointChange("saddleHeight", value)}
            />
            <Parameter
              id="fit-saddle-setback"
              label="Saddle setback"
              value={setup.fit.saddleSetback}
              unit="mm"
              min={50}
              max={400}
              disabled={fitLocked}
              onChange={(value) => fitPointChange("saddleSetback", value)}
            />
            <Parameter
              id="fit-handlebar-reach"
              label="Hoods reach"
              value={setup.fit.handlebarReach}
              unit="mm"
              min={350}
              max={800}
              disabled={fitLocked}
              onChange={(value) => fitPointChange("handlebarReach", value)}
            />
            <Parameter
              id="fit-handlebar-stack"
              label="Hoods stack"
              value={setup.fit.handlebarStack}
              unit="mm"
              min={350}
              max={850}
              disabled={fitLocked}
              onChange={(value) => fitPointChange("handlebarStack", value)}
            />
          </EditorSection>

          <EditorSection title="Frame geometry" subtitle="Frame & fork">
            <Parameter
              id="head-tube-angle"
              label="Head tube angle"
              value={setup.headTubeAngle}
              unit="°"
              min={60}
              max={85}
              onChange={(value) => changeParameter("headTubeAngle", value)}
            />
            <Parameter
              id="head-tube-length"
              label="Head tube length"
              value={setup.headTubeLength}
              unit="mm"
              min={70}
              max={260}
              onChange={(value) => changeParameter("headTubeLength", value)}
            />
            <Parameter
              id="seat-tube-angle"
              label="Seat tube angle"
              value={setup.seatTubeAngle}
              unit="°"
              min={60}
              max={85}
              onChange={(value) => changeParameter("seatTubeAngle", value)}
            />
            <Parameter
              id="seat-tube-length"
              label="Seat tube length"
              value={geometry.seatTubeLength}
              unit="mm"
              min={380}
              max={700}
              onChange={(value) =>
                changeParameter("seatTubeLength", value)
              }
            />
            <Parameter
              id="top-tube-angle"
              label="Top tube angle"
              value={setup.topTubeAngle}
              unit="°"
              min={-10}
              max={15}
              onChange={(value) => changeParameter("topTubeAngle", value)}
            />
            <Parameter
              id="top-tube-length"
              label="Effective top tube"
              value={geometry.topTubeHorizontal}
              unit="mm"
              min={400}
              max={700}
              onChange={(value) =>
                changeParameter("topTubeHorizontal", value)
              }
            />
            <Parameter
              id="chainstay-length"
              label="Chainstay length"
              value={setup.chainStayLength}
              unit="mm"
              min={350}
              max={500}
              onChange={(value) => changeParameter("chainStayLength", value)}
            />
            <Parameter
              id="wheelbase"
              label="Wheelbase"
              value={geometry.wheelBase}
              unit="mm"
              min={850}
              max={1250}
              onChange={(value) => changeParameter("wheelBase", value)}
            />
            <Parameter
              id="bottom-bracket-drop"
              label="BB drop"
              value={setup.bottomBracketDrop}
              unit="mm"
              min={40}
              max={110}
              onChange={(value) =>
                changeParameter("bottomBracketDrop", value)
              }
            />
            <Readout
              label="BB height"
              value={formatNumber(geometry.bottomBracketHeight)}
              unit="mm"
            />
            <Readout
              label="Frame reach"
              value={formatNumber(geometry.reach)}
              unit="mm"
            />
          </EditorSection>

          <EditorSection
            title="Components"
            subtitle="700c road / drop bar"
            open={false}
          >
            <Readout
              label="Wheel size"
              value="700c"
              unit="ETRTO"
            />
            <Parameter
              id="fork-length"
              label="Fork length"
              value={setup.forkLength}
              unit="mm"
              min={300}
              max={450}
              onChange={(value) => changeParameter("forkLength", value)}
            />
            <Parameter
              id="fork-rake"
              label="Fork rake"
              value={setup.forkRake}
              unit="mm"
              min={20}
              max={75}
              onChange={(value) => changeParameter("forkRake", value)}
            />
            <Parameter
              id="crank-length"
              label="Crank length"
              value={setup.crankLength}
              unit="mm"
              min={150}
              max={185}
              onChange={(value) => changeParameter("crankLength", value)}
            />
            <Parameter
              id="stem-length"
              label="Stem length"
              value={setup.stemLength}
              unit="mm"
              min={50}
              max={180}
              onChange={(value) => changeParameter("stemLength", value)}
            />
            <Parameter
              id="stem-angle"
              label="Stem angle"
              value={setup.stemAngle}
              unit="°"
              min={-20}
              max={25}
              onChange={(value) => changeParameter("stemAngle", value)}
            />
            <Parameter
              id="hood-reach"
              label="Bar & hood reach"
              value={setup.handlebarAndHoodsReach}
              unit="mm"
              min={70}
              max={180}
              onChange={(value) =>
                changeParameter("handlebarAndHoodsReach", value)
              }
            />
            <Parameter
              id="headset-spacers-stack"
              label="Headset spacers"
              value={setup.headsetSpacersStack}
              unit="mm"
              min={0}
              max={80}
              onChange={(value) =>
                changeParameter("headsetSpacersStack", value)
              }
            />
            <Readout
              label="Geometric trail"
              value={formatNumber(geometry.trail)}
              unit="mm"
            />
          </EditorSection>
          <EditorSection
            title="All measurement values"
            subtitle={`${visibleMeasurements.length} visible BikeGeoCalc values`}
            open={false}
          >
            <div className="measurement-table">
              {visibleMeasurements.map((measurement) => {
                const editable = measurement.editable;
                if (!editable) {
                  return (
                    <Readout
                      key={measurement.key}
                      label={measurement.title}
                      value={formatMeasurement(
                        measurement.value,
                        measurement.unit,
                      )}
                      unit={measurement.unit}
                    />
                  );
                }
                return (
                  <Parameter
                    key={measurement.key}
                    id={`measurement-${measurement.key}`}
                    label={measurement.title}
                    value={measurement.value}
                    unit={measurement.unit}
                    min={editable.min}
                    max={editable.max}
                    disabled={fitLocked && editable.fitDependent}
                    onChange={(value) =>
                      changeParameter(editable.parameter, value)
                    }
                  />
                );
              })}
            </div>
          </EditorSection>
        </div>
        <div className="editor-bottom">
          <span className="editor-status-dot" />
          <span>
            {fitLocked ? "Fit constraints active" : "Fit constraints editable"}
          </span>
          <span className="editor-status-unit">mm / °</span>
        </div>
      </aside>
    </div>
  );
}
