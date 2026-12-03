import * as React from 'react';
import { createContext, ReactNode, useContext, useMemo } from 'react';
import { useUniqueId } from '../util/useUniqueId';

type StaticLayer = { id: string; zIndex: number };
const StaticLayersContext = createContext<Map<string, StaticLayer> | undefined>(undefined);

export function StaticZIndexLayer({ children, zIndex }: { children?: ReactNode; zIndex: number | undefined }) {
  const layers = useContext(StaticLayersContext);
  const id = useUniqueId('recharts-ssr-layer');
  if (layers == null || zIndex == null || zIndex === 0) {
    return children;
  }
  layers.set(id, { id, zIndex });
  return (
    <defs>
      <g id={id}>{children}</g>
    </defs>
  );
}

function StaticLayersOutlet({ layers }: { layers: Map<string, StaticLayer> }) {
  return [...layers.values()]
    .sort((a, b) => a.zIndex - b.zIndex)
    .map(({ id, zIndex }) => (
      <use key={id} href={`#${id}`} xlinkHref={`#${id}`} className={`recharts-zIndex-layer_${zIndex}`} />
    ));
}

export function StaticZIndexLayers({ children }: { children?: ReactNode }) {
  const id = useUniqueId('recharts-ssr-base');
  const layers = useMemo(() => new Map([[id, { id, zIndex: 0 }]]), [id]);
  return (
    <StaticLayersContext.Provider value={layers}>
      <defs>
        <g id={id}>{children}</g>
      </defs>
      <StaticLayersOutlet layers={layers} />
    </StaticLayersContext.Provider>
  );
}
