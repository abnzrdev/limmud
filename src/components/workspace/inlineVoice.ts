import { StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, WidgetType } from "@codemirror/view";

export const setInlineVoice = StateEffect.define<{ at: number; text: string } | null>();

class VoicePreview extends WidgetType {
  constructor(readonly text: string) {
    super();
  }
  eq(other: VoicePreview) {
    return other.text === this.text;
  }
  toDOM() {
    const span = document.createElement("span");
    span.className = "notes-voice-preview";
    span.textContent = this.text;
    return span;
  }
}

export const inlineVoice = StateField.define<{ at: number; text: string } | null>({
  create: () => null,
  update(draft, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setInlineVoice)) return effect.value;
    }
    return draft && { ...draft, at: transaction.changes.mapPos(draft.at, -1) };
  },
  provide: (field) =>
    EditorView.decorations.from(field, (draft) =>
      draft?.text
        ? Decoration.set(
            Decoration.widget({ widget: new VoicePreview(draft.text), side: -1 }).range(draft.at),
          )
        : Decoration.none,
    ),
});

export function spaceVoiceText(document: string, at: number, text: string) {
  const left = /[\p{L}\p{N}.!?,;:)\]]$/u.test(document.slice(0, at)) ? " " : "";
  const right = /^[[\p{L}\p{N}]/u.test(document.slice(at)) ? " " : "";
  return left + text + right;
}
