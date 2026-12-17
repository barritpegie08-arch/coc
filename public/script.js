const playerTag = document.getElementById("playerTag");
const searchBtn = document.getElementById("searchBtn");
const errorMsg = document.getElementById("errorMsg");

const playerName = document.getElementById("playerName");
const playerTagText = document.getElementById("playerTagText");
const expLevel = document.getElementById("expLevel");
const townHall = document.getElementById("townHall");
const builderHall = document.getElementById("builderHall");

const clanIcon = document.getElementById("clanIcon");
const clanName = document.getElementById("clanName");
const clanLevel = document.getElementById("clanLevel");
const role = document.getElementById("role");

const leagueIcon = document.getElementById("leagueIcon");
const leagueName = document.getElementById("leagueName");
const previousLeague = document.getElementById("previousLeague");
const trophies = document.getElementById("trophies");
const bestTrophies = document.getElementById("bestTrophies");

const warStars = document.getElementById("warStars");
const contributions = document.getElementById("contributions");
const defenseWins = document.getElementById("defenseWins");
const builderBaseTrophies = document.getElementById("builderBaseTrophies");
const bestBuilderBaseTrophies = document.getElementById("bestBuilderBaseTrophies");
const labels = document.getElementById("labels");

const spinner = document.querySelector(".spinner");
const text = document.querySelector(".text");

function showError(message) {
  errorMsg.textContent = message;
}

searchBtn.addEventListener("click", async () => {
  const rawTag = playerTag.value.trim();
  errorMsg.textContent = "";

  if (!rawTag) {
    showError("Please enter a player tag, for example #P2ABC123.");
    return;
  }

  searchBtn.disabled = true;
  text.textContent = "";
  searchBtn.classList.add("loading");

  try {
    const res = await fetch(`/player/${encodeURIComponent(rawTag)}`);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || `Request failed with status ${res.status}.`);
    }

    // --- Basic identity ---
    playerName.textContent = data.name || "Unknown";
    playerTagText.textContent = data.tag || "-";
    expLevel.textContent = data.expLevel ?? 0;
    townHall.textContent = data.townHallLevel ?? 0;
    builderHall.textContent = data.builderHallLevel ?? 0;

    // --- Clan (player may not be in one) ---
    if (data.clan) {
      if (data.clan.badgeUrls && data.clan.badgeUrls.medium) {
        clanIcon.src = data.clan.badgeUrls.medium;
      }
      clanName.textContent = data.clan.name || "-";
      clanLevel.textContent = data.clan.clanLevel ?? 0;
      role.textContent = data.role || "Member";
    } else {
      clanName.textContent = "No Clan";
      clanLevel.textContent = "-";
      role.textContent = "-";
    }

    // --- League (unranked players have no league object) ---
    if (data.league && data.league.iconUrls && data.league.iconUrls.small) {
      leagueIcon.src = data.league.iconUrls.small;
    }
    leagueName.textContent = (data.league && data.league.name) || "Unranked";
    previousLeague.textContent =
      (data.previousLeague && data.previousLeague.name) || "None";
    trophies.textContent = data.trophies ?? 0;
    bestTrophies.textContent = data.bestTrophies ?? 0;

    // --- Stats ---
    warStars.textContent = data.warStars ?? 0;
    contributions.textContent = data.clanCapitalContributions ?? 0;
    defenseWins.textContent = data.defenseWins ?? 0;
    builderBaseTrophies.textContent = data.builderBaseTrophies ?? 0;
    bestBuilderBaseTrophies.textContent = data.bestBuilderBaseTrophies ?? 0;

    const labelNames = (data.labels || []).map((label) => label.name);
    labels.textContent = labelNames.length ? labelNames.join(", ") : "-";
  } catch (err) {
    showError(err.message || "Something went wrong. Please try again.");
  } finally {
    searchBtn.disabled = false;
    searchBtn.classList.remove("loading");
    text.textContent = "Search";
  }
});
