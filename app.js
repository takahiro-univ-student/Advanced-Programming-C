(function () {
  const config = window.WhereSeatConfig;
  const stages = window.WhereSeatStages;
  const solver = window.WhereSeatSolver;
  const classroom = window.WhereSeatClassroom;
  const dom = window.WhereSeatDom;

  class GameManager {
    constructor(elements) {
      this.elements = elements;
      this.difficultyId = "easy";
      this.difficulty = null;
      this.stage = null;
      this.timer = null;
      this.time = 0;
      this.checksLeft = 0;
      this.score = 0;
      this.bestScore = 0;
      this.started = false;
      this.paused = false;
      this.gameOver = false;
      this.assignments = {};
      this.selectedCharacterId = "A";
      this.conflictCharacters = [];
      this.revealedExactIds = new Set();
      this.wrongCheckCount = 0;
      this.lastViolationCount = null;

      this.bindEvents();
    }

    bindEvents() {
      this.elements.startPauseButton.addEventListener("click", () => {
        this.togglePause();
      });

      this.elements.resetButton.addEventListener("click", () => {
        this.prepareGame(this.difficultyId);
      });

      this.elements.playAgainButton.addEventListener("click", () => {
        this.prepareGame(this.difficultyId);
        this.beginGame();
      });

      this.elements.characterList.addEventListener("click", (event) => {
        const card = event.target.closest(".character-card");
        if (card) this.selectCharacter(card.dataset.characterId);
      });

      this.elements.classroom.addEventListener("click", (event) => {
        const seat = event.target.closest(".seat");
        if (seat) this.placeSelectedCharacter(seat.dataset.seatId);
      });

      this.elements.checkButton.addEventListener("click", () => {
        this.checkAnswer();
      });

      this.elements.clearPlacementButton.addEventListener("click", () => {
        this.clearPlacements();
      });

      this.elements.hintButton.addEventListener("click", () => {
        this.revealExactHint();
      });

      this.elements.difficultyButtons.forEach((button) => {
        button.addEventListener("click", () => {
          this.prepareGame(button.dataset.difficulty);
        });
      });

      document.addEventListener("visibilitychange", () => {
        if (document.hidden && this.started && !this.paused && !this.gameOver) {
          this.pauseGame("画面を離れたため、自動で一時停止しました。");
        }
      });
    }

    bestScoreKey() {
      return `where-seat-placement-best-v3-${this.difficultyId}`;
    }

    loadBestScore() {
      try {
        return Number(window.localStorage.getItem(this.bestScoreKey())) || 0;
      } catch (error) {
        return 0;
      }
    }

    saveBestScore() {
      if (this.score <= this.bestScore) return;
      this.bestScore = this.score;

      try {
        window.localStorage.setItem(
          this.bestScoreKey(),
          String(this.bestScore),
        );
      } catch {}
    }

    prepareGame(difficultyId) {
      window.clearInterval(this.timer);

      this.difficultyId = config.getDifficulty(difficultyId).id;
      this.difficulty = config.getDifficulty(this.difficultyId);
      this.stage = stages.createStage(this.difficultyId);
      this.time = this.difficulty.timeLimit;
      this.checksLeft = this.difficulty.maxChecks;
      this.score = 0;
      this.bestScore = this.loadBestScore();
      this.started = false;
      this.paused = false;
      this.gameOver = false;
      this.assignments = {};
      this.selectedCharacterId = "A";
      this.conflictCharacters = [];
      this.revealedExactIds = new Set();
      this.wrongCheckCount = 0;
      this.lastViolationCount = null;

      classroom.renderSeats(this.elements.classroom, this.stage.seats);
      classroom.renderCharacters(
        this.elements.characterList,
        this.stage,
        this.revealedExactIds,
      );
      dom.clearHintHistory(this.elements.hintHistory);
      dom.setActiveDifficulty(
        this.elements.difficultyButtons,
        this.difficultyId,
      );

      this.elements.resultPanel.hidden = true;
      this.elements.startPauseButton.disabled = false;
      this.elements.startPauseButton.classList.remove("is-paused");
      this.elements.startPauseButton.setAttribute("aria-pressed", "false");
      dom.setText(this.elements.startPauseButton, "ゲーム開始");
      dom.setText(
        this.elements.hintText,
        this.difficulty.hintTimePenalty > 0
          ? `正確な座席を表示します。残り時間が${this.difficulty.hintTimePenalty}秒減ります。`
          : "選択中の人物の正確な座席を表示できます。",
      );
      dom.setText(
        this.elements.difficultyRuleInfo,
        this.difficulty.description,
      );
      dom.setText(
        this.elements.message,
        "ゲーム開始を押してください。",
      );

      this.renderState();
    }

    beginGame() {
      if (this.gameOver) {
        this.prepareGame(this.difficultyId);
      }
      if (this.started && !this.paused) return;

      this.started = true;
      this.paused = false;
      this.elements.startPauseButton.classList.remove("is-paused");
      this.elements.startPauseButton.setAttribute("aria-pressed", "false");
      dom.setText(this.elements.startPauseButton, "一時停止");
      dom.setText(
        this.elements.message,
        "Aが選択中です。置きたい席をクリックしてください。",
      );
      this.renderState();
      this.startTimer();
    }

    startTimer() {
      window.clearInterval(this.timer);
      this.timer = window.setInterval(() => {
        if (!this.started || this.paused || this.gameOver) return;

        this.time = Math.max(0, this.time - 1);
        if (this.time === 0) {
          this.endGame(false, "時間切れです。");
          return;
        }
        this.updateStatus();
      }, 1000);
    }

    togglePause() {
      if (this.gameOver) {
        this.prepareGame(this.difficultyId);
        this.beginGame();
        return;
      }
      if (!this.started) {
        this.beginGame();
        return;
      }
      if (this.paused) {
        this.resumeGame();
      } else {
        this.pauseGame("一時停止中です。");
      }
    }

    pauseGame(message) {
      if (!this.started || this.paused || this.gameOver) return;

      window.clearInterval(this.timer);
      this.paused = true;
      this.elements.startPauseButton.classList.add("is-paused");
      this.elements.startPauseButton.setAttribute("aria-pressed", "true");
      dom.setText(this.elements.startPauseButton, "再開");
      dom.setText(this.elements.message, message);
      this.renderState();
    }

    resumeGame() {
      if (!this.started || !this.paused || this.gameOver) return;

      this.paused = false;
      this.elements.startPauseButton.classList.remove("is-paused");
      this.elements.startPauseButton.setAttribute("aria-pressed", "false");
      dom.setText(this.elements.startPauseButton, "一時停止");
      dom.setText(
        this.elements.message,
        `${this.selectedCharacterId}を配置できます。`,
      );
      this.renderState();
      this.startTimer();
    }

    selectCharacter(characterId) {
      if (!this.started || this.paused || this.gameOver) return;

      this.selectedCharacterId = characterId;
      this.updateLiveConflicts(false);
      const seat = config.getSeat(this.assignments[characterId]);
      dom.setText(
        this.elements.message,
        seat
          ? `${characterId}は座席${seat.number}にいます。別の席をクリックすると移動できます。`
          : `${characterId}を置く席を選んでください。`,
      );
      this.renderState();
    }

    characterAtSeat(seatId) {
      return config.characters.find(
        (characterId) => this.assignments[characterId] === seatId,
      );
    }

    selectNextUnplaced(startAfterId) {
      const startIndex = config.getCharacterIndex(startAfterId);
      for (let offset = 1; offset <= config.characters.length; offset += 1) {
        const characterId =
          config.characters[
            (startIndex + offset) % config.characters.length
          ];
        if (!this.assignments[characterId]) {
          this.selectedCharacterId = characterId;
          return characterId;
        }
      }
      return null;
    }

    placeSelectedCharacter(seatId) {
      if (!this.started || this.paused || this.gameOver) return;

      const characterId = this.selectedCharacterId;
      const oldSeatId = this.assignments[characterId];
      const occupantId = this.characterAtSeat(seatId);
      this.conflictCharacters = [];
      this.lastViolationCount = null;

      if (oldSeatId === seatId) {
        delete this.assignments[characterId];
        dom.setText(
          this.elements.message,
          `${characterId}を座席から外しました。`,
        );
        this.updateLiveConflicts(true);
        this.renderState();
        return;
      }

      if (occupantId && oldSeatId) {
        this.assignments[occupantId] = oldSeatId;
        this.assignments[characterId] = seatId;
        dom.setText(
          this.elements.message,
          `${characterId}と${occupantId}の席を入れ替えました。`,
        );
      } else if (occupantId) {
        delete this.assignments[occupantId];
        this.assignments[characterId] = seatId;
        this.selectedCharacterId = occupantId;
        dom.setText(
          this.elements.message,
          `${characterId}を配置しました。次は席を外れた${occupantId}を配置します。`,
        );
      } else {
        this.assignments[characterId] = seatId;
        const nextCharacter = this.selectNextUnplaced(characterId);
        dom.setText(
          this.elements.message,
          nextCharacter
            ? `${characterId}を配置しました。次は${nextCharacter}です。`
            : "全員を配置しました。希望を確認して答え合わせを押してください。",
        );
      }

      this.updateLiveConflicts(true);
      this.renderState();
    }

    updateLiveConflicts(showMessage) {
      if (!this.difficulty.liveConflictCheck) {
        this.conflictCharacters = [];
        this.lastViolationCount = null;
        return;
      }

      const result = solver.evaluatePartialAssignment(
        this.assignments,
        this.stage.clues,
      );
      this.conflictCharacters = result.conflictCharacters;
      this.lastViolationCount =
        result.violatedClues.length > 0
          ? result.violatedClues.length
          : null;

      if (showMessage && result.violatedClues.length > 0) {
        dom.setText(
          this.elements.message,
          `${result.conflictCharacters.join("・")}の希望と今の配置が矛盾しています。青い候補席も確認してください。`,
        );
      }
    }

    clearPlacements() {
      if (!this.started || this.paused || this.gameOver) return;
      if (Object.keys(this.assignments).length === 0) return;

      this.assignments = {};
      this.selectedCharacterId = "A";
      this.conflictCharacters = [];
      this.lastViolationCount = null;
      dom.setText(
        this.elements.message,
        "配置をすべて外しました。Aから置き直せます。",
      );
      this.renderState();
    }

    checkAnswer() {
      if (!this.started || this.paused || this.gameOver) return;

      const result = solver.evaluatePlayerAssignment(
        this.assignments,
        this.stage.clues,
      );

      if (!result.complete) {
        dom.setText(
          this.elements.message,
          "A〜Hを全員配置してから答え合わせをしてください。",
        );
        return;
      }

      if (result.valid) {
        this.endGame(true, "すべての希望を満たしました。");
        return;
      }

      this.checksLeft -= 1;
      this.wrongCheckCount += 1;
      this.lastViolationCount = result.violatedClues.length;
      this.conflictCharacters = this.difficulty.showConflictCharacters
        ? result.conflictCharacters
        : [];

      if (this.checksLeft <= 0) {
        this.updateStatus();
        this.endGame(false, "確認回数を使い切りました。");
        return;
      }

      if (this.difficulty.showConflictCharacters) {
        const firstViolation = result.violatedClues[0];
        this.selectedCharacterId = firstViolation.subject;
        dom.setText(
          this.elements.message,
          `${result.conflictCharacters.join("・")}の配置に矛盾があります。赤いカードの希望を見直してください。`,
        );
      } else {
        dom.setText(
          this.elements.message,
          `${result.violatedClues.length}個の希望が未成立です。どの人物かは表示されません。`,
        );
      }
      this.renderState();
    }

    revealExactHint() {
      if (!this.started || this.paused || this.gameOver) return;

      const characterId = this.selectedCharacterId;
      if (this.revealedExactIds.has(characterId)) {
        dom.setText(
          this.elements.message,
          `${characterId}の追加ヒントは表示済みです。`,
        );
        return;
      }

      const clue = this.stage.exactCluesByCharacter[characterId][0];
      this.revealedExactIds.add(characterId);
      this.time = Math.max(
        1,
        this.time - this.difficulty.hintTimePenalty,
      );
      dom.appendHint(this.elements.hintHistory, `${characterId}: ${clue.text}`);
      dom.setText(
        this.elements.hintText,
        `${characterId}のカードに追加ヒントを表示しました。`,
      );
      dom.setText(
        this.elements.message,
        this.difficulty.hintTimePenalty > 0
          ? `${characterId}の座席を表示し、残り時間が${this.difficulty.hintTimePenalty}秒減りました。`
          : `${characterId}の座席が分かりました。ほかの人物との関係も確認しましょう。`,
      );

      classroom.renderCharacters(
        this.elements.characterList,
        this.stage,
        this.revealedExactIds,
      );
      this.renderState();
    }

    calculateScore(clear) {
      const base = this.time * 10 + this.checksLeft * 150;
      const penalties =
        this.revealedExactIds.size * this.difficulty.hintPenalty +
        this.wrongCheckCount * 100;
      const clearBonus = clear ? 1000 : 0;

      return Math.max(
        0,
        Math.floor(
          (base + clearBonus) * this.difficulty.scoreMultiplier - penalties,
        ),
      );
    }

    updateStatus() {
      const placedCount = Object.keys(this.assignments).length;
      const unplacedCount = config.characters.length - placedCount;

      if (!this.started && !this.gameOver) {
        this.score = 0;
      } else if (!this.gameOver) {
        this.score = this.calculateScore(false);
      }

      dom.setText(this.elements.timeLeft, this.time);
      dom.setText(this.elements.searchLeft, this.checksLeft);
      dom.setText(this.elements.candidateCount, unplacedCount);
      dom.setText(this.elements.score, this.score);
      dom.setText(this.elements.bestScore, this.bestScore);
      dom.setText(
        this.elements.candidateInfo,
        this.difficulty.showCandidateGuide
          ? `${placedCount} / ${config.characters.length}人を配置・${this.selectedCharacterId}の候補 ${this.getCandidateSeatIds().length}席`
          : `${placedCount} / ${config.characters.length}人を配置`,
      );
      dom.setText(
        this.elements.selectedCharacterText,
        `選択中: ${this.selectedCharacterId}`,
      );
    }

    getCandidateSeatIds() {
      if (!this.difficulty.showCandidateGuide || this.gameOver) return [];
      if (this.revealedExactIds.has(this.selectedCharacterId)) {
        return [
          this.stage.solutionByCharacter[this.selectedCharacterId],
        ];
      }
      return this.stage.candidateSeatsByCharacter[
        this.selectedCharacterId
      ];
    }

    syncControls() {
      const interactive =
        this.started && !this.paused && !this.gameOver;
      const placedCount = Object.keys(this.assignments).length;
      const selectedHintShown = this.revealedExactIds.has(
        this.selectedCharacterId,
      );
      const allHintsShown =
        this.revealedExactIds.size === config.characters.length;

      this.elements.checkButton.disabled =
        !interactive || placedCount !== config.characters.length;
      this.elements.clearPlacementButton.disabled =
        !interactive || placedCount === 0;
      this.elements.hintButton.disabled =
        !interactive || selectedHintShown || allHintsShown;

      if (allHintsShown) {
        dom.setText(this.elements.hintButton, "すべて表示済み");
      } else if (selectedHintShown) {
        dom.setText(this.elements.hintButton, "この人物は表示済み");
      } else {
        dom.setText(
          this.elements.hintButton,
          `${this.selectedCharacterId}の座席ヒント`,
        );
      }
    }

    renderState(showSolution) {
      const interactive =
        this.started && !this.paused && !this.gameOver;

      classroom.updateSeats(
        this.elements.classroom,
        this.assignments,
        this.selectedCharacterId,
        this.conflictCharacters,
        this.getCandidateSeatIds(),
        interactive,
        Boolean(showSolution),
      );
      classroom.updateCharacters(
        this.elements.characterList,
        this.assignments,
        this.selectedCharacterId,
        this.conflictCharacters,
        interactive,
      );
      this.updateStatus();
      this.syncControls();

      if (this.lastViolationCount !== null) {
        dom.setText(
          this.elements.logicInfo,
          `${this.lastViolationCount}個の希望条件が未成立です。`,
        );
      } else {
        dom.setText(
          this.elements.logicInfo,
          `条件 ${this.stage.clues.length}個`,
        );
      }
    }

    endGame(clear, reason) {
      if (this.gameOver) return;

      window.clearInterval(this.timer);
      this.gameOver = true;
      this.started = false;
      this.paused = false;
      this.conflictCharacters = [];
      this.lastViolationCount = null;

      if (!clear) {
        this.assignments = { ...this.stage.solutionByCharacter };
      }

      this.score = this.calculateScore(clear);
      if (clear) this.saveBestScore();

      this.elements.startPauseButton.classList.remove("is-paused");
      this.elements.startPauseButton.setAttribute("aria-pressed", "false");
      dom.setText(this.elements.startPauseButton, "新しいゲーム");
      dom.setText(
        this.elements.message,
        clear
          ? "ゲームクリアです。全員の希望が成立しています。"
          : `${reason} 正しい配置を教室に表示しました。`,
      );
      dom.setText(
        this.elements.resultTitle,
        clear ? "全員着席！" : "ゲームオーバー",
      );
      dom.setText(
        this.elements.resultText,
        clear
          ? `スコア ${this.score}点 / 追加ヒント ${this.revealedExactIds.size}回`
          : `${reason} 正解配置を確認して、もう一度挑戦できます。`,
      );

      this.elements.resultPanel.hidden = false;
      this.renderState(true);
    }
  }

  function initialize() {
    const elements = dom.getElements();
    const game = new GameManager(elements);
    window.WhereSeatGame = game;
    game.prepareGame("easy");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else {
    initialize();
  }
})();
