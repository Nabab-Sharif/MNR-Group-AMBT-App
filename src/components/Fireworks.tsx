interface FireworksProps {
  className?: string;
  leftColor?: string;
  rightColor?: string;
  welcomeColor?: string;
  bestLuckColor?: string;
  additionalBursts?: boolean;
}

export const Fireworks = ({
  className = "z-30",
  leftColor,
  rightColor,
  welcomeColor = "#ec4899",
  bestLuckColor = "#fbbf24",
  additionalBursts = false,
}: FireworksProps) => {
  const bursts = [
    { id: "top-left", direction: "top-left", delay: "0s", color: leftColor ?? "#FF4D6D" },
    { id: "top-right", direction: "top-right", delay: "0s", color: rightColor ?? "#45B7D1" },
    { id: "bottom-left", direction: "bottom-left", delay: "0s", color: leftColor ?? "#A3E635" },
    { id: "bottom-right", direction: "bottom-right", delay: "0s", color: rightColor ?? "#FFD700" },
    { id: "welcome", direction: "welcome", delay: "0s", color: welcomeColor },
    { id: "best-luck", direction: "best-luck", delay: "0s", color: bestLuckColor },
    ...(additionalBursts
      ? [
          { id: "top-left-extra", direction: "top-left", delay: "1.5s", color: "#FFD166" },
          { id: "top-right-extra", direction: "top-right", delay: "1.5s", color: "#FF6B6B" },
          { id: "bottom-left-extra", direction: "bottom-left", delay: "1.5s", color: "#4ECDC4" },
          { id: "bottom-right-extra", direction: "bottom-right", delay: "1.5s", color: "#DDA0DD" },
        ]
      : []),
  ];

  return (
    <div className={`pointer-events-none fixed inset-0 overflow-hidden ${className}`} aria-hidden="true">
      {bursts.map((burst) => (
        <div
          key={burst.id}
          className={`firework-launch firework-launch-${burst.direction}`}
          style={{ animationDelay: burst.delay }}
        >
          <span
            className={`firework-rocket firework-rocket-${burst.direction}`}
            style={{ animationDelay: burst.delay, color: burst.color }}
          />
          <svg
            viewBox="0 0 100 100"
            className="firework-explosion"
            style={{
              animationDelay: burst.delay,
              filter: `drop-shadow(0 0 8px ${burst.color})`,
            }}
          >
            {Array.from({ length: 18 }, (_, index) => {
              const angle = (index / 18) * Math.PI * 2;
              const innerRadius = 16;
              const outerRadius = index % 3 === 0 ? 46 : 40;
              const innerX = 50 + Math.cos(angle) * innerRadius;
              const innerY = 50 + Math.sin(angle) * innerRadius;
              const outerX = 50 + Math.cos(angle) * outerRadius;
              const outerY = 50 + Math.sin(angle) * outerRadius;

              return (
                <g key={`${burst.id}-${index}`}>
                  <line
                    x1={innerX}
                    y1={innerY}
                    x2={outerX}
                    y2={outerY}
                    stroke={burst.color}
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <circle cx={outerX} cy={outerY} r="2" fill={burst.color} />
                </g>
              );
            })}
          </svg>
        </div>
      ))}
    </div>
  );
};
