(function () {
  const config = window.WhereSeatConfig;
  let assignmentCache = null;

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

  function buildAllAssignments() {
    if (assignmentCache) return assignmentCache;

    const results = [];
    const seatIds = config.seats.map((seat) => seat.id);

    function permute(remaining, current) {
      if (remaining.length === 0) {
        results.push(current);
        return;
      }

      remaining.forEach((seatId, index) => {
        permute(
          [...remaining.slice(0, index), ...remaining.slice(index + 1)],
          [...current, seatId],
        );
      });
    }

    permute(seatIds, []);
    assignmentCache = results;
    return assignmentCache;
  }

  function assignmentKey(assignment) {
    return assignment.join("|");
  }

  function solutionsFor(clues, limit) {
    const matches = [];
    const max = typeof limit === "number" ? limit : Number.POSITIVE_INFINITY;

    for (const assignment of buildAllAssignments()) {
      if (clues.every((clue) => clue.test(assignment))) {
        matches.push(assignment);
        if (matches.length >= max) break;
      }
    }

    return matches;
  }

  function chooseBestClue(candidates, unusedClues, preferredKind) {
    const choices = unusedClues
      .filter((clue) => !preferredKind || clue.kind === preferredKind)
      .map((clue) => {
        const next = candidates.filter((assignment) => clue.test(assignment));
        return { clue, next };
      })
      .filter((choice) => {
        return (
          choice.next.length > 0 &&
          choice.next.length < candidates.length
        );
      });

    choices.sort((a, b) => {
      if (a.next.length !== b.next.length) {
        return a.next.length - b.next.length;
      }
      return Math.random() - 0.5;
    });

    return choices[0] || null;
  }

  function chooseCoverageClue(characterId, candidates, unusedClues) {
    const subjectClues = unusedClues.filter(
      (clue) => clue.subject === characterId,
    );
    const relationChoice = chooseBestClue(
      candidates,
      subjectClues,
      "relation",
    );
    if (relationChoice) return relationChoice;

    const anyChoice = chooseBestClue(candidates, subjectClues);
    if (anyChoice) return anyChoice;

    const fallback = shuffleArray(subjectClues)[0];
    return fallback
      ? {
          clue: fallback,
          next: candidates.filter((assignment) => fallback.test(assignment)),
        }
      : null;
  }

  function removeRedundantClues(selected, solution) {
    let result = [...selected];

    for (const clue of shuffleArray(result)) {
      const subjectCount = result.filter(
        (item) => item.subject === clue.subject,
      ).length;
      if (subjectCount <= 1) continue;

      const trial = result.filter((item) => item.id !== clue.id);
      const matches = solutionsFor(trial, 2);
      if (
        matches.length === 1 &&
        assignmentKey(matches[0]) === assignmentKey(solution)
      ) {
        result = trial;
      }
    }

    return result;
  }

  function selectUniqueClues(
    pool,
    solution,
    extraClueCount,
    extraClueKind,
  ) {
    let candidates = buildAllAssignments();
    let unused = shuffleArray(pool);
    let selected = [];

    for (const characterId of shuffleArray(config.characters)) {
      const choice = chooseCoverageClue(characterId, candidates, unused);
      if (!choice) continue;

      selected.push(choice.clue);
      candidates = choice.next;
      unused = unused.filter((clue) => clue.id !== choice.clue.id);
    }

    while (candidates.length > 1) {
      const relationChoice = chooseBestClue(
        candidates,
        unused,
        "relation",
      );
      const choice =
        relationChoice || chooseBestClue(candidates, unused);
      if (!choice) {
        throw new Error("希望条件から唯一解を作れませんでした。");
      }

      selected.push(choice.clue);
      candidates = choice.next;
      unused = unused.filter((clue) => clue.id !== choice.clue.id);
    }

    selected = removeRedundantClues(selected, solution);

    for (let count = 0; count < extraClueCount; count += 1) {
      const preferredExtras = extraClueKind
        ? unused.filter((clue) => clue.kind === extraClueKind)
        : unused;
      const extra =
        shuffleArray(preferredExtras)[0] || shuffleArray(unused)[0];
      if (!extra) break;
      selected.push(extra);
      unused = unused.filter((clue) => clue.id !== extra.id);
    }

    const finalSolutions = solutionsFor(selected, 2);
    const unique =
      finalSolutions.length === 1 &&
      assignmentKey(finalSolutions[0]) === assignmentKey(solution);

    return {
      clues: selected,
      unique,
      solutionCount: finalSolutions.length,
    };
  }

  function assignmentObjectToArray(assignment) {
    return config.characters.map(
      (characterId) => assignment[characterId] || null,
    );
  }

  function evaluatePlayerAssignment(assignment, clues) {
    const assignmentArray = assignmentObjectToArray(assignment);
    const complete = assignmentArray.every(Boolean);
    const uniqueSeatCount = new Set(assignmentArray.filter(Boolean)).size;

    if (!complete || uniqueSeatCount !== config.characters.length) {
      return {
        complete: false,
        valid: false,
        violatedClues: [],
        conflictCharacters: [],
      };
    }

    const violatedClues = clues.filter(
      (clue) => !clue.test(assignmentArray),
    );
    const conflictCharacters = [
      ...new Set(
        violatedClues.flatMap((clue) => clue.participants),
      ),
    ];

    return {
      complete: true,
      valid: violatedClues.length === 0,
      violatedClues,
      conflictCharacters,
    };
  }

  function evaluatePartialAssignment(assignment, clues) {
    const assignmentArray = assignmentObjectToArray(assignment);
    const testableClues = clues.filter((clue) => {
      return clue.participants.every(
        (characterId) => Boolean(assignment[characterId]),
      );
    });
    const violatedClues = testableClues.filter(
      (clue) => !clue.test(assignmentArray),
    );

    return {
      violatedClues,
      conflictCharacters: [
        ...new Set(
          violatedClues.flatMap((clue) => clue.participants),
        ),
      ],
    };
  }

  function possibleSeatsForCharacter(characterId, clues) {
    const characterIndex = config.getCharacterIndex(characterId);
    const seatIds = new Set();

    for (const assignment of buildAllAssignments()) {
      if (clues.every((clue) => clue.test(assignment))) {
        seatIds.add(assignment[characterIndex]);
      }
    }

    return [...seatIds];
  }

  function isUniqueSolution(clues, solution) {
    const matches = solutionsFor(clues, 2);
    return (
      matches.length === 1 &&
      assignmentKey(matches[0]) === assignmentKey(solution)
    );
  }

  window.WhereSeatSolver = {
    buildAllAssignments,
    solutionsFor,
    selectUniqueClues,
    assignmentObjectToArray,
    evaluatePlayerAssignment,
    evaluatePartialAssignment,
    possibleSeatsForCharacter,
    isUniqueSolution,
  };
})();
