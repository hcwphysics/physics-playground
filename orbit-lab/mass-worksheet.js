"use strict";

class MassWorksheet {
  constructor(panel, updateControls, drawArrows, togglePlayback) {
    this.started = false;
    this.vector = "F";
    this.playButton = panel.querySelector("#massPlay");
    this.readout = panel.querySelector("#massLapReadout");
    this.readings = panel.querySelector("#massReadings");
    this.explainStep = panel.querySelector("#massExplainStep");
    this.practiceStep = panel.querySelector("#massPracticeStep");
    const observeStep = panel.querySelector("#massObserveStep");
    const vectorNote = panel.querySelector("#massVectorNote");
    const vectorButtons = [...panel.querySelectorAll("[data-mass-vector]")];

    panel.querySelector("#beginMassObserve").onclick = event => {
      this.started = true;
      event.currentTarget.hidden = true;
      observeStep.hidden = false;
      updateControls();
      drawArrows();
      panel.querySelector("#massObserve").focus();
    };
    vectorButtons.forEach(button => {
      button.onclick = () => {
        this.vector = button.dataset.massVector;
        vectorButtons.forEach(choice => choice.setAttribute("aria-pressed", String(choice === button)));
        vectorNote.textContent = this.vector === "a"
          ? "這組箭頭的長度表示加速度大小。每顆衛星的箭頭由所在位置指向地心。"
          : "這組箭頭的長度表示引力大小，方向指向地心。";
        drawArrows();
      };
    });
    this.playButton.onclick = togglePlayback;
  }

  showEvidence(bodies, counts) {
    const [a, b] = bodies;
    this.readout.textContent = "相同的模擬時間內，A 完成 " + counts[0] + " 圈，B 完成 " + counts[1] + " 圈。";
    const format = (value, scale, unit) => "≈" + (value / scale).toPrecision(3) + " " + unit;
    const rows = [
      {key:"F", scale:1000, unit:"kN"},
      {key:"a", scale:1, unit:"m/s²"},
      {key:"T", scale:3600, unit:"h"}
    ];
    for (const {key, scale, unit} of rows) {
      const cells = this.readings.querySelectorAll('[data-mass-reading="' + key + '"] td');
      cells[0].textContent = format(a[key], scale, unit);
      cells[1].textContent = format(b[key], scale, unit);
      cells[2].textContent = Number((b[key] / a[key]).toPrecision(3)) + " 倍";
    }
    this.readings.hidden = false;
    this.explainStep.hidden = false;
    this.practiceStep.hidden = false;
  }
}
