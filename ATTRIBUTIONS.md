# Popeye Paper

E. C. Segar, Thimble Theatre (1929). Only the US public-domain early comic-strip sailor is used. Original logo, enemies and levels. Trademark rights and copyright outside the US may vary. No endorsement implied.
An independent tribute to classic newspaper delivery arcade games; no code, artwork, sound or names from any other game are used.

Phaser 4.2.1 (MIT, lib/LICENSE.md). Lilita One from Google Fonts (assets/OFL.txt).
Platform modules and translation system adapted from JawkGames/popeyecube, popeyesnake and popeyeclimb.

## Artwork
assets/src (hero, items) were generated with OpenAI image generation for JawkGames/popeyecube and reused here. Streets, houses, mailboxes, bicycle, props, background and cover are drawn in code (js/art.js).

## Audio (assets/audio, .ogg + .mp3)
Effects from Wyzowl SFX Kit (https://github.com/wyzowl/sfx-kit), CC0 1.0, via JawkGames/popeyecube.
Throw whoosh, glass break, bicycle bell and splash are synthesized in code (js/audio.js).

|File|Source|Use|
|---|---|---|
| pump | pops/pop-large-in | paper lands (quiet) |
| gem | money-coin-drop | doorstep / lawn delivery, paper bundle |
| treat | notifications/notification-success-ding-ding | mailbox delivery, gold anchor coin |
| pickup | notifications/notification-success-sparkle | spinach |
| warp | bounce-spin-zoom/move-zoom-in | seagull dives |
| die | notifications/notification-failure-fall | crash |
| crash | impacts/impact-heavy-hard | crash / target hit / smash |
| squash | impacts/impact-medium-firm | enemy knocked / mailbox hit |
| wobble | notifications/notification-failure-wobble | missed subscriber / no papers |
| clear | notifications/notification-success-fanfare | street done |
| victory | celebration-fireworks | perfect route |
| gameover | notifications/notification-failure-low | game over |
| life | notifications/notification-success-flourish | extra life |
| click | interface/click-button-medium | buttons |

Music: Harbor Run (harbor) — original instrumental made for Popeye Tank, CC0 1.0.
