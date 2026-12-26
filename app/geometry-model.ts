export type BikeFit = {
  saddleHeight: number;
  saddleSetback: number;
  handlebarReach: number;
  handlebarStack: number;
};

export type BikeSetup = {
  name: string;
  wheelRadius: number;
  bottomBracketDrop: number;
  chainStayLength: number;
  forkLength: number;
  forkRake: number;
  headTubeAngle: number;
  headTubeLength: number;
  headTubeBottomCenterX: number;
  headTubeBottomCenterY: number;
  headTubeTopToTopTubeCenter: number;
  seatTubeAngle: number;
  seatTubeTopToTopTubeCenter: number;
  topTubeAngle: number;
  crankLength: number;
  stemAngle: number;
  stemLength: number;
  stemStack: number;
  headsetBottomStack: number;
  headsetTopStack: number;
  headsetSpacersStack: number;
  handlebarAndHoodsReach: number;
  handlebarDiameter: number;
  saddleLength: number;
  saddleFrontToCenter: number;
  saddleAngle: number;
  saddleStack: number;
  seatpostSetback: number;
  stemToHoodsAngle: number;
  offsetX: number;
  offsetY: number;
  fit: BikeFit;
};

export type Point = {
  x: number;
  y: number;
};

export type DerivedGeometry = {
  bottomBracketHeight: number;
  rearHub: Point;
  frontHub: Point;
  headTubeBottom: Point;
  headTubeTop: Point;
  topTubeHeadCenter: Point;
  seatTubeJunction: Point;
  seatTubeTop: Point;
  seatpostTop: Point;
  seatTubeLength: number;
  topTubeLength: number;
  topTubeHorizontal: number;
  wheelBase: number;
  stack: number;
  reach: number;
  trail: number;
  requiredSpacerStack: number;
  saddleTop: Point;
  handlebarTop: Point;
  handlebarBack: Point;
  stemBase: Point;
  crankForward: Point;
  crankBack: Point;
};

export const DEFAULT_SETUP: BikeSetup = {
  name: "Sunday road fit",
  wheelRadius: 340,
  bottomBracketDrop: 70,
  chainStayLength: 410,
  forkLength: 370,
  forkRake: 45,
  headTubeAngle: 72,
  headTubeLength: 140,
  headTubeBottomCenterX: 433.886,
  headTubeBottomCenterY: 409.89,
  headTubeTopToTopTubeCenter: 30,
  seatTubeAngle: 74,
  seatTubeTopToTopTubeCenter: 30,
  topTubeAngle: 4.6,
  crankLength: 172.5,
  stemAngle: 6,
  stemLength: 110,
  stemStack: 40,
  headsetBottomStack: 2,
  headsetTopStack: 10,
  headsetSpacersStack: 10,
  handlebarAndHoodsReach: 116,
  handlebarDiameter: 31.8,
  saddleLength: 280,
  saddleFrontToCenter: 150,
  saddleAngle: 0,
  saddleStack: 40,
  seatpostSetback: 25,
  stemToHoodsAngle: -2,
  offsetX: 0,
  offsetY: 4,
  fit: {
    saddleHeight: 730,
    saddleSetback: 181.2,
    handlebarReach: 601.17,
    handlebarStack: 623.9,
  },
};

const degreesToRadians = (degrees: number) => (degrees * Math.PI) / 180;
const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;
const subtract = (a: Point, b: Point): Point => ({
  x: a.x - b.x,
  y: a.y - b.y,
});
const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);

