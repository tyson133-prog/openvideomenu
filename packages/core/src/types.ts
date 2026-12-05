/**
 * Open Video Menu manifest v1.0 (preview) — TypeScript model.
 * The normative definition is spec/openvideomenu-v1.0.md and spec/schema/manifest.schema.json.
 *
 * Unknown properties are allowed everywhere (compatibility charter rule 3); vendor
 * extensions use keys that start with "x-".
 */

export interface Manifest {
  format: string;
  version: string;
  title: Title;
  source?: Source;
  media: Record<string, Media>;
  menus?: Record<string, Menu>;
  rootMenu?: string;
  firstPlay?: Action;
  fallback: FallbackGroup[];
  /**
   * Level 3: named variables for the viewing session (the data-only stand-in for DVD registers), with
   * their starting values: an integer or text, and a variable keeps that type. Set by "set", read by
   * conditions, play's audio/subtitle and focus. Player state is read as "@name" variables (logic.ts).
   */
  vars?: Record<string, Scalar>;
  /**
   * Level 3: named actions, run from anywhere with {type: "run", action: name}, so logic many buttons
   * share (a disc's PGC entry, a dispatcher, an episode's end) is written once (spec §6.4).
   */
  actions?: Record<string, Action>;
  /**
   * Level 3: how long the resume point lasts (spec §6.5). "untilEnd" (default): until that playback
   * completes. "untilUsed": like a disc's, until a resume uses it or it's replaced or cleared.
   */
  resumePoint?: "untilEnd" | "untilUsed";
  /**
   * Level 2: what playback started during playback (from a cue, an overlay's button, a key or the
   * timer) does to the title playing (spec §6.3). "interrupt" (default): it returns there afterwards.
   * "replace": it ends that title, as a disc's links do.
   */
  cuePlayback?: "interrupt" | "replace";
  /**
   * The lowest conformance level at which the menus work as authored (spec §10): 0–3. A player below it
   * shows the fallback list. Absent: players try the menus.
   */
  level?: 0 | 1 | 2 | 3;
  /** Level 2: what the remote's menu keys do, in menus and during playback (spec §6.6). */
  keys?: MenuKeys;
  /**
   * Level 3: integer variables of `vars` that count seconds by themselves, like a disc's registers in
   * counter mode (spec §6.7): each reads as its value plus the whole seconds since it was last set.
   */
  counters?: string[];
  [extension: `x-${string}`]: unknown;
}

/**
 * Level 2: the remote's menu keys (spec §6.6): Menu (a disc's root menu), Title (its title menu), and
 * the calls a disc can make to its audio, subtitle, angle and chapter menus.
 */
export type MenuKey = "menu" | "title" | "audioMenu" | "subtitleMenu" | "angleMenu" | "chapterMenu";

/** Level 2: an action per menu key; a key without one does the player's default (spec §6.6). */
export type MenuKeys = Partial<Record<MenuKey, Action>>;

/**
 * Level 2: what a source forbids the viewer, as information (spec §6.6): players decide whether to
 * honour it. Known values are listed in PROHIBITIONS; others are allowed.
 */
export type Prohibitions = string[];

/**
 * Level 2, information (spec §6.6): what the source forbids from `from` to `to` seconds (to the end
 * without `to`), beside the plain list: a disc's navigation packs, which change from cell to cell.
 */
export interface ProhibitWindow {
  from: number;
  to?: number;
  ops: string[];
}

export interface Title {
  name: string;
  year?: number;
  /** The season of a series this menu belongs to; 0 is specials. */
  season?: number;
  /** Which one of a set of menus for the same title and season, from 1 (e.g. a season's second disc). */
  volume?: number;
  /** Which side of a double-sided disc this menu is on, e.g. "A", "B", "1", "2". */
  side?: string;
  ids?: { imdb?: string; tmdb?: string; tvdb?: string; [other: string]: string | undefined };
}

export interface Source {
  /** Where the menu structure came from, e.g. "dvd", "bluray", "generated", "authored". */
  kind: string;
  /** Tool (and version) that wrote the manifest. */
  generator?: string;
}

/** Level 2: a range of a media entry that has a ref; `end` is required on every segment but the last. */
export interface Segment {
  media: string;
  /** Seconds; default 0. */
  start?: number;
  end?: number;
}

/** A relative path or URL string, or an opaque reference the host player resolves. */
export type MediaRef = string | { scheme: string; id: string };

