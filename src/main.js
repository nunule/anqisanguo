import './style.css';
import { assets } from './assets.js';
import { sounds } from './sound.js';
import { Game } from './game.js';
import { Screen } from './constants.js';

const canvas = document.getElementById('gameCanvas');
const loading = document.getElementById('loading');
const progress = document.getElementById('load-progress');
const message = document.getElementById('load-message');

async function boot() {
  try {
    await assets.loadAll(p => { progress.style.width = `${p * 100}%`; message.textContent = `讀取原版資源 ${Math.round(p * 100)}%`; });
    const game = new Game(canvas, document.getElementById('hotspots'));
    loading.hidden = true; document.querySelector('.game-window').setAttribute('aria-busy', 'false');
    document.getElementById('btnRules').onclick = () => game.open(Screen.HELP);
    document.getElementById('btnSound').onclick = () => game.toggleSound();
    document.getElementById('btnResume').onclick = () => game.resume();
    document.getElementById('btnPause').onclick = () => game.open(Screen.PAUSE);
    document.getElementById('btnUndo').onclick = () => game.undo();
    document.getElementById('btnOverview').onclick = () => game.toggleOverview();
    document.getElementById('btnGrid').onclick = () => { game.grid = !game.grid; game.saveOptions(); game.toast(game.grid ? '戰場格線已開啟。' : '戰場格線已關閉。'); };
    document.getElementById('speed').onchange = e => { game.speed = Number(e.target.value); game.saveOptions(); };
    document.getElementById('btnFullscreen').onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.getElementById('shell').requestFullscreen();
      } catch { game.toast('目前瀏覽器不支援全螢幕。'); }
    };
    const video = document.getElementById('introVideo');
    let previousScreen;
    const finishVideo = () => { video.pause(); video.hidden = true; if (previousScreen) { game.setScreen(previousScreen); previousScreen = null; } };
    document.getElementById('btnIntro').onclick = () => {
      if (game.animation) return;
      previousScreen = game.screen;
      game.setScreen(Screen.PAUSE); sounds.stop(); video.hidden = false; video.currentTime = 0;
      video.play().catch(() => { finishVideo(); game.toast('目前瀏覽器無法播放片頭。'); });
    };
    video.addEventListener('ended', finishVideo); video.addEventListener('click', finishVideo);
    let lastTime = performance.now();
    function loop(time) { const dt = Math.min(50, time - lastTime); lastTime = time; game.render(dt); requestAnimationFrame(loop); }
    requestAnimationFrame(loop);
  } catch (error) {
    message.textContent = error.message;
    message.className = 'loading-error';
    const button = document.createElement('button'); button.className = 'retry-button'; button.textContent = '重新載入';
    button.onclick = () => location.reload(); message.parentElement.append(button);
    console.error(error);
  }
}
boot();
