import { describe, expect, it } from "vitest";
import { clock, liveScore, playingMs, serveCourt, serveOrder, type LiveSetup } from "./live";
import { evalScore, type FormatKey } from "./rules";

const singles = (format: FormatKey): LiveSetup => ({ format, teamA: ["a"], teamB: ["b"], serveOrder: ["a", "b"] });
const game = (s: "A" | "B") => s.repeat(4);
const games = (s: "A" | "B", n: number) => game(s).repeat(n);
/** A set won 6-4 by `s`, with the 10 games alternating so nobody gets ahead early. */
const set64 = (s: "A" | "B") => { const o = s === "A" ? "B" : "A"; return (game(s) + game(o)).repeat(4) + games(s, 2); };

describe("points within a game", () => {
  it("counts 15, 30, 40 and wins the game", () => {
    expect(liveScore(singles("set6"), "AB").labels).toEqual(["15", "15"]);
    expect(liveScore(singles("set6"), "AAB").labels).toEqual(["30", "15"]);
    const s = liveScore(singles("set6"), "AAAA");
    expect(s.games).toEqual([1, 0]);
    expect(s.points).toEqual([0, 0]);
    expect(s.after).toBe("game");
  });
  it("plays advantage from deuce", () => {
    expect(liveScore(singles("set6"), "AAABBB").deuce).toBe(true);
    expect(liveScore(singles("set6"), "AAABBBA").labels).toEqual(["AD", "40"]);
    expect(liveScore(singles("set6"), "AAABBBAB").deuce).toBe(true);
    expect(liveScore(singles("set6"), "AAABBBBB").games).toEqual([0, 1]);
  });
});

describe("sets and matches", () => {
  it("wins a best-of-3 match 6-4 6-4, with a score the normal rules accept", () => {
    const s = liveScore(singles("bo3"), set64("A") + set64("A"));
    expect(s.winner).toBe("A");
    expect(s.sets).toEqual([[6, 4], [6, 4]]);
    expect(evalScore("bo3", s.sets).winner).toBe("A");
    expect(s.after).toBe("match");
  });
  it("plays a full third set at one set all", () => {
    const s = liveScore(singles("bo3"), set64("A") + set64("B"));
    expect(s.setsWon).toEqual([1, 1]);
    expect(s.winner).toBeNull();
    expect(s.game).toBe("game");
  });
  it("needs a 2-game lead: 6-5 goes on to 7-5", () => {
    const to55 = (game("A") + game("B")).repeat(5);
    expect(liveScore(singles("set6"), to55 + game("A")).games).toEqual([6, 5]);
    expect(liveScore(singles("set6"), to55 + games("A", 2)).sets).toEqual([[7, 5]]);
  });
  it("plays a 7-point tie-break at 6-6 and records it as 7-6", () => {
    const to66 = (game("A") + game("B")).repeat(6);
    expect(liveScore(singles("set6"), to66).game).toBe("tb");
    expect(liveScore(singles("set6"), to66 + "AAAAAA").labels).toEqual(["6", "0"]);
    const s = liveScore(singles("set6"), to66 + "AAAAAAA");
    expect(s.sets).toEqual([[7, 6]]);
    expect(s.winner).toBe("A");
    expect(evalScore("set6", s.sets).winner).toBe("A");
  });
  it("tie-break needs a 2-point lead", () => {
    const to66 = (game("A") + game("B")).repeat(6);
    expect(liveScore(singles("set6"), to66 + "ABABABABABAB" + "A").winner).toBeNull();
    expect(liveScore(singles("set6"), to66 + "ABABABABABAB" + "AA").winner).toBe("A");
  });
  it("sets to 4: tie-break at 4-4 gives 5-4, and 5-3 wins outright", () => {
    const to44 = (game("A") + game("B")).repeat(4);
    expect(liveScore(singles("set4"), to44).game).toBe("tb");
    expect(liveScore(singles("set4"), to44 + "AAAAAAA").sets).toEqual([[5, 4]]);
    const to43 = (game("A") + game("B")).repeat(3) + game("A");
    expect(liveScore(singles("set4"), to43).winner).toBeNull();
    expect(liveScore(singles("set4"), to43 + game("A")).sets).toEqual([[5, 3]]);
    expect(evalScore("set4", [[5, 3]]).winner).toBe("A");
  });
  it("super tie-break: first to 10, win by 2", () => {
    expect(liveScore(singles("stb"), "A".repeat(10)).sets).toEqual([[10, 0]]);
    const s99 = "AB".repeat(9);
    expect(liveScore(singles("stb"), s99 + "A").winner).toBeNull();
    const s = liveScore(singles("stb"), s99 + "AA");
    expect(s.sets).toEqual([[11, 9]]);
    expect(evalScore("stb", s.sets).winner).toBe("A");
  });
  it("ignores points after the match is over", () => {
    expect(liveScore(singles("stb"), "A".repeat(14)).played).toBe(10);
  });
});

