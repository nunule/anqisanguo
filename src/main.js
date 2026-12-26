import './style.css';
import { assets } from './assets.js';
import { sounds } from './sound.js';
import { Game as ChessGame } from './game.js';
import { Screen } from './constants.js';

const byId = id => document.getElementById(id);
async function boot() {
  try {
    await assets.loadAll(p => {
      byId('load-progress').style.width = `${p * 100}%`;
      byId('load-message').textContent = `讀取三國資源 ${Math.round(p * 100)}%`;
    });
    const canvas = byId('gameCanvas');
    const chess = new ChessGame(canvas, byId('hotspots'));
    window.chess = chess;

    const soundLabel = () => {
      const on = sounds.enabled;
      byId('btnSound').textContent = on ? '音效 開' : '音效 關';
      byId('btnSound').setAttribute('aria-pressed', String(on));
    };

    byId('btnRules').onclick = () => chess.open(Screen.HELP);
    byId('btnSound').onclick = () => { chess.toggleSound(); soundLabel(); };
    byId('btnPause').onclick = () => chess.open(Screen.PAUSE);
    byId('btnResume').onclick = () => chess.resume();
    byId('btnUndo').onclick = () => chess.undo();
    byId('btnOverview').onclick = () => chess.toggleOverview();
    byId('btnGrid').onclick = () => { chess.grid = !chess.grid; chess.saveOptions(); };
    byId('speed').onchange = e => { chess.speed = Number(e.target.value); chess.saveOptions(); };
    byId('btnFullscreen').onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await byId('shell').requestFullscreen();
      } catch {
        byId('announcement').textContent = '目前瀏覽器不支援全螢幕。';
      }
    };

    const updateFullscreenState = () => {
      const isFull = Boolean(document.fullscreenElement);
      const btn = byId('btnFullscreen');
      if (btn) {
        btn.innerHTML = isFull ? '視窗化 <span aria-hidden="true">🗗</span>' : '全螢幕 <span aria-hidden="true">⛶</span>';
        btn.title = isFull ? '退出全螢幕 (F / Esc)' : '全螢幕 (F)';
      }
    };
    document.addEventListener('fullscreenchange', updateFullscreenState);
    document.addEventListener('webkitfullscreenchange', updateFullscreenState);

    const video = byId('introVideo');
    let previousScreen;
    const finishVideo = () => {
      video.pause();
      video.hidden = true;
      if (previousScreen) {
        chess.setScreen(previousScreen);
        previousScreen = null;
      }
    };
    byId('btnIntro').onclick = () => {
      if (chess.animation) return;
      previousScreen = chess.screen;
      chess.setScreen(Screen.PAUSE);
      sounds.stop();
      video.hidden = false;
      video.currentTime = 0;
      video.play().catch(finishVideo);
    };
    video.onended = video.onclick = finishVideo;

    byId('loading').hidden = true;
    document.querySelector('.game-window').setAttribute('aria-busy', 'false');

    soundLabel();
    chess.updateStatus();

    let last = performance.now();
    function loop(now) {
      const dt = Math.min(.05, (now - last) / 1000);
      last = now;
      chess.render(dt * 1000);
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  } catch (error) {
    byId('loading').hidden = false;
    byId('load-message').textContent = error.message;
    const retry = document.createElement('button');
    retry.textContent = '重新載入';
    retry.onclick = () => location.reload();
    byId('load-message').parentElement.append(retry);
    console.error(error);
  }
}
boot();
