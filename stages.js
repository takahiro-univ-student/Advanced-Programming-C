(function () {
  const config = window.WhereSeatConfig;
  const cluesApi = window.WhereSeatClues;
  const solver = window.WhereSeatSolver;

  function shuffleArray(array) {
    const copied = [...array];
    for (let index = copied.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [copied[index], copied[swapIndex]] = [
        copied[swapIndex],
        copied[index],
      ];
    }
    return copied;
  }

  function createStage(difficultyId) {
    const difficulty = config.getDifficulty(difficultyId);
    const solution = shuffleArray(
      config.seats.map((seat) => seat.id),
    );
    const pool = cluesApi.buildCluePool(solution);
    const plan = solver.selectUniqueClues(
      pool.base,
      solution,
      difficulty.extraBaseClues,
      difficulty.extraClueKind,
    );

    if (!plan.unique) {
      throw new Error("唯一解のステージを生成できませんでした。");
    }

    const solutionByCharacter = config.characters.reduce(
      (assignment, characterId, index) => {
        assignment[characterId] = solution[index];
        return assignment;
      },
      {},
    );

    const cluesByCharacter = cluesApi.groupBySubject(plan.clues);
    const guideAxes = [
      ["row", "zone"],
      ["row", "edge"],
      ["zone", "edge"],
    ];
    const candidateSeatsByCharacter = config.characters.reduce(
      (candidates, characterId, index) => {
        const answerSeat = config.getSeat(
          solutionByCharacter[characterId],
        );
        const axes = guideAxes[index % guideAxes.length];
        candidates[characterId] = config.seats
          .filter((seat) => {
            return axes.every((axis) => seat[axis] === answerSeat[axis]);
          })
          .map((seat) => seat.id);
        return candidates;
      },
      {},
    );

    return {
      seats: config.seats.map((seat) => ({ ...seat })),
      characters: [...config.characters],
      solution,
      solutionByCharacter,
      clues: plan.clues,
      cluesByCharacter,
      exactCluesByCharacter: cluesApi.groupBySubject(pool.exact),
      candidateSeatsByCharacter,
      solutionCount: plan.solutionCount,
    };
  }

  window.WhereSeatStages = {
    shuffleArray,
    createStage,
  };
})();
