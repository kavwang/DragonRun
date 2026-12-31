import { createHud } from './hud.js';
import { createGame } from './game.js';
import { createInputController } from './input.js';

const container = document.getElementById('game-container');

let game = null;
let input = null;

const hud = createHud({
  onStart: () => {
    game?.startRun({ daily: false });
  },
  onStartDaily: () => {
    game?.startRun({ daily: true });
  },
  onRestart: () => {
    if (game?.restart({ bypassGuard: true })) {
      input?.reset();
    }
  },
  onRevive: () => {
    if (game?.revive()) {
      input?.reset();
    }
  },
  onSwitchNormal: () => {
    if (game?.restart({ bypassGuard: true, daily: false })) {
      input?.reset();
    }
  },
  onCycleCamera: () => {
    game?.cycleCamera();
  },
  onResetCamera: () => {
    game?.resetCamera();
  },
  onToggleMute: () => {
    game?.toggleMute();
  },
  onToggleRayTracing: () => {
    game?.toggleRayTracing();
  },
  onToggleAutoFire: () => {
    game?.toggleAutoFire();
  },
  onTriggerBomb: () => {
    game?.triggerBomb();
  },
  onOpenHangar: () => {
    game?.openHangar();
  },
  onCloseHangar: () => {
    game?.unlockAudio();
  },
  onSelectSkin: (skinId) => {
    game?.selectSkin(skinId);
  },
  onBuyUpgrade: (upgradeId) => {
    game?.buyUpgrade(upgradeId);
  },
  onLeft: () => {
    game?.switchLane(-1);
  },
  onRight: () => {
    game?.switchLane(1);
  },
  onSetLane: (lane) => {
    game?.setLane(lane);
  },
  onJump: () => {
    game?.jump();
  },
  onDuckChange: (active) => {
    game?.setDuck(active);
  },
  onManualFireChange: (active) => {
    game?.setManualFire(active);
  },
  onUserGesture: () => {
    game?.unlockAudio();
  },
  onTouchModeChange: (mode) => {
    game?.unlockAudio();
    const label =
      mode === 'pad'
        ? '🎮 滑動搖桿圓盤'
        : mode === 'split'
        ? '🎮 左滑軌＋右跳蹲'
        : '🎮 全螢幕極簡手勢';
    hud?.showCallout(label, 'biome', 1000);
  },
});

game = createGame({
  container,
  hud,
  onGameOver: () => {
    input?.reset();
  },
});

input = createInputController({
  isReady: () => game.isReady(),
  isGameOver: () => game.isGameOver(),
  onUserGesture: () => game.unlockAudio(),
  onStart: () => game.startRun(),
  onLeft: () => game.switchLane(-1),
  onRight: () => game.switchLane(1),
  onJump: () => game.jump(),
  onDuckChange: (active) => game.setDuck(active),
  onCycleCamera: () => game.cycleCamera(),
  onResetCamera: () => game.resetCamera(),
  onToggleMute: () => game.toggleMute(),
  onToggleRayTracing: () => game.toggleRayTracing(),
  onToggleAutoFire: () => game.toggleAutoFire(),
  onTriggerBomb: () => game.triggerBomb(),
  onManualFireChange: (active) => game.setManualFire(active),
  onRestart: () => {
    if (game.restart()) {
      input?.reset();
    }
  },
});

Object.defineProperty(window, '__DRAGON_RUN_STATE__', {
  configurable: true,
  enumerable: true,
  get: () => game.getSnapshot(),
});

game.start();

window.addEventListener('beforeunload', () => {
  input.dispose();
  hud.dispose();
  game.dispose();
});
