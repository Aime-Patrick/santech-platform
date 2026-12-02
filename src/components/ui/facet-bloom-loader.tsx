"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import styles from "./facet-bloom-loader-utils/facet-bloom-loader.module.css";

type FacetBloomStyle = React.CSSProperties & {
  "--facet-accent": string;
  "--facet-duration": string;
  "--facet-size": string;
};

export type FacetBloomLoaderProps =
  React.OutputHTMLAttributes<HTMLOutputElement> & {
    accent?: string;
    label?: string;
    showLabel?: boolean;
    size?: number;
    speed?: number;
  };

function FacetBloomLoader({
  accent = "currentColor",
  className,
  label = "Loading",
  showLabel = true,
  size = 48,
  speed = 2000,
  style,
  ...props
}: FacetBloomLoaderProps) {
  const duration = Math.min(Math.max(Number.isFinite(speed) ? speed : 2000, 1000), 3000);
  const diameter = Math.min(Math.max(Number.isFinite(size) ? size : 48, 32), 72);
  const loaderStyle = {
    ...style,
    "--facet-accent": accent,
    "--facet-duration": `${duration}ms`,
    "--facet-size": `${diameter}px`,
  } as FacetBloomStyle;

  return (
    <output
      {...props}
      data-slot="facet-bloom-loader"
      aria-live="polite"
      aria-label={showLabel ? undefined : label}
      className={cn(styles.root, className)}
      style={loaderStyle}
    >
      <span className={styles.bloom} aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <span className={styles.facetPosition} key={index}>
            <span className={styles.facet} />
          </span>
        ))}
      </span>
      {showLabel ? <span className={styles.label}>{label}</span> : null}
    </output>
  );
}

export { FacetBloomLoader };
export default FacetBloomLoader;
