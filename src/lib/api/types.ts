import type { components } from "./schema";

type Schemas = components["schemas"];

export type Club = Schemas["ClubRead"];
export type Athlete = Schemas["AthleteRead"];
export type Tournament = Schemas["TournamentRead"];
export type Category = Schemas["CategoryRead"];
export type Registration = Schemas["RegistrationRead"];
/** A registered athlete as the public sees it: name and club only. */
export type Registrant = Schemas["RegistrantRead"];
export type Bracket = Schemas["BracketRead"];
export type Match = Schemas["MatchRead"];
export type RoundScore = Schemas["RoundScoreRead"];
/** A category's medals as the API decides them, `null` while undecided. */
export type CategoryPodium = Schemas["CategoryPodiumRead"];
export type PodiumAthlete = Schemas["PodiumAthleteRead"];
/** How a tournament's categories come out: grade groups × age divisions × weights (and Festival). */
export type CategoryStructure = Schemas["CategoryStructureRead"];
export type CategoryStructureUpdate = Schemas["CategoryStructureUpdate"];
export type CategoryPreview = Schemas["CategoryPreview"];
/** A champion without a fight who can be put in an exhibition bracket. */
export type ExhibitionCandidate = Schemas["ExhibitionCandidateRead"];
/** One club's line in a tournament's ranking. */
export type ClubRankingRow = Schemas["ClubRankingRead"];

export type TournamentStatus = Schemas["TournamentStatus"];
export type MatchStatus = Schemas["MatchStatus"];
export type Gender = Schemas["Gender"];
export type Grade = Schemas["Grade"];
export type WeighInStatus = Schemas["WeighInStatus"];
export type Discipline = Schemas["Discipline"];
/** Where a pending match is on the event day; `null` once it's over. */
export type MatchPhase = Schemas["MatchPhase"];
/** A competition area of a tournament (name and color). */
export type Area = Schemas["AreaRead"];
/** Which categories go to an area: some of them, or all those of a division, gender… */
export type CategoryAreaAssignment = Schemas["CategoryAreaAssignment"];
