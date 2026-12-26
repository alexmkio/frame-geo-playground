import type { BikeGeometryExport, Point } from "./geometry-model";

export type Category =
  | "measure"
  | "frame"
  | "components"
  | "bikeFit"
  | "quickFit"
  | "extra";
export type MeasurementKey = Exclude<keyof BikeGeometryExport, "name">;
export type MeasurementUnit = "mm" | "°";
export type MeasurementAnchor =
  | "saddle"
  | "seatTubeTop"
  | "headTubeTop"
  | "headTubeBottom"
  | "handlebarBack"
  | "handlebarTop"
  | "stemBase"
  | "seatpostTop"
  | "rearHub"
  | "frontHub"
  | "forkMid"
  | "steererMid"
  | "stemMid"
  | "crankForward"
  | "origin"
  | "bb"
  | "stack"
  | "reach"
  | "topTubeMid"
  | "topTubeHead"
  | "seatTubeMid"
  | "chainStayMid"
  | "wheelBase"
  | "bottomBracketToFrontHub"
  | "headTubeMid"
  | "trail";

export type MeasurementDefinition = {
  key: MeasurementKey;
  title: string;
  category: Category;
  visibleIn?: Category[];
  anchor: MeasurementAnchor;
  offset: Point;
  unit: MeasurementUnit;
  editable?: {
    parameter: string;
    min: number;
    max: number;
    fitDependent?: boolean;
  };
};

const mm = "mm" as const;
const degrees = "°" as const;

export function measurementPrecision(unit: MeasurementUnit) {
  return unit === degrees ? 1 : 0;
}

export function normalizeMeasurement(value: number, unit: MeasurementUnit) {
  const scale = 10 ** measurementPrecision(unit);
  return (
    Math.sign(value) *
    Math.round(Math.abs(value) * scale + Number.EPSILON) /
    scale
  );
}

export function formatMeasurement(value: number, unit: MeasurementUnit) {
  return Number.isFinite(value)
    ? normalizeMeasurement(value, unit).toFixed(measurementPrecision(unit))
    : "—";
}

export function measurementStep(unit: MeasurementUnit) {
  return unit === degrees ? 0.1 : 1;
}

export function isMeasurementVisible(
  definition: MeasurementDefinition,
  visible: Record<Category, boolean>,
) {
  return (
    visible[definition.category] ||
    (definition.visibleIn?.some((category) => visible[category]) ?? false)
  );
}

