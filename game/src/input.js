// Aurora Night Rescue — keyboard input. W/S throttle, arrows pitch/bank,
// A/D rudder, Space brake, V view, L searchlight, P pause, M mute, R restart,
// 1/2/3 choose a mission, Enter starts.
export function createInput() {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered keys, consumed once per frame

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  /** Continuous flight controls, -1..1. */
  function flightInput() {
    return {
      pitch: (keys.has('ArrowUp') ? 1 : 0) + (keys.has('ArrowDown') ? -1 : 0),
      bank: (keys.has('ArrowLeft') ? -1 : 0) + (keys.has('ArrowRight') ? 1 : 0),
      rudder: (keys.has('KeyA') ? -1 : 0) + (keys.has('KeyD') ? 1 : 0),
      throttleDelta: (keys.has('KeyW') ? 1 : 0) + (keys.has('KeyS') ? -1 : 0),
      brake: keys.has('Space'),
    };
  }

  /** True once when the key was pressed since the last call. */
  function wasPressed(code) {
    if (pressed.has(code)) {
      pressed.delete(code);
      return true;
    }
    return false;
  }

  function endFrame() {
    pressed.clear();
  }

  return { flightInput, wasPressed, endFrame };
}