export function deriveGeometry(setup: BikeSetup): DerivedGeometry {
  const headAngle = degreesToRadians(setup.headTubeAngle);
  const seatAngle = degreesToRadians(setup.seatTubeAngle);
  const topTubeAngle = degreesToRadians(setup.topTubeAngle);
  const headAxis = { x: -Math.cos(headAngle), y: Math.sin(headAngle) };
  const seatAxis = { x: -Math.cos(seatAngle), y: Math.sin(seatAngle) };
  const headTubeBottom = {
    x: setup.headTubeBottomCenterX,
    y: setup.headTubeBottomCenterY,
  };
  const headTubeTop = {
    x: headTubeBottom.x + headAxis.x * setup.headTubeLength,
    y: headTubeBottom.y + headAxis.y * setup.headTubeLength,
  };
  const topTubeHeadCenter = {
    x: headTubeTop.x - headAxis.x * setup.headTubeTopToTopTubeCenter,
    y: headTubeTop.y - headAxis.y * setup.headTubeTopToTopTubeCenter,
  };
  const topTubeBackAxis = {
    x: -Math.cos(topTubeAngle),
    y: -Math.sin(topTubeAngle),
  };
  const intersectionDenominator = cross(seatAxis, topTubeBackAxis);
  const seatTubeJunctionDistance =
    cross(topTubeHeadCenter, topTubeBackAxis) / intersectionDenominator;
  const seatTubeJunction = {
    x: seatAxis.x * seatTubeJunctionDistance,
    y: seatAxis.y * seatTubeJunctionDistance,
  };
  const seatTubeTop = {
    x:
      seatTubeJunction.x +
      seatAxis.x * setup.seatTubeTopToTopTubeCenter,
    y:
      seatTubeJunction.y +
      seatAxis.y * setup.seatTubeTopToTopTubeCenter,
  };
  const saddleVertical = Math.sqrt(
    Math.max(0, setup.fit.saddleHeight ** 2 - setup.fit.saddleSetback ** 2),
  );
  const saddleTop = {
    x: -setup.fit.saddleSetback,
    y: saddleVertical,
  };
  const seatTubeTopDistance =
    seatTubeJunctionDistance + setup.seatTubeTopToTopTubeCenter;
  const seatpostDistance = Math.max(
    seatTubeTopDistance,
    saddleTop.x * seatAxis.x +
      saddleTop.y * seatAxis.y -
      setup.saddleStack,
  );
  const seatpostTop = {
    x: seatAxis.x * seatpostDistance,
    y: seatAxis.y * seatpostDistance,
  };
  const topTubeLength = distance(seatTubeJunction, topTubeHeadCenter);
  const rearHubX = -Math.sqrt(
    Math.max(
      0,
      setup.chainStayLength ** 2 - setup.bottomBracketDrop ** 2,
    ),
  );
  const rearHub = { x: rearHubX, y: setup.bottomBracketDrop };
  const frontHub = {
    x:
      headTubeBottom.x +
      Math.cos(headAngle) * setup.forkLength +
      Math.sin(headAngle) * setup.forkRake,
    y: setup.bottomBracketDrop,
  };
  const handlebarTop = {
    x: setup.fit.handlebarReach,
    y: setup.fit.handlebarStack,
  };
  const handlebarClampX =
    handlebarTop.x - setup.handlebarAndHoodsReach;
  const stemAngle = degreesToRadians(setup.stemAngle);
  const stemVector = {
    x: Math.cos(stemAngle) * setup.stemLength,
    y: Math.sin(stemAngle) * setup.stemLength,
  };
  const stemBaseX = handlebarClampX - stemVector.x;
  const steererStack =
    (stemBaseX - headTubeTop.x) / headAxis.x;
  const stemBase = {
    x: headTubeTop.x + headAxis.x * steererStack,
    y: headTubeTop.y + headAxis.y * steererStack,
  };
  const handlebarBack = {
    x: handlebarClampX,
    y: stemBase.y + stemVector.y,
  };
  const crankAngle = degreesToRadians(48);

  return {
    bottomBracketHeight: setup.wheelRadius - setup.bottomBracketDrop,
    rearHub,
    frontHub,
    headTubeBottom,
    headTubeTop,
    topTubeHeadCenter,
    seatTubeJunction,
    seatTubeTop,
    seatTubeLength:
      seatTubeJunctionDistance + setup.seatTubeTopToTopTubeCenter,
    seatpostTop,
    topTubeLength,
    topTubeHorizontal: Math.abs(
      topTubeHeadCenter.x - seatTubeJunction.x,
    ),
    wheelBase: frontHub.x - rearHub.x,
    stack: headTubeTop.y,
    reach: headTubeTop.x,
    trail:
      (setup.wheelRadius * Math.cos(headAngle) - setup.forkRake) /
      Math.sin(headAngle),
    requiredSpacerStack:
      setup.headsetSpacersStack,
    saddleTop,
    handlebarTop,
    handlebarBack,
    stemBase,
    crankForward: {
      x: Math.cos(crankAngle) * setup.crankLength,
      y: -Math.sin(crankAngle) * setup.crankLength,
    },
    crankBack: {
      x: -Math.cos(crankAngle) * setup.crankLength,
      y: Math.sin(crankAngle) * setup.crankLength,
    },
  };
}