export const MEASUREMENT_DEFINITIONS: MeasurementDefinition[] = [
  { key: "saddleFrontToCenter", title: "Saddle front to center", category: "measure", visibleIn: ["bikeFit", "quickFit"], anchor: "saddle", offset: { x: -46, y: -30 }, unit: mm, editable: { parameter: "saddleFrontToCenter", min: 60, max: 250 } },
  { key: "saddleLength", title: "Saddle length", category: "measure", anchor: "saddle", offset: { x: 10, y: -42 }, unit: mm, editable: { parameter: "saddleLength", min: 180, max: 330 } },
  { key: "saddleAngle", title: "Saddle angle", category: "measure", visibleIn: ["bikeFit"], anchor: "saddle", offset: { x: -28, y: 25 }, unit: degrees, editable: { parameter: "saddleAngle", min: -20, max: 20 } },
  { key: "stemAngle", title: "Stem angle", category: "measure", visibleIn: ["bikeFit"], anchor: "stemBase", offset: { x: 36, y: -16 }, unit: degrees, editable: { parameter: "stemAngle", min: -20, max: 25 } },
  { key: "offsetX", title: "Horizontal chart offset", category: "measure", anchor: "origin", offset: { x: -78, y: 42 }, unit: mm },
  { key: "offsetY", title: "Vertical chart offset", category: "measure", anchor: "origin", offset: { x: -78, y: 56 }, unit: mm },
  { key: "bottomBracketX", title: "Bottom bracket X", category: "measure", anchor: "bb", offset: { x: 32, y: 24 }, unit: mm, editable: { parameter: "bottomBracketX", min: 700, max: 850 } },
  { key: "bottomBracketY", title: "Bottom bracket Y", category: "measure", anchor: "bb", offset: { x: 32, y: 38 }, unit: mm, editable: { parameter: "bottomBracketY", min: 220, max: 310 } },
  { key: "backHubX", title: "Rear hub X", category: "measure", anchor: "rearHub", offset: { x: -38, y: 20 }, unit: mm, editable: { parameter: "backHubX", min: 250, max: 450 } },
  { key: "frontHubX", title: "Front hub X", category: "measure", anchor: "frontHub", offset: { x: 30, y: 12 }, unit: mm, editable: { parameter: "frontHubX", min: 1100, max: 1500 } },
  { key: "hubY", title: "Hub Y", category: "measure", anchor: "frontHub", offset: { x: 30, y: 26 }, unit: mm, editable: { parameter: "hubY", min: 320, max: 365 } },
  { key: "seatTubeTopCenterX", title: "Seat tube top center X", category: "measure", anchor: "seatTubeTop", offset: { x: -42, y: -18 }, unit: mm },
  { key: "seatTubeTopCenterY", title: "Seat tube top center Y", category: "measure", anchor: "seatTubeTop", offset: { x: -42, y: -4 }, unit: mm },
  { key: "headTubeTopCenterX", title: "Head tube top center X", category: "measure", anchor: "headTubeTop", offset: { x: 34, y: -18 }, unit: mm, editable: { parameter: "headTubeTopCenterX", min: 950, max: 1250 } },
  { key: "headTubeTopCenterY", title: "Head tube top center Y", category: "measure", anchor: "headTubeTop", offset: { x: 34, y: -4 }, unit: mm, editable: { parameter: "headTubeTopCenterY", min: 700, max: 950 } },
  { key: "headTubeBottomCenterX", title: "Head tube bottom center X", category: "measure", anchor: "headTubeBottom", offset: { x: 38, y: -15 }, unit: mm, editable: { parameter: "headTubeBottomCenterX", min: 1000, max: 1300 } },
  { key: "headTubeBottomCenterY", title: "Head tube bottom center Y", category: "measure", anchor: "headTubeBottom", offset: { x: 38, y: -1 }, unit: mm, editable: { parameter: "headTubeBottomCenterY", min: 550, max: 800 } },
  { key: "handlebarBackX", title: "Handlebar back X", category: "measure", anchor: "handlebarBack", offset: { x: 10, y: 30 }, unit: mm, editable: { parameter: "handlebarBackX", min: 1050, max: 1350 } },
  { key: "handlebarTopY", title: "Handlebar top Y", category: "measure", anchor: "handlebarTop", offset: { x: 8, y: -25 }, unit: mm, editable: { parameter: "handlebarTopY", min: 700, max: 1100, fitDependent: true } },
  { key: "saddleTopY", title: "Saddle top Y", category: "measure", anchor: "saddle", offset: { x: 28, y: -18 }, unit: mm, editable: { parameter: "saddleTopY", min: 800, max: 1150, fitDependent: true } },
  { key: "saddleBackX", title: "Saddle back X", category: "measure", anchor: "saddle", offset: { x: -42, y: 31 }, unit: mm, editable: { parameter: "saddleBackX", min: 250, max: 550, fitDependent: true } },
  { key: "hoodsRestTopX", title: "Hoods rest top X", category: "measure", anchor: "handlebarTop", offset: { x: 42, y: -18 }, unit: mm, editable: { parameter: "hoodsRestTopX", min: 1100, max: 1500, fitDependent: true } },
  { key: "hoodsRestTopY", title: "Hoods rest top Y", category: "measure", anchor: "handlebarTop", offset: { x: 42, y: -4 }, unit: mm, editable: { parameter: "hoodsRestTopY", min: 700, max: 1100, fitDependent: true } },
  { key: "headsetBottomStack", title: "Headset bottom stack", category: "components", anchor: "headTubeBottom", offset: { x: -28, y: 30 }, unit: mm, editable: { parameter: "headsetBottomStack", min: 0, max: 35 } },
  { key: "forkRake", title: "Fork rake", category: "components", anchor: "frontHub", offset: { x: -28, y: 40 }, unit: mm, editable: { parameter: "forkRake", min: 20, max: 75 } },
  { key: "forkLength", title: "Fork length", category: "components", anchor: "forkMid", offset: { x: 20, y: 2 }, unit: mm, editable: { parameter: "forkLength", min: 300, max: 450 } },
  { key: "headsetTopStack", title: "Headset top stack", category: "components", visibleIn: ["bikeFit"], anchor: "headTubeTop", offset: { x: -30, y: -28 }, unit: mm, editable: { parameter: "headsetTopStack", min: 0, max: 35 } },
  { key: "headsetSpacersStack", title: "Headset spacers stack", category: "components", visibleIn: ["bikeFit"], anchor: "steererMid", offset: { x: 35, y: -10 }, unit: mm, editable: { parameter: "headsetSpacersStack", min: 0, max: 80 } },
  { key: "stemStack", title: "Stem stack", category: "components", anchor: "stemBase", offset: { x: 25, y: -28 }, unit: mm, editable: { parameter: "stemStack", min: 0, max: 80 } },
  { key: "stemLength", title: "Stem length", category: "components", visibleIn: ["bikeFit"], anchor: "stemMid", offset: { x: 5, y: 20 }, unit: mm, editable: { parameter: "stemLength", min: 50, max: 180 } },
  { key: "handlebarDiameter", title: "Handlebar diameter", category: "components", anchor: "handlebarTop", offset: { x: 42, y: 12 }, unit: mm, editable: { parameter: "handlebarDiameter", min: 22, max: 50 } },
  { key: "saddleStack", title: "Saddle stack", category: "components", anchor: "seatpostTop", offset: { x: -18, y: -20 }, unit: mm, editable: { parameter: "saddleStack", min: 0, max: 100 } },
  { key: "seatpostSetback", title: "Seatpost setback", category: "components", anchor: "seatpostTop", offset: { x: 20, y: 20 }, unit: mm, editable: { parameter: "seatpostSetback", min: 0, max: 60 } },
  { key: "crankLength", title: "Crank length", category: "components", visibleIn: ["bikeFit", "quickFit"], anchor: "crankForward", offset: { x: 20, y: 12 }, unit: mm, editable: { parameter: "crankLength", min: 150, max: 185 } },
  { key: "handlebarAndHoodsReach", title: "Handlebar and hoods reach", category: "components", visibleIn: ["bikeFit", "quickFit"], anchor: "handlebarBack", offset: { x: -8, y: -18 }, unit: mm, editable: { parameter: "handlebarAndHoodsReach", min: 70, max: 180 } },
  { key: "stemToHoodsAngle", title: "Stem to hoods angle", category: "components", visibleIn: ["bikeFit", "quickFit"], anchor: "handlebarTop", offset: { x: 42, y: 28 }, unit: degrees, editable: { parameter: "stemToHoodsAngle", min: -20, max: 20 } },
  { key: "stack", title: "Stack", category: "frame", visibleIn: ["bikeFit"], anchor: "stack", offset: { x: -30, y: -10 }, unit: mm, editable: { parameter: "stack", min: 350, max: 750 } },
  { key: "reach", title: "Reach", category: "frame", visibleIn: ["bikeFit"], anchor: "reach", offset: { x: 0, y: -16 }, unit: mm, editable: { parameter: "reach", min: 250, max: 650 } },
  { key: "topTubeHorizontal", title: "Top tube horizontal", category: "frame", visibleIn: ["bikeFit"], anchor: "topTubeMid", offset: { x: 0, y: -16 }, unit: mm, editable: { parameter: "topTubeHorizontal", min: 400, max: 700 } },
  { key: "seatTubeAngle", title: "Seat tube angle", category: "frame", visibleIn: ["bikeFit"], anchor: "seatTubeMid", offset: { x: -20, y: 10 }, unit: degrees, editable: { parameter: "seatTubeAngle", min: 60, max: 85 } },
  { key: "headTubeAngle", title: "Head tube angle", category: "frame", visibleIn: ["bikeFit"], anchor: "headTubeBottom", offset: { x: 45, y: 24 }, unit: degrees, editable: { parameter: "headTubeAngle", min: 60, max: 85 } },
  { key: "bottomBracketDrop", title: "Bottom bracket drop", category: "frame", anchor: "bb", offset: { x: 44, y: 10 }, unit: mm, editable: { parameter: "bottomBracketDrop", min: 40, max: 110 } },
  { key: "wheelBase", title: "Wheelbase", category: "frame", anchor: "wheelBase", offset: { x: 0, y: -22 }, unit: mm, editable: { parameter: "wheelBase", min: 850, max: 1250 } },
  { key: "wheelRadius", title: "Wheel radius", category: "frame", anchor: "rearHub", offset: { x: -42, y: -20 }, unit: mm, editable: { parameter: "wheelRadius", min: 320, max: 365 } },
  { key: "chainStayLength", title: "Chainstay length", category: "frame", anchor: "chainStayMid", offset: { x: 0, y: 18 }, unit: mm, editable: { parameter: "chainStayLength", min: 350, max: 500 } },
  { key: "bottomBracketToFrontHub", title: "Bottom bracket to front hub", category: "frame", anchor: "bottomBracketToFrontHub", offset: { x: 0, y: -12 }, unit: mm, editable: { parameter: "bottomBracketToFrontHub", min: 500, max: 700 } },
  { key: "seatTubeCenterToTop", title: "Seat tube center to top", category: "frame", anchor: "seatTubeMid", offset: { x: -42, y: 10 }, unit: mm, editable: { parameter: "seatTubeLength", min: 350, max: 800 } },
  { key: "topTubeCenterToCenter", title: "Top tube center to center", category: "frame", anchor: "topTubeMid", offset: { x: 0, y: 10 }, unit: mm, editable: { parameter: "topTubeLength", min: 300, max: 800 } },
  { key: "seatTubeTopToTopTubeCenter", title: "Seat tube top to top tube center", category: "frame", anchor: "seatTubeTop", offset: { x: -42, y: 8 }, unit: mm, editable: { parameter: "seatTubeTopToTopTubeCenter", min: 0, max: 80 } },
  { key: "headTubeTopToTopTubeCenter", title: "Head tube top to top tube center", category: "frame", anchor: "topTubeHead", offset: { x: 42, y: 4 }, unit: mm, editable: { parameter: "headTubeTopToTopTubeCenter", min: 0, max: 80 } },
  { key: "headTubeLength", title: "Head tube length", category: "frame", anchor: "headTubeMid", offset: { x: 34, y: 8 }, unit: mm, editable: { parameter: "headTubeLength", min: 70, max: 260 } },
  { key: "trail", title: "Trail", category: "frame", anchor: "trail", offset: { x: 40, y: 40 }, unit: mm, editable: { parameter: "trail", min: 35, max: 100 } },
  { key: "saddleTopToBottomBracket", title: "Saddle top to bottom bracket", category: "bikeFit", visibleIn: ["quickFit"], anchor: "saddle", offset: { x: -72, y: 54 }, unit: mm, editable: { parameter: "saddleTopToBottomBracket", min: 300, max: 1000, fitDependent: true } },
  { key: "saddleFrontToBottomBracket", title: "Saddle front to bottom bracket", category: "bikeFit", anchor: "saddle", offset: { x: -75, y: -54 }, unit: mm },
  { key: "saddleFrontToHandlebarCenter", title: "Saddle front to handlebar center", category: "bikeFit", anchor: "topTubeMid", offset: { x: 0, y: -32 }, unit: mm },
  { key: "saddleTopToHandlebarTop", title: "Saddle top to handlebar top", category: "bikeFit", anchor: "stack", offset: { x: -46, y: 20 }, unit: mm },
  { key: "frontHubToHandlebarBottom", title: "Front hub to handlebar bottom", category: "quickFit", anchor: "frontHub", offset: { x: 48, y: -10 }, unit: mm },
  { key: "saddleFrontToHandlebarBack", title: "Saddle front to handlebar back", category: "quickFit", anchor: "handlebarBack", offset: { x: -28, y: 38 }, unit: mm },
  { key: "bottomBracketToHandlebarBack", title: "Bottom bracket to handlebar back", category: "quickFit", anchor: "handlebarBack", offset: { x: 48, y: 38 }, unit: mm },
  { key: "forkLengthDiagonal", title: "Fork length diagonal", category: "extra", anchor: "forkMid", offset: { x: 42, y: 22 }, unit: mm },
  { key: "topTubeEffective", title: "Top tube effective", category: "extra", anchor: "topTubeMid", offset: { x: 0, y: 30 }, unit: mm },
  { key: "chainStayLengthHorizontal", title: "Chainstay length horizontal", category: "extra", anchor: "chainStayMid", offset: { x: 0, y: -18 }, unit: mm },
  { key: "bottomBracketToFrontHubHorizontal", title: "Bottom bracket to front hub horizontal", category: "extra", anchor: "bottomBracketToFrontHub", offset: { x: 0, y: 18 }, unit: mm },
  { key: "bottomBracketHeight", title: "Bottom bracket height", category: "extra", anchor: "bb", offset: { x: -46, y: -14 }, unit: mm },
  { key: "seatpostExtension", title: "Seatpost extension", category: "extra", anchor: "seatpostTop", offset: { x: 42, y: -18 }, unit: mm },
  { key: "saddleTopToStemFront", title: "Saddle top to stem front", category: "extra", anchor: "stemMid", offset: { x: 24, y: 42 }, unit: mm },
  { key: "standoverHeight", title: "Standover height", category: "extra", anchor: "seatTubeTop", offset: { x: 50, y: 22 }, unit: mm },
  { key: "pedalAxleToGround", title: "Pedal axle to ground", category: "extra", anchor: "crankForward", offset: { x: 22, y: 28 }, unit: mm },
  { key: "pedalAxleToTire", title: "Pedal axle to tire", category: "extra", anchor: "crankForward", offset: { x: 22, y: 44 }, unit: mm },
  { key: "steererColumnLength", title: "Steerer column length", category: "extra", anchor: "steererMid", offset: { x: 40, y: 6 }, unit: mm },
  { key: "steeringLength", title: "Steering length", category: "extra", anchor: "forkMid", offset: { x: 42, y: -18 }, unit: mm },
  { key: "saddleCenterToBottomBracket", title: "Saddle center to bottom bracket", category: "extra", anchor: "saddle", offset: { x: -64, y: 42 }, unit: mm },
  { key: "saddleTopToHoodsRest", title: "Saddle top to hoods rest", category: "extra", anchor: "handlebarTop", offset: { x: 46, y: -34 }, unit: mm },
];

