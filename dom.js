(function () {
  function getElements() {
    return {
      classroom: document.querySelector("#classroom"),
      characterList: document.querySelector("#characterList"),
      selectedCharacterText: document.querySelector(
        "#selectedCharacterText",
      ),
      timeLeft: document.querySelector("#timeLeft"),
      searchLeft: document.querySelector("#searchLeft"),
      candidateCount: document.querySelector("#candidateCount"),
      score: document.querySelector("#score"),
      bestScore: document.querySelector("#bestScore"),
      candidateInfo: document.querySelector("#candidateInfo"),
      logicInfo: document.querySelector("#logicInfo"),
      difficultyRuleInfo: document.querySelector("#difficultyRuleInfo"),
      message: document.querySelector("#message"),
      hintText: document.querySelector("#hintText"),
      hintHistory: document.querySelector("#hintHistory"),
      hintButton: document.querySelector("#hintButton"),
      checkButton: document.querySelector("#checkButton"),
      clearPlacementButton: document.querySelector(
        "#clearPlacementButton",
      ),
      startPauseButton: document.querySelector("#startPauseButton"),
      resetButton: document.querySelector("#resetButton"),
      difficultyButtons: document.querySelectorAll("[data-difficulty]"),
      resultPanel: document.querySelector("#resultPanel"),
      resultTitle: document.querySelector("#resultTitle"),
      resultText: document.querySelector("#resultText"),
      playAgainButton: document.querySelector("#playAgainButton"),
    };
  }

  function setText(element, value) {
    if (element) element.textContent = String(value);
  }

  function setActiveDifficulty(buttons, difficultyId) {
    buttons.forEach((button) => {
      const active = button.dataset.difficulty === difficultyId;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  function clearHintHistory(list) {
    list.innerHTML = "";
  }

  function appendHint(list, clueText) {
    const item = document.createElement("li");
    item.textContent = clueText;
    list.appendChild(item);
  }

  window.WhereSeatDom = {
    getElements,
    setText,
    setActiveDifficulty,
    clearHintHistory,
    appendHint,
  };
})();
