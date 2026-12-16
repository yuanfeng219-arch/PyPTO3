interface Window {
  VisualSystem: {tokens: {role: Record<'activation' | 'aggregate', string>}};
  PtoStoryGraph: {
    icon(name: string): string;
    glyph(node: {symbol: string; title: string; role: string; w: number; h: number}, category: string, metadata?: string): string;
    zoomDock(view?: 'graph' | 'assignment' | 'pipeline'): string;
  };
  PtoStoryAssignment: {
    canvas(host: HTMLElement, isStatic: boolean, byType: boolean, measured: boolean): void;
    drawer(panel: HTMLElement, block: unknown, isStatic: boolean): void;
  };
  PtoStoryPipeline: {
    mount(host: HTMLElement, stepper: HTMLElement): object;
    covered(context: object, descriptor: object, shape: number[]): boolean;
    legend(lens: string, stats: {minValid: number; maxValid: number}): string;
    mix(row: Function, sb: number, cmp: number, sw: number, cw: number): string;
    reveal(rows: HTMLElement): void;
  };
  PtoTensorRoleGlyph?: {render(options: Record<string, unknown>): string};
  PtoOpGlyph?: {render(options: Record<string, unknown>): string};
}
