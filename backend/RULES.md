Setup
1. A game is one playthrough of a case. The detective sees only the victim, place, a fuzzy time window, the public suspect cards and the starting cards (routine evidence with release_round: 1).
2. There are 3 rounds. The questions per round depend on difficulty: easy 8, hard 6.
Interrogation
3. Within a round, the detective can question any active suspect in any order, with free text.
4. Each question costs 1 question, even if a card is played with it. Unused questions don't carry over.
5. No questions left means no more asking (409), though the detective can still use the notebook, notes and suspicion meter, which cost nothing.
6. A discarded suspect can't be questioned.
Evidence and unlocking
7. A card can be played only if it's in the detective's hand, and it's played on one suspect.
8. A fact opens only if the suspect knows it and its unlock card was played on that suspect. It stays open for the rest of the game.
9. When a suspect reveals a fact that grants a card, the detective receives it, once only.
10. Earned cards come only from play. Routine cards arrive at the start of their release_round, and they never hold a case-solving clue.
End of round
11. The detective can end a round early, which forfeits the unused questions.
12. At the end of rounds 1 and 2, the detective may discard up to 2 suspects. A discard is final in v1, and discarded suspects can still be accused.
13. The next round's routine cards are added. If the detective earned no card this round, the captain gives a vague nudge.
14. After round 3, the game moves to the accusation.

Accusation and scoring
15. There is one accusation per game, after round 3. The detective names one suspect. No motive and no evidence cards are required.
16. The right killer means the detective wins. Any other suspect means the detective loses.
17. The game then ends and the Truth Replay unlocks, which is how a player learns the real killer, the motive and the key clues.

Suspect integrity (the most important rules)
18. A suspect's prompt holds only their persona, their own known and unlocked facts, and their own earlier claims.
19. Suspects never see each other's claims. Anything the detective says to them is treated as the detective's claim, not as fact.
20. Suspects can't invent people, places or times. Harmless details are allowed and get saved as claims.
21. The killer is always guilty and evasive, but no incriminating specifics appear before their unlock, and the guardrail blocks early confessions.
22. Fact IDs reported by the model are accepted only if they were in that suspect's allowed list.
23. Replies are checked before the player sees them, and public responses never include hidden data.