function readNumber(
  input: Record<string, unknown>,
  key: string,
): number | undefined {
  const value = input[key];
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

export function validateBikeSetup(setup: BikeSetup) {
  const checks: Array<[string, number, number, number]> = [
    ["wheelRadius", setup.wheelRadius, 320, 365],
    ["bottomBracketDrop", setup.bottomBracketDrop, 40, 110],
    ["chainStayLength", setup.chainStayLength, 350, 500],
    ["headTubeAngle", setup.headTubeAngle, 60, 85],
    ["headTubeLength", setup.headTubeLength, 70, 260],
    ["seatTubeAngle", setup.seatTubeAngle, 60, 85],
    ["forkRake", setup.forkRake, 20, 75],
    ["crankLength", setup.crankLength, 150, 185],
    ["stemLength", setup.stemLength, 50, 180],
    ["headsetSpacersStack", setup.headsetSpacersStack, 0, 80],
    ["saddleLength", setup.saddleLength, 180, 330],
    ["saddleFrontToCenter", setup.saddleFrontToCenter, 60, 250],
    ["saddleAngle", setup.saddleAngle, -20, 20],
    ["saddleStack", setup.saddleStack, 0, 100],
    ["seatpostSetback", setup.seatpostSetback, 0, 60],
    ["stemToHoodsAngle", setup.stemToHoodsAngle, -20, 20],
  ];

  for (const [label, value, min, max] of checks) {
    if (value < min || value > max) {
      throw new Error(`${label} must be between ${min} and ${max}.`);
    }
  }
  if (
    setup.fit.saddleHeight <= setup.fit.saddleSetback ||
    setup.fit.saddleSetback < 0
  ) {
    throw new Error("Saddle height must be greater than its setback.");
  }
  const geometry = deriveGeometry(setup);
  if (
    geometry.wheelBase < 850 ||
    geometry.wheelBase > 1250 ||
    geometry.wheelBase <= setup.chainStayLength - 80 ||
    !Number.isFinite(geometry.seatTubeLength) ||
    geometry.seatTubeLength < 350 ||
    geometry.seatTubeLength > 800 ||
    !Number.isFinite(geometry.topTubeLength) ||
    geometry.topTubeLength < 300 ||
    geometry.topTubeLength > 800
  ) {
    throw new Error("These dimensions do not form a usable frame layout.");
  }
}

export function parseBikeGeometryImport(text: string): BikeSetup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("That file is not valid JSON.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Import a JSON object containing bike geometry values.");
  }

  const values = parsed as Record<string, unknown>;
  const importedWheelBase =
    readNumber(values, "wheelBase") ??
    (() => {
      const frontHubX = readNumber(values, "frontHubX");
      const backHubX = readNumber(values, "backHubX");
      return frontHubX !== undefined && backHubX !== undefined
        ? frontHubX - backHubX
        : undefined;
    })();
  const setup: BikeSetup = {
    ...DEFAULT_SETUP,
    fit: { ...DEFAULT_SETUP.fit },
  };
  const numericKeys: Array<
    [Exclude<keyof BikeSetup, "name" | "fit">, string]
  > = [
    ["wheelRadius", "wheelRadius"],
    ["bottomBracketDrop", "bottomBracketDrop"],
    ["chainStayLength", "chainStayLength"],
    ["forkLength", "forkLength"],
    ["forkRake", "forkRake"],
    ["headTubeAngle", "headTubeAngle"],
    ["headTubeLength", "headTubeLength"],
    ["headTubeTopToTopTubeCenter", "headTubeTopToTopTubeCenter"],
    ["seatTubeAngle", "seatTubeAngle"],
    ["topTubeAngle", "topTubeAngle"],
    ["crankLength", "crankLength"],
    ["stemAngle", "stemAngle"],
    ["stemLength", "stemLength"],
    ["stemStack", "stemStack"],
    ["headsetBottomStack", "headsetBottomStack"],
    ["headsetTopStack", "headsetTopStack"],
    ["headsetSpacersStack", "headsetSpacersStack"],
    ["handlebarAndHoodsReach", "handlebarAndHoodsReach"],
    ["handlebarDiameter", "handlebarDiameter"],
    ["saddleLength", "saddleLength"],
    ["saddleFrontToCenter", "saddleFrontToCenter"],
    ["saddleAngle", "saddleAngle"],
    ["saddleStack", "saddleStack"],
    ["seatpostSetback", "seatpostSetback"],
    ["stemToHoodsAngle", "stemToHoodsAngle"],
    ["offsetX", "offsetX"],
    ["offsetY", "offsetY"],
  ];

  for (const [property, inputKey] of numericKeys) {
    const number = readNumber(values, inputKey);
    if (number !== undefined) {
      setup[property] = number;
    }
  }

  const bottomBracketX = readNumber(values, "bottomBracketX") ?? 744;
  const bottomBracketY =
    readNumber(values, "bottomBracketY") ??
    (setup.wheelRadius - setup.bottomBracketDrop);
  const headBottomX = readNumber(values, "headTubeBottomCenterX");
  const headBottomY = readNumber(values, "headTubeBottomCenterY");
  if (headBottomX !== undefined && headBottomY !== undefined) {
    setup.headTubeBottomCenterX = headBottomX - bottomBracketX;
    setup.headTubeBottomCenterY = headBottomY - bottomBracketY;
  } else {
    const headTopX = readNumber(values, "headTubeTopCenterX");
    const headTopY = readNumber(values, "headTubeTopCenterY");
    if (headTopX !== undefined && headTopY !== undefined) {
      const axis = {
        x: -Math.cos(degreesToRadians(setup.headTubeAngle)),
        y: Math.sin(degreesToRadians(setup.headTubeAngle)),
      };
      setup.headTubeBottomCenterX =
        headTopX -
        bottomBracketX -
        axis.x * setup.headTubeLength;
      setup.headTubeBottomCenterY =
        headTopY -
        bottomBracketY -
        axis.y * setup.headTubeLength;
    }
  }
  if (importedWheelBase !== undefined) {
    setup.headTubeBottomCenterX +=
      importedWheelBase - deriveGeometry(setup).wheelBase;
  }

  const seatTopX = readNumber(values, "seatTubeTopCenterX");
  const seatTopY = readNumber(values, "seatTubeTopCenterY");
  if (seatTopX !== undefined && seatTopY !== undefined) {
    setup.seatTubeTopToTopTubeCenter = Math.max(
      0,
      readNumber(values, "seatTubeTopToTopTubeCenter") ??
        setup.seatTubeTopToTopTubeCenter,
    );
    const seatLength = Math.hypot(
      seatTopX - bottomBracketX,
      seatTopY - bottomBracketY,
    );
    const seatAxis = {
      x: -Math.cos(degreesToRadians(setup.seatTubeAngle)),
      y: Math.sin(degreesToRadians(setup.seatTubeAngle)),
    };
    const seatJunctionDistance =
      seatLength - setup.seatTubeTopToTopTubeCenter;
    const seatJunction = {
      x: seatAxis.x * seatJunctionDistance,
      y: seatAxis.y * seatJunctionDistance,
    };
    const headTopX = readNumber(values, "headTubeTopCenterX");
    const headTopY = readNumber(values, "headTubeTopCenterY");
    if (headTopX !== undefined && headTopY !== undefined) {
      const headAxis = {
        x: -Math.cos(degreesToRadians(setup.headTubeAngle)),
        y: Math.sin(degreesToRadians(setup.headTubeAngle)),
      };
      const topTubeHead = {
        x:
          headTopX -
          bottomBracketX -
          headAxis.x * setup.headTubeTopToTopTubeCenter,
        y:
          headTopY -
          bottomBracketY -
          headAxis.y * setup.headTubeTopToTopTubeCenter,
      };
      const topTubeVector = subtract(topTubeHead, seatJunction);
      setup.topTubeAngle =
        (Math.atan2(topTubeVector.y, topTubeVector.x) * 180) / Math.PI;
    }
  }

  const saddleHeight = readNumber(values, "saddleTopToBottomBracket");
  if (saddleHeight !== undefined) {
    setup.fit.saddleHeight = saddleHeight;
  }
  const saddleBackX = readNumber(values, "saddleBackX");
  if (saddleBackX !== undefined) {
    setup.fit.saddleSetback =
      bottomBracketX -
      (saddleBackX + setup.saddleFrontToCenter);
  }
  const hoodsRestTopX = readNumber(values, "hoodsRestTopX");
  if (hoodsRestTopX !== undefined) {
    setup.fit.handlebarReach = hoodsRestTopX - bottomBracketX;
  }
  const hoodsRestTopY = readNumber(values, "hoodsRestTopY");
  if (hoodsRestTopY !== undefined) {
    setup.fit.handlebarStack = hoodsRestTopY - bottomBracketY;
  }
  if (typeof values.name === "string" && values.name.trim()) {
    setup.name = values.name.trim().slice(0, 60);
  }

  validateBikeSetup(setup);
  return setup;
}