describe("serving", () => {
  it("alternates server each game in singles", () => {
    expect(liveScore(singles("set6"), "").server).toBe("a");
    expect(liveScore(singles("set6"), game("A")).server).toBe("b");
    expect(liveScore(singles("set6"), games("A", 2)).server).toBe("a");
  });
  it("in a tie-break: one point, then two each", () => {
    const to66 = (game("A") + game("B")).repeat(6); // 12 games: a served first, so a serves game 13
    const seq = ["", "A", "AB", "ABA", "ABAB", "ABABA"].map((p) => liveScore(singles("set6"), to66 + p).server);
    expect(seq).toEqual(["a", "b", "b", "a", "a", "b"]);
  });
  it("after a tie-break, whoever received first in it serves the next set", () => {
    const to66 = (game("A") + game("B")).repeat(6);
    expect(liveScore(singles("bo3"), to66 + "AAAAAAA").server).toBe("b");
  });
  it("rotates four players in doubles", () => {
    const order = serveOrder(["a1", "a2"], ["b1", "b2"], "a2", "b2")!;
    expect(order).toEqual(["a2", "b2", "a1", "b1"]);
    const setup: LiveSetup = { format: "set6", teamA: ["a1", "a2"], teamB: ["b1", "b2"], serveOrder: order };
    const servers = [0, 1, 2, 3, 4].map((n) => liveScore(setup, games("A", n)).server);
    expect(servers).toEqual(["a2", "b2", "a1", "b1", "a2"]);
  });
  it("singles order starts with the chosen player", () => {
    expect(serveOrder(["a"], ["b"], "b")).toEqual(["b", "a"]);
    expect(serveOrder(["a"], ["b"], "x")).toBeNull();
  });
});

describe("serve court", () => {
  it("serves from the deuce court on even points, ad court on odd", () => {
    expect(serveCourt(liveScore(singles("set6"), ""))).toBe("deuce");
    expect(serveCourt(liveScore(singles("set6"), "A"))).toBe("ad");
    expect(serveCourt(liveScore(singles("set6"), "AAABBB"))).toBe("deuce"); // deuce
    expect(serveCourt(liveScore(singles("set6"), "AAABBBA"))).toBe("ad"); // advantage
  });
});

describe("changeovers and callouts", () => {
  it("changes ends after odd games, with no rest after the first game of a set", () => {
    const one = liveScore(singles("set6"), game("A"));
    expect(one.changeEnds).toBe(true);
    expect(one.suggestedBreak).toBeNull();
    expect(liveScore(singles("set6"), games("A", 2)).changeEnds).toBe(false);
    expect(liveScore(singles("set6"), games("A", 3)).suggestedBreak).toBe("changeover");
  });
  it("suggests a set break between sets", () => {
    expect(liveScore(singles("bo3"), set64("A")).suggestedBreak).toBe("set");
  });
  it("calls set point, match point and break point", () => {
    // a serves; B leads 0-40 in the first game: break point B
    expect(liveScore(singles("set6"), "BBB").callouts).toEqual([{ kind: "break", side: "B" }]);
    // 5-4 to A in a one-set match, 40-0: match point A
    const to54 = (game("A") + game("B")).repeat(4) + game("A");
    expect(liveScore(singles("set6"), to54 + "AAA").callouts).toEqual([{ kind: "match", side: "A" }]);
    // same in the first set of best of 3: set point
    expect(liveScore(singles("bo3"), to54 + "AAA").callouts).toEqual([{ kind: "set", side: "A" }]);
  });
});

describe("clock", () => {
  it("leaves out breaks", () => {
    const t0 = 1_000_000;
    expect(playingMs(t0, [{ kind: "changeover", start: t0 + 60_000, end: t0 + 150_000 }], null, t0 + 600_000)).toBe(510_000);
    expect(playingMs(t0, [{ kind: "other", start: t0 + 60_000, end: null }], null, t0 + 600_000)).toBe(60_000);
  });
  it("formats", () => {
    expect(clock(4_354_000)).toBe("1:12:34");
    expect(clock(65_000)).toBe("1:05");
  });
});
