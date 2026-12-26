import type { MatchDimension } from "@/lib/types";

const CX = 180;
const CY = 132;
const RADIUS = 92;
const LABEL_RADIUS = 116;

function polarPoint(angle: number, radius: number) {
  return {
    x: CX + Math.cos(angle) * radius,
    y: CY + Math.sin(angle) * radius,
  };
}

function polygonPoints(
  dimensions: MatchDimension[],
  scoreKey: "resumeScore" | "requirementScore",
) {
  return dimensions
    .map((dimension, index) => {
      const angle = (Math.PI * 2 * index) / dimensions.length - Math.PI / 2;
      const point = polarPoint(
        angle,
        RADIUS * (Math.max(0, Math.min(100, dimension[scoreKey])) / 100),
      );
      return `${point.x.toFixed(2)},${point.y.toFixed(2)}`;
    })
    .join(" ");
}

export default function MatchRadar({
  dimensions,
}: {
  dimensions: MatchDimension[];
}) {
  if (dimensions.length < 3) return null;

  const angles = dimensions.map(
    (_dimension, index) =>
      (Math.PI * 2 * index) / dimensions.length - Math.PI / 2,
  );

  return (
    <div className="radar-wrap">
      <svg
        className="radar-svg"
        viewBox="0 0 360 280"
        role="img"
        aria-label="简历与岗位要求能力匹配雷达图"
      >
        {[0.25, 0.5, 0.75, 1].map((level) => {
          const points = angles
            .map((angle) => {
              const point = polarPoint(angle, RADIUS * level);
              return `${point.x.toFixed(2)},${point.y.toFixed(2)}`;
            })
            .join(" ");

          return (
            <polygon
              key={level}
              points={points}
              className="radar-grid"
            />
          );
        })}

        {angles.map((angle) => {
          const point = polarPoint(angle, RADIUS);
          return (
            <line
              key={angle}
              x1={CX}
              y1={CY}
              x2={point.x}
              y2={point.y}
              className="radar-axis"
            />
          );
        })}

        <polygon
          points={polygonPoints(dimensions, "resumeScore")}
          className="radar-resume"
        />
        <polygon
          points={polygonPoints(dimensions, "requirementScore")}
          className="radar-requirement"
        />

        {dimensions.map((dimension, index) => {
          const point = polarPoint(angles[index], LABEL_RADIUS);
          return (
            <text
              key={dimension.name}
              x={point.x}
              y={point.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="radar-label"
            >
              {dimension.name}
            </text>
          );
        })}
      </svg>

      <div className="radar-legend">
        <span className="radar-legend-item">
          <i className="radar-dot radar-dot-resume" />
          简历
        </span>
        <span className="radar-legend-item">
          <i className="radar-dot radar-dot-requirement" />
          岗位要求
        </span>
      </div>
    </div>
  );
}