export function measurementDescription(
  definition: MeasurementDefinition,
): string {
  if (definition.key.endsWith("CenterX") || definition.key.endsWith("BackX")) {
    return `Horizontal coordinate for ${definition.title.toLowerCase()}, in the bike's ground-level coordinate system.`;
  }
  if (definition.key.endsWith("CenterY") || definition.key.endsWith("TopY")) {
    return `Vertical coordinate for ${definition.title.toLowerCase()}, measured from the ground-level coordinate system.`;
  }
  if (definition.unit === degrees) {
    return `${definition.title} is shown in degrees and describes the associated component's orientation.`;
  }
  if (definition.category === "components") {
    return `The ${definition.title.toLowerCase()} setting for the current road-bike components.`;
  }
  if (definition.category === "frame") {
    return `The ${definition.title.toLowerCase()} derived from the current frame geometry.`;
  }
  if (definition.category === "bikeFit") {
    return `The ${definition.title.toLowerCase()} measurement used to describe the rider's fit.`;
  }
  if (definition.category === "quickFit") {
    return `The ${definition.title.toLowerCase()} measurement used in a quick-fit check.`;
  }
  if (definition.category === "extra") {
    return `The ${definition.title.toLowerCase()} measurement derived from the current bike setup.`;
  }
  return `The ${definition.title.toLowerCase()} measurement in millimeters.`;
}
