(function () {
  const config = window.WhereSeatConfig;

  function renderSeats(container, seats) {
    container.innerHTML = "";

    seats.forEach((seat) => {
      const button = document.createElement("button");
      button.className = `seat seat-col-${seat.col}`;
      button.dataset.seatId = seat.id;
      button.dataset.row = String(seat.row);
      button.dataset.col = String(seat.col);
      button.type = "button";
      button.setAttribute(
        "aria-label",
        `座席${seat.number}、${seat.rowName}、${seat.zoneName}、${seat.edgeName}`,
      );

      const number = document.createElement("span");
      number.className = "seat-number";
      number.textContent = `席 ${seat.number}`;

      const occupant = document.createElement("strong");
      occupant.className = "seat-occupant";
      occupant.textContent = "空";

      const position = document.createElement("small");
      position.textContent = `${seat.rowName}・${seat.edgeName}`;

      button.append(number, occupant, position);
      container.appendChild(button);
    });
  }

  function renderCharacters(container, stage, revealedExactIds) {
    container.innerHTML = "";

    stage.characters.forEach((characterId) => {
      const card = document.createElement("button");
      card.className = "character-card";
      card.dataset.characterId = characterId;
      card.type = "button";

      const header = document.createElement("span");
      header.className = "character-card-header";

      const token = document.createElement("strong");
      token.className = "character-token";
      token.textContent = characterId;

      const status = document.createElement("span");
      status.className = "character-status";
      status.textContent = "未配置";

      header.append(token, status);

      const preferenceList = document.createElement("span");
      preferenceList.className = "preference-list";

      const visibleClues = [
        ...stage.cluesByCharacter[characterId],
        ...(revealedExactIds.has(characterId)
          ? stage.exactCluesByCharacter[characterId]
          : []),
      ];

      visibleClues.forEach((clue) => {
        const text = document.createElement("span");
        text.className =
          clue.kind === "exact" ? "preference is-extra" : "preference";
        text.textContent = `・${clue.text}`;
        preferenceList.appendChild(text);
      });

      card.append(header, preferenceList);
      card.setAttribute(
        "aria-label",
        `${characterId}の希望。${visibleClues.map((clue) => clue.text).join("。")}`,
      );
      container.appendChild(card);
    });
  }

  function characterAtSeat(assignments, seatId) {
    return config.characters.find(
      (characterId) => assignments[characterId] === seatId,
    );
  }

  function updateSeats(
    container,
    assignments,
    selectedCharacterId,
    conflictCharacters,
    candidateSeatIds,
    interactive,
    showSolution,
  ) {
    const conflicts = new Set(conflictCharacters);
    const candidates = new Set(candidateSeatIds);

    container.querySelectorAll(".seat").forEach((seatButton) => {
      const characterId = characterAtSeat(
        assignments,
        seatButton.dataset.seatId,
      );
      const occupant = seatButton.querySelector(".seat-occupant");
      occupant.textContent = characterId || "空";

      seatButton.classList.toggle("is-filled", Boolean(characterId));
      seatButton.classList.toggle(
        "has-selected",
        characterId === selectedCharacterId,
      );
      seatButton.classList.toggle(
        "is-conflict",
        Boolean(characterId) && conflicts.has(characterId),
      );
      seatButton.classList.toggle(
        "is-candidate",
        candidates.has(seatButton.dataset.seatId),
      );
      seatButton.classList.toggle("is-solution", showSolution);
      seatButton.disabled = !interactive;
    });
  }

  function updateCharacters(
    container,
    assignments,
    selectedCharacterId,
    conflictCharacters,
    interactive,
  ) {
    const conflicts = new Set(conflictCharacters);

    container.querySelectorAll(".character-card").forEach((card) => {
      const characterId = card.dataset.characterId;
      const seatId = assignments[characterId];
      const seat = config.getSeat(seatId);
      const status = card.querySelector(".character-status");

      status.textContent = seat ? `座席${seat.number}` : "未配置";
      card.classList.toggle(
        "is-selected",
        characterId === selectedCharacterId,
      );
      card.classList.toggle("is-placed", Boolean(seat));
      card.classList.toggle(
        "is-conflict",
        conflicts.has(characterId),
      );
      card.disabled = !interactive;
    });
  }

  function setInteractive(seatContainer, characterContainer, enabled) {
    seatContainer.querySelectorAll(".seat").forEach((seat) => {
      seat.disabled = !enabled;
    });
    characterContainer
      .querySelectorAll(".character-card")
      .forEach((card) => {
        card.disabled = !enabled;
      });
  }

  window.WhereSeatClassroom = {
    renderSeats,
    renderCharacters,
    updateSeats,
    updateCharacters,
    setInteractive,
  };
})();
