"use strict";

class RaceWorksheet {
  constructor(panel, selectMode, togglePlayback) {
    this.started = false;
    this.mode = 0;
    this.savedLaps = [null, null];
    this.stoppedCounts = null;
    this.modeButtons = [...panel.querySelectorAll("[data-race-mode]")];
    this.log = [...panel.querySelectorAll("[data-race-log]")];
    this.periods = [...panel.querySelectorAll("[data-race-period]")];
    this.form = panel.querySelector("#raceRecordForm");
    this.playButton = panel.querySelector("#racePlay");
    this.readout = panel.querySelector("#raceLapReadout");
    this.feedback = panel.querySelector("#raceRecordFeedback");
    this.compareStep = panel.querySelector("#raceCompareStep");
    this.practiceStep = panel.querySelector("#racePracticeStep");

    panel.querySelector("#beginRaceMeasure").onclick = event => {
      this.started = true;
      event.currentTarget.hidden = true;
      panel.querySelector("#raceMeasureStep").hidden = false;
      selectMode(false);
      panel.querySelector("#raceMeasure").focus();
    };
    this.modeButtons.forEach((button, index) => {
      button.onclick = () => {
        if (index === this.mode) return;
        this.mode = index;
        this.modeButtons.forEach((choice, i) => choice.setAttribute("aria-pressed", String(i === index)));
        this.clearReading();
        selectMode(index === 1);
      };
    });
    this.playButton.onclick = togglePlayback;
    this.form.onsubmit = event => {
      event.preventDefault();
      this.record();
    };
  }

  clearReading() {
    this.stoppedCounts = null;
    this.form.hidden = true;
    this.form.reset();
    this.readout.textContent = "";
    this.feedback.dataset.state = "";
    this.feedback.textContent = this.savedLaps.every(Boolean)
      ? "已記錄兩組圈數。你可以重播觀察。"
      : "兩組圈數都記錄後，即可比較週期。";
  }

  showReading(counts) {
    this.stoppedCounts = counts;
    const [a, b] = counts;
    const modeLabel = this.mode === 0 ? "衛星" : "轉盤";
    this.readout.textContent = modeLabel + "已定格。A 完成 " + a + " 圈，B 完成 " + b + " 圈。";
    this.form.hidden = false;
  }

  record() {
    if (!this.stoppedCounts) return;
    const [a, b] = this.stoppedCounts;
    if (this.form.elements.lapsA.valueAsNumber !== a) {
      this.feedback.dataset.state = "retry";
      this.feedback.textContent = "請在這次的停格讀數找 A 的圈數。B 的圈數已固定為 1。";
      return;
    }

    this.savedLaps[this.mode] = [a, b];
    this.log[this.mode].textContent = a + ":" + b;
    const ready = this.savedLaps.every(Boolean);
    this.feedback.dataset.state = "correct";
    this.feedback.textContent = ready ? "兩組圈數已記錄。下方可以比較週期比。" : "已記錄。請切換模式，再量度一次。";
    this.form.hidden = true;
    this.form.reset();
    if (ready) {
      this.savedLaps.forEach(([lapsA, lapsB], i) => {
        this.periods[i].textContent = lapsA / lapsB + " 倍";
      });
      this.compareStep.hidden = false;
      this.practiceStep.hidden = false;
      this.compareStep.querySelector("h3").focus();
    } else {
      this.modeButtons[1 - this.mode].focus();
    }
  }
}