export type MediaKind =
  | "feature"
  | "episode"
  | "trailer"
  | "featurette"
  | "behindthescenes"
  | "deleted"
  | "interview"
  | "scene"
  | "short"
  | "other";

export interface Media {
  /** The file (or server item). Absent when the media is made of `segments` (Level 2). */
  ref?: MediaRef;
  /** Level 2: pieces of other media, played as one title with its own timeline (spec §4.2). */
  segments?: Segment[];
  label?: string;
  kind?: MediaKind | string;
  /** Seconds. */
  duration?: number;
  chapters?: Chapter[];
  /** Level 2: the other angles as files; ref is angle 1, angles[0] angle 2, … (spec §4.1). */
  angles?: MediaRef[];
  /** Level 2: the file's first N video tracks are angles 1..N (spec §4.1). */
  angleTracks?: number;
  /** Level 2: what happens during playback whenever this media plays (spec §6.3). */
  cues?: Cue[];
  /** Level 2: what the menu keys do while this media plays, over the manifest's (spec §6.6). */
  keys?: MenuKeys;
  /** Level 2: what the source forbids while this media plays, as information (spec §6.6). */
  prohibits?: Prohibitions;
  /** Level 2: what it forbids during parts of it, on its timeline, as information (spec §6.6). */
  prohibitsAt?: ProhibitWindow[];
  /** Level 2: frames that stay up for a while or until the viewer goes on, whenever this media plays (spec §6.3). */
  holds?: Hold[];
  /** A number for logic to read as @lastNumber (Level 3), e.g. a disc's title number or an episode number. */
  number?: number;
}

/**
 * Level 2 (spec §6.3): playback stops on the frame at `at` (seconds) and stays there for `for` seconds,
 * or until the viewer goes on ("input"): a disc's still cell, a photo gallery, a menu made of a title cell.
 */
export interface Hold {
  at: number;
  for: number | "input";
}

export interface Chapter {
  /** Start time in seconds from the beginning of the media. */
  time: number;
  label?: string;
  thumbnail?: string;
}

export interface Canvas {
  /** Storage size in pixels; button rects use this coordinate space. */
  width: number;
  height: number;
  /**
   * Display aspect ratio, e.g. "16:9", "4:3" or a number. Defaults to width/height (square pixels).
   * DVD menus are 720x480/576 stored and displayed at 4:3 or 16:9.
   */
  aspect?: string | number;
}

export interface Background {
  /** Still image. With `video`, it is the poster shown while loading and by players without motion support. */
  image?: string;
  /** CSS-style colour used behind/without the image. */
  color?: string;
  /** Motion background: plays once from 0, then loops from `loopStart`. May carry its own audio. */
  video?: LoopingMedia;
  /** Menu audio, looping the same way. */
  audio?: LoopingMedia;
}

export interface LoopingMedia {
  src: string;
  /** Seconds; after reaching the end, playback continues from here. Default 0 (loop the whole clip). */
  loopStart?: number;
  /** Level 2: false plays it once and stays on its last frame (a disc's clip and its still time). Default true. */
  loop?: boolean;
}

/** [x, y, width, height] in canvas pixels. */
export type Rect = [number, number, number, number];

export interface ButtonState {
  /** Overlay image drawn over the button rect (or `rect` when given). PNG with alpha recommended. */
  image?: string;
  rect?: Rect;
  /** Text colour when the player draws the label (button.showLabel). */
  textColor?: string;
  /** Fill colour behind a drawn label. */
  fill?: string;
}

export type Direction = "up" | "down" | "left" | "right";

export interface Button {
  id: string;
  rect: Rect;
  /** Human-readable name; used for accessibility, fallback lists and when showLabel is true. */
  label?: string;
  /** Screen-reader text when it should differ from label. */
  a11yLabel?: string;
  /** When true the player draws `label` itself; otherwise the label is part of the background art. */
  showLabel?: boolean;
  states?: { normal?: ButtonState; selected?: ButtonState; activated?: ButtonState };
  nav?: Partial<Record<Direction, string>>;
  /** Activate as soon as the button is selected (DVD auto-action buttons). */
  autoAction?: boolean;
  action: Action;
  /**
   * Level 2, information (spec §5): where the button sits when the source shows the canvas another way,
   * like a disc's letterbox and pan-scan button groups for a widescreen menu on a 4:3 TV.
   */
  altRects?: { letterbox?: Rect; panscan?: Rect };
}

