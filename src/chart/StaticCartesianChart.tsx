import * as React from 'react';
import { Children, Fragment, forwardRef, isValidElement, ReactElement, ReactNode, useMemo } from 'react';
import { Area, defaultAreaProps, Props as AreaProps } from '../cartesian/Area';
import { Line, defaultLineProps, Props as LineProps } from '../cartesian/Line';
import { getXAxisSettings, XAxis, Props as XAxisProps, xAxisDefaultProps } from '../cartesian/XAxis';
import { getYAxisSettings, YAxis, Props as YAxisProps, yAxisDefaultProps } from '../cartesian/YAxis';
import { ReferenceDot, referenceDotDefaultProps, Props as ReferenceDotProps } from '../cartesian/ReferenceDot';
import { ReferenceLine, referenceLineDefaultProps, Props as ReferenceLineProps } from '../cartesian/ReferenceLine';
import { ReferenceArea, referenceAreaDefaultProps, Props as ReferenceAreaProps } from '../cartesian/ReferenceArea';
import { Bar } from '../cartesian/Bar';
import { Scatter } from '../cartesian/Scatter';
import { Brush } from '../cartesian/Brush';
import { Legend } from '../component/Legend';
import { Tooltip } from '../component/Tooltip';
import { RechartsStoreProvider } from '../state/RechartsStoreProvider';
import { createRechartsStore } from '../state/store';
import { ChartOptions } from '../state/optionsSlice';
import { setChartData } from '../state/chartDataSlice';
import { setChartSize, setLayout, setMargin } from '../state/layoutSlice';
import { updateOptions } from '../state/rootPropsSlice';
import { addXAxis, addYAxis } from '../state/cartesianAxisSlice';
import { addCartesianGraphicalItem } from '../state/graphicalItemsSlice';
import { addDot, addLine, addArea } from '../state/referenceElementsSlice';
import { setRenderedTicks } from '../state/renderedTicksSlice';
import { selectTicksOfAxis } from '../state/selectors/axisSelectors';
import { selectAxisViewBox } from '../state/selectors/selectChartOffsetInternal';
import { getTicks } from '../cartesian/getTicks';
import { getAxisTypeBasedOnLayout } from '../util/getAxisTypeBasedOnLayout';
import { getNormalizedStackId } from '../util/ChartUtils';
import { resolveDefaultProps } from '../util/resolveDefaultProps';
import { useUniqueId } from '../util/useUniqueId';
import { PDFContext } from '../context/PDFContext';
import { CartesianChartProps } from '../util/types';
import { defaultCartesianChartProps } from './CartesianChart';
import { CategoricalChart } from './CategoricalChart';

function isElementOfType<Props>(node: ReactNode, type: unknown): node is ReactElement<Props> {
  return isValidElement(node) && node.type === type;
}

function flattenChildren(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap(child =>
    isElementOfType<{ children?: ReactNode }>(child, Fragment) ? flattenChildren(child.props.children) : [child],
  );
}

