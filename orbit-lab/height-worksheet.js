"use strict";

class HeightWorksheet {
  constructor(panel, satellites, showMeasurement) {
    this.satellites = satellites;
    this.showMeasurement = showMeasurement;
    this.measured = [false, false];
    this.selection = null;
    this.measureStep = panel.querySelector("#heightMeasureStep");
    this.ratioStep = panel.querySelector("#heightRatioStep");
    this.practiceStep = panel.querySelector("#heightPracticeStep");
    this.radialRulers = [...panel.querySelectorAll("[data-height-ruler]")];
    this.measureButtons = [...panel.querySelectorAll("[data-height-satellite]")];
    this.termButtons = [...panel.querySelectorAll("[data-height-term]")];
    this.termText = panel.querySelector("#heightTerm");
    this.radiusFields = panel.querySelector("#heightRadiusFields");
    this.radiusFeedback = panel.querySelector("#heightRadiusFeedback");
    this.ratioFeedback = panel.querySelector("#heightRatioFeedback");

    panel.querySelector("#beginHeightMeasure").onclick = event => {
      this.selection = null;
      this.showMeasurement(null);
      this.clearTerm();
      this.measureStep.hidden = false;
      event.currentTarget.hidden = true;
      panel.querySelector("#heightMeasure").focus();
    };
    this.termButtons.forEach(button => button.onclick = () => {
      const part = button.dataset.heightTerm;
      this.termButtons.forEach(term => term.setAttribute("aria-pressed", String(term === button)));
      this.measureButtons.forEach(measure => measure.setAttribute("aria-pressed", "false"));
      const index = this.selection?.index ?? 0;
      this.selection = { index, part };
      this.restoreView();
      this.termText.textContent = part === "height"
        ? "圖上的 h 由地表量到衛星。"
        : "圖上的 r 由地心量到衛星，橫跨地球半徑及離地高度。";
    });
    this.measureButtons.forEach((button, index) => button.onclick = () => this.measure(index));
    panel.querySelector("#heightRadiusForm").onsubmit = event => {
      event.preventDefault();
      this.checkRadii(event.currentTarget);
    };
    panel.querySelector("#heightRatioForm").onsubmit = event => {
      event.preventDefault();
      this.checkRatio(event.currentTarget.elements.forceRatio.value);
    };
  }

  restoreView() {
    if (this.selection) this.showMeasurement(this.selection.index, this.selection.part);
  }

  clearTerm() {
    this.termButtons.forEach(button => button.setAttribute("aria-pressed", "false"));
    this.termText.textContent = "";
  }

  measure(index) {
    if (this.measureStep.hidden) return;
    this.clearTerm();
    const radius = this.satellites[index].r;
    const name = index === 0 ? "A" : "B";
    this.measured[index] = true;
    this.selection = { index, part: "full" };
    this.restoreView();
    this.measureButtons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
    this.radialRulers[index].innerHTML = `
      <p><b>${name}</b>　地心 → 地表 → 衛星</p>
      <div class="height-ruler-scale" style="--radius:${radius}" aria-hidden="true">
        <span>R<sub>E</sub></span><span>h</span>
      </div>
      <p class="height-ruler-values">h = ${radius - 1}R<sub>E</sub>　·　r<sub>${name}</sub> = ${radius}R<sub>E</sub></p>`;
    if (this.radiusFields.disabled && this.measured.every(Boolean)) {
      this.radiusFields.disabled = false;
      this.setFeedback(this.radiusFeedback, "兩條尺標已保留。請填上從地心量得的半徑。");
    }
  }

  checkRadii(form) {
    if (!this.measured.every(Boolean)) return;
    const radiusA = form.elements.radiusA.valueAsNumber;
    const radiusB = form.elements.radiusB.valueAsNumber;
    const [a, b] = this.satellites;
    if (!Number.isFinite(radiusA) || !Number.isFinite(radiusB)) {
      this.setFeedback(this.radiusFeedback, "請填上兩個半徑，以地球半徑為單位。", "retry");
    } else if (radiusA === a.r && radiusB === b.r) {
      this.setFeedback(this.radiusFeedback, "兩個半徑已核對。用這組半徑比較引力。", "correct");
      form.elements.radiusA.readOnly = true;
      form.elements.radiusB.readOnly = true;
      form.querySelector("button").disabled = true;
      this.ratioStep.hidden = false;
      document.getElementById("heightExplain").focus();
    } else if (radiusA === a.r - 1 || radiusB === b.r - 1) {
      this.setFeedback(this.radiusFeedback, "有一格填了從地表量起的高度。沿尺標回到地心，算入地球半徑。", "retry");
    } else {
      this.setFeedback(this.radiusFeedback, "再看 A 和 B 各自的尺標，從地心沿直線量到衛星。", "retry");
    }
  }

  checkRatio(input) {
    const parts = input.normalize("NFKC").trim().match(/^([0-9]*\.?[0-9]+)(?:\s*[/⁄]\s*([0-9]*\.?[0-9]+))?$/);
    const value = parts ? Number(parts[1]) / Number(parts[2] ?? 1) : NaN;
    const [a, b] = this.satellites;
    const radialRatio = a.r / b.r;
    const near = expected => Math.abs(value - expected) < 0.0005;
    let feedback;
    if (near(b.F / a.F)) {
      this.setFeedback(this.ratioFeedback, "核對正確。中心天體質量 M 和衛星質量 m 在比值中都約去，引力比是 (2/3)² = 4/9。", "correct");
      this.practiceStep.hidden = false;
      return;
    }
    if (!Number.isFinite(value)) {
      feedback = "請輸入分數或小數。若用小數，保留至少三位。";
    } else if (near(((a.r - 1) / (b.r - 1)) ** 2)) {
      feedback = "用離地高度會算出這個結果。請把第 2 步量得的地心距離代入引力公式。";
    } else if (near(radialRatio)) {
      feedback = "你已找到半徑比。再看看引力公式中，分母的 r 是幾次方。";
    } else if (value >= 1) {
      feedback = "B 離地心較遠。先判斷 B 的引力與 A 相比應較大還是較小，再檢查分子和分母。";
    } else {
      feedback = "分別寫出 A、B 的引力，再用 B 除以 A。你可以打開提示 2 核對公式。";
    }
    this.setFeedback(this.ratioFeedback, feedback, "retry");
  }

  setFeedback(element, text, state = "") {
    element.dataset.state = state;
    element.textContent = text;
  }
}