export interface Menu {
  canvas: Canvas;
  background?: Background;
  label?: string;
  /** The button focused on entry: an id, or a variable holding one (Level 3). */
  defaultButton?: string | { var: string };
  /** When true, a missing nav direction moves to the nearest button in that direction. */
  autoNav?: boolean;
  /** The menu's buttons. Empty: a menu that only shows its background, then its timeout decides (spec §5). */
  buttons: Button[];
  /**
   * Seconds into the menu's intro before buttons appear and respond (DVD menus often animate in).
   * Measured on the background video when there is one. Any key skips straight to this point.
   */
  buttonsAt?: number;
  /**
   * What the remote's Back key does on this menu, like a DVD's "Go Up" target. Any action,
   * including `activate` (press one of this menu's buttons, e.g. its on-screen "Back"). Runs as a
   * step up: gotos don't add to history, and a target already in history unwinds it. Absent: Back
   * returns through history.
   */
  back?: Action;
  /**
   * Level 2: what happens when the menu is left alone, like a DVD menu whose video or still time runs
   * out. Counted from when the menu appears (its intro included).
   */
  timeout?: MenuTimeout;
  /** Level 2: what the menu keys do on this menu, over the manifest's (spec §6.6). */
  keys?: MenuKeys;
  /** Level 2: what the source forbids on this menu, as information (spec §6.6). */
  prohibits?: Prohibitions;
  /**
   * Level 2: buttons that change while the menu plays (spec §5.3), each set over a window of the menu's
   * clock; outside every window, `buttons` apply.
   */
  buttonSets?: ButtonSet[];
  [extension: `x-${string}`]: unknown;
}

/** Level 2 (spec §5.3): the buttons a menu shows from `from` to `to` seconds on its clock (to its loop's end without `to`). */
export interface ButtonSet {
  from: number;
  to?: number;
  buttons: Button[];
  defaultButton?: string | { var: string };
  autoNav?: boolean;
}

/**
 * Level 2 (spec §6.3): something that happens during playback. A point cue runs its action when
 * playback passes `at`; an overlay shows buttons over the video from `from` to `to`.
 */
export type Cue = PointCue | Overlay;

export interface PointCue {
  /** Seconds into the media. */
  at: number;
  action: Action;
}

export interface Overlay {
  /** Seconds into the media: the buttons show from `from` until `to`. */
  from: number;
  to: number;
  canvas: Canvas;
  buttons: Button[];
  defaultButton?: string | { var: string };
  autoNav?: boolean;
}

export interface MenuTimeout {
  /** Seconds, from when the menu appears (or from the last key press, with restartOnInput). */
  after: number;
  /** Runs when the time is up, as a step up like a menu's back: no history added; a goto to a menu in history unwinds it. */
  action: Action;
  /** Whether a key press or click restarts the countdown. Default true. */
  restartOnInput?: boolean;
}

/** A number, or the current value of a variable. */
export type VarOrNumber = number | { var: string };

/** A variable's value: an integer or text. */
export type Scalar = number | string;

/** A literal value, or the current value of a variable (or "@" player state). */
export type Value = Scalar | { var: string };

/**
 * Level 3: a condition. One comparison of a variable with a value (eq/ne for any value; lt/le/gt/ge
 * for integers; has = any of the value's bits set), or all/any/not of other tests.
 */
export type Test =
  | { var: string; eq?: Value; ne?: Value; lt?: Value; le?: Value; gt?: Value; ge?: Value; has?: Value }
  | { all: Test[] }
  | { any: Test[] }
  | { not: Test };

/** How set changes a variable: replace it (default), arithmetic, bitwise, or a random 1..value. */
export type SetOp = "set" | "add" | "sub" | "mul" | "div" | "mod" | "and" | "or" | "xor" | "random";

