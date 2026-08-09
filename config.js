(function () {
  const characters = "ABCDEFGH".split("");

  const seats = Array.from({ length: 8 }, (_, index) => {
    const row = Math.floor(index / 4);
    const col = index % 4;

    return {
      id: `seat-${index + 1}`,
      number: index + 1,
      row,
      col,
      rowName: row === 0 ? "前列" : "後列",
      zone: col < 2 ? "window" : "entrance",
      zoneName: col < 2 ? "窓側" : "入口側",
      edge: col === 0 || col === 3 ? "wall" : "aisle",
      edgeName: col === 0 || col === 3 ? "壁側" : "通路側",
    };
  });

  const difficulties = {
    easy: {
      id: "easy",
      label: "Easy",
      timeLimit: 300,
      maxChecks: 8,
      hintPenalty: 30,
      hintTimePenalty: 0,
      scoreMultiplier: 1,
      extraBaseClues: 6,
      extraClueKind: "attribute",
      showCandidateGuide: true,
      liveConflictCheck: true,
      showConflictCharacters: true,
      description: "候補席と配置途中の矛盾を表示します。",
    },
    normal: {
      id: "normal",
      label: "Normal",
      timeLimit: 180,
      maxChecks: 5,
      hintPenalty: 50,
      hintTimePenalty: 15,
      scoreMultiplier: 1.5,
      extraBaseClues: 2,
      extraClueKind: null,
      showCandidateGuide: false,
      liveConflictCheck: false,
      showConflictCharacters: true,
      description: "答え合わせ後に矛盾している人物を表示します。",
    },
    hard: {
      id: "hard",
      label: "Hard",
      timeLimit: 120,
      maxChecks: 3,
      hintPenalty: 80,
      hintTimePenalty: 30,
      scoreMultiplier: 2,
      extraBaseClues: 0,
      extraClueKind: null,
      showCandidateGuide: false,
      liveConflictCheck: false,
      showConflictCharacters: false,
      description: "誤答時も矛盾した人物は表示されません。",
    },
  };

  function getDifficulty(id) {
    return difficulties[id] || difficulties.easy;
  }

  function getSeat(seatId) {
    return seats.find((seat) => seat.id === seatId) || null;
  }

  function getCharacterIndex(characterId) {
    return characters.indexOf(characterId);
  }

  window.WhereSeatConfig = {
    title: "Where is my seat?",
    characters,
    seats,
    difficulties,
    getDifficulty,
    getSeat,
    getCharacterIndex,
  };
})();
