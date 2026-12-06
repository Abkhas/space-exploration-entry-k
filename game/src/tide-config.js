// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

export const PALETTE = {
  backdrop: '#05070f',
  bg: '#05070f',
  panel: '#101a30',
  text: '#e8eef7',
  muted: '#8fa0bd',
  amber: '#f2a93b',
  teal: '#2dd4bf',
  coin: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