export interface PlayItem {
  media: string;
  /** 1-based chapter number within the media. */
  chapter?: number;
  /** Start offset in seconds (ignored when chapter is given). */
  start?: number;
  /** Level 2: audio track to play, 1-based among the media's audio tracks. Default: the player's choice. */
  audio?: VarOrNumber;
  /** Level 2: subtitle track, 1-based among the media's subtitle tracks; 0 = off. Default: the player's choice. */
  subtitle?: VarOrNumber;
  /** Level 2: angle of media with angles, 1-based. Default: @angle. */
  angle?: VarOrNumber;
  /** Level 2: stop here (seconds), as if the item ended (spec §6.3). */
  end?: number;
  /** Level 2: cues for this way of playing the media, beside the media's own (spec §6.3). */
  cues?: Cue[];
  /** Level 2: what the menu keys do while this item plays, over the media's and the manifest's (spec §6.6). */
  keys?: MenuKeys;
  /** Level 2: what the source forbids while this item plays, beside the media's, as information (spec §6.6). */
  prohibits?: Prohibitions;
  /** Level 2: what it forbids during parts of this item, beside the media's windows (spec §6.6). */
  prohibitsAt?: ProhibitWindow[];
  /** Level 2: holds for this way of playing the media, beside the media's own (spec §6.3). */
  holds?: Hold[];
}

export type Action =
  | ({ type: "play"; after?: Action } & PlayItem)
  | {
      type: "playAll";
      items: PlayItem[];
      after?: Action;
      /**
       * Level 2 (spec §6): "shuffle" plays every item once in a random order; "random" plays `count`
       * items (default: as many as there are) each picked at random. Default: in order.
       */
      order?: "inOrder" | "shuffle" | "random";
      count?: number;
    }
  | {
      type: "goto";
      menu: string;
      /** The button to focus: an id, or a variable holding one (Level 3). */
      button?: string | { var: string };
      /** Clip played before the menu opens (skippable). */
      transition?: string;
      /** "replace" = don't add this menu to Back's history (page turns); default "push". */
      history?: "push" | "replace";
    }
  | { type: "back" }
  /** Continue the last stopped playback; when there's nothing to resume, run `otherwise` (not another resume). */
  | { type: "resume"; otherwise?: Action }
  /** Press a button of the current menu (its activated state shows, its action runs). Only in a menu's `back`. */
  | { type: "activate"; button: string }
  /**
   * Level 3: change a variable, then (optionally) run another action — e.g. choose a soundtrack and
   * return to the menu. op defaults to "set"; "@audio", "@subtitle", "@angle" and "@focus" can be set.
   */
  | { type: "set"; var: string; value: Value; op?: SetOp; then?: Action }
  /** Level 3: run then or (optional) else, depending on a condition. */
  | { type: "if"; test: Test; then: Action; else?: Action }
  /** Level 3: run actions in order, stopping after the first that navigates (opens a menu, plays, leaves). */
  | { type: "do"; steps: Action[] }
  /** Level 3: run a named action from the manifest's `actions`, as if it were written here. */
  | { type: "run"; action: string }
  /**
   * Level 3: save the resume point (spec §6.5): `media` from `chapter` or `at` seconds; without
   * `media`, the playback in progress, at `at` (default: the cue's time).
   */
  | {
      type: "saveResume";
      media?: string;
      /** Instead of media: the play item to resume, with its own end, cues, holds and tracks. */
      item?: PlayItem;
      at?: number;
      chapter?: number;
      /** With `media`: what plays after it when resumed (the rest of a play-all), then `after`. */
      queue?: PlayItem[];
      after?: Action;
    }
  /** Level 3: forget the resume point. */
  | { type: "clearResume" }
  /**
   * Level 2: continue the playback in progress elsewhere on its timeline (spec §6.3): at `at` seconds or
   * at the start of `chapter`. A disc's link to a cell, program or chapter of the title playing.
   */
  | { type: "seek"; at?: number; chapter?: number }
  /**
   * Level 3: start the navigation timer (spec §6.7): `action` runs after `after` seconds, wherever the
   * viewer is (a disc's SetNVTMR). One timer: a new one replaces it.
   */
  | { type: "timer"; after: number; action: Action }
  /** Level 3: stop the navigation timer. */
  | { type: "cancelTimer" }
  /** Level 2: stop and leave the title, as the player's own Stop would (a disc's Exit). */
  | { type: "exit" }
  /**
   * Level 3: ask the player to allow parental level `level` for now (a disc's SetTmpPML): `then` runs if it
   * does (and @parentalLevel becomes `level`), `else` if not (spec §6.8).
   */
  | { type: "requestParental"; level: number; then: Action; else?: Action };

export type ActionType = Action["type"];

export interface FallbackGroup {
  label: string;
  /** Hidden groups (e.g. easter eggs) are omitted by Level 0 players unless the user asks for them. */
  hidden?: boolean;
  items: FallbackItem[];
}

export interface FallbackItem {
  label: string;
  action: Action;
}
