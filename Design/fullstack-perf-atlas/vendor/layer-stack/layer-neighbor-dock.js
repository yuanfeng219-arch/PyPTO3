// Smoothly open the stack around the current layer in SVG coordinates.
window.layerNeighborDock = function(x, y, distance) {
  const spread = (1 - Math.tanh(distance / .9)) / 2;
  const lift = 180 * Math.exp(-.5 * (distance / .55) ** 2);
  return {x:x - 220 * spread, y:y + 66 * spread - lift};
};
