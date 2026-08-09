(function () {
  const config = window.WhereSeatConfig;

  function seatFor(assignment, characterId) {
    const index = config.getCharacterIndex(characterId);
    return config.getSeat(assignment[index]);
  }

  function makeClue(options) {
    return {
      id: options.id,
      subject: options.subject,
      participants: options.participants || [options.subject],
      kind: options.kind,
      text: options.text,
      test: options.test,
    };
  }

  function createAttributeClues(characterId, answerSeat) {
    return [
      makeClue({
        id: `${characterId}-row-${answerSeat.row}`,
        subject: characterId,
        kind: "attribute",
        text: `${answerSeat.rowName}に座りたい`,
        test: (assignment) => {
          const seat = seatFor(assignment, characterId);
          return Boolean(seat) && seat.row === answerSeat.row;
        },
      }),
      makeClue({
        id: `${characterId}-zone-${answerSeat.zone}`,
        subject: characterId,
        kind: "attribute",
        text: `${answerSeat.zoneName}ブロックの4席のどれかに座りたい`,
        test: (assignment) => {
          const seat = seatFor(assignment, characterId);
          return Boolean(seat) && seat.zone === answerSeat.zone;
        },
      }),
      makeClue({
        id: `${characterId}-edge-${answerSeat.edge}`,
        subject: characterId,
        kind: "attribute",
        text: `${answerSeat.edgeName}の席に座りたい`,
        test: (assignment) => {
          const seat = seatFor(assignment, characterId);
          return Boolean(seat) && seat.edge === answerSeat.edge;
        },
      }),
    ];
  }

  function createRelationClues(characterId, answerSeat, solution) {
    const clues = [];

    config.characters.forEach((otherId) => {
      if (otherId === characterId) return;

      const otherSeat = seatFor(solution, otherId);
      const participants = [characterId, otherId];

      if (answerSeat.row === otherSeat.row) {
        const isLeft = answerSeat.col < otherSeat.col;
        clues.push(
          makeClue({
            id: `${characterId}-${isLeft ? "left" : "right"}-${otherId}`,
            subject: characterId,
            participants,
            kind: "relation",
            text: `${otherId}と同じ横列で、${otherId}より${isLeft ? "左" : "右"}に座りたい`,
            test: (assignment) => {
              const seat = seatFor(assignment, characterId);
              const other = seatFor(assignment, otherId);
              return (
                Boolean(seat && other) &&
                seat.row === other.row &&
                (isLeft ? seat.col < other.col : seat.col > other.col)
              );
            },
          }),
        );

        const samePair =
          Math.floor(answerSeat.col / 2) === Math.floor(otherSeat.col / 2);
        if (samePair && Math.abs(answerSeat.col - otherSeat.col) === 1) {
          clues.push(
            makeClue({
              id: `${characterId}-next-${otherId}`,
              subject: characterId,
              participants,
              kind: "relation",
              text: `${otherId}のとなり（通路を挟まない席）に座りたい`,
              test: (assignment) => {
                const seat = seatFor(assignment, characterId);
                const other = seatFor(assignment, otherId);
                return (
                  Boolean(seat && other) &&
                  seat.row === other.row &&
                  Math.floor(seat.col / 2) === Math.floor(other.col / 2) &&
                  Math.abs(seat.col - other.col) === 1
                );
              },
            }),
          );
        }
      }

      if (answerSeat.col === otherSeat.col) {
        const isFront = answerSeat.row < otherSeat.row;
        clues.push(
          makeClue({
            id: `${characterId}-${isFront ? "front" : "behind"}-${otherId}`,
            subject: characterId,
            participants,
            kind: "relation",
            text: `${otherId}と同じ縦列で、${otherId}の${isFront ? "前" : "後ろ"}に座りたい`,
            test: (assignment) => {
              const seat = seatFor(assignment, characterId);
              const other = seatFor(assignment, otherId);
              return (
                Boolean(seat && other) &&
                seat.col === other.col &&
                (isFront ? seat.row < other.row : seat.row > other.row)
              );
            },
          }),
        );
      }
    });

    return clues;
  }

  function buildCluePool(solution) {
    const base = [];
    const exact = [];

    config.characters.forEach((characterId) => {
      const answerSeat = seatFor(solution, characterId);
      base.push(...createAttributeClues(characterId, answerSeat));
      base.push(
        ...createRelationClues(characterId, answerSeat, solution),
      );
      exact.push(
        makeClue({
          id: `${characterId}-exact-${answerSeat.id}`,
          subject: characterId,
          kind: "exact",
          text: `追加ヒント: 座席${answerSeat.number}に座りたい`,
          test: (assignment) => {
            const seat = seatFor(assignment, characterId);
            return Boolean(seat) && seat.id === answerSeat.id;
          },
        }),
      );
    });

    return { base, exact };
  }

  function groupBySubject(clues) {
    return config.characters.reduce((groups, characterId) => {
      groups[characterId] = clues.filter(
        (clue) => clue.subject === characterId,
      );
      return groups;
    }, {});
  }

  window.WhereSeatClues = {
    seatFor,
    buildCluePool,
    groupBySubject,
  };
})();
