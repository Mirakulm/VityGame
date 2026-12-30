import Phaser from 'phaser';
import { type AvatarId, type PlayerProfile } from '../data/gameData';
import { type GameCallbacks, ZeroSecondScene } from './ZeroSecondScene';

export interface GameController {
  startRun: (avatarId: AvatarId, profile: PlayerProfile | null) => void;
  toggleTimeStop: () => void;
  triggerDash: () => void;
  setPaused: (paused: boolean) => void;
  abortRun: () => void;
  applyChip: (chipId: string) => void;
  rerollChips: () => void;
}

export function createZeroSecondGame(
  parentElement: HTMLElement,
  callbacks: GameCallbacks
): GameController {
  const scene = new ZeroSecondScene();
  scene.setCallbacks(callbacks);

  new Phaser.Game({
    type: Phaser.AUTO,
    parent: parentElement,
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#070a14',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: {
        debug: false,
      },
    },
    scene: [scene],
  });

  return {
    startRun: (avatarId, profile) => scene.startNewRun(avatarId, profile),
    toggleTimeStop: () => scene.toggleTimeStop(),
    triggerDash: () => scene.triggerDash(),
    setPaused: (paused) => scene.setPaused(paused),
    abortRun: () => scene.abortRun(),
    applyChip: (chipId) => scene.applyChipChoice(chipId),
    rerollChips: () => scene.rerollChipChoices(),
  };
}
