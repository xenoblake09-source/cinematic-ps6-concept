/**
 * Finale composition. In the closing shot the concept console and the matching
 * controller share the frame. Portrait screens use a tighter, stacked layout.
 */
export interface FinaleLayout {
  consolePos: [number, number, number];
  consoleScale: number;
  controllerPos: [number, number, number];
  controllerScale: number;
  controllerRotY: number;
  target: [number, number, number];
}

export const FINALE: { landscape: FinaleLayout; portrait: FinaleLayout } = {
  landscape: {
    consolePos: [0.12, 0.1, 0.0],
    consoleScale: 0.95,
    controllerPos: [2.72, -0.86, 1.0],
    controllerScale: 0.93,
    controllerRotY: -0.46,
    target: [-1.05, 0.1, 0.0],
  },
  portrait: {
    consolePos: [-0.1, 0.45, 0.0],
    consoleScale: 0.82,
    controllerPos: [0.95, -1.55, 0.95],
    controllerScale: 0.86,
    controllerRotY: -0.4,
    target: [0.3, -1.0, 0.0],
  },
};