export const StaticCartesianChart = forwardRef<SVGSVGElement, { options: ChartOptions; props: CartesianChartProps }>(
  ({ options, props: outsideProps }, ref) => {
    const instanceId = useUniqueId('recharts-ssr');
    const prepared = useMemo(() => {
      const props = resolveDefaultProps(outsideProps, defaultCartesianChartProps);
      if (options.chartName !== 'AreaChart' && options.chartName !== 'ComposedChart') {
        throw new Error('isPDF currently supports AreaChart and ComposedChart only.');
      }
      if (
        typeof props.width !== 'number' ||
        !Number.isFinite(props.width) ||
        props.width <= 0 ||
        typeof props.height !== 'number' ||
        !Number.isFinite(props.height) ||
        props.height <= 0 ||
        props.responsive
      ) {
        throw new Error('isPDF requires positive numeric width and height, with responsive disabled.');
      }
      const store = createRechartsStore({ options }, props.id ?? options.chartName);
      store.dispatch(setChartData(props.data));
      store.dispatch(setChartSize({ width: props.width, height: props.height }));
      store.dispatch(setLayout(props.layout));
      store.dispatch(setMargin(props.margin));
      store.dispatch(
        updateOptions({
          ...props,
          accessibilityLayer: false,
          barSize: props.barSize,
          maxBarSize: props.maxBarSize,
          className: props.className,
          syncId: undefined,
          baseValue: props.baseValue,
        }),
      );

      const children = flattenChildren(props.children).map((child, index) => {
        if (isElementOfType<XAxisProps>(child, XAxis)) {
          const axis = getXAxisSettings(resolveDefaultProps(child.props, xAxisDefaultProps));
          const type = getAxisTypeBasedOnLayout(props.layout, 'xAxis', axis.type);
          if (axis.height === 'auto' || type == null || typeof axis.interval !== 'number') {
            throw new Error('isPDF XAxis requires numeric height and interval.');
          }
          store.dispatch(addXAxis({ ...axis, type }));
        } else if (isElementOfType<YAxisProps>(child, YAxis)) {
          const axis = getYAxisSettings(resolveDefaultProps(child.props, yAxisDefaultProps));
          const type = getAxisTypeBasedOnLayout(props.layout, 'yAxis', axis.type);
          if (axis.width === 'auto' || type == null || typeof axis.interval !== 'number') {
            throw new Error('isPDF YAxis requires numeric width and interval.');
          }
          store.dispatch(addYAxis({ ...axis, type }));
        } else if (isElementOfType<AreaProps<unknown, unknown>>(child, Area)) {
          const area = resolveDefaultProps(child.props, defaultAreaProps);
          const id = area.id || `${instanceId}-area-${index}`;
          store.dispatch(
            addCartesianGraphicalItem({
              type: 'area',
              id,
              data: area.data,
              dataKey: area.dataKey,
              xAxisId: area.xAxisId,
              yAxisId: area.yAxisId,
              zAxisId: 0,
              stackId: getNormalizedStackId(area.stackId),
              barSize: undefined,
              hide: area.hide,
              baseValue: area.baseValue,
              connectNulls: area.connectNulls,
              isPanorama: false,
            }),
          );
          return <Area key={child.key} {...area} id={id} isAnimationActive={false} activeDot={false} />;
        } else if (isElementOfType<LineProps>(child, Line)) {
          const line = resolveDefaultProps(child.props, defaultLineProps);
          const id = line.id || `${instanceId}-line-${index}`;
          store.dispatch(
            addCartesianGraphicalItem({
              type: 'line',
              id,
              data: line.data,
              dataKey: line.dataKey,
              xAxisId: line.xAxisId,
              yAxisId: line.yAxisId,
              zAxisId: 0,
              hide: line.hide,
              isPanorama: false,
            }),
          );
          return <Line key={child.key} {...line} id={id} isAnimationActive={false} activeDot={false} />;
        } else if (isElementOfType<ReferenceDotProps>(child, ReferenceDot)) {
          const dot = resolveDefaultProps(child.props, referenceDotDefaultProps);
          store.dispatch(
            addDot({
              x: dot.x,
              y: dot.y,
              r: dot.r,
              xAxisId: dot.xAxisId,
              yAxisId: dot.yAxisId,
              ifOverflow: dot.ifOverflow,
            }),
          );
        } else if (isElementOfType<ReferenceLineProps>(child, ReferenceLine)) {
          const line = resolveDefaultProps(child.props, referenceLineDefaultProps);
          store.dispatch(
            addLine({
              x: line.x,
              y: line.y,
              segment: line.segment,
              xAxisId: line.xAxisId,
              yAxisId: line.yAxisId,
              ifOverflow: line.ifOverflow,
            }),
          );
        } else if (isElementOfType<ReferenceAreaProps>(child, ReferenceArea)) {
          const area = resolveDefaultProps(child.props, referenceAreaDefaultProps);
          store.dispatch(
            addArea({
              x1: area.x1,
              x2: area.x2,
              y1: area.y1,
              y2: area.y2,
              xAxisId: area.xAxisId,
              yAxisId: area.yAxisId,
              ifOverflow: area.ifOverflow,
            }),
          );
        } else if (isElementOfType(child, Tooltip)) {
          return null;
        } else if ([Bar, Scatter, Brush, Legend].some(type => isElementOfType(child, type))) {
          throw new Error('isPDF does not support Bar, Scatter, Brush or Legend.');
        }
        return child;
      });

      for (const axisType of ['xAxis', 'yAxis'] as const) {
        for (const axis of Object.values(store.getState().cartesianAxis[axisType])) {
          const state = store.getState();
          store.dispatch(
            setRenderedTicks({
              axisType,
              axisId: axis.id,
              ticks: getTicks({
                ...axis,
                ticks: selectTicksOfAxis(state, axisType, axis.id, false) ?? [],
                viewBox: selectAxisViewBox(state),
              }),
            }),
          );
        }
      }
      return { store, children, props };
    }, [outsideProps, options, instanceId]);

    return (
      <PDFContext.Provider value>
        <RechartsStoreProvider store={prepared.store}>
          <CategoricalChart {...prepared.props} accessibilityLayer={false} ref={ref}>
            {prepared.children}
          </CategoricalChart>
        </RechartsStoreProvider>
      </PDFContext.Provider>
    );
  },
);