export function toBikeGeometryExport(setup: BikeSetup) {
  const geometry = deriveGeometry(setup);
  const bottomBracketX =
    340 +
    Math.sqrt(
      Math.max(
        0,
        setup.chainStayLength ** 2 - setup.bottomBracketDrop ** 2,
      ),
    );
  const bottomBracketY = geometry.bottomBracketHeight;
  const world = (point: Point) => ({
    x: bottomBracketX + point.x,
    y: bottomBracketY + point.y,
  });
  const rearHub = world(geometry.rearHub);
  const frontHub = world(geometry.frontHub);
  const headTubeBottom = world(geometry.headTubeBottom);
  const headTubeTop = world(geometry.headTubeTop);
  const seatTubeTop = world(geometry.seatTubeTop);
  const saddleTop = world(geometry.saddleTop);
  const handlebarTop = world(geometry.handlebarTop);
  const handlebarBack = world(geometry.handlebarBack);
  const handlebarBackEdge = {
    x: handlebarBack.x - setup.handlebarDiameter / 2,
    y: handlebarBack.y,
  };
  const saddleBackX = saddleTop.x - setup.saddleFrontToCenter;
  const saddleFront = {
    x: saddleBackX + setup.saddleLength,
    y: saddleTop.y,
  };
  const seatAngle = degreesToRadians(setup.seatTubeAngle);
  const seatAxis = {
    x: -Math.cos(seatAngle),
    y: Math.sin(seatAngle),
  };
  const seatpostAlong =
    geometry.seatpostTop.x * seatAxis.x +
    geometry.seatpostTop.y * seatAxis.y;
  const seatTubeTopAlong =
    geometry.seatTubeLength - setup.seatTubeTopToTopTubeCenter;
  const steererColumnLength =
    setup.headTubeLength +
    setup.headsetBottomStack +
    setup.headsetSpacersStack +
    setup.headsetTopStack +
    setup.stemStack;

  return {
    backHubX: rearHub.x,
    bottomBracketDrop: setup.bottomBracketDrop,
    bottomBracketHeight: geometry.bottomBracketHeight - setup.offsetY,
    bottomBracketToFrontHub: Math.hypot(
      geometry.frontHub.x,
      setup.bottomBracketDrop,
    ),
    bottomBracketToFrontHubHorizontal: geometry.frontHub.x,
    bottomBracketToHandlebarBack: distance(
      { x: bottomBracketX, y: bottomBracketY },
      handlebarBackEdge,
    ),
    bottomBracketX,
    bottomBracketY,
    chainStayLength: setup.chainStayLength,
    chainStayLengthHorizontal: Math.sqrt(
      Math.max(0, setup.chainStayLength ** 2 - setup.bottomBracketDrop ** 2),
    ),
    crankLength: setup.crankLength,
    forkLength: setup.forkLength,
    forkLengthDiagonal: Math.hypot(setup.forkLength, setup.forkRake),
    forkRake: setup.forkRake,
    frontHubToHandlebarBottom: Math.abs(
      handlebarBackEdge.y - frontHub.y,
    ),
    frontHubX: frontHub.x,
    handlebarAndHoodsReach: setup.handlebarAndHoodsReach,
    handlebarBackX: handlebarBackEdge.x,
    handlebarDiameter: setup.handlebarDiameter,
    handlebarTopY: handlebarTop.y - setup.handlebarDiameter / 8,
    headTubeAngle: setup.headTubeAngle,
    headTubeBottomCenterX: headTubeBottom.x,
    headTubeBottomCenterY: headTubeBottom.y,
    headTubeLength: setup.headTubeLength,
    headTubeTopCenterX: headTubeTop.x,
    headTubeTopCenterY: headTubeTop.y,
    headTubeTopToTopTubeCenter: setup.headTubeTopToTopTubeCenter,
    headsetBottomStack: setup.headsetBottomStack,
    headsetSpacersStack: geometry.requiredSpacerStack,
    headsetTopStack: setup.headsetTopStack,
    hoodsRestTopX: handlebarTop.x,
    hoodsRestTopY: handlebarTop.y,
    hubY: setup.wheelRadius,
    name: setup.name,
    offsetX: setup.offsetX,
    offsetY: setup.offsetY,
    reach: geometry.reach,
    saddleAngle: setup.saddleAngle,
    saddleBackX,
    saddleFrontToCenter: setup.saddleFrontToCenter,
    saddleFrontToBottomBracket: bottomBracketX - saddleFront.x,
    saddleFrontToHandlebarBack: distance(saddleFront, handlebarBackEdge),
    saddleFrontToHandlebarCenter: handlebarBack.x - saddleFront.x,
    saddleLength: setup.saddleLength,
    saddleStack: setup.saddleStack,
    saddleCenterToBottomBracket:
      setup.saddleFrontToCenter + bottomBracketX - saddleFront.x,
    saddleTopToBottomBracket: setup.fit.saddleHeight,
    saddleTopToHandlebarTop: saddleTop.y - handlebarTop.y,
    saddleTopToHoodsRest: saddleTop.y - handlebarTop.y,
    saddleTopToStemFront: distance(saddleTop, handlebarBackEdge),
    saddleTopY: saddleTop.y,
    seatpostExtension: Math.max(
      0,
      seatpostAlong - seatTubeTopAlong - setup.seatpostSetback,
    ),
    seatTubeAngle: setup.seatTubeAngle,
    seatTubeCenterToTop: geometry.seatTubeLength,
    seatTubeTopCenterX: seatTubeTop.x,
    seatTubeTopCenterY: seatTubeTop.y,
    seatTubeTopToTopTubeCenter: setup.seatTubeTopToTopTubeCenter,
    seatpostSetback: setup.seatpostSetback,
    stack: geometry.stack,
    standoverHeight:
      seatTubeTop.y - setup.seatTubeTopToTopTubeCenter / 2,
    steererColumnLength,
    steeringLength: setup.forkLength + steererColumnLength,
    stemAngle: setup.stemAngle,
    stemLength: setup.stemLength,
    stemStack: setup.stemStack,
    stemToHoodsAngle: setup.stemToHoodsAngle,
    pedalAxleToGround: Math.max(
      0,
      geometry.bottomBracketHeight - setup.offsetY - setup.crankLength,
    ),
    pedalAxleToTire: Math.max(
      0,
      Math.hypot(
        geometry.frontHub.x - setup.crankLength,
        setup.bottomBracketDrop,
      ) - setup.wheelRadius,
    ),
    topTubeCenterToCenter: geometry.topTubeLength,
    topTubeEffective: geometry.topTubeHorizontal,
    topTubeHorizontal: geometry.topTubeHorizontal,
    topTubeAngle: setup.topTubeAngle,
    trail: geometry.trail,
    wheelBase: geometry.wheelBase,
    wheelRadius: setup.wheelRadius,
  };
}

export type BikeGeometryExport = ReturnType<typeof toBikeGeometryExport>;

export function toRoundedBikeGeometryExport(
  setup: BikeSetup,
): BikeGeometryExport {
  const angleKeys: Array<keyof BikeGeometryExport> = [
    "headTubeAngle",
    "seatTubeAngle",
    "saddleAngle",
    "stemAngle",
    "stemToHoodsAngle",
    "topTubeAngle",
  ];
  const entries = Object.entries(toBikeGeometryExport(setup)).map(
    ([key, value]) => {
      if (typeof value !== "number") return [key, value];
      const precision = angleKeys.includes(key as keyof BikeGeometryExport)
        ? 1
        : 0;
      return [key, Number(value.toFixed(precision))];
    },
  );
  return Object.fromEntries(entries) as BikeGeometryExport;
}